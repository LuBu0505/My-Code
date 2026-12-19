using System.ComponentModel.DataAnnotations;

namespace SelectTools.Web.Models;

/// <summary>系统用户。密码以 PBKDF2 加盐哈希存储，JSON 中不含明文。</summary>
public class User : IEntity
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

    [Required(ErrorMessage = "登录名不能为空")]
    [StringLength(20, MinimumLength = 2, ErrorMessage = "登录名长度需在 2-20 个字符之间")]
    [Display(Name = "登录名/工号")]
    public string UserName { get; set; } = string.Empty;

    public string PasswordHash { get; set; } = string.Empty;

    public string PasswordSalt { get; set; } = string.Empty;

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

    /// <summary><see cref="UserRoles"/> 之一。</summary>
    [Required]
    [Display(Name = "角色")]
    public string Role { get; set; } = UserRoles.Buyer;

    [Display(Name = "启用")]
    public bool IsActive { get; set; } = true;

    /// <summary>
    /// 快捷登录二维码凭证。每个用户一份随机密钥，用于对其快捷登录令牌做 HMAC 签名。
    /// 重新生成该值会使已发放的二维码全部失效（撤销）。
    /// </summary>
    public string LoginSecret { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.Now;
}

/// <summary>角色常量。</summary>
public static class UserRoles
{
    /// <summary>管理员：可进入玩具/分类/用户管理，可审核采购单，可查看全部采购单。</summary>
    public const string Admin = "Admin";

    /// <summary>采购员：仅可选购下单，只能查看自己的采购单。</summary>
    public const string Buyer = "Buyer";

    public static string Display(string role) => role == Admin ? "管理员" : "采购员";
}
