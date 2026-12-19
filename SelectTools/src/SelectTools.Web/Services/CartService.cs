using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// 购物车服务。按 UserId 持久化到 carts.json，
/// 所有增删改都在仓储写锁内完成，避免并发下数量错乱。
/// </summary>
public class CartService
{
    /// <summary>单个玩具的最大采购数量。</summary>
    public const int MaxQuantityPerItem = 999;

    private readonly DataStoreContext _store;

    public CartService(DataStoreContext store) => _store = store;

    /// <summary>获取指定用户的购物车，不存在时返回空车（不落盘）。</summary>
    public Cart GetCart(string userId)
    {
        var cart = _store.Carts.GetById(userId);
        if (cart == null)
        {
            return new Cart { UserId = userId };
        }

        // 过滤掉已被删除/下架的玩具，避免结算时出现幽灵条目
        var validToyIds = _store.Toys
            .Find(t => !t.IsDeleted && t.IsActive)
            .Select(t => t.Id)
            .ToHashSet();

        if (cart.Items.Any(i => !validToyIds.Contains(i.ToyId)))
        {
            cart.Items = cart.Items.Where(i => validToyIds.Contains(i.ToyId)).ToList();
            Save(cart);
        }

        return cart;
    }

    /// <summary>购物车角标数量。</summary>
    public int GetTotalCount(string userId) => GetCart(userId).TotalQuantity;

    /// <summary>获取某玩具在购物车中的当前数量，用于首页卡片回显。</summary>
    public Dictionary<string, int> GetQuantityMap(string userId) =>
        GetCart(userId).Items.ToDictionary(i => i.ToyId, i => i.Quantity);

    /// <summary>增加数量（delta 可为负）。返回该玩具的最新数量与购物车总数。</summary>
    public CartOperationResult ChangeQuantity(string userId, string toyId, int delta)
    {
        var toy = _store.Toys.GetById(toyId);
        if (toy == null || toy.IsDeleted || !toy.IsActive)
        {
            return CartOperationResult.Fail("该玩具已下架或不存在");
        }

        var category = _store.Categories.GetById(toy.CategoryId);

        return _store.Carts.Mutate(list =>
        {
            var cart = list.FirstOrDefault(c => c.Id == userId);
            if (cart == null)
            {
                cart = new Cart { UserId = userId };
                list.Add(cart);
            }

            var item = cart.Items.FirstOrDefault(i => i.ToyId == toyId);
            if (item == null)
            {
                if (delta <= 0)
                {
                    return CartOperationResult.Ok(0, cart.TotalQuantity, cart.TotalAmount);
                }

                item = new CartItem
                {
                    ToyId = toy.Id,
                    Quantity = 0,
                    Name = toy.Name,
                    Price = toy.Price,
                    ImagePath = toy.ImagePath,
                    CategoryName = category?.Name
                };
                cart.Items.Add(item);
            }

            var newQty = item.Quantity + delta;

            if (newQty > MaxQuantityPerItem)
            {
                return CartOperationResult.Fail($"单个玩具最多采购 {MaxQuantityPerItem} 件");
            }

            if (newQty <= 0)
            {
                cart.Items.Remove(item);
            }
            else
            {
                item.Quantity = newQty;
                // 同步最新快照，价格改动后购物车即时反映
                item.Name = toy.Name;
                item.Price = toy.Price;
                item.ImagePath = toy.ImagePath;
                item.CategoryName = category?.Name;
            }

            cart.UpdatedAt = DateTime.Now;
            return CartOperationResult.Ok(Math.Max(newQty, 0), cart.TotalQuantity, cart.TotalAmount);
        });
    }

    /// <summary>直接设定数量（购物车页输入框用）。</summary>
    public CartOperationResult SetQuantity(string userId, string toyId, int quantity)
    {
        if (quantity < 0) quantity = 0;
        if (quantity > MaxQuantityPerItem)
        {
            return CartOperationResult.Fail($"单个玩具最多采购 {MaxQuantityPerItem} 件");
        }

        var current = GetCart(userId).Items.FirstOrDefault(i => i.ToyId == toyId)?.Quantity ?? 0;
        return ChangeQuantity(userId, toyId, quantity - current);
    }

    /// <summary>移除单个条目。</summary>
    public CartOperationResult Remove(string userId, string toyId) =>
        _store.Carts.Mutate(list =>
        {
            var cart = list.FirstOrDefault(c => c.Id == userId);
            if (cart == null) return CartOperationResult.Ok(0, 0, 0m);

            cart.Items.RemoveAll(i => i.ToyId == toyId);
            cart.UpdatedAt = DateTime.Now;
            return CartOperationResult.Ok(0, cart.TotalQuantity, cart.TotalAmount);
        });

    /// <summary>清空购物车。</summary>
    public void Clear(string userId) =>
        _store.Carts.Mutate(list =>
        {
            var cart = list.FirstOrDefault(c => c.Id == userId);
            if (cart != null)
            {
                cart.Items.Clear();
                cart.UpdatedAt = DateTime.Now;
            }
            return true;
        });

    private void Save(Cart cart) =>
        _store.Carts.Mutate(list =>
        {
            var index = list.FindIndex(c => c.Id == cart.Id);
            if (index >= 0) list[index] = cart;
            else list.Add(cart);
            return true;
        });
}

/// <summary>购物车操作结果，直接序列化成 AJAX 响应体。</summary>
public class CartOperationResult
{
    public bool Success { get; set; }
    public string? Message { get; set; }

    /// <summary>该玩具的最新数量。</summary>
    public int Quantity { get; set; }

    /// <summary>购物车总件数（角标）。</summary>
    public int TotalCount { get; set; }

    /// <summary>购物车合计金额。</summary>
    public decimal TotalAmount { get; set; }

    public static CartOperationResult Ok(int qty, int totalCount, decimal totalAmount) => new()
    {
        Success = true,
        Quantity = qty,
        TotalCount = totalCount,
        TotalAmount = totalAmount
    };

    public static CartOperationResult Fail(string message) => new()
    {
        Success = false,
        Message = message
    };
}
