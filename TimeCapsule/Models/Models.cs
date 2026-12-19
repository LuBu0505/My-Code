namespace TimeCapsule.Models;

/// <summary>
/// 媒体文件类型
/// </summary>
public enum MediaType
{
    Photo = 1,
    Video = 2
}

/// <summary>
/// 媒体项（照片或视频）
/// </summary>
public class MediaItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int Year { get; set; }
    public int Month { get; set; }
    public int Day { get; set; } = 1;
    public MediaType Type { get; set; } = MediaType.Photo;
    public string FileName { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public string ContentType { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.Now;
    public DateTime UpdatedAt { get; set; } = DateTime.Now;
}

/// <summary>
/// 应用设置
/// </summary>
public class AppSettings
{
    public string HometownName { get; set; } = "我的家乡";
    public string HometownLocation { get; set; } = "";
    public string Theme { get; set; } = "light";
    public string SortOrder { get; set; } = "asc";
}

/// <summary>
/// 数据存储模型
/// </summary>
public class AppData
{
    public List<MediaItem> MediaItems { get; set; } = new();
    public AppSettings Settings { get; set; } = new();
}

/// <summary>
/// 创建媒体项请求
/// </summary>
public class CreateMediaRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int Year { get; set; }
    public int Month { get; set; } = 1;
    public int Day { get; set; } = 1;
    public MediaType Type { get; set; } = MediaType.Photo;
}

/// <summary>
/// 更新媒体项请求
/// </summary>
public class UpdateMediaRequest
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public int Year { get; set; }
    public int Month { get; set; }
    public int Day { get; set; }
}

/// <summary>
/// 上传响应
/// </summary>
public class UploadResponse
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public MediaItem? MediaItem { get; set; }
}
