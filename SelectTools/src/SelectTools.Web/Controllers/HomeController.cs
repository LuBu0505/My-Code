using System.Diagnostics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>首页选购。按分类分组平铺展示上架玩具，支持关键字搜索。</summary>
public class HomeController : BaseController
{
    public HomeController(DataStoreContext store, CartService cartService)
        : base(store, cartService) { }

    [HttpGet]
    public IActionResult Index(string? keyword)
    {
        var user = CurrentUser;
        if (user == null) return RedirectToAction("Login", "Account");

        var categories = Store.Categories.GetAll()
            .OrderBy(c => c.Sort)
            .ThenBy(c => c.Name)
            .ToList();

        var toys = Store.Toys.Find(t => !t.IsDeleted && t.IsActive).ToList();

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var kw = keyword.Trim();
            toys = toys.Where(t =>
                t.Name.Contains(kw, StringComparison.OrdinalIgnoreCase)
                || (t.Brand?.Contains(kw, StringComparison.OrdinalIgnoreCase) ?? false)
                || (t.Description?.Contains(kw, StringComparison.OrdinalIgnoreCase) ?? false))
                .ToList();
        }

        var groups = categories
            .Select(c => new CategoryGroupViewModel
            {
                Category = c,
                Toys = toys
                    .Where(t => t.CategoryId == c.Id)
                    .OrderByDescending(t => t.CreatedAt)
                    .ToList()
            })
            // 搜索时隐藏空分类，未搜索时保留（让管理员看到分类已建好）
            .Where(g => g.Toys.Count > 0 || string.IsNullOrWhiteSpace(keyword))
            .ToList();

        var vm = new HomeIndexViewModel
        {
            Groups = groups,
            CartQuantities = CartService.GetQuantityMap(user.Id),
            Keyword = keyword,
            TotalToyCount = toys.Count
        };

        return View(vm);
    }

    [AllowAnonymous]
    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel
        {
            RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier
        });
    }

    /// <summary>404 / 403 等状态码的友好提示页。</summary>
    [AllowAnonymous]
    [Route("Home/StatusCode")]
    public IActionResult StatusCodeHandler(int code)
    {
        ViewBag.Code = code;
        ViewBag.Message = code switch
        {
            404 => "页面走丢了，请检查地址是否正确。",
            403 => "你没有权限访问这个页面。",
            _ => "请求未能正常完成。"
        };
        return View("StatusCode");
    }
}
