using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>
/// 采购单查看与状态流转。
/// 管理员可见全部单据并执行审核；采购员只能看自己的，且仅能撤销待审核单。
/// </summary>
public class OrdersController : BaseController
{
    private readonly OrderService _orders;

    public OrdersController(DataStoreContext store, CartService cartService, OrderService orders)
        : base(store, cartService)
    {
        _orders = orders;
    }

    [HttpGet]
    public IActionResult Index(string? keyword, string? status, DateTime? from, DateTime? to)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var list = _orders.Query(user, keyword, status, from, to);

        return View(new OrderIndexViewModel
        {
            Orders = list.ToList(),
            Keyword = keyword,
            Status = status,
            From = from,
            To = to
        });
    }

    [HttpGet]
    public IActionResult Detail(string id)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var order = _orders.GetForUser(id, user);
        if (order == null)
        {
            ShowError("采购单不存在或你没有权限查看");
            return RedirectToAction(nameof(Index));
        }

        return View(order);
    }

    /// <summary>打印友好页，去掉导航与操作按钮。</summary>
    [HttpGet]
    public IActionResult Print(string id)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var order = _orders.GetForUser(id, user);
        if (order == null)
        {
            ShowError("采购单不存在或你没有权限查看");
            return RedirectToAction(nameof(Index));
        }

        return View(order);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    [Authorize(Policy = "AdminOnly")]
    public IActionResult UpdateStatus(string id, string status, string? remark)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var (success, error) = _orders.UpdateStatus(id, status, user, remark);
        if (success) ShowSuccess($"采购单已变更为「{status}」");
        else ShowError(error ?? "状态变更失败");

        return RedirectToAction(nameof(Detail), new { id });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Cancel(string id, string? remark)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var (success, error) = _orders.Cancel(id, user, remark);
        if (success) ShowSuccess("采购单已撤销");
        else ShowError(error ?? "撤销失败");

        return RedirectToAction(nameof(Detail), new { id });
    }
}
