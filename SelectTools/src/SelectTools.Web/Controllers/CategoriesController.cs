using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>分类管理：新增、改名、排序、删除（删除前校验引用）。仅管理员可用。</summary>
[Authorize(Policy = "AdminOnly")]
public class CategoriesController : BaseController
{
    /// <summary>分类标签可选配色。</summary>
    public static readonly string[] ColorKeys = { "blue", "purple", "teal", "coral", "amber", "green", "pink" };

    public CategoriesController(DataStoreContext store, CartService cartService)
        : base(store, cartService) { }

    [HttpGet]
    public IActionResult Index()
    {
        return View(BuildViewModel(new Category { Sort = NextSort() }));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Create(Category model)
    {
        if (!ModelState.IsValid)
        {
            return View(nameof(Index), BuildViewModel(model));
        }

        var name = model.Name.Trim();
        if (Store.Categories.Find(c =>
                string.Equals(c.Name, name, StringComparison.OrdinalIgnoreCase)).Count > 0)
        {
            ModelState.AddModelError(nameof(model.Name), "该分类名称已存在");
            return View(nameof(Index), BuildViewModel(model));
        }

        Store.Categories.Add(new Category
        {
            Name = name,
            Sort = model.Sort,
            Description = model.Description?.Trim(),
            ColorKey = ColorKeys.Contains(model.ColorKey) ? model.ColorKey : "blue"
        });

        ShowSuccess($"分类「{name}」已添加");
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Edit(string id, string name, int sort, string? description, string? colorKey)
    {
        var category = Store.Categories.GetById(id);
        if (category == null)
        {
            ShowError("分类不存在");
            return RedirectToAction(nameof(Index));
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            ShowError("分类名称不能为空");
            return RedirectToAction(nameof(Index));
        }

        var trimmed = name.Trim();
        if (Store.Categories.Find(c =>
                c.Id != id &&
                string.Equals(c.Name, trimmed, StringComparison.OrdinalIgnoreCase)).Count > 0)
        {
            ShowError("该分类名称已存在");
            return RedirectToAction(nameof(Index));
        }

        category.Name = trimmed;
        category.Sort = sort;
        category.Description = description?.Trim();
        if (!string.IsNullOrEmpty(colorKey) && ColorKeys.Contains(colorKey))
        {
            category.ColorKey = colorKey;
        }

        Store.Categories.Update(category);
        ShowSuccess($"分类「{category.Name}」已更新");
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Delete(string id)
    {
        var category = Store.Categories.GetById(id);
        if (category == null)
        {
            ShowError("分类不存在");
            return RedirectToAction(nameof(Index));
        }

        var inUse = Store.Toys.Find(t => t.CategoryId == id && !t.IsDeleted).Count;
        if (inUse > 0)
        {
            ShowError($"分类「{category.Name}」下还有 {inUse} 个玩具，请先移走或删除这些玩具");
            return RedirectToAction(nameof(Index));
        }

        Store.Categories.Delete(id);
        ShowSuccess($"分类「{category.Name}」已删除");
        return RedirectToAction(nameof(Index));
    }

    private CategoryIndexViewModel BuildViewModel(Category form)
    {
        var categories = Store.Categories.GetAll().OrderBy(c => c.Sort).ThenBy(c => c.Name).ToList();
        var toys = Store.Toys.Find(t => !t.IsDeleted);

        return new CategoryIndexViewModel
        {
            Categories = categories,
            Form = form,
            ToyCountMap = categories.ToDictionary(
                c => c.Id,
                c => toys.Count(t => t.CategoryId == c.Id))
        };
    }

    private int NextSort()
    {
        var all = Store.Categories.GetAll();
        return all.Count == 0 ? 10 : all.Max(c => c.Sort) + 10;
    }
}
