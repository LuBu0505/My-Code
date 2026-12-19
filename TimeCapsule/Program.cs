using TimeCapsule.Services;

var builder = WebApplication.CreateBuilder(args);

// ========== 服务注册 ==========

// CORS（开发环境允许所有，生产环境可配置 appsettings.json）
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

// 设置上传文件大小限制（默认 200MB）
builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 200 * 1024 * 1024; // 200 MB
});
builder.WebHost.ConfigureKestrel(serverOptions =>
{
    serverOptions.Limits.MaxRequestBodySize = 200 * 1024 * 1024; // 200 MB
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();

// 注册应用服务（Singleton 保证 JSON 文件全局唯一写入）
builder.Services.AddSingleton<JsonDataService>();
builder.Services.AddSingleton<FileStorageService>();

var app = builder.Build();

// ========== 初始化目录 ==========
var fileService = app.Services.GetRequiredService<FileStorageService>();
fileService.EnsureDirectoriesExist();

// ========== 中间件管道 ==========
app.UseCors("AllowAll");

// 提供 wwwroot 下的静态文件（前端页面）
app.UseDefaultFiles();   // 默认访问 index.html
app.UseStaticFiles();

app.MapControllers();

// ========== 启动日志 ==========
var urls = builder.Configuration["ASPNETCORE_URLS"] ?? "http://localhost:5000";
Console.WriteLine("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
Console.WriteLine("🏠  时光相册 已启动");
Console.WriteLine($"🌐  访问地址: {urls}");
Console.WriteLine("📁  照片目录: ./uploads/photos");
Console.WriteLine("🎬  视频目录: ./uploads/videos");
Console.WriteLine("💾  数据文件: ./data/appdata.json");
Console.WriteLine("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

app.Run();
