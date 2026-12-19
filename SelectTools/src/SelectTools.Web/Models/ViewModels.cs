using System.ComponentModel.DataAnnotations;

namespace SelectTools.Web.Models;

// ---------------- 登录 ----------------

public class LoginViewModel
{
    [Required(ErrorMessage = "请输入登录名")]
    [Display(Name = "登录名")]
    public string UserName { get; set; } = string.Empty;

    [Required(ErrorMessage = "请输入密码")]
    [DataType(DataType.Password)]
    [Display(Name = "密码")]
    public string Password { get; set; } = string.Empty;

    public string? ReturnUrl { get; set; }
}

// ---------------- 首页选购 ----------------

/// <summary>首页中一个分类及其下的玩具。</summary>
public class CategoryGroupViewModel
{
    public Category Category { get; set; } = new();
    public List<Toy> Toys { get; set; } = new();
}

public class HomeIndexViewModel
{
    public List<CategoryGroupViewModel> Groups { get; set; } = new();

    /// <summary>ToyId → 购物车中的当前数量，用于卡片回显。</summary>
    public Dictionary<string, int> CartQuantities { get; set; } = new();

    public string? Keyword { get; set; }

    public int TotalToyCount { get; set; }
}

// ---------------- 购物车 ----------------

public class CartViewModel
{
    public Cart Cart { get; set; } = new();

    [StringLength(200, ErrorMessage = "备注不能超过 200 个字符")]
    [Display(Name = "采购说明")]
    public string? Remark { get; set; }
}

// ---------------- 采购单 ----------------

public class OrderIndexViewModel
{
    public List<PurchaseOrder> Orders { get; set; } = new();
    public string? Keyword { get; set; }
    public string? Status { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }

    public int TotalCount => Orders.Count;
    public int TotalQuantity => Orders.Sum(o => o.TotalQuantity);
    public decimal TotalAmount => Orders.Sum(o => o.TotalAmount);
}

// ---------------- 玩具管理 ----------------

/// <summary>玩具新增/编辑表单。图片单独用 IFormFile 承载。</summary>
public class ToyFormViewModel
{
    public string? Id { get; set; }

    [Required(ErrorMessage = "玩具名称不能为空")]
    [StringLength(50, ErrorMessage = "玩具名称不能超过 50 个字符")]
    [Display(Name = "玩具名称")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "请选择所属分类")]
    [Display(Name = "所属分类")]
    public string CategoryId { get; set; } = string.Empty;

    [StringLength(30, ErrorMessage = "品牌不能超过 30 个字符")]
    [Display(Name = "品牌")]
    public string? Brand { get; set; }

    [Required(ErrorMessage = "请填写单价")]
    [Range(0.01, 999999, ErrorMessage = "单价需在 0.01 - 999999 之间")]
    [Display(Name = "单价（元）")]
    public decimal Price { get; set; }

    [StringLength(20, ErrorMessage = "适用年龄不能超过 20 个字符")]
    [Display(Name = "适用年龄")]
    public string? AgeRange { get; set; }

    [StringLength(300, ErrorMessage = "简介不能超过 300 个字符")]
    [Display(Name = "简介")]
    public string? Description { get; set; }

    [Display(Name = "上架销售")]
    public bool IsActive { get; set; } = true;

    /// <summary>已有图片路径（编辑时回显）。</summary>
    public string? ImagePath { get; set; }

    [Display(Name = "玩具图片")]
    public IFormFile? ImageFile { get; set; }

    /// <summary>勾选后清除现有图片。</summary>
    [Display(Name = "移除现有图片")]
    public bool RemoveImage { get; set; }

    public List<Category> Categories { get; set; } = new();

    public bool IsEdit => !string.IsNullOrEmpty(Id);
}

public class ToyIndexViewModel
{
    public List<Toy> Toys { get; set; } = new();
    public Dictionary<string, Category> CategoryMap { get; set; } = new();
    public List<Category> Categories { get; set; } = new();
    public string? Keyword { get; set; }
    public string? CategoryId { get; set; }
}

// ---------------- 用户管理 ----------------

public class UserFormViewModel
{
    [Required(ErrorMessage = "登录名不能为空")]
    [StringLength(20, MinimumLength = 2, ErrorMessage = "登录名长度需在 2-20 个字符之间")]
    [RegularExpression("^[A-Za-z0-9_.-]+$", ErrorMessage = "登录名只能包含字母、数字、下划线、点和短横线")]
    [Display(Name = "登录名/工号")]
    public string UserName { get; set; } = string.Empty;

    [Required(ErrorMessage = "请设置初始密码")]
    [StringLength(32, MinimumLength = 6, ErrorMessage = "密码长度需在 6-32 个字符之间")]
    [DataType(DataType.Password)]
    [Display(Name = "初始密码")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "姓名不能为空")]
    [StringLength(20, ErrorMessage = "姓名不能超过 20 个字符")]
    [Display(Name = "姓名")]
    public string DisplayName { get; set; } = string.Empty;

    [StringLength(30, ErrorMessage = "部门不能超过 30 个字符")]
    [Display(Name = "部门")]
    public string? Department { get; set; }

    [StringLength(20, ErrorMessage = "联系电话不能超过 20 个字符")]
    [Display(Name = "联系电话")]
    public string? Phone { get; set; }

    [Required]
    [Display(Name = "角色")]
    public string Role { get; set; } = UserRoles.Buyer;
}

public class UserIndexViewModel
{
    public List<User> Users { get; set; } = new();
    public UserFormViewModel Form { get; set; } = new();

    /// <summary>UserId → 已提交采购单数量。</summary>
    public Dictionary<string, int> OrderCountMap { get; set; } = new();

    /// <summary>UserId → 快捷登录二维码所承载的完整链接（含签名令牌）。</summary>
    public Dictionary<string, string> QrUrlMap { get; set; } = new();
}

// ---------------- 分类管理 ----------------

public class CategoryIndexViewModel
{
    public List<Category> Categories { get; set; } = new();
    public Category Form { get; set; } = new();

    /// <summary>CategoryId → 该分类下未删除的玩具数量。</summary>
    public Dictionary<string, int> ToyCountMap { get; set; } = new();
}
