using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>用户管理：列表、添加、启用/停用、重置密码。仅管理员可用。</summary>
[Authorize(Policy = "AdminOnly")]
public class UsersController : BaseController
{
    private readonly AuthService _auth;
    private readonly QuickLoginService _quickLogin;

    public UsersController(DataStoreContext store, CartService cartService, AuthService auth, QuickLoginService quickLogin)
        : base(store, cartService)
    {
        _auth = auth;
        _quickLogin = quickLogin;
    }

    [HttpGet]
    public IActionResult Index()
    {
        var vm = BuildViewModel(new UserFormViewModel());
        foreach (var u in vm.Users)
        {
            vm.QrUrlMap[u.Id] = _quickLogin.BuildLoginUrl(u, Request);
        }
        return View(vm);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Create(UserFormViewModel form)
    {
        if (!ModelState.IsValid)
        {
            return View(nameof(Index), BuildViewModel(form));
        }

        var userName = form.UserName.Trim();
        if (_auth.IsUserNameTaken(userName))
        {
            ModelState.AddModelError(nameof(form.UserName), "该登录名已被占用");
            return View(nameof(Index), BuildViewModel(form));
        }

        if (form.Role != UserRoles.Admin && form.Role != UserRoles.Buyer)
        {
            form.Role = UserRoles.Buyer;
        }

        var (hash, salt) = _auth.HashPassword(form.Password);
        Store.Users.Add(new User
        {
            UserName = userName,
            PasswordHash = hash,
            PasswordSalt = salt,
            DisplayName = form.DisplayName.Trim(),
            Department = form.Department?.Trim(),
            Phone = form.Phone?.Trim(),
            Role = form.Role,
            IsActive = true,
            LoginSecret = Guid.NewGuid().ToString("N")
        });

        ShowSuccess($"用户「{form.DisplayName}」已添加");
        return RedirectToAction(nameof(Index));
    }

    /// <summary>启用 / 停用。禁止停用自己，避免把自己锁在门外。</summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Toggle(string id)
    {
        var user = Store.Users.GetById(id);
        if (user == null)
        {
            ShowError("用户不存在");
            return RedirectToAction(nameof(Index));
        }

        if (user.Id == CurrentUser?.Id)
        {
            ShowError("不能停用当前登录的账号");
            return RedirectToAction(nameof(Index));
        }

        if (user.Role == UserRoles.Admin && user.IsActive && CountActiveAdmins() <= 1)
        {
            ShowError("系统至少需要保留一个启用状态的管理员");
            return RedirectToAction(nameof(Index));
        }

        user.IsActive = !user.IsActive;
        Store.Users.Update(user);

        ShowSuccess($"用户「{user.DisplayName}」已{(user.IsActive ? "启用" : "停用")}");
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult ResetPassword(string id, string newPassword)
    {
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 6)
        {
            ShowError("新密码长度不能少于 6 位");
            return RedirectToAction(nameof(Index));
        }

        var user = Store.Users.GetById(id);
        if (user == null)
        {
            ShowError("用户不存在");
            return RedirectToAction(nameof(Index));
        }

        _auth.ResetPassword(id, newPassword);
        ShowSuccess($"用户「{user.DisplayName}」的密码已重置");
        return RedirectToAction(nameof(Index));
    }

    /// <summary>切换角色（管理员 / 采购员）。</summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult ChangeRole(string id, string role)
    {
        var user = Store.Users.GetById(id);
        if (user == null)
        {
            ShowError("用户不存在");
            return RedirectToAction(nameof(Index));
        }

        if (role != UserRoles.Admin && role != UserRoles.Buyer)
        {
            ShowError("角色取值不合法");
            return RedirectToAction(nameof(Index));
        }

        if (user.Id == CurrentUser?.Id && role != UserRoles.Admin)
        {
            ShowError("不能撤销自己的管理员角色");
            return RedirectToAction(nameof(Index));
        }

        if (user.Role == UserRoles.Admin && role != UserRoles.Admin && CountActiveAdmins() <= 1)
        {
            ShowError("系统至少需要保留一个管理员");
            return RedirectToAction(nameof(Index));
        }

        user.Role = role;
        Store.Users.Update(user);

        ShowSuccess($"用户「{user.DisplayName}」的角色已调整为{UserRoles.Display(role)}");
        return RedirectToAction(nameof(Index));
    }

    /// <summary>
    /// 返回指定用户的快捷登录二维码（PNG）。仅管理员可用。
    /// 二维码内容为可直接登录并进入采购页的链接，含登录名与签名令牌。
    /// </summary>
    [HttpGet]
    public IActionResult QrCode(string id)
    {
        var user = Store.Users.GetById(id);
        if (user == null) return NotFound();

        var url = _quickLogin.BuildLoginUrl(user, Request);
        var png = _quickLogin.GenerateQrPng(url);
        return File(png, "image/png", $"quicklogin-{user.UserName}.png");
    }

    /// <summary>
    /// 重新生成用户专属密钥，使已发放的所有二维码失效（撤销），并刷新当前页。
    /// </summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult RotateQr(string id)
    {
        var user = Store.Users.GetById(id);
        if (user == null)
        {
            ShowError("用户不存在");
            return RedirectToAction(nameof(Index));
        }

        _quickLogin.RotateSecret(user);
        ShowSuccess($"已重新生成「{user.DisplayName}」的登录二维码，旧二维码已失效");
        return RedirectToAction(nameof(Index));
    }

    private int CountActiveAdmins() =>
        Store.Users.Find(u => u.Role == UserRoles.Admin && u.IsActive).Count;

    private UserIndexViewModel BuildViewModel(UserFormViewModel form)
    {
        var users = Store.Users.GetAll().OrderBy(u => u.CreatedAt).ToList();
        var orders = Store.Orders.GetAll();

        return new UserIndexViewModel
        {
            Users = users,
            Form = form,
            OrderCountMap = users.ToDictionary(
                u => u.Id,
                u => orders.Count(o => o.UserId == u.Id))
        };
    }
}
