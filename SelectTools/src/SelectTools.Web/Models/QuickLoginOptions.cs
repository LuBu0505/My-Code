namespace SelectTools.Web.Models;

/// <summary>
/// 快捷登录（二维码）相关配置，绑定 appsettings.json 的 "QuickLogin" 节。
/// 二维码中承载的是「经服务器密钥 + 用户专属密钥签名的短期令牌」，而非明文密码。
/// </summary>
public class QuickLoginOptions
{
    public const string SectionName = "QuickLogin";

    /// <summary>
    /// 服务器级签名密钥。所有用户令牌的 HMAC 都以此为基础，
    /// 配合各用户的 LoginSecret 形成「用户级」签名，从而支持单独撤销。
    /// 生产环境应通过环境变量或密钥管理覆盖此默认值。
    /// </summary>
    public string Secret { get; set; } =
        "SelectTools-QuickLogin-Default-Secret-Change-Me-In-Production";

    /// <summary>二维码令牌有效天数，默认 30 天。</summary>
    public int ExpiryDays { get; set; } = 30;

    /// <summary>二维码每个模块的像素大小，默认 8。</summary>
    public int QrPixelSize { get; set; } = 8;
}
