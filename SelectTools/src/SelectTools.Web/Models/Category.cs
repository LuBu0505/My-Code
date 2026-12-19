using System.ComponentModel.DataAnnotations;

namespace SelectTools.Web.Models;

/// <summary>玩具分类。</summary>
public class Category : IEntity
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

    [Required(ErrorMessage = "分类名称不能为空")]
    [StringLength(20, ErrorMessage = "分类名称不能超过 20 个字符")]
    [Display(Name = "分类名称")]
    public string Name { get; set; } = string.Empty;

    [Range(0, 9999, ErrorMessage = "排序权重需在 0-9999 之间")]
    [Display(Name = "排序")]
    public int Sort { get; set; }

    [StringLength(100, ErrorMessage = "备注不能超过 100 个字符")]
    [Display(Name = "备注")]
    public string? Description { get; set; }

    /// <summary>分类标签配色（前端展示用，取自预设色板）。</summary>
    public string ColorKey { get; set; } = "blue";

    public DateTime CreatedAt { get; set; } = DateTime.Now;
}
