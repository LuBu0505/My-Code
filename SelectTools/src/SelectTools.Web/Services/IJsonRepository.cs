using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// 基于 JSON 文件的泛型仓储。接口刻意保持与数据库仓储一致，
/// 后续若切换到 EF Core，只需替换实现，上层无感。
/// </summary>
public interface IJsonRepository<T> where T : class, IEntity
{
    /// <summary>返回全部记录的快照副本（调用方修改不会影响缓存）。</summary>
    IReadOnlyList<T> GetAll();

    T? GetById(string id);

    /// <summary>按条件查询。</summary>
    IReadOnlyList<T> Find(Func<T, bool> predicate);

    /// <summary>新增一条并落盘。</summary>
    T Add(T entity);

    /// <summary>整体替换同 Id 记录并落盘，返回是否命中。</summary>
    bool Update(T entity);

    /// <summary>物理删除并落盘，返回是否命中。</summary>
    bool Delete(string id);

    /// <summary>批量覆盖写入（用于排序调整等场景）。</summary>
    void SaveAll(IEnumerable<T> entities);

    /// <summary>在写锁内对集合做原子操作，避免读-改-写竞态。</summary>
    TResult Mutate<TResult>(Func<List<T>, TResult> action);
}
