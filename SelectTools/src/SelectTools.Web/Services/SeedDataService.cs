using SelectTools.Web.Models;

namespace SelectTools.Web.Services;

/// <summary>
/// 种子数据服务：首次启动时若数据文件为空，写入默认分类、示例玩具与默认管理员，
/// 保证系统「打开即有内容」。已有数据时不做任何覆盖。
/// </summary>
public class SeedDataService
{
    public const string DefaultAdminUserName = "admin";
    public const string DefaultAdminPassword = "admin123";

    private readonly DataStoreContext _store;
    private readonly AuthService _auth;
    private readonly ILogger<SeedDataService> _logger;

    public SeedDataService(DataStoreContext store, AuthService auth, ILogger<SeedDataService> logger)
    {
        _store = store;
        _auth = auth;
        _logger = logger;
    }

    public void EnsureSeeded()
    {
        SeedUsers();
        var categories = SeedCategories();
        SeedToys(categories);
    }

    private void SeedUsers()
    {
        if (_store.Users.GetAll().Count > 0) return;

        var (hash, salt) = _auth.HashPassword(DefaultAdminPassword);
        _store.Users.Add(new User
        {
            UserName = DefaultAdminUserName,
            PasswordHash = hash,
            PasswordSalt = salt,
            DisplayName = "系统管理员",
            Department = "行政部",
            Role = UserRoles.Admin,
            IsActive = true,
            LoginSecret = Guid.NewGuid().ToString("N")
        });

        var (bHash, bSalt) = _auth.HashPassword("123456");
        _store.Users.Add(new User
        {
            UserName = "buyer",
            PasswordHash = bHash,
            PasswordSalt = bSalt,
            DisplayName = "张采购",
            Department = "教研中心",
            Phone = "13800138000",
            Role = UserRoles.Buyer,
            IsActive = true,
            LoginSecret = Guid.NewGuid().ToString("N")
        });

        _logger.LogInformation("已生成默认用户：{Admin}/{Pwd}（管理员）、buyer/123456（采购员）",
            DefaultAdminUserName, DefaultAdminPassword);
    }

    private List<Category> SeedCategories()
    {
        var existing = _store.Categories.GetAll();
        if (existing.Count > 0) return existing.ToList();

        var seeds = new List<Category>
        {
            new() { Name = "拼装积木", Sort = 10, ColorKey = "blue",   Description = "锻炼空间想象与动手能力" },
            new() { Name = "逻辑思维", Sort = 20, ColorKey = "purple", Description = "棋类、推理与编程启蒙" },
            new() { Name = "科学探索", Sort = 30, ColorKey = "teal",   Description = "物理化学实验与自然观察" },
            new() { Name = "艺术手工", Sort = 40, ColorKey = "coral",  Description = "绘画、黏土与手工创作" },
            new() { Name = "语言启蒙", Sort = 50, ColorKey = "amber",  Description = "识字、阅读与表达训练" }
        };

        foreach (var c in seeds)
        {
            _store.Categories.Add(c);
        }

        _logger.LogInformation("已生成 {Count} 个默认分类", seeds.Count);
        return seeds;
    }

    private void SeedToys(List<Category> categories)
    {
        if (_store.Toys.GetAll().Count > 0) return;
        if (categories.Count == 0) return;

        string CatId(string name) =>
            categories.FirstOrDefault(c => c.Name == name)?.Id ?? categories[0].Id;

        var seeds = new List<Toy>
        {
            new() { Name = "大颗粒基础积木套装", CategoryId = CatId("拼装积木"), Brand = "BrickJoy", Price = 189.00m, AgeRange = "3-6岁", Description = "120 片大颗粒，圆角安全设计，适合幼儿抓握搭建。" },
            new() { Name = "磁力片百变构建套装", CategoryId = CatId("拼装积木"), Brand = "MagStar",  Price = 259.00m, AgeRange = "4-10岁", Description = "68 片强磁磁力片，可拼平面与立体造型。" },
            new() { Name = "木质榫卯建筑模型",   CategoryId = CatId("拼装积木"), Brand = "榫和",     Price = 328.00m, AgeRange = "8岁以上", Description = "传统榫卯结构，无需胶水，感受东方营造智慧。" },

            new() { Name = "儿童国际象棋入门套装", CategoryId = CatId("逻辑思维"), Brand = "ChessKid", Price = 128.00m, AgeRange = "6岁以上", Description = "磁性棋盘配图解教程，从规则到开局逐步进阶。" },
            new() { Name = "编程机器人启蒙套件",   CategoryId = CatId("逻辑思维"), Brand = "CodeBot",  Price = 599.00m, AgeRange = "6-12岁", Description = "图形化拖拽编程，支持循迹、避障与灯光任务。" },
            new() { Name = "数独逻辑闯关卡组",     CategoryId = CatId("逻辑思维"), Brand = "脑力工坊", Price = 68.00m,  AgeRange = "7岁以上", Description = "120 张递进式关卡，覆盖四宫到九宫。" },

            new() { Name = "儿童显微镜探索套装", CategoryId = CatId("科学探索"), Brand = "NanoEye",  Price = 429.00m, AgeRange = "8岁以上", Description = "100-400 倍光学变焦，附 12 张标本切片。" },
            new() { Name = "太阳系行星投影仪",   CategoryId = CatId("科学探索"), Brand = "StarLab",  Price = 199.00m, AgeRange = "5岁以上", Description = "投影八大行星轨道，配语音天文讲解。" },
            new() { Name = "趣味化学实验箱",     CategoryId = CatId("科学探索"), Brand = "ChemFun",  Price = 268.00m, AgeRange = "8岁以上", Description = "30 组安全实验，含护目镜与操作手册。" },

            new() { Name = "超轻黏土创作大礼盒", CategoryId = CatId("艺术手工"), Brand = "ClayArt",  Price = 98.00m,  AgeRange = "3岁以上", Description = "24 色环保黏土，附模具与教程卡。" },
            new() { Name = "水彩启蒙绘画套装",   CategoryId = CatId("艺术手工"), Brand = "彩虹岛",   Price = 138.00m, AgeRange = "4岁以上", Description = "36 色固体水彩，含画本与专业毛笔。" },

            new() { Name = "识字大冒险卡片",     CategoryId = CatId("语言启蒙"), Brand = "语萌",     Price = 88.00m,  AgeRange = "3-7岁", Description = "500 张高频字卡，配图联想记忆法。" },
            new() { Name = "英语拼读魔法转盘", CategoryId = CatId("语言启蒙"), Brand = "PhonicsGo", Price = 118.00m, AgeRange = "5-10岁", Description = "自然拼读转盘，覆盖 42 个基础音素组合。" }
        };

        // 一次性写入，减少文件锁竞争（单次原子替换）
        _store.Toys.SaveAll(seeds);

        _logger.LogInformation("已生成 {Count} 个示例玩具", seeds.Count);
    }
}
