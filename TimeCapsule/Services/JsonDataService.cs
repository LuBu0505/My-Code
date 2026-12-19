using System.Text.Json;
using TimeCapsule.Models;

namespace TimeCapsule.Services;

/// <summary>
/// JSON 文件数据存储服务
/// </summary>
public class JsonDataService
{
    private readonly string _dataDirectory;
    private readonly string _dataFilePath;
    private readonly object _lockObject = new();
    private AppData _cachedData;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public JsonDataService()
    {
        _dataDirectory = Path.Combine(Directory.GetCurrentDirectory(), "data");
        _dataFilePath = Path.Combine(_dataDirectory, "appdata.json");
        
        EnsureDataDirectory();
        _cachedData = LoadData();
    }

    private void EnsureDataDirectory()
    {
        if (!Directory.Exists(_dataDirectory))
        {
            Directory.CreateDirectory(_dataDirectory);
            Console.WriteLine($"✅ 创建数据目录: {_dataDirectory}");
        }
    }

    private AppData LoadData()
    {
        try
        {
            if (File.Exists(_dataFilePath))
            {
                var json = File.ReadAllText(_dataFilePath);
                var data = JsonSerializer.Deserialize<AppData>(json, JsonOptions);
                if (data != null)
                {
                    Console.WriteLine($"📂 已加载 {data.MediaItems.Count} 个媒体项");
                    return data;
                }
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"⚠️ 加载数据失败: {ex.Message}");
        }

        // 返回默认数据
        var defaultData = CreateDefaultData();
        SaveData(defaultData);
        return defaultData;
    }

    private AppData CreateDefaultData()
    {
        return new AppData
        {
            Settings = new AppSettings
            {
                HometownName = "山东省济南市",
                HometownLocation = "山东省济南市",
                Theme = "light",
                SortOrder = "asc"
            },
            MediaItems = new List<MediaItem>()
        };
    }

    private void SaveData(AppData data)
    {
        lock (_lockObject)
        {
            try
            {
                var json = JsonSerializer.Serialize(data, JsonOptions);
                File.WriteAllText(_dataFilePath, json);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"⚠️ 保存数据失败: {ex.Message}");
            }
        }
    }

    // ==================== 媒体项操作 ====================

    public List<MediaItem> GetAllMediaItems()
    {
        return _cachedData.MediaItems.ToList();
    }

    public List<MediaItem> GetMediaItemsByYear(int year)
    {
        return _cachedData.MediaItems
            .Where(m => m.Year == year)
            .OrderBy(m => m.Month)
            .ThenBy(m => m.Day)
            .ToList();
    }

    public List<MediaItem> GetMediaItemsByType(MediaType type)
    {
        return _cachedData.MediaItems
            .Where(m => m.Type == type)
            .OrderBy(m => m.Year)
            .ThenBy(m => m.Month)
            .ToList();
    }

    public MediaItem? GetMediaItem(string id)
    {
        return _cachedData.MediaItems.FirstOrDefault(m => m.Id == id);
    }

    public List<int> GetAvailableYears()
    {
        return _cachedData.MediaItems
            .Select(m => m.Year)
            .Distinct()
            .OrderBy(y => y)
            .ToList();
    }

    public MediaItem AddMediaItem(MediaItem item)
    {
        lock (_lockObject)
        {
            item.Id = Guid.NewGuid().ToString();
            item.CreatedAt = DateTime.Now;
            item.UpdatedAt = DateTime.Now;
            _cachedData.MediaItems.Add(item);
            SaveData(_cachedData);
        }
        return item;
    }

    public MediaItem? UpdateMediaItem(string id, UpdateMediaRequest request)
    {
        lock (_lockObject)
        {
            var item = _cachedData.MediaItems.FirstOrDefault(m => m.Id == id);
            if (item == null) return null;

            if (!string.IsNullOrEmpty(request.Title))
                item.Title = request.Title;
            if (!string.IsNullOrEmpty(request.Description))
                item.Description = request.Description;
            if (!string.IsNullOrEmpty(request.Location))
                item.Location = request.Location;
            if (request.Year > 0)
                item.Year = request.Year;
            if (request.Month > 0)
                item.Month = request.Month;
            if (request.Day > 0)
                item.Day = request.Day;

            item.UpdatedAt = DateTime.Now;
            SaveData(_cachedData);
            return item;
        }
    }

    public bool DeleteMediaItem(string id)
    {
        lock (_lockObject)
        {
            var item = _cachedData.MediaItems.FirstOrDefault(m => m.Id == id);
            if (item == null) return false;

            _cachedData.MediaItems.Remove(item);
            SaveData(_cachedData);
            return true;
        }
    }

    // ==================== 设置操作 ====================

    public AppSettings GetSettings()
    {
        return _cachedData.Settings;
    }

    public AppSettings UpdateSettings(AppSettings settings)
    {
        lock (_lockObject)
        {
            _cachedData.Settings = settings;
            SaveData(_cachedData);
        }
        return _cachedData.Settings;
    }
}
