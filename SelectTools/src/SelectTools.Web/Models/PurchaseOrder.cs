using System.ComponentModel.DataAnnotations;

namespace SelectTools.Web.Models;

/// <summary>采购单明细项，价格为下单时刻的快照。</summary>
public class OrderItem
{
    public string ToyId { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public string? CategoryName { get; set; }

    public string? ImagePath { get; set; }

    public decimal Price { get; set; }

    public int Quantity { get; set; }

    public decimal Subtotal => Math.Round(Price * Quantity, 2);
}

/// <summary>采购单状态变更记录。</summary>
public class OrderStatusLog
{
    public string Status { get; set; } = string.Empty;

    public string OperatorName { get; set; } = string.Empty;

    public string? Remark { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.Now;
}

/// <summary>采购单状态常量与流转规则。</summary>
public static class OrderStatus
{
    public const string Pending = "待审核";
    public const string Approved = "已通过";
    public const string Completed = "已完成";
    public const string Rejected = "已驳回";
    public const string Cancelled = "已撤销";

    public static readonly string[] All = { Pending, Approved, Completed, Rejected, Cancelled };

    /// <summary>管理员在某状态下可执行的下一步流转。</summary>
    public static string[] AdminNextSteps(string current) => current switch
    {
        Pending => new[] { Approved, Rejected },
        Approved => new[] { Completed },
        _ => Array.Empty<string>()
    };

    /// <summary>状态对应的 Bootstrap 徽章样式。</summary>
    public static string BadgeClass(string status) => status switch
    {
        Pending => "badge-pending",
        Approved => "badge-approved",
        Completed => "badge-completed",
        Rejected => "badge-rejected",
        Cancelled => "badge-cancelled",
        _ => "badge-pending"
    };
}

/// <summary>采购单。</summary>
public class PurchaseOrder : IEntity
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");

    /// <summary>单号，格式 PO + yyyyMMdd + 4 位序号。</summary>
    public string OrderNo { get; set; } = string.Empty;

    public string UserId { get; set; } = string.Empty;

    public string UserName { get; set; } = string.Empty;

    public string? Department { get; set; }

    public List<OrderItem> Items { get; set; } = new();

    public int TotalQuantity { get; set; }

    public decimal TotalAmount { get; set; }

    [StringLength(200, ErrorMessage = "备注不能超过 200 个字符")]
    [Display(Name = "备注")]
    public string? Remark { get; set; }

    public string Status { get; set; } = OrderStatus.Pending;

    public List<OrderStatusLog> StatusLogs { get; set; } = new();

    public DateTime CreatedAt { get; set; } = DateTime.Now;
}
