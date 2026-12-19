namespace SelectTools.Web.Models;

/// <summary>购物车项。带商品快照，避免渲染时反复回查玩具表。</summary>
public class CartItem
{
    public string ToyId { get; set; } = string.Empty;

    public int Quantity { get; set; }

    // ---- 快照字段 ----
    public string Name { get; set; } = string.Empty;

    public decimal Price { get; set; }

    public string? ImagePath { get; set; }

    public string? CategoryName { get; set; }

    /// <summary>小计金额。</summary>
    public decimal Subtotal => Math.Round(Price * Quantity, 2);
}

/// <summary>一个用户的购物车，按 UserId 持久化到 carts.json。</summary>
public class Cart : IEntity
{
    /// <summary>与 UserId 保持一致，直接作为主键。</summary>
    public string Id { get; set; } = string.Empty;

    public string UserId
    {
        get => Id;
        set => Id = value;
    }

    public List<CartItem> Items { get; set; } = new();

    public DateTime UpdatedAt { get; set; } = DateTime.Now;

    /// <summary>合计件数（所有数量之和）。</summary>
    public int TotalQuantity => Items.Sum(i => i.Quantity);

    /// <summary>合计金额。</summary>
    public decimal TotalAmount => Math.Round(Items.Sum(i => i.Price * i.Quantity), 2);
}
