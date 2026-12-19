using TimeCapsule.Models;

namespace TimeCapsule.Services;

/// <summary>
/// 文件存储服务 - 处理照片和视频的存储
/// </summary>
public class FileStorageService
{
    private readonly string _photosDirectory;
    private readonly string _videosDirectory;

    private static readonly Dictionary<string, MediaType> SupportedPhotoTypes = new()
    {
        { ".jpg", MediaType.Photo },
        { ".jpeg", MediaType.Photo },
        { ".png", MediaType.Photo },
        { ".gif", MediaType.Photo },
        { ".webp", MediaType.Photo },
        { ".bmp", MediaType.Photo },
        { ".heic", MediaType.Photo },
        { ".heif", MediaType.Photo }
    };

    private static readonly Dictionary<string, MediaType> SupportedVideoTypes = new()
    {
        { ".mp4", MediaType.Video },
        { ".webm", MediaType.Video },
        { ".mov", MediaType.Video },
        { ".avi", MediaType.Video },
        { ".mkv", MediaType.Video },
        { ".wmv", MediaType.Video }
    };

    public FileStorageService()
    {
        var baseDir = Directory.GetCurrentDirectory();
        _photosDirectory = Path.Combine(baseDir, "uploads", "photos");
        _videosDirectory = Path.Combine(baseDir, "uploads", "videos");
    }

    public void EnsureDirectoriesExist()
    {
        if (!Directory.Exists(_photosDirectory))
        {
            Directory.CreateDirectory(_photosDirectory);
            Console.WriteLine($"✅ 创建照片目录: {_photosDirectory}");
        }

        if (!Directory.Exists(_videosDirectory))
        {
            Directory.CreateDirectory(_videosDirectory);
            Console.WriteLine($"✅ 创建视频目录: {_videosDirectory}");
        }
    }

    public string GetStorageDirectory(MediaType type)
    {
        return type == MediaType.Photo ? _photosDirectory : _videosDirectory;
    }

    public (bool Success, string FileName, string Message) SaveFile(
        IFormFile file, 
        MediaType type)
    {
        try
        {
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            var supportedTypes = type == MediaType.Photo 
                ? SupportedPhotoTypes 
                : SupportedVideoTypes;

            if (!supportedTypes.ContainsKey(extension))
            {
                var allowedExts = string.Join(", ", supportedTypes.Keys);
                return (false, string.Empty, $"不支持的文件格式。支持: {allowedExts}");
            }

            // 生成唯一文件名
            var fileName = $"{Guid.NewGuid()}{extension}";
            var directory = GetStorageDirectory(type);
            var filePath = Path.Combine(directory, fileName);

            // 保存文件
            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                file.CopyTo(stream);
            }

            return (true, fileName, "文件保存成功");
        }
        catch (Exception ex)
        {
            return (false, string.Empty, $"保存文件失败: {ex.Message}");
        }
    }

    public bool DeleteFile(string fileName, MediaType type)
    {
        try
        {
            var directory = GetStorageDirectory(type);
            var filePath = Path.Combine(directory, fileName);

            if (File.Exists(filePath))
            {
                File.Delete(filePath);
                return true;
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    public string GetFileUrl(string fileName, MediaType type)
    {
        var endpoint = type == MediaType.Photo 
            ? $"/api/media/photo/{fileName}" 
            : $"/api/media/video/{fileName}";
        return endpoint;
    }

    public string GetFullPath(string fileName, MediaType type)
    {
        var directory = GetStorageDirectory(type);
        return Path.Combine(directory, fileName);
    }

    public static MediaType? DetectMediaType(string fileName)
    {
        var extension = Path.GetExtension(fileName).ToLowerInvariant();

        if (SupportedPhotoTypes.TryGetValue(extension, out var photoType))
            return photoType;

        if (SupportedVideoTypes.TryGetValue(extension, out var videoType))
            return videoType;

        return null;
    }

    public static bool IsValidMediaFile(IFormFile file)
    {
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        return SupportedPhotoTypes.ContainsKey(extension) || 
               SupportedVideoTypes.ContainsKey(extension);
    }

    public static MediaType GetMediaTypeFromFile(IFormFile file)
    {
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        
        if (SupportedPhotoTypes.ContainsKey(extension))
            return MediaType.Photo;
            
        if (SupportedVideoTypes.ContainsKey(extension))
            return MediaType.Video;

        return MediaType.Photo; // 默认当作照片
    }

    public (long TotalPhotos, long TotalVideos, long TotalSize) GetStorageStats()
    {
        long photoCount = 0, videoCount = 0, totalSize = 0;

        if (Directory.Exists(_photosDirectory))
        {
            var photos = Directory.GetFiles(_photosDirectory);
            photoCount = photos.Length;
            foreach (var photo in photos)
            {
                totalSize += new FileInfo(photo).Length;
            }
        }

        if (Directory.Exists(_videosDirectory))
        {
            var videos = Directory.GetFiles(_videosDirectory);
            videoCount = videos.Length;
            foreach (var video in videos)
            {
                totalSize += new FileInfo(video).Length;
            }
        }

        return (photoCount, videoCount, totalSize);
    }
}
