# 时光相册 · TimeCapsule

> 用照片与视频记录家乡变迁的 Web 应用 —— 时光流转，把故乡的每一个瞬间留在时间轴上。

一个基于 **.NET 10** 的前后端一体化 Web 应用：**不使用数据库**，元数据以 JSON 文件持久化，照片与视频以文件形式保存在本地目录。上传媒体时可设置时间点并填写描述，展示页面按**时间由早到晚**滚动呈现家乡（老房子、街道、风景）的变化。

---

## ✨ 功能特性

- 🕰️ **时光轴浏览** — 按时间顺序排列媒体，年份分组，点击年份快速跳转
- 🔀 **时光对比** — 拖动滑块左右对比不同时期的家乡照片，直观感受变化
- ⬆️ **照片 / 视频上传** — 支持拖拽与批量上传（照片与视频分别存储），上传时可设置时间点与描述
- 📅 **时间排序** — 展示严格按上传时设定的时间点由早到晚排序
- 🌗 **主题切换** — 亮色 / 暗色主题，偏好保存到浏览器并同步到服务器
- 🎬 **视频支持** — 视频卡片与弹窗播放，与照片统一管理
- 🗑️ **媒体管理** — 查看详情、编辑描述、删除
- ⚙️ **站点设置** — 家乡名称、地点、排序方式等
- 📊 **存储统计** — 照片 / 视频数量与占用空间

---

## 🧱 技术栈

| 层次 | 技术 |
|------|------|
| 后端 | .NET 10 / ASP.NET Core Web API（Controllers） |
| 数据存储 | JSON 文件（`data/appdata.json`），无数据库 |
| 媒体存储 | 本地文件系统（`uploads/photos/`、`uploads/videos/`） |
| 前端 | 原生 HTML / CSS / JavaScript（无框架），fetch 调用 API |
| 静态资源 | ASP.NET Core Static Files（`wwwroot/`） |

---

## 🚀 快速开始

### 环境要求

- [.NET 10 SDK](https://dotnet.microsoft.com/download)（`dotnet --version` 应显示 `10.x`）

### 运行

```bash
# 进入项目目录
cd TimeCapsule

# 还原并启动
dotnet run

# 浏览器访问
# http://localhost:5000
```

首次运行会自动创建 `data/` 与 `uploads/` 目录（照片、视频、JSON 数据文件）。

### 修改端口

编辑 `appsettings.json` 中的 `Urls`：

```json
{
  "Urls": "http://localhost:5000"
}
```

或用命令行覆盖：

```bash
dotnet run --urls http://localhost:5080
```

---

## 📁 项目结构

```
TimeCapsule/
├── TimeCapsule.csproj          # 项目文件（net10.0）
├── Program.cs                  # 入口：DI、CORS、静态文件、启动日志
├── appsettings.json            # 开发配置（端口、上传大小等）
├── appsettings.Production.json # 生产配置
├── Controllers/
│   ├── MediaController.cs      # 媒体 CRUD、上传、文件服务
│   └── SettingsController.cs   # 站点设置 API
├── Models/
│   └── Models.cs               # MediaItem、AppSettings、请求/响应 DTO
├── Services/
│   ├── JsonDataService.cs      # JSON 文件读写（线程安全）
│   └── FileStorageService.cs   # 文件存储服务
├── wwwroot/
│   └── index.html              # 前端页面（连接后端 API）
├── docs/
│   ├── SPEC.md                 # 界面设计规范文档
│   └── prototype.html          # 独立可预览的界面原型
├── data/                       # 运行期生成：JSON 数据（不纳入版本库）
└── uploads/                    # 运行期生成：照片 / 视频（不纳入版本库）
    ├── photos/
    └── videos/
```

> `data/` 与 `uploads/` 已加入 `.gitignore`，运行时自动创建，不随仓库分发。

---

## 🔌 API 接口

基础路径：`/api`

### 媒体

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/media` | 获取所有媒体项（按时间排序） |
| GET | `/api/media/years` | 获取所有存在的年份 |
| GET | `/api/media/year/{year}` | 按年份筛选 |
| GET | `/api/media/type/{type}` | 按类型筛选（`Photo` / `Video`） |
| GET | `/api/media/{id}` | 获取单个媒体项 |
| GET | `/api/media/photo/{fileName}` | 获取照片文件 |
| GET | `/api/media/video/{fileName}` | 获取视频文件 |
| GET | `/api/media/stats` | 存储统计 |
| POST | `/api/media/upload` | 上传单个媒体（multipart/form-data） |
| POST | `/api/media/upload/batch` | 批量上传 |
| PUT | `/api/media/{id}` | 更新媒体信息 |
| DELETE | `/api/media/{id}` | 删除媒体 |

**上传字段**（`POST /api/media/upload`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `file` | File | 媒体文件（必填） |
| `title` | string | 标题，默认取文件名 |
| `year` / `month` / `day` | int | 时间点，决定展示排序 |
| `description` | string | 照片 / 视频描述 |
| `location` | string | 拍摄地点 |

**支持格式**

- 照片：`.jpg` `.jpeg` `.png` `.gif` `.webp` `.bmp` `.heic` `.heif`
- 视频：`.mp4` `.webm` `.mov` `.avi` `.mkv` `.wmv`

### 设置

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/settings` | 获取站点设置 |
| PUT | `/api/settings` | 更新站点设置 |

---

## ⚙️ 配置说明

`appsettings.json`：

```json
{
  "Urls": "http://localhost:5000",
  "AllowedHosts": "*",
  "AppConfig": {
    "MaxFileSizeMB": 200,
    "UploadDirectory": "uploads",
    "DataDirectory": "data"
  }
}
```

- 单个文件上传上限：**200 MB**（Kestrel + FormOptions + 接口特性三处限制）
- 批量上传上限：**500 MB**
- CORS：默认允许所有来源（开发方便，生产可按需收紧）

---

## 🚢 发布部署

```bash
dotnet publish -c Release -o publish
```

将 `publish/` 目录部署到任意支持 ASP.NET Core 的主机（如 Azure App Service、IIS、Docker）。

部署注意：

1. 运行目录需要**写权限**（用于创建 `data/` 与 `uploads/`）
2. 若部署在反向代理后，注意转发 HTTPS 与请求体大小限制
3. 如需保留数据，请把 `data/` 与 `uploads/` 挂载为持久化卷

---

## 📖 设计文档

- 界面设计规范：[`docs/SPEC.md`](docs/SPEC.md)
- 独立原型预览：用浏览器直接打开 [`docs/prototype.html`](docs/prototype.html)
