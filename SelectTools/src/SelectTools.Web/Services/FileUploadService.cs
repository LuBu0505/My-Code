namespace SelectTools.Web.Services;

/// <summary>
/// 玩具图片上传服务。
/// 安全策略：扩展名白名单 + 大小限制 + 文件头魔数校验 + 文件名重写为 Guid，
/// 彻底杜绝路径穿越与伪装成图片的可执行文件。
/// </summary>
public class FileUploadService
{
    private readonly DataStoreContext _store;
    private readonly ILogger<FileUploadService> _logger;

    public FileUploadService(DataStoreContext store, ILogger<FileUploadService> logger)
    {
        _store = store;
        _logger = logger;
    }

    public int MaxSizeBytes => _store.Options.MaxImageSizeMB * 1024 * 1024;

    public string AllowedExtDisplay => string.Join("、", _store.Options.AllowedImageExt);

    /// <summary>
    /// 保存上传图片，返回可直接用于 img src 的相对路径（如 /uploads/toys/xxx.png）。
    /// </summary>
    public (bool Success, string? Error, string? RelativePath) Save(IFormFile? file)
    {
        if (file == null || file.Length == 0)
        {
            return (true, null, null); // 没传图片属于正常情况
        }

        if (file.Length > MaxSizeBytes)
        {
            return (false, $"图片大小不能超过 {_store.Options.MaxImageSizeMB} MB", null);
        }

        // 只取扩展名，丢弃客户端传来的任何目录信息
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (string.IsNullOrEmpty(ext) ||
            !_store.Options.AllowedImageExt.Contains(ext, StringComparer.OrdinalIgnoreCase))
        {
            return (false, $"仅支持 {AllowedExtDisplay} 格式的图片", null);
        }

        if (!IsRealImage(file, ext))
        {
            return (false, "文件内容不是有效的图片，请重新选择", null);
        }

        try
        {
            var fileName = $"{Guid.NewGuid():N}{ext}";
            var physicalPath = Path.Combine(_store.UploadPhysicalPath, fileName);

            using (var stream = new FileStream(physicalPath, FileMode.Create))
            {
                file.CopyTo(stream);
            }

            var relative = "/" + _store.Options.UploadSubPath.Trim('/') + "/" + fileName;
            return (true, null, relative);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "保存上传图片失败");
            return (false, "图片保存失败，请检查磁盘空间或目录权限", null);
        }
    }

    /// <summary>删除旧图片的物理文件。找不到文件不算错误。</summary>
    public void Delete(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath)) return;

        try
        {
            var fileName = Path.GetFileName(relativePath);
            if (string.IsNullOrEmpty(fileName)) return;

            var physicalPath = Path.Combine(_store.UploadPhysicalPath, fileName);

            // 二次确认最终路径确实落在上传目录内，防御路径穿越
            var fullUploadDir = Path.GetFullPath(_store.UploadPhysicalPath);
            var fullTarget = Path.GetFullPath(physicalPath);
            if (!fullTarget.StartsWith(fullUploadDir, StringComparison.OrdinalIgnoreCase)) return;

            if (File.Exists(fullTarget))
            {
                File.Delete(fullTarget);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "删除图片文件失败：{Path}", relativePath);
        }
    }

    /// <summary>通过文件头魔数判断是否为真实图片。</summary>
    private static bool IsRealImage(IFormFile file, string ext)
    {
        try
        {
            using var stream = file.OpenReadStream();
            Span<byte> header = stackalloc byte[12];
            var read = stream.Read(header);
            if (read < 4) return false;

            // JPEG: FF D8 FF
            if (header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF) return true;

            // PNG: 89 50 4E 47 0D 0A 1A 0A
            if (read >= 8 && header[0] == 0x89 && header[1] == 0x50 &&
                header[2] == 0x4E && header[3] == 0x47) return true;

            // WEBP: "RIFF" .... "WEBP"
            if (read >= 12 &&
                header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
                header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
                return true;

            return false;
        }
        catch
        {
            return false;
        }
    }
}
