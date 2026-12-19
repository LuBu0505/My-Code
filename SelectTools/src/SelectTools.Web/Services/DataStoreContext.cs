using Microsoft.Extensions.Options;
using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// 数据存储上下文：解析 data 根目录，集中持有各实体仓储。
/// 以 Singleton 注册，保证全进程共用同一份内存缓存与文件锁。
/// </summary>
public class DataStoreContext
{
    public DataStoreOptions Options { get; }

    /// <summary>data 根目录的绝对路径。</summary>
    public string RootPath { get; }

    /// <summary>玩具图片物理目录的绝对路径。</summary>
    public string UploadPhysicalPath { get; }

    public IJsonRepository<Category> Categories { get; }
    public IJsonRepository<Toy> Toys { get; }
    public IJsonRepository<User> Users { get; }
    public IJsonRepository<Cart> Carts { get; }
    public IJsonRepository<PurchaseOrder> Orders { get; }

    /// <summary>单号计数器文件路径（结构简单，不走泛型仓储）。</summary>
    public string CounterFilePath { get; }

    public DataStoreContext(
        IOptions<DataStoreOptions> options,
        IHostEnvironment env,
        ILoggerFactory loggerFactory)
    {
        Options = options.Value;

        // 相对路径基于 ContentRoot，绝对路径直接使用
        RootPath = Path.IsPathRooted(Options.RootPath)
            ? Options.RootPath
            : Path.Combine(env.ContentRootPath, Options.RootPath);

        Directory.CreateDirectory(RootPath);

        // UploadSubPath 用 / 分隔，转成平台分隔符后拼接
        var uploadSegments = Options.UploadSubPath
            .Split('/', '\\', StringSplitOptions.RemoveEmptyEntries);
        UploadPhysicalPath = Path.Combine(new[] { RootPath }.Concat(uploadSegments).ToArray());
        Directory.CreateDirectory(UploadPhysicalPath);

        CounterFilePath = Path.Combine(RootPath, "counters.json");

        Categories = Create<Category>("categories.json", loggerFactory);
        Toys = Create<Toy>("toys.json", loggerFactory);
        Users = Create<User>("users.json", loggerFactory);
        Carts = Create<Cart>("carts.json", loggerFactory);
        Orders = Create<PurchaseOrder>("orders.json", loggerFactory);
    }

    private IJsonRepository<T> Create<T>(string fileName, ILoggerFactory loggerFactory)
        where T : class, IEntity
    {
        var logger = loggerFactory.CreateLogger($"JsonRepository<{typeof(T).Name}>");
        return new JsonRepository<T>(Path.Combine(RootPath, fileName), logger);
    }
}
