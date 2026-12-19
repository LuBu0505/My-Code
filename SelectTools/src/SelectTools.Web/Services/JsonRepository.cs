using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// JSON 文件仓储实现。
/// 设计要点：
/// 1. 首次访问时把整份文件读进内存缓存，后续读走内存，避免频繁 IO；
/// 2. 所有读写用 <see cref="ReaderWriterLockSlim"/> 保护，支持并发读、互斥写；
/// 3. 写盘采用「先写 .tmp → File.Move 覆盖」的原子替换，防止进程中断留下半截文件。
/// </summary>
public class JsonRepository<T> : IJsonRepository<T> where T : class, IEntity
{
    private readonly string _filePath;
    private readonly ILogger _logger;
    private readonly ReaderWriterLockSlim _lock = new(LockRecursionPolicy.SupportsRecursion);
    private List<T>? _cache;

    internal static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        // 中文与常见符号不转成 \uXXXX，保证 JSON 文件人工可读可改
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        PropertyNamingPolicy = null,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true
    };

    public JsonRepository(string filePath, ILogger logger)
    {
        _filePath = filePath;
        _logger = logger;

        var dir = Path.GetDirectoryName(_filePath);
        if (!string.IsNullOrEmpty(dir))
        {
            Directory.CreateDirectory(dir);
        }
    }

    // ---------------- 读 ----------------

    public IReadOnlyList<T> GetAll()
    {
        _lock.EnterReadLock();
        try
        {
            return EnsureLoaded().ToList();
        }
        finally
        {
            _lock.ExitReadLock();
        }
    }

    public T? GetById(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;

        _lock.EnterReadLock();
        try
        {
            return EnsureLoaded().FirstOrDefault(x => x.Id == id);
        }
        finally
        {
            _lock.ExitReadLock();
        }
    }

    public IReadOnlyList<T> Find(Func<T, bool> predicate)
    {
        _lock.EnterReadLock();
        try
        {
            return EnsureLoaded().Where(predicate).ToList();
        }
        finally
        {
            _lock.ExitReadLock();
        }
    }

    // ---------------- 写 ----------------

    public T Add(T entity)
    {
        if (string.IsNullOrWhiteSpace(entity.Id))
        {
            entity.Id = Guid.NewGuid().ToString("N");
        }

        _lock.EnterWriteLock();
        try
        {
            var list = EnsureLoaded();
            list.Add(entity);
            Persist(list);
            return entity;
        }
        finally
        {
            _lock.ExitWriteLock();
        }
    }

    public bool Update(T entity)
    {
        _lock.EnterWriteLock();
        try
        {
            var list = EnsureLoaded();
            var index = list.FindIndex(x => x.Id == entity.Id);
            if (index < 0) return false;

            list[index] = entity;
            Persist(list);
            return true;
        }
        finally
        {
            _lock.ExitWriteLock();
        }
    }

    public bool Delete(string id)
    {
        _lock.EnterWriteLock();
        try
        {
            var list = EnsureLoaded();
            var removed = list.RemoveAll(x => x.Id == id);
            if (removed == 0) return false;

            Persist(list);
            return true;
        }
        finally
        {
            _lock.ExitWriteLock();
        }
    }

    public void SaveAll(IEnumerable<T> entities)
    {
        _lock.EnterWriteLock();
        try
        {
            var list = entities.ToList();
            _cache = list;
            Persist(list);
        }
        finally
        {
            _lock.ExitWriteLock();
        }
    }

    public TResult Mutate<TResult>(Func<List<T>, TResult> action)
    {
        _lock.EnterWriteLock();
        try
        {
            var list = EnsureLoaded();
            var result = action(list);
            Persist(list);
            return result;
        }
        finally
        {
            _lock.ExitWriteLock();
        }
    }

    // ---------------- 内部 ----------------

    /// <summary>懒加载文件到缓存。调用方需自行持有读锁或写锁。</summary>
    private List<T> EnsureLoaded()
    {
        if (_cache != null) return _cache;

        if (!File.Exists(_filePath))
        {
            _cache = new List<T>();
            return _cache;
        }

        try
        {
            var json = File.ReadAllText(_filePath);
            _cache = string.IsNullOrWhiteSpace(json)
                ? new List<T>()
                : JsonSerializer.Deserialize<List<T>>(json, JsonOptions) ?? new List<T>();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "读取数据文件失败：{File}，已回退为空集合并备份原文件", _filePath);
            BackupCorruptedFile();
            _cache = new List<T>();
        }

        return _cache;
    }

    /// <summary>原子写盘：先写临时文件，再整体替换目标文件。
    /// 部分环境（实时杀毒、沙箱文件系统）在覆盖目标文件时会瞬时锁住，
    /// 因此这里对替换动作做有限次重试，并在重试仍失败时回退到 File.Copy 覆盖。</summary>
    private void Persist(List<T> list)
    {
        var tmpPath = _filePath + ".tmp";
        try
        {
            var json = JsonSerializer.Serialize(list, JsonOptions);
            File.WriteAllText(tmpPath, json);

            const int maxAttempts = 6;
            var moved = false;
            for (var attempt = 1; attempt <= maxAttempts; attempt++)
            {
                try
                {
                    File.Move(tmpPath, _filePath, overwrite: true);
                    moved = true;
                    break;
                }
                catch (Exception ex) when (attempt < maxAttempts)
                {
                    _logger.LogWarning(ex, "原子写盘重试 {Attempt}/{Max}：{File}", attempt, maxAttempts, _filePath);
                    Thread.Sleep(30 * attempt);
                }
            }

            if (!moved)
            {
                // 重试仍失败：最后回退到非原子覆盖，尽量保住数据
                File.Copy(tmpPath, _filePath, overwrite: true);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "写入数据文件失败：{File}", _filePath);
            throw new DataStoreException($"数据保存失败（{Path.GetFileName(_filePath)}），请检查目录权限或磁盘空间。", ex);
        }
        finally
        {
            if (File.Exists(tmpPath))
            {
                try { File.Delete(tmpPath); } catch { /* 清理失败不影响主流程 */ }
            }
        }
    }

    /// <summary>文件损坏时改名留档，便于事后排查，同时让系统能继续启动。</summary>
    private void BackupCorruptedFile()
    {
        try
        {
            var bak = $"{_filePath}.corrupted-{DateTime.Now:yyyyMMddHHmmss}.bak";
            File.Move(_filePath, bak, overwrite: true);
            _logger.LogWarning("已将损坏的数据文件备份为 {Backup}", bak);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "备份损坏文件失败：{File}", _filePath);
        }
    }
}

/// <summary>数据存储异常，用于向上层传递可读的错误提示。</summary>
public class DataStoreException : Exception
{
    public DataStoreException(string message, Exception? inner = null) : base(message, inner) { }
}
