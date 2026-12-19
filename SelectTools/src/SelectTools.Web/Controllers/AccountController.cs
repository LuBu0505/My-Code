using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>登录与登出。不开放自助注册，账号由管理员在用户管理页创建。</summary>
public class AccountController : BaseController
{
    private readonly AuthService _auth;
    private readonly QuickLoginService _quickLogin;

    public AccountController(DataStoreContext store, CartService cartService, AuthService auth, QuickLoginService quickLogin)
        : base(store, cartService)
    {
        _auth = auth;
        _quickLogin = quickLogin;
    }

    [AllowAnonymous]
    [HttpGet]
    public IActionResult Login(string? returnUrl = null)
    {
        if (User.Identity?.IsAuthenticated == true)
        {
            return RedirectToAction("Index", "Home");
        }

        return View(new LoginViewModel { ReturnUrl = returnUrl });
    }

    [AllowAnonymous]
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(LoginViewModel model)
    {
        if (!ModelState.IsValid)
        {
            return View(model);
        }

        var user = _auth.Validate(model.UserName.Trim(), model.Password, out var error);
        if (user == null)
        {
            ModelState.AddModelError(string.Empty, error);
            return View(model);
        }

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Name, user.DisplayName),
            new("UserName", user.UserName),
            new(ClaimTypes.Role, user.Role)
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity),
            new AuthenticationProperties { IsPersistent = true });

        ShowSuccess($"欢迎回来，{user.DisplayName}");

        if (!string.IsNullOrEmpty(model.ReturnUrl) && Url.IsLocalUrl(model.ReturnUrl))
        {
            return Redirect(model.ReturnUrl);
        }

        return RedirectToAction("Index", "Home");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction(nameof(Login));
    }

    [AllowAnonymous]
    [HttpGet]
    public IActionResult Denied() => View();

    /// <summary>
    /// 扫码快捷登录：校验二维码令牌，校验通过直接以该用户身份登录并跳转到采购页。
    /// 令牌由管理员在「用户管理」中为每个用户生成的二维码承载，含登录名与签名凭证，不含明文密码。
    /// </summary>
    [AllowAnonymous]
    [HttpGet]
    public async Task<IActionResult> QuickLogin(string? t)
    {
        if (_quickLogin.TryValidateToken(t, out var user) && user != null)
        {
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, user.Id),
                new(ClaimTypes.Name, user.DisplayName),
                new("UserName", user.UserName),
                new(ClaimTypes.Role, user.Role)
            };

            var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                new ClaimsPrincipal(identity),
                new AuthenticationProperties { IsPersistent = true });

            ShowSuccess($"已通过扫码快捷登录，欢迎 {user.DisplayName}");
            return RedirectToAction("Index", "Home");
        }

        ShowError("二维码已失效或无效，请重新在用户管理中生成");
        return RedirectToAction(nameof(Login));
    }
}
