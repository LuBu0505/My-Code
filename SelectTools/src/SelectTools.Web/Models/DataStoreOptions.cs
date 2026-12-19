namespace SelectTools.Web.Models;

/// <summary>
/// data 目录相关配置，绑定 appsettings.json 的 "DataStore" 节。
/// </summary>
public class DataStoreOptions
{
    public const string SectionName = "DataStore";

    /// <summary>数据根目录。相对路径基于 ContentRoot，也支持绝对路径（如 D:\ToyData）。</summary>
    public string RootPath { get; set; } = "data";

    /// <summary>玩具图片子目录（相对 RootPath）。</summary>
    public string UploadSubPath { get; set; } = "uploads/toys";

    /// <summary>上传图片大小上限（MB）。</summary>
    public int MaxImageSizeMB { get; set; } = 5;

    /// <summary>允许的图片扩展名白名单。</summary>
    public string[] AllowedImageExt { get; set; } = { ".jpg", ".jpeg", ".png", ".webp" };
}
