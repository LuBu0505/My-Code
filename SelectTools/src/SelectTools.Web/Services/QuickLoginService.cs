using System.Security.Cryptography;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using QRCoder;
using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// 快捷登录（二维码）服务。
/// 二维码中承载的是「经服务器密钥 + 用户专属密钥签名的短期令牌」，而非明文密码。
/// 令牌 = Base64Url(payload) + "." + Base64Url(HMAC)，payload = "登录名|过期Unix秒"。
/// 重发密钥（LoginSecret）会使旧令牌签名失效，等价于撤销已发放的二维码。
/// </summary>
public class QuickLoginService
{
    private readonly DataStoreContext _store;
    private readonly QuickLoginOptions _opts;

    public QuickLoginService(DataStoreContext store, IOptions<QuickLoginOptions> opts)
    {
        _store = store;
        _opts = opts.Value;
    }

    /// <summary>确保用户拥有有效的专属密钥（缺失时自动补生成并落盘）。</summary>
    private void EnsureSecret(User user)
    {
        if (string.IsNullOrEmpty(user.LoginSecret))
        {
            user.LoginSecret = Guid.NewGuid().ToString("N");
            _store.Users.Update(user);
        }
    }

    /// <summary>为用户生成一个快捷登录令牌。</summary>
    public string GenerateToken(User user)
    {
        EnsureSecret(user);

        var expiry = DateTimeOffset.UtcNow.AddDays(_opts.ExpiryDays).ToUnixTimeSeconds();
        var payload = $"{user.UserName}|{expiry}";
        var sig = Sign(payload, user.LoginSecret);

        return $"{Base64Url(payload)}.{sig}";
    }

    /// <summary>校验快捷登录令牌，成功返回对应用户（已校验启用状态）。</summary>
    public bool TryValidateToken(string? token, out User? user)
    {
        user = null;
        if (string.IsNullOrWhiteSpace(token)) return false;

        var parts = token.Split('.');
        if (parts.Length != 2) return false;

        var payload = TryFromBase64Url(parts[0]);
        var providedSig = parts[1];
        if (payload == null || providedSig.Length == 0) return false;

        var sep = payload.IndexOf('|');
        if (sep < 0) return false;

        var userName = payload[..sep];
        var expiryStr = payload[(sep + 1)..];
        if (!long.TryParse(expiryStr, out var expiryUnix)) return false;

        // 过期校验
        if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > expiryUnix) return false;

        // 查找用户（忽略大小写），并用其当前密钥重新签名比对
        var target = _store.Users
            .Find(u => string.Equals(u.UserName, userName, StringComparison.OrdinalIgnoreCase))
            .FirstOrDefault();
        if (target == null || !target.IsActive) return false;

        var expectedSig = Sign(payload, target.LoginSecret);

        // 签名均为 Base64Url 字符串，直接对其字节做定长时间比较，避免标准 Base64 解码失败
        var a = System.Text.Encoding.UTF8.GetBytes(providedSig);
        var b = System.Text.Encoding.UTF8.GetBytes(expectedSig);
        if (a.Length != b.Length ||
            !CryptographicOperations.FixedTimeEquals(a, b))
        {
            return false;
        }

        user = target;
        return true;
    }

    /// <summary>构造扫码后跳转的完整登录 URL。</summary>
    public string BuildLoginUrl(User user, HttpRequest request)
    {
        var token = GenerateToken(user);
        var scheme = request.Scheme;        // 生产建议强制 https
        var host = request.Host.Value ?? "localhost";
        return $"{scheme}://{host}/Account/QuickLogin?t={Uri.EscapeDataString(token)}";
    }

    /// <summary>根据登录 URL 生成 PNG 二维码字节流（纯托管实现，无 System.Drawing 依赖）。</summary>
    public byte[] GenerateQrPng(string url)
    {
        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(url, QRCodeGenerator.ECCLevel.M);
        var png = new PngByteQRCode(data);
        return png.GetGraphic(_opts.QrPixelSize);
    }

    /// <summary>重新生成用户专属密钥，使所有已发放的二维码失效（撤销）。</summary>
    public void RotateSecret(User user)
    {
        user.LoginSecret = Guid.NewGuid().ToString("N");
        _store.Users.Update(user);
    }

    // ---------------- 内部工具 ----------------

    private string Sign(string payload, string userSecret)
    {
        var key = System.Text.Encoding.UTF8.GetBytes(_opts.Secret + "|" + userSecret);
        var msg = System.Text.Encoding.UTF8.GetBytes(payload);
        var hash = HMACSHA256.HashData(key, msg);
        return Base64Url(Convert.ToBase64String(hash));
    }

    private static string Base64Url(string text) =>
        Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(text))
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');

    private static string? TryFromBase64Url(string text)
    {
        try
        {
            var padded = text.Replace('-', '+').Replace('_', '/');
            while (padded.Length % 4 != 0) padded += "=";
            var bytes = Convert.FromBase64String(padded);
            return System.Text.Encoding.UTF8.GetString(bytes);
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
