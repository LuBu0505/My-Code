# SelectTools · 益智玩具选购网站

一个基于 **ASP.NET Core MVC (.NET 8)** 的益智/教育玩具选购演示站点。
**全程「Vibing Code」式开发**：以需求文档为起点，AI 驱动完成设计、编码、自测、修 Bug、加功能、做移动端适配，并自测通过。

> 本仓库不依赖任何数据库，所有数据以 **JSON 文件** 形式持久化在项目内的 `data/` 目录，开箱即跑、零外部依赖。

> 📦 代码仓库：<https://github.com/LuBu0505/My-Code>（子目录 `SelectTools/`）
> 运行数据 `data/` 已加入 `.gitignore`，首次启动会自动创建并种子（5 分类 / 13 玩具 / 2 用户）。

---

## 一、功能特性

| 模块 | 说明 |
| --- | --- |
| 分类首页 | 按分类平铺玩具卡片，卡片上可直接「加入购物车」（AJAX 步进器，无需刷新） |
| 购物车 | 调整数量、小计、合计；一键结算 |
| 结算 / 采购单 | 结算后生成采购单（带自增单号 `POyyyyMMddNNNN`），写入审计轨迹 |
| 采购单审核流程 | 管理员可对采购单做「标记为待审核 / 已通过 / 已驳回」状态流转，并记录 `StatusLogs` |
| 玩具管理 | 新增玩具（含图片上传，扩展名白名单 + 大小限制）、列表查看 |
| 分类管理 | 新增分类、列表查看 |
| 用户管理 | 新增用户、停用/启用、重置密码、角色（管理员 / 采购员）切换 |
| 专属快捷登录二维码 | 管理员为用户生成专属二维码，扫码直接以该用户身份登录并进入采购页（签名短期令牌，可「重新生成」作废旧码） |
| 移动端适配 | 购物车常驻顶部胶囊、分类目录横滑胶囊条、汉堡菜单展开完整导航 |
| 友好错误页 | 400/404/500 等状态码跳转友好页面，不二次抛 500 |

### 角色与权限
- **管理员（admin）**：可访问「管理」菜单（玩具 / 分类 / 用户 / 采购单审核）。
- **采购员（buyer）**：仅能选购、加购、结算、查看采购单；越权访问管理页会被重定向到「无权限」页（基于 `AdminOnly` 授权策略）。
- 认证方式：Cookie 认证（未使用 ASP.NET Core Identity）。

---

## 二、技术栈

- **运行时**：.NET 8（`<TargetFramework>net8.0</TargetFramework>`）
- **框架**：ASP.NET Core MVC + Razor 视图
- **前端**：Bootstrap 5 + jQuery + 原生 JS（fetch）
- **存储**：JSON 文件（`System.Text.Json`），`ReaderWriterLockSlim` + 原子写（先写 `.tmp` 再 `Move`/`Copy` 覆盖）
- **二维码**：[QRCoder](https://github.com/codebude/QRCoder) 1.6.0（纯托管 `PngByteQRCode`，无 `System.Drawing` 依赖）
- **密码**：PBKDF2 哈希；二维码令牌使用 HMAC-SHA256（Base64Url）
- **种子数据**：`SeedDataService` 首次启动灌入 5 分类 / 13 玩具 / 2 用户

---

## 三、项目结构

```
SelectTools/
├─ 需求与开发要素.md            # 需求与开发要素原始文档（驱动全部开发）
├─ SelectTools.slnx             # 解决方案
└─ src/SelectTools.Web/         # Web 项目
   ├─ Program.cs                # 启动、服务注册、授权策略、密钥配置
   ├─ appsettings.json          # 数据存储 / 二维码 配置
   ├─ Controllers/
   │   ├─ AccountController.cs  # 登录/登出/快捷登录(二维码令牌)
   │   ├─ BaseController.cs     # 基类（当前用户、权限辅助）
   │   ├─ CartController.cs     # 购物车
   │   ├─ CategoriesController.cs
   │   ├─ HomeController.cs      # 分类首页
   │   ├─ OrdersController.cs    # 采购单 + 审核流程
   │   ├─ ToysController.cs      # 玩具管理 + 上传
   │   └─ UsersController.cs     # 用户管理 + 二维码生成/作废
   ├─ Services/
   │   ├─ AuthService.cs         # 登录、密码校验、Cookie 签发
   │   ├─ CartService.cs
   │   ├─ DataStoreContext.cs    # JSON 仓储上下文
   │   ├─ FileUploadService.cs   # 图片上传（白名单 + 大小）
   │   ├─ IJsonRepository.cs / JsonRepository.cs  # 泛型 JSON 仓储 + 原子写
   │   ├─ OrderService.cs        # 采购单状态流转 + 审计
   │   ├─ QuickLoginService.cs   # 二维码令牌签名/校验/生成 PNG
   │   └─ SeedDataService.cs     # 种子数据
   ├─ Models/
   │   ├─ Toy.cs / Category.cs / Cart.cs / PurchaseOrder.cs
   │   ├─ User.cs (含 LoginSecret) / QuickLoginOptions.cs
   │   ├─ ViewModels.cs / IEntity.cs / DataStoreOptions.cs / ErrorViewModel.cs
   ├─ Views/                    # Account/Cart/Categories/Home/Orders/Shared/Toys/Users
   ├─ wwwroot/                  # css/site.css、js/site.js、lib(Bootstrap/jQuery)
   └─ data/                     # ← 运行数据（JSON）
       ├─ categories.json / toys.json / users.json
       ├─ carts.json / orders.json / counters.json
       └─ uploads/toys/          # 上传的玩具图片
```

---

## 四、数据模型（JSON 文件）

| 文件 | 内容 |
| --- | --- |
| `categories.json` | 分类列表（id、名称、图标） |
| `toys.json` | 玩具列表（id、名称、分类、价格、库存、图片路径、适用年龄等） |
| `users.json` | 用户（登录名、PBKDF2 哈希、角色、`LoginSecret`） |
| `carts.json` | 购物车（按用户聚合的条目） |
| `orders.json` | 采购单（明细、状态、状态日志 `StatusLogs`） |
| `counters.json` | 自增单号计数器 |

所有写操作均为原子写：先写 `<file>.tmp`，再 `Move` 覆盖；遇到瞬时文件锁时有限次重试并回退到 `File.Copy`，避免种子数据或并发写入被截断。

---

## 五、快捷登录二维码（安全设计）

二维码中**不携带明文密码**，而是承载一个**签名短期令牌**：

```
令牌 = Base64Url(payload) + "." + Base64Url(HMAC-SHA256(payload))
payload = 登录名 | 过期Unix秒
HMAC 密钥 = 服务器密钥(QuickLogin:Secret) + 用户专属 LoginSecret
```

- 扫码命中 `Account.QuickLogin(string t)`（`[AllowAnonymous]`）：校验签名 + 有效期 → 以该用户身份签发 Cookie → 跳转采购首页。
- **作废**：`Users.RotateQr(id)` 重生成 `LoginSecret`，旧令牌签名立即失效。
- 默认有效期 30 天（`QuickLogin:ExpiryDays`）；二维码像素 `QuickLogin:QrPixelSize`。
- 依赖 `QRCoder` 的 `PngByteQRCode` 纯托管输出 PNG，无 GDI+/System.Drawing 依赖。

> ⚠️ **部署注意**：令牌即「登录凭证」，任何拿到二维码/链接的人都可用该用户身份登录，共享设备场景属预期设计。
> 扫码设备需能访问服务主机（本地为 `localhost:5062`；部署到服务器/局域网请改用真实域名或 IP）。
> 生产环境建议用环境变量 `QuickLogin__Secret` 覆盖 `appsettings.json` 中的密钥。

---

## 六、如何运行

前置：安装 [.NET 8 SDK](https://dotnet.microsoft.com/download)。

```bash
cd src/SelectTools.Web
dotnet run --urls http://localhost:5062
```

浏览器打开 <http://localhost:5062>。

### 默认账户
| 角色 | 登录名 | 密码 |
| --- | --- | --- |
| 管理员 | `admin` | `admin123` |
| 采购员 | `buyer` | `123456` |

> 首次启动会自动种子：5 个分类、13 个玩具、上述 2 个用户。若 `data/*.json` 被清空（`[]`/`{}`），重启后会干净重新种子。

---

## 七、关键实现要点速记

- **认证**：`AuthService` 做 PBKDF2 校验，`HttpContext.SignInAsync` 签发 Cookie；`AdminOnly` 策略保护管理页。
- **采购单流程**：`OrderService` 管理状态机与 `StatusLogs` 审计；`Orders/Detail.cshtml` 用 `标记为@(step)` 显式 Razor 表达式渲染审核按钮（避免被误判为邮箱地址）。
- **二维码令牌**：`QuickLoginService` 用 Base64Url 字符串**直接比对**签名（不 `Convert.FromBase64String` 解码，避免 `-`/`_` 触发 `FormatException`）。
- **移动端**：`site.css` 用 `@media (max-width:991px)` 把购物车做成常驻文字胶囊、分类目录做成可横滑胶囊条；桌面端用 `@media (min-width:992px)` 保护原布局。
- **图片安全**：`FileUploadService` 仅放行 `.jpg/.jpeg/.png/.webp`，单文件 ≤ 5MB；`.exe` 等被扩展名白名单拦截。

---

## 八、Vibing Code 开发历程

本次开发以「需求文档 → 设计要素 → 编码 → 自测 → 修 Bug → 加功能」的闭环推进，全过程见 **[vibing-code-report.html](./vibing-code-report.html)**（随仓库附带的 HTML 报告），记录了：

1. 依据需求梳理开发要素并标记待确认点；
2. 一次性实现 8 大页面 + 服务 + 控制器 + 视图，端到端自测通过；
3. 修复采购单审核按钮显示字面量 `@step` 的 Razor 表达式 Bug；
4. 加固 JSON 原子写（重试 + Copy 回退），消除种子偶发截断；
5. 新增用户专属快捷登录二维码（HMAC 签名短期令牌 + QRCoder PNG）；
6. 移动端 UI 优化（购物车常驻、分类横滑、汉堡菜单）。

---

## 九、已知限制 / 待办（可选）

- 数据基于本地 JSON 文件，适合演示与中小规模；高并发/大规模请迁移至数据库。
- 二维码令牌默认有效期 30 天，且为 bearer 凭证，生产应纳入密钥管理与 HTTPS。
- `appsettings.json` 内已含随机生成的 `QuickLogin:Secret`，生产请用环境变量覆盖。
