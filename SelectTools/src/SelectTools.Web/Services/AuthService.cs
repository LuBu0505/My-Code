using System.Security.Cryptography;
using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// 认证服务。密码使用 PBKDF2 (HMAC-SHA256, 10 万次迭代) 加盐哈希，
/// users.json 中不保存任何明文密码。
/// </summary>
public class AuthService
{
    private const int SaltSize = 16;
    private const int KeySize = 32;
    private const int Iterations = 100_000;

    private readonly DataStoreContext _store;

    public AuthService(DataStoreContext store) => _store = store;

    /// <summary>生成盐与哈希。</summary>
    public (string Hash, string Salt) HashPassword(string password)
    {
        var saltBytes = RandomNumberGenerator.GetBytes(SaltSize);
        var hashBytes = Rfc2898DeriveBytes.Pbkdf2(
            password, saltBytes, Iterations, HashAlgorithmName.SHA256, KeySize);

        return (Convert.ToBase64String(hashBytes), Convert.ToBase64String(saltBytes));
    }

    /// <summary>校验密码，使用固定时间比较防时序攻击。</summary>
    public bool VerifyPassword(string password, string hash, string salt)
    {
        if (string.IsNullOrEmpty(hash) || string.IsNullOrEmpty(salt)) return false;

        try
        {
            var saltBytes = Convert.FromBase64String(salt);
            var expected = Convert.FromBase64String(hash);
            var actual = Rfc2898DeriveBytes.Pbkdf2(
                password, saltBytes, Iterations, HashAlgorithmName.SHA256, expected.Length);

            return CryptographicOperations.FixedTimeEquals(expected, actual);
        }
        catch (FormatException)
        {
            return false;
        }
    }

    /// <summary>按登录名与密码校验用户，成功返回用户对象。</summary>
    public User? Validate(string userName, string password, out string error)
    {
        error = string.Empty;

        var user = _store.Users.Find(u =>
            string.Equals(u.UserName, userName, StringComparison.OrdinalIgnoreCase))
            .FirstOrDefault();

        if (user == null)
        {
            error = "登录名或密码不正确";
            return null;
        }

        if (!user.IsActive)
        {
            error = "该账号已被停用，请联系管理员";
            return null;
        }

        if (!VerifyPassword(password, user.PasswordHash, user.PasswordSalt))
        {
            error = "登录名或密码不正确";
            return null;
        }

        return user;
    }

    /// <summary>登录名是否已被占用（忽略大小写，可排除指定用户）。</summary>
    public bool IsUserNameTaken(string userName, string? excludeId = null) =>
        _store.Users.Find(u =>
            string.Equals(u.UserName, userName, StringComparison.OrdinalIgnoreCase)
            && u.Id != excludeId).Count > 0;

    /// <summary>为用户设置新密码并落盘。</summary>
    public bool ResetPassword(string userId, string newPassword)
    {
        var user = _store.Users.GetById(userId);
        if (user == null) return false;

        var (hash, salt) = HashPassword(newPassword);
        user.PasswordHash = hash;
        user.PasswordSalt = salt;
        return _store.Users.Update(user);
    }
}
