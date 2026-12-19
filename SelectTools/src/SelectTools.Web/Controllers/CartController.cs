using Microsoft.AspNetCore.Mvc;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>购物车与结算下单。增减操作走 AJAX，返回统一 JSON 结构。</summary>
public class CartController : BaseController
{
    private readonly OrderService _orders;

    public CartController(DataStoreContext store, CartService cartService, OrderService orders)
        : base(store, cartService)
    {
        _orders = orders;
    }

    [HttpGet]
    public IActionResult Index()
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        return View(new CartViewModel { Cart = CartService.GetCart(user.Id) });
    }

    // ---------------- AJAX 操作 ----------------

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Add(string toyId, int qty = 1)
    {
        var user = CurrentUser;
        if (user == null) return Json(CartOperationResult.Fail("登录状态已失效，请重新登录"));

        if (qty <= 0) qty = 1;
        return Json(CartService.ChangeQuantity(user.Id, toyId, qty));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Decrease(string toyId, int qty = 1)
    {
        var user = CurrentUser;
        if (user == null) return Json(CartOperationResult.Fail("登录状态已失效，请重新登录"));

        if (qty <= 0) qty = 1;
        return Json(CartService.ChangeQuantity(user.Id, toyId, -qty));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult SetQuantity(string toyId, int quantity)
    {
        var user = CurrentUser;
        if (user == null) return Json(CartOperationResult.Fail("登录状态已失效，请重新登录"));

        return Json(CartService.SetQuantity(user.Id, toyId, quantity));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Remove(string toyId)
    {
        var user = CurrentUser;
        if (user == null) return Json(CartOperationResult.Fail("登录状态已失效，请重新登录"));

        return Json(CartService.Remove(user.Id, toyId));
    }

    /// <summary>清空购物车。走普通表单提交，因此重定向回列表页而不是返回 JSON。</summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Clear()
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        CartService.Clear(user.Id);
        ShowSuccess("采购清单已清空");
        return RedirectToAction(nameof(Index));
    }

    // ---------------- 结算 ----------------

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Checkout(string? remark)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var (success, error, order) = _orders.Checkout(user, remark);
        if (!success || order == null)
        {
            ShowError(error ?? "下单失败，请重试");
            return RedirectToAction(nameof(Index));
        }

        return RedirectToAction(nameof(Success), new { orderNo = order.OrderNo });
    }

    [HttpGet]
    public IActionResult Success(string orderNo)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var order = Store.Orders.Find(o => o.OrderNo == orderNo).FirstOrDefault();
        if (order == null || (order.UserId != user.Id && !IsAdmin))
        {
            ShowError("采购单不存在");
            return RedirectToAction("Index", "Orders");
        }

        return View(order);
    }
}
