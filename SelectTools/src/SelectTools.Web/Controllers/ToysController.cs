using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

namespace SelectTools.Web.Controllers;

/// <summary>玩具管理：列表、新增（含图片上传）、编辑、上下架、软删除。仅管理员可用。</summary>
[Authorize(Policy = "AdminOnly")]
public class ToysController : BaseController
{
    private readonly FileUploadService _upload;

    public ToysController(DataStoreContext store, CartService cartService, FileUploadService upload)
        : base(store, cartService)
    {
        _upload = upload;
    }

    [HttpGet]
    public IActionResult Index(string? keyword, string? categoryId)
    {
        var toys = Store.Toys.Find(t => !t.IsDeleted).ToList();

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var kw = keyword.Trim();
            toys = toys.Where(t =>
                t.Name.Contains(kw, StringComparison.OrdinalIgnoreCase)
                || (t.Brand?.Contains(kw, StringComparison.OrdinalIgnoreCase) ?? false))
                .ToList();
        }

        if (!string.IsNullOrWhiteSpace(categoryId))
        {
            toys = toys.Where(t => t.CategoryId == categoryId).ToList();
        }

        var categories = Store.Categories.GetAll().OrderBy(c => c.Sort).ToList();

        return View(new ToyIndexViewModel
        {
            Toys = toys.OrderByDescending(t => t.CreatedAt).ToList(),
            CategoryMap = categories.ToDictionary(c => c.Id, c => c),
            Categories = categories,
            Keyword = keyword,
            CategoryId = categoryId
        });
    }

    [HttpGet]
    public IActionResult Create()
    {
        var categories = Store.Categories.GetAll().OrderBy(c => c.Sort).ToList();
        if (categories.Count == 0)
        {
            ShowError("请先创建至少一个分类，再添加玩具");
            return RedirectToAction("Index", "Categories");
        }

        return View(new ToyFormViewModel { Categories = categories, IsActive = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Create(ToyFormViewModel model)
    {
        model.Categories = Store.Categories.GetAll().OrderBy(c => c.Sort).ToList();

        if (!ModelState.IsValid) return View(model);

        if (Store.Categories.GetById(model.CategoryId) == null)
        {
            ModelState.AddModelError(nameof(model.CategoryId), "所选分类不存在");
            return View(model);
        }

        var (ok, error, path) = _upload.Save(model.ImageFile);
        if (!ok)
        {
            ModelState.AddModelError(nameof(model.ImageFile), error!);
            return View(model);
        }

        var toy = new Toy
        {
            Name = model.Name.Trim(),
            CategoryId = model.CategoryId,
            Brand = model.Brand?.Trim(),
            Price = Math.Round(model.Price, 2),
            AgeRange = model.AgeRange?.Trim(),
            Description = model.Description?.Trim(),
            ImagePath = path,
            IsActive = model.IsActive
        };

        Store.Toys.Add(toy);
        ShowSuccess($"玩具「{toy.Name}」已添加");
        return RedirectToAction(nameof(Index));
    }

    [HttpGet]
    public IActionResult Edit(string id)
    {
        var toy = Store.Toys.GetById(id);
        if (toy == null || toy.IsDeleted)
        {
            ShowError("玩具不存在");
            return RedirectToAction(nameof(Index));
        }

        return View(new ToyFormViewModel
        {
            Id = toy.Id,
            Name = toy.Name,
            CategoryId = toy.CategoryId,
            Brand = toy.Brand,
            Price = toy.Price,
            AgeRange = toy.AgeRange,
            Description = toy.Description,
            ImagePath = toy.ImagePath,
            IsActive = toy.IsActive,
            Categories = Store.Categories.GetAll().OrderBy(c => c.Sort).ToList()
        });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Edit(ToyFormViewModel model)
    {
        model.Categories = Store.Categories.GetAll().OrderBy(c => c.Sort).ToList();

        if (!ModelState.IsValid) return View(model);

        var toy = Store.Toys.GetById(model.Id ?? string.Empty);
        if (toy == null || toy.IsDeleted)
        {
            ShowError("玩具不存在");
            return RedirectToAction(nameof(Index));
        }

        if (Store.Categories.GetById(model.CategoryId) == null)
        {
            ModelState.AddModelError(nameof(model.CategoryId), "所选分类不存在");
            return View(model);
        }

        var (ok, error, newPath) = _upload.Save(model.ImageFile);
        if (!ok)
        {
            ModelState.AddModelError(nameof(model.ImageFile), error!);
            return View(model);
        }

        var oldPath = toy.ImagePath;

        if (newPath != null)
        {
            toy.ImagePath = newPath;
        }
        else if (model.RemoveImage)
        {
            toy.ImagePath = null;
        }

        toy.Name = model.Name.Trim();
        toy.CategoryId = model.CategoryId;
        toy.Brand = model.Brand?.Trim();
        toy.Price = Math.Round(model.Price, 2);
        toy.AgeRange = model.AgeRange?.Trim();
        toy.Description = model.Description?.Trim();
        toy.IsActive = model.IsActive;
        toy.UpdatedAt = DateTime.Now;

        Store.Toys.Update(toy);

        // 图片已被替换或移除，清理旧文件
        if (oldPath != null && oldPath != toy.ImagePath)
        {
            _upload.Delete(oldPath);
        }

        ShowSuccess($"玩具「{toy.Name}」已更新");
        return RedirectToAction(nameof(Index));
    }

    /// <summary>上架/下架切换。</summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Toggle(string id)
    {
        var toy = Store.Toys.GetById(id);
        if (toy == null || toy.IsDeleted)
        {
            ShowError("玩具不存在");
            return RedirectToAction(nameof(Index));
        }

        toy.IsActive = !toy.IsActive;
        toy.UpdatedAt = DateTime.Now;
        Store.Toys.Update(toy);

        ShowSuccess($"「{toy.Name}」已{(toy.IsActive ? "上架" : "下架")}");
        return RedirectToAction(nameof(Index));
    }

    /// <summary>软删除。保留记录以免历史采购单快照失去关联。</summary>
    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Delete(string id)
    {
        var toy = Store.Toys.GetById(id);
        if (toy == null || toy.IsDeleted)
        {
            ShowError("玩具不存在");
            return RedirectToAction(nameof(Index));
        }

        toy.IsDeleted = true;
        toy.IsActive = false;
        toy.UpdatedAt = DateTime.Now;
        Store.Toys.Update(toy);

        ShowSuccess($"玩具「{toy.Name}」已删除");
        return RedirectToAction(nameof(Index));
    }
}
