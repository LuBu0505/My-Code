using Microsoft.AspNetCore.Mvc;
using TimeCapsule.Models;
using TimeCapsule.Services;

namespace TimeCapsule.Controllers;

[ApiController]
[Route("api/media")]
public class MediaController : ControllerBase
{
    private readonly JsonDataService _dataService;
    private readonly FileStorageService _fileService;

    public MediaController(JsonDataService dataService, FileStorageService fileService)
    {
        _dataService = dataService;
        _fileService = fileService;
    }

    // ─── 工具方法：为副本附加 URL，不污染原始缓存 ───────────────────
    private MediaItem WithUrl(MediaItem item)
    {
        // 浅拷贝，只修改 FileName，不修改缓存里的对象
        return new MediaItem
        {
            Id = item.Id,
            Title = item.Title,
            Description = item.Description,
            Location = item.Location,
            Year = item.Year,
            Month = item.Month,
            Day = item.Day,
            Type = item.Type,
            FileName = item.FileName,   // 前端会拼接 /api/media/photo/ 前缀
            OriginalFileName = item.OriginalFileName,
            FileSize = item.FileSize,
            ContentType = item.ContentType,
            CreatedAt = item.CreatedAt,
            UpdatedAt = item.UpdatedAt
        };
    }

    // ─── GET /api/media ─────────────────────────────────────────────
    /// <summary>获取所有媒体项（按时间升序）</summary>
    [HttpGet]
    public ActionResult<List<MediaItem>> GetAllMediaItems()
    {
        var items = _dataService.GetAllMediaItems()
            .OrderBy(m => m.Year)
            .ThenBy(m => m.Month)
            .ThenBy(m => m.Day)
            .Select(WithUrl)
            .ToList();

        return Ok(items);
    }

    // ─── GET /api/media/years ────────────────────────────────────────
    /// <summary>获取所有有照片的年份列表</summary>
    [HttpGet("years")]
    public ActionResult<List<int>> GetAvailableYears()
    {
        return Ok(_dataService.GetAvailableYears());
    }

    // ─── GET /api/media/year/{year} ──────────────────────────────────
    /// <summary>按年份获取媒体项</summary>
    [HttpGet("year/{year:int}")]
    public ActionResult<List<MediaItem>> GetMediaItemsByYear(int year)
    {
        var items = _dataService.GetMediaItemsByYear(year)
            .Select(WithUrl)
            .ToList();

        return Ok(items);
    }

    // ─── GET /api/media/type/{type} ──────────────────────────────────
    /// <summary>按类型获取媒体项 (1=Photo, 2=Video)</summary>
    [HttpGet("type/{type}")]
    public ActionResult<List<MediaItem>> GetMediaItemsByType(MediaType type)
    {
        var items = _dataService.GetMediaItemsByType(type)
            .Select(WithUrl)
            .ToList();

        return Ok(items);
    }

    // ─── GET /api/media/photo/{fileName} ──────────────────────────────
    /// <summary>获取照片文件</summary>
    [HttpGet("photo/{fileName}")]
    public IActionResult GetPhoto(string fileName)
    {
        var filePath = _fileService.GetFullPath(fileName, MediaType.Photo);
        
        if (!System.IO.File.Exists(filePath))
            return NotFound(new { message = "文件不存在" });

        var contentType = GetContentType(fileName);
        return PhysicalFile(Path.GetFullPath(filePath), contentType);
    }

    // ─── GET /api/media/video/{fileName} ─────────────────────────────
    /// <summary>获取视频文件</summary>
    [HttpGet("video/{fileName}")]
    public IActionResult GetVideo(string fileName)
    {
        var filePath = _fileService.GetFullPath(fileName, MediaType.Video);
        
        if (!System.IO.File.Exists(filePath))
            return NotFound(new { message = "文件不存在" });

        var contentType = GetContentType(fileName);
        return PhysicalFile(Path.GetFullPath(filePath), contentType);
    }

    // ─── GET /api/media/stats ─────────────────────────────────────────
    /// <summary>获取存储统计</summary>
    [HttpGet("stats")]
    public ActionResult GetStorageStats()
    {
        var (totalPhotos, totalVideos, totalSize) = _fileService.GetStorageStats();
        return Ok(new { photos = totalPhotos, videos = totalVideos, totalSize, formattedSize = FormatFileSize(totalSize) });
    }

    // ─── GET /api/media/{id} ─────────────────────────────────────────
    /// <summary>获取单个媒体项</summary>
    [HttpGet("{id}")]
    public ActionResult<MediaItem> GetMediaItem(string id)
    {
        var item = _dataService.GetMediaItem(id);
        if (item is null)
            return NotFound(new { message = "媒体项不存在" });

        return Ok(WithUrl(item));
    }

    // ─── POST /api/media/upload ──────────────────────────────────────
    /// <summary>上传单个媒体文件</summary>
    [HttpPost("upload")]
    [RequestSizeLimit(200 * 1024 * 1024)]
    public ActionResult<UploadResponse> UploadMedia(
        [FromForm] IFormFile file,
        [FromForm] string? title,
        [FromForm] int? year,
        [FromForm] int? month,
        [FromForm] int? day,
        [FromForm] string? description,
        [FromForm] string? location)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new UploadResponse { Success = false, Message = "请选择要上传的文件" });

        if (!FileStorageService.IsValidMediaFile(file))
            return BadRequest(new UploadResponse { Success = false, Message = "不支持的文件格式" });

        var mediaType = FileStorageService.GetMediaTypeFromFile(file);
        var (success, fileName, message) = _fileService.SaveFile(file, mediaType);

        if (!success)
            return BadRequest(new UploadResponse { Success = false, Message = message });

        var item = new MediaItem
        {
            Title        = title ?? Path.GetFileNameWithoutExtension(file.FileName),
            Description  = description ?? string.Empty,
            Location     = location ?? string.Empty,
            Year         = year  ?? DateTime.Now.Year,
            Month        = month ?? DateTime.Now.Month,
            Day          = day   ?? DateTime.Now.Day,
            Type         = mediaType,
            FileName     = fileName,
            OriginalFileName = file.FileName,
            FileSize     = file.Length,
            ContentType  = file.ContentType
        };

        var saved = _dataService.AddMediaItem(item);
        Console.WriteLine($"📤 上传成功: {saved.Title} ({saved.Year}/{saved.Month:D2})");

        return Ok(new UploadResponse
        {
            Success   = true,
            Message   = "上传成功",
            MediaItem = WithUrl(saved)
        });
    }

    // ─── POST /api/media/upload/batch ───────────────────────────────
    /// <summary>批量上传（同一年月）</summary>
    [HttpPost("upload/batch")]
    [RequestSizeLimit(500 * 1024 * 1024)]
    public ActionResult<List<UploadResponse>> BatchUpload(
        [FromForm] List<IFormFile> files,
        [FromForm] int? year,
        [FromForm] int? month)
    {
        var results = new List<UploadResponse>();

        foreach (var file in files)
        {
            if (!FileStorageService.IsValidMediaFile(file))
            {
                results.Add(new UploadResponse { Success = false, Message = $"{file.FileName}: 不支持的格式" });
                continue;
            }

            var mediaType = FileStorageService.GetMediaTypeFromFile(file);
            var (success, fileName, message) = _fileService.SaveFile(file, mediaType);

            if (!success)
            {
                results.Add(new UploadResponse { Success = false, Message = message });
                continue;
            }

            var item = new MediaItem
            {
                Title    = Path.GetFileNameWithoutExtension(file.FileName),
                Year     = year  ?? DateTime.Now.Year,
                Month    = month ?? DateTime.Now.Month,
                Type     = mediaType,
                FileName = fileName,
                OriginalFileName = file.FileName,
                FileSize = file.Length,
                ContentType = file.ContentType
            };

            var saved = _dataService.AddMediaItem(item);
            results.Add(new UploadResponse
            {
                Success   = true,
                Message   = "上传成功",
                MediaItem = WithUrl(saved)
            });
        }

        Console.WriteLine($"📤 批量上传: {results.Count(r => r.Success)}/{files.Count} 成功");
        return Ok(results);
    }

    // ─── PUT /api/media/{id} ─────────────────────────────────────────
    /// <summary>更新媒体项元数据</summary>
    [HttpPut("{id}")]
    public ActionResult<MediaItem> UpdateMediaItem(string id, [FromBody] UpdateMediaRequest request)
    {
        var item = _dataService.UpdateMediaItem(id, request);
        if (item is null)
            return NotFound(new { message = "媒体项不存在" });

        return Ok(WithUrl(item));
    }

    // ─── DELETE /api/media/{id} ──────────────────────────────────────
    private static string GetContentType(string fileName)
    {
        var ext = Path.GetExtension(fileName).ToLowerInvariant();
        return ext switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".gif" => "image/gif",
            ".webp" => "image/webp",
            ".bmp" => "image/bmp",
            ".mp4" => "video/mp4",
            ".webm" => "video/webm",
            ".mov" => "video/quicktime",
            ".avi" => "video/x-msvideo",
            ".mkv" => "video/x-matroska",
            _ => "application/octet-stream"
        };
    }

    private static string FormatFileSize(long bytes)
    {
        string[] sizes = { "B", "KB", "MB", "GB" };
        double len = bytes;
        int order = 0;
        while (len >= 1024 && order < sizes.Length - 1) { order++; len /= 1024; }
        return $"{len:0.##} {sizes[order]}";
    }

    /// <summary>删除媒体项（同时删除文件）</summary>
    [HttpDelete("{id}")]
    public ActionResult DeleteMediaItem(string id)
    {
        var item = _dataService.GetMediaItem(id);
        if (item is null)
            return NotFound(new { message = "媒体项不存在" });

        _fileService.DeleteFile(item.FileName, item.Type);
        _dataService.DeleteMediaItem(id);

        Console.WriteLine($"🗑️  删除: {item.Title}");
        return Ok(new { message = "删除成功" });
    }
}
