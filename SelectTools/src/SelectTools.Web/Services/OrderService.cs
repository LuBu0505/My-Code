using System.Text.Json;
using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// 采购单服务：结算下单、单号生成、状态流转。
/// </summary>
public class OrderService
{
    private readonly DataStoreContext _store;
    private readonly CartService _cart;
    private readonly ILogger<OrderService> _logger;
    private readonly object _counterLock = new();

    public OrderService(DataStoreContext store, CartService cart, ILogger<OrderService> logger)
    {
        _store = store;
        _cart = cart;
        _logger = logger;
    }

    /// <summary>把购物车结算为采购单，成功后清空购物车。</summary>
    public (bool Success, string? Error, PurchaseOrder? Order) Checkout(User user, string? remark)
    {
        var cart = _cart.GetCart(user.Id);
        if (cart.Items.Count == 0)
        {
            return (false, "购物车是空的，请先选购玩具", null);
        }

        var order = new PurchaseOrder
        {
            OrderNo = GenerateOrderNo(),
            UserId = user.Id,
            UserName = user.DisplayName,
            Department = user.Department,
            Remark = string.IsNullOrWhiteSpace(remark) ? null : remark.Trim(),
            Status = OrderStatus.Pending,
            Items = cart.Items.Select(i => new OrderItem
            {
                ToyId = i.ToyId,
                Name = i.Name,
                CategoryName = i.CategoryName,
                ImagePath = i.ImagePath,
                Price = i.Price,
                Quantity = i.Quantity
            }).ToList()
        };

        order.TotalQuantity = order.Items.Sum(i => i.Quantity);
        order.TotalAmount = Math.Round(order.Items.Sum(i => i.Price * i.Quantity), 2);
        order.StatusLogs.Add(new OrderStatusLog
        {
            Status = OrderStatus.Pending,
            OperatorName = user.DisplayName,
            Remark = "提交采购单"
        });

        _store.Orders.Add(order);
        _cart.Clear(user.Id);

        _logger.LogInformation("用户 {User} 提交采购单 {OrderNo}，共 {Qty} 件、合计 {Amount:F2} 元",
            user.DisplayName, order.OrderNo, order.TotalQuantity, order.TotalAmount);

        return (true, null, order);
    }

    /// <summary>按权限过滤采购单：管理员看全部，采购员只看自己的。</summary>
    public IReadOnlyList<PurchaseOrder> Query(
        User currentUser,
        string? keyword = null,
        string? status = null,
        DateTime? from = null,
        DateTime? to = null)
    {
        var query = _store.Orders.GetAll().AsEnumerable();

        if (currentUser.Role != UserRoles.Admin)
        {
            query = query.Where(o => o.UserId == currentUser.Id);
        }

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var kw = keyword.Trim();
            query = query.Where(o =>
                o.OrderNo.Contains(kw, StringComparison.OrdinalIgnoreCase)
                || o.UserName.Contains(kw, StringComparison.OrdinalIgnoreCase)
                || o.Items.Any(i => i.Name.Contains(kw, StringComparison.OrdinalIgnoreCase)));
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(o => o.Status == status);
        }

        if (from.HasValue)
        {
            query = query.Where(o => o.CreatedAt >= from.Value.Date);
        }

        if (to.HasValue)
        {
            query = query.Where(o => o.CreatedAt < to.Value.Date.AddDays(1));
        }

        return query.OrderByDescending(o => o.CreatedAt).ToList();
    }

    /// <summary>读取单条采购单，并校验当前用户是否有权查看。</summary>
    public PurchaseOrder? GetForUser(string id, User currentUser)
    {
        var order = _store.Orders.GetById(id);
        if (order == null) return null;

        if (currentUser.Role != UserRoles.Admin && order.UserId != currentUser.Id)
        {
            return null;
        }

        return order;
    }

    /// <summary>管理员审核流转。</summary>
    public (bool Success, string? Error) UpdateStatus(
        string orderId, string newStatus, User op, string? remark)
    {
        var order = _store.Orders.GetById(orderId);
        if (order == null) return (false, "采购单不存在");

        if (!OrderStatus.AdminNextSteps(order.Status).Contains(newStatus))
        {
            return (false, $"当前状态「{order.Status}」不能变更为「{newStatus}」");
        }

        order.Status = newStatus;
        order.StatusLogs.Add(new OrderStatusLog
        {
            Status = newStatus,
            OperatorName = op.DisplayName,
            Remark = string.IsNullOrWhiteSpace(remark) ? null : remark.Trim()
        });

        _store.Orders.Update(order);
        return (true, null);
    }

    /// <summary>下单人撤销自己「待审核」状态的采购单。</summary>
    public (bool Success, string? Error) Cancel(string orderId, User currentUser, string? remark)
    {
        var order = _store.Orders.GetById(orderId);
        if (order == null) return (false, "采购单不存在");

        if (order.UserId != currentUser.Id && currentUser.Role != UserRoles.Admin)
        {
            return (false, "只能撤销自己提交的采购单");
        }

        if (order.Status != OrderStatus.Pending)
        {
            return (false, $"「{order.Status}」的采购单不能撤销");
        }

        order.Status = OrderStatus.Cancelled;
        order.StatusLogs.Add(new OrderStatusLog
        {
            Status = OrderStatus.Cancelled,
            OperatorName = currentUser.DisplayName,
            Remark = string.IsNullOrWhiteSpace(remark) ? "下单人撤销" : remark.Trim()
        });

        _store.Orders.Update(order);
        return (true, null);
    }

    /// <summary>
    /// 生成单号 PO + yyyyMMdd + 4 位日内序号，序号持久化在 counters.json。
    /// </summary>
    private string GenerateOrderNo()
    {
        lock (_counterLock)
        {
            var today = DateTime.Now.ToString("yyyyMMdd");
            var counters = ReadCounters();

            counters.TryGetValue(today, out var seq);
            seq++;
            counters[today] = seq;

            // 只保留最近 90 天的计数，避免文件无限增长
            var keepFrom = DateTime.Now.AddDays(-90).ToString("yyyyMMdd");
            var trimmed = counters
                .Where(kv => string.CompareOrdinal(kv.Key, keepFrom) >= 0)
                .ToDictionary(kv => kv.Key, kv => kv.Value);

            WriteCounters(trimmed);
            return $"PO{today}{seq:D4}";
        }
    }

    private Dictionary<string, int> ReadCounters()
    {
        try
        {
            if (!File.Exists(_store.CounterFilePath)) return new Dictionary<string, int>();

            var json = File.ReadAllText(_store.CounterFilePath);
            if (string.IsNullOrWhiteSpace(json)) return new Dictionary<string, int>();

            return JsonSerializer.Deserialize<Dictionary<string, int>>(json)
                   ?? new Dictionary<string, int>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "读取单号计数器失败，将从 1 重新计数");
            return new Dictionary<string, int>();
        }
    }

    private void WriteCounters(Dictionary<string, int> counters)
    {
        var tmp = _store.CounterFilePath + ".tmp";
        var json = JsonSerializer.Serialize(counters, new JsonSerializerOptions { WriteIndented = true });
        File.WriteAllText(tmp, json);
        File.Move(tmp, _store.CounterFilePath, overwrite: true);
    }
}
