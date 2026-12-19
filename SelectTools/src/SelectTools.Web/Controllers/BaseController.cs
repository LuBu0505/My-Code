using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>
/// 控制器基类：解析当前登录用户，统一提供购物车角标与消息提示。
/// 默认全部要求登录，匿名页面用 [AllowAnonymous] 单独标注。
/// </summary>
[Authorize]
public abstract class BaseController : Controller
{
    protected readonly DataStoreContext Store;
    protected readonly CartService CartService;

    private User? _currentUser;

    protected BaseController(DataStoreContext store, CartService cartService)
    {
        Store = store;
        CartService = cartService;
    }

    /// <summary>当前登录用户。未登录或用户已被删除时为 null。</summary>
    protected User? CurrentUser
    {
        get
        {
            if (_currentUser != null) return _currentUser;

            var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(id)) return null;

            _currentUser = Store.Users.GetById(id);
            return _currentUser;
        }
    }

    protected bool IsAdmin => CurrentUser?.Role == UserRoles.Admin;

    public override void OnActionExecuting(ActionExecutingContext context)
    {
        base.OnActionExecuting(context);

        var user = CurrentUser;
        if (user != null)
        {
            // 布局需要的公共数据
            ViewBag.CurrentUser = user;
            ViewBag.CartCount = CartService.GetTotalCount(user.Id);
        }
    }

    /// <summary>设置一次性成功提示。带 Show 前缀，避免与名为 Success/Error 的 Action 重名。</summary>
    protected void ShowSuccess(string message) => TempData["Success"] = message;

    /// <summary>设置一次性错误提示。</summary>
    protected void ShowError(string message) => TempData["Error"] = message;
}
