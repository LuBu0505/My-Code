using System.ComponentModel.DataAnnotations;

namespace SelectTools.Web.Models;

/// <summary>益智玩具。</summary>
public class Toy : IEntity
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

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

    [Range(0.01, 999999, ErrorMessage = "单价需在 0.01 - 999999 之间")]
    [Display(Name = "单价")]
    public decimal Price { get; set; }

    [StringLength(20, ErrorMessage = "适用年龄不能超过 20 个字符")]
    [Display(Name = "适用年龄")]
    public string? AgeRange { get; set; }

    [StringLength(300, ErrorMessage = "简介不能超过 300 个字符")]
    [Display(Name = "简介")]
    public string? Description { get; set; }

    /// <summary>图片相对访问路径，如 /uploads/toys/xxx.jpg。</summary>
    [Display(Name = "图片")]
    public string? ImagePath { get; set; }

    /// <summary>是否上架。下架后首页不展示，但管理页仍可见。</summary>
    [Display(Name = "上架")]
    public bool IsActive { get; set; } = true;

    /// <summary>软删除标记。删除后全站不展示，但历史采购单保留快照。</summary>
    public bool IsDeleted { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.Now;

    public DateTime? UpdatedAt { get; set; }
}
