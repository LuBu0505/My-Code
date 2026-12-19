using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc.Razor;
using Microsoft.Extensions.FileProviders;
using SelectTools.Web.Models;
using SelectTools.Web.Services;

var builder = WebApplication.CreateBuilder(args);

// ---------------- 配置 ----------------
builder.Services.Configure<DataStoreOptions>(
    builder.Configuration.GetSection(DataStoreOptions.SectionName));
builder.Services.Configure<QuickLoginOptions>(
    builder.Configuration.GetSection(QuickLoginOptions.SectionName));

// ---------------- 服务注册 ----------------
// DataStoreContext 与仓储持有内存缓存和文件锁，必须 Singleton
builder.Services.AddSingleton<DataStoreContext>();
builder.Services.AddSingleton<AuthService>();
builder.Services.AddSingleton<CartService>();
builder.Services.AddSingleton<OrderService>();
builder.Services.AddSingleton<FileUploadService>();
builder.Services.AddSingleton<SeedDataService>();
builder.Services.AddSingleton<QuickLoginService>();

builder.Services.AddControllersWithViews();
builder.Services.AddHttpContextAccessor();

// ---------------- Cookie 认证 ----------------
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/Account/Login";
        options.LogoutPath = "/Account/Logout";
        options.AccessDeniedPath = "/Account/Denied";
        options.ExpireTimeSpan = TimeSpan.FromDays(7);
        options.SlidingExpiration = true;
        options.Cookie.Name = "SelectTools.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOnly", policy => policy.RequireRole(UserRoles.Admin));
});

var app = builder.Build();

// ---------------- 首启种子数据 ----------------
using (var scope = app.Services.CreateScope())
{
    var seeder = scope.ServiceProvider.GetRequiredService<SeedDataService>();
    seeder.EnsureSeeded();
}

// ---------------- 中间件管线 ----------------
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    app.UseHsts();
}
else
{
    app.UseDeveloperExceptionPage();
}

// 404 等状态码转到友好页
app.UseStatusCodePagesWithReExecute("/Home/StatusCode", "?code={0}");

app.UseHttpsRedirection();
app.UseStaticFiles();

// 把 data/uploads 映射为可通过 /uploads/... 访问的静态目录
var store = app.Services.GetRequiredService<DataStoreContext>();
var uploadsRoot = Path.Combine(store.RootPath, "uploads");
Directory.CreateDirectory(uploadsRoot);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploadsRoot),
    RequestPath = "/uploads"
});

app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
