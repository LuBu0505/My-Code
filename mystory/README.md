# MyStory — 记录美好瞬间

一个「微信小程序 + Web 应用 + Python FastAPI 后端」的全栈个人记忆管理系统，支持照片/视频上传、富文本故事编辑、分类标签、时间线浏览以及「故事展示（Showcase）」模式。

> 📦 本目录发布在 GitHub 仓库 [My-Code](https://github.com/LuBu0505/My-Code) 的 `mystory/` 子目录下。

---

## 目录

1. [功能介绍](#功能介绍)
2. [技术栈](#技术栈)
3. [项目结构](#项目结构)
4. [数据模型](#数据模型)
5. [API 接口](#api-接口)
6. [本地开发快速开始](#本地开发快速开始)
7. [部署后端到 Azure App Service](#部署后端到-azure-app-service)
8. [部署 Web 应用到 Azure App Service](#部署-web-应用到-azure-app-service)
9. [发布微信小程序](#发布微信小程序)
10. [故障排除](#故障排除)

---

## 功能介绍

### 小程序端

| 功能 | 说明 |
|------|------|
| 微信登录 | `wx.login()` 获取 code，后端换取 OpenID；开发模式支持测试登录 |
| 首页宫格 | 自适应 1/2/3+ 张媒体宫格展示，多媒体时显示 +N 遮罩 |
| 时间线 | 分类 Tab 筛选（全部/生活/工作/学习/运动/杂项）+ 触底无限加载 |
| 创建故事 | 分类选择 + 纯文本/富文本切换 + 先创故事再上传媒体（story_id 关联） |
| 故事详情 | 宫格媒体、内嵌视频播放、分类标签、富文本内容渲染 |
| 展示模式 | 按时间线自动播放故事（照片/视频轮播 + 转场 + 文字叠层），支持时间段/分类/标签/媒体类型筛选 |
| 缩略图 | 列表只加载缩略图（图片 Pillow、视频 ffmpeg 首帧），点击查看时才加载原图/原视频 |

### Web 应用（`webapp/`）

React 19 + TypeScript + Vite + Tailwind CSS 实现的网页版，功能与小程序端一一对应：登录、首页网格、时间线、创建/编辑/详情、展示模式、个人中心（含邀请码管理）。

### 后端

| 功能 | 说明 |
|------|------|
| 双存储后端 | JSON 文件（零配置开发）和 PostgreSQL（生产级）可随时切换 |
| 分片存储 | JSON 模式下每 100 条故事存一个分片文件，轻量索引保证列表操作高效 |
| 文件上传 | 用户专属目录，支持图片/视频，临时目录自动与 story_id 关联 |
| 缩略图 | 上传时生成缩略图；读取时若发现历史数据缺少缩略图，自动按需补生成（懒生成） |
| 故事展示 | `/api/v1/showcase/*`：时间线筛选、分类统计、热门标签 |
| JWT 认证 | 基于 python-jose，支持有效期管理 |
| 健康检查 | `GET /health` 端点，适合云平台监控 |

---

## 技术栈

### 前端（微信小程序）
- 微信小程序原生框架（WXML / WXSS / JavaScript）
- 微信 `editor` 组件（富文本）
- 微信登录、文件上传、视频播放 API

### 后端
- **Python 3.9+**
- **FastAPI 0.115** — 异步 Web 框架
- **Uvicorn** — ASGI 服务器
- **Pydantic v2** — 数据校验
- **python-jose** — JWT 认证
- **aiofiles** — 异步文件 IO
- **SQLAlchemy 2.0 + asyncpg** — PostgreSQL 异步 ORM（可选）
- **Alembic** — 数据库迁移（PostgreSQL 模式）

---

## 项目结构

```
mystory/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth.py          # 认证路由（微信登录 / 用户信息）
│   │   │   ├── stories.py       # 故事 CRUD + 媒体上传（含缩略图生成）
│   │   │   ├── showcase.py      # 展示模式：时间线筛选 / 分类统计 / 热门标签
│   │   │   └── invite.py        # 邀请码
│   │   ├── core/
│   │   │   ├── config.py        # 统一配置（读取 .env，路径基于 BACKEND_DIR 解析）
│   │   │   ├── security.py      # JWT 签发与校验
│   │   │   └── thumbnail.py     # 缩略图工具（Pillow 图片 / ffmpeg 视频首帧）
│   │   ├── models/              # SQLAlchemy ORM 模型（PostgreSQL 模式）
│   │   ├── schemas/             # Pydantic 请求/响应模型
│   │   ├── storage/
│   │   │   ├── __init__.py          # 依赖注入工厂（get_user_repo / get_story_repo）
│   │   │   ├── base.py              # Repository 抽象接口
│   │   │   ├── json_storage.py      # JSON 分片存储实现
│   │   │   ├── pg_storage.py        # PostgreSQL 存储实现
│   │   │   └── showcase_filters.py  # 展示模式筛选辅助
│   │   ├── database.py          # 数据库连接（PostgreSQL 模式）
│   │   └── main.py              # FastAPI 应用入口
│   ├── data/                    # JSON 数据目录（json 模式自动创建，不提交到仓库）
│   │   ├── users.json
│   │   ├── _meta.json
│   │   ├── stories_index.json   # 轻量索引
│   │   └── stories/
│   │       ├── shard_000.json   # 故事 ID 1–100
│   │       ├── shard_001.json   # 故事 ID 101–200
│   │       └── ...
│   ├── uploads/                 # 上传文件 + thumbs/ 缩略图（不提交到仓库）
│   ├── scripts/
│   │   ├── generate_thumbnails.py  # 扫描历史数据批量补生成缩略图（图片 + 视频）
│   │   ├── create_admin.py
│   │   ├── init_db.py
│   │   └── test_api.py
│   ├── migrate_stories.py       # 旧格式 → 分片格式一键迁移
│   ├── requirements.txt
│   ├── run.py                   # 启动入口（交互式选择存储后端）
│   ├── startup.py / startup.txt # Azure App Service 启动脚本（gunicorn + uvicorn）
│   ├── alembic.ini
│   └── .env.example             # 环境变量模板（复制为 .env 后修改）
├── miniprogram/
│   ├── app.js                   # 小程序入口（全局配置 / token 管理）
│   ├── app.json                 # 路由 + tabBar 配置
│   ├── pages/
│   │   ├── index/               # 首页（宫格媒体列表）
│   │   ├── login/               # 登录页
│   │   ├── add/                 # tabBar 跳板页（跳转到 create）
│   │   ├── create/              # 创建/编辑故事页
│   │   ├── detail/              # 故事详情页
│   │   ├── timeline/            # 时间线页
│   │   ├── showcase/            # 展示模式页
│   │   └── profile/             # 个人中心页
│   └── utils/                   # 工具函数
└── webapp/                      # Web 版（React 19 + Vite + Tailwind）
    ├── src/
    │   ├── api 相关：lib/api.ts、lib/showcase-api.ts
    │   ├── components/          # Layout / MediaGrid / RichEditor / TransitionPlayer 等
    │   ├── pages/               # 登录 / 首页 / 时间线 / 创建 / 编辑 / 详情 / 展示 / 个人中心
    │   └── store/               # Zustand 状态管理
    ├── server.js / web.config   # Azure App Service 托管配置
    └── .env.production          # 构建时注入的后端地址
```

### JSON 分片存储说明

```
data/
  users.json              ← 用户列表
  _meta.json              ← 自增 ID 计数器
  stories_index.json      ← 轻量索引（id / user_id / shard_no / title / category / happened_at）
  stories/
    shard_000.json        ← 故事 ID 1~100 的完整数据（含 media_files）
    shard_001.json        ← 故事 ID 101~200
    ...
```

- **列表/筛选/分页**：只读 `stories_index.json`（全量内存，1 万条 ≈ 500 KB）
- **读单条故事**：按 `shard_no = (id-1) // 100` 按需加载对应分片
- **写操作**：同时更新 index + 对应 shard，各自独立 `asyncio.Lock`

---

## 数据模型

### 用户（users）

| 字段 | 说明 |
|------|------|
| `id` | 自增主键 |
| `openid` | 微信 OpenID（唯一） |
| `nickname` | 昵称 |
| `avatar_url` | 头像 URL |
| `created_at` | 创建时间 |

### 故事（stories）

| 字段 | 说明 |
|------|------|
| `id` | 自增主键 |
| `user_id` | 所属用户 |
| `title` | 标题（可选） |
| `description` | 纯文本描述 |
| `rich_content` | 富文本内容（Quill Delta JSON 字符串） |
| `category` | 分类：生活/工作/学习/运动/杂项 |
| `happened_at` | 事件发生时间 |
| `media_files` | 媒体文件列表（嵌套） |
| `created_at` | 创建时间 |

### 媒体文件（media_files，嵌套在故事内）

| 字段 | 说明 |
|------|------|
| `id` | 自增主键 |
| `file_type` | `photo` / `video` |
| `file_path` | 服务器存储相对路径 |
| `file_url` | 访问 URL |
| `file_size` | 文件大小（字节） |
| `width` / `height` | 图片/视频尺寸 |
| `sort_order` | 排序权重 |

---

## API 接口

### 认证

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/v1/auth/wx-login` | 微信小程序登录（code 换 token） |
| GET | `/api/v1/auth/me` | 获取当前用户信息 |
| PUT | `/api/v1/auth/me` | 更新用户信息 |

### 故事管理

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/v1/stories/` | 创建故事 |
| GET | `/api/v1/stories/` | 获取故事列表（分页、分类筛选） |
| GET | `/api/v1/stories/{id}` | 获取故事详情 |
| PUT | `/api/v1/stories/{id}` | 更新故事 |
| DELETE | `/api/v1/stories/{id}` | 删除故事 |
| POST | `/api/v1/stories/upload-media` | 上传媒体文件 |
| GET | `/api/v1/stories/stats` | 获取统计信息 |

> 本地开发时访问 `http://localhost:8000/docs` 查看完整交互式 API 文档。

---

## 本地开发快速开始

### 1. 克隆项目

```bash
git clone <repository-url>
cd mystory
```

### 2. 安装后端依赖

```bash
cd backend

# 创建虚拟环境（推荐）
python -m venv venv

# 激活虚拟环境
# Windows PowerShell
venv\Scripts\Activate.ps1
# macOS / Linux
source venv/bin/activate

# 安装依赖
pip install -r requirements.txt
```

### 3. 配置环境变量

```bash
# 复制示例配置
copy .env.example .env   # Windows
cp .env.example .env     # macOS/Linux
```

最小配置（JSON 存储，无需数据库）：

```env
STORAGE_BACKEND=json
SECRET_KEY=my-dev-secret-key
DEBUG=true
WX_APP_ID=          # 开发时留空，使用测试登录
WX_APP_SECRET=
```

### 4. 启动后端

```bash
python run.py --backend json
```

或直接用 uvicorn：

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

访问 API 文档：http://localhost:8000/docs

### 5. 配置并运行小程序

1. 打开 **微信开发者工具** → 导入 `miniprogram/` 目录
2. 填写你的小程序 AppID（测试时可用测试号）
3. 打开 `miniprogram/utils/request.js`，确认 `apiBaseUrl` 指向本地服务：
   ```js
   const apiBaseUrl = 'http://localhost:8000/api/v1';
   const mediaBaseUrl = 'http://localhost:8000';
   ```
4. 在开发者工具中点击"编译"即可预览

> **开发测试登录**：登录 code 以 `test_code_` 开头可绕过微信鉴权，后端自动创建测试用户。

---

## 部署后端到 Azure App Service

> **部署方式**：本地打 ZIP 包 → 上传到 Azure App Service，无需 GitHub Actions。

### 前置条件

- Azure 账号，已安装 [Azure CLI](https://learn.microsoft.com/zh-cn/cli/azure/install-azure-cli)
- 本地安装 Python 3.11+

---

### 第一步：在 Azure 创建资源

```bash
# 登录 Azure
az login

# 创建资源组（已有可跳过）
az group create --name mystory-rg --location eastasia

# 创建 App Service Plan（Linux + Python，B1 为最低付费套餐）
az appservice plan create \
  --name mystory-plan \
  --resource-group mystory-rg \
  --sku B1 \
  --is-linux

# 创建 Web 应用（Python 3.11）
az webapp create \
  --name mystory-api \
  --resource-group mystory-rg \
  --plan mystory-plan \
  --runtime "PYTHON:3.11"
```

> **注意**：`--name mystory-api` 在 Azure 全局唯一，请替换为自己的应用名称。

---

### 第二步：配置应用程序设置（环境变量）

在 Azure Portal → 应用服务 → **配置 → 应用程序设置** 中逐条添加以下键值，或通过 CLI 批量设置：

```bash
az webapp config appsettings set \
  --name mystory-api \
  --resource-group mystory-rg \
  --settings \
    STORAGE_BACKEND="json" \
    SECRET_KEY="在此填入随机字符串，见下方说明" \
    ALGORITHM="HS256" \
    ACCESS_TOKEN_EXPIRE_MINUTES="10080" \
    DEBUG="false" \
    WX_APP_ID="你的微信AppID" \
    WX_APP_SECRET="你的微信AppSecret" \
    UPLOAD_DIR="/home/data/uploads" \
    JSON_DATA_DIR="/home/data/json" \
    MAX_FILE_SIZE_MB="100" \
    ALLOWED_ORIGINS="https://mystory-webapp.azurestaticapps.net,https://servicewechat.com"
```

> **SECRET_KEY 生成**（在本地命令行执行）：
> ```bash
> python -c "import secrets; print(secrets.token_hex(32))"
> ```
> 将输出结果填入 `SECRET_KEY`，妥善保存，切勿泄露。

> **UPLOAD_DIR / JSON_DATA_DIR** 设置为 `/home/data/` 下的子目录，因为 Azure App Service Linux 容器中只有 `/home/` 是持久化存储，其他目录重启后会清空。

---

### 第三步：配置启动命令

在 Azure Portal → 应用服务 → **配置 → 常规设置 → 启动命令** 填写：

```
pip install -r requirements.txt && uvicorn app.main:app --host 0.0.0.0 --port 8000
```

或通过 CLI 设置：

```bash
az webapp config set \
  --name mystory-api \
  --resource-group mystory-rg \
  --startup-file "pip install -r requirements.txt && uvicorn app.main:app --host 0.0.0.0 --port 8000"
```

> Azure 部署 ZIP 包后，工作目录已自动切换到 `backend/`，无需再 `cd backend`。

---

### 第四步：打包并部署 ZIP

在项目根目录执行（PowerShell）：

```powershell
# 进入 backend 目录打包（仅打包后端代码，排除无关文件）
cd backend

# 打包为 deploy-backend.zip（排除虚拟环境、本地数据、缓存）
Compress-Archive -Path app, run.py, requirements.txt, alembic.ini -DestinationPath ..\deploy-backend.zip -Force

cd ..
```

上传并部署：

```bash
az webapp deployment source config-zip \
  --name mystory-api \
  --resource-group mystory-rg \
  --src deploy-backend.zip
```

> **部署说明**：
> - ZIP 包内容会解压到 `/home/site/wwwroot/`
> - Azure 检测到 `requirements.txt` 后会自动运行 `pip install`（Oryx 构建系统）
> - 启动命令在 `wwwroot/` 目录下执行，所以 `uvicorn app.main:app` 可以直接找到 `app/`

---

### 第五步：验证部署

```bash
# 查看应用域名
az webapp show \
  --name mystory-api \
  --resource-group mystory-rg \
  --query defaultHostName -o tsv
# 输出类似：mystory-api.azurewebsites.net

# 测试健康检查
curl https://mystory-api.azurewebsites.net/health

# 查看实时启动日志（排查问题用）
az webapp log tail \
  --name mystory-api \
  --resource-group mystory-rg
```

---

### 第六步：配置微信小程序服务器域名

部署成功后，在 [微信公众平台](https://mp.weixin.qq.com/) → **开发** → **开发设置** → **服务器域名** 中添加：

| 类型 | 域名 |
|------|------|
| request 合法域名 | `https://mystory-api.azurewebsites.net` |
| uploadFile 合法域名 | `https://mystory-api.azurewebsites.net` |
| downloadFile 合法域名 | `https://mystory-api.azurewebsites.net` |

同时修改小程序代码中的 API 地址：

```js
// miniprogram/utils/request.js
const apiBaseUrl = 'https://mystory-api.azurewebsites.net/api/v1';
const mediaBaseUrl = 'https://mystory-api.azurewebsites.net';
```

---

### 后端部署检查清单

- [ ] App Service Plan 已创建（Linux + Python 3.11）
- [ ] `SECRET_KEY` 已设置为强随机字符串
- [ ] `WX_APP_ID` / `WX_APP_SECRET` 已填写
- [ ] `DEBUG=false`（生产环境）
- [ ] `UPLOAD_DIR` / `JSON_DATA_DIR` 已指向 `/home/data/` 下（持久化）
- [ ] `ALLOWED_ORIGINS` 已包含前端域名
- [ ] 启动命令已配置
- [ ] 健康检查 `/health` 返回 200
- [ ] 微信公众平台服务器域名已添加

---

## 部署 Web 应用到 Azure App Service

`webapp/` 是 React 19 + Vite 构建的前端应用。**部署方式**：本地构建 → ZIP 包上传到 Azure App Service，通过 Node.js 服务器托管静态文件并代理 API 请求。

> **架构说明**：前端和后端都部署到 Azure App Service（不同的应用），通过环境变量 `VITE_API_BASE_URL` 指向后端域名。

---

### 前置条件

- 后端已部署到 Azure App Service（参考 [部署后端到 Azure App Service](#部署后端到-azure-app-service)）
- 本地安装 Node.js 18+
- 本地安装 Azure CLI

---

### 第一步：创建 Azure App Service（Web 应用）

```bash
# 登录 Azure
az login

# 创建资源组（如果后端已创建可跳过）
az group create \
  --name mystory-rg \
  --location eastasia

# 创建 App Service Plan（Node.js + Linux，B1 为最低付费套餐）
az appservice plan create \
  --name mystory-plan \
  --resource-group mystory-rg \
  --sku B1 \
  --is-linux

# 创建 Web 应用（Node.js 20 LTS）
az webapp create \
  --resource-group mystory-rg \
  --plan mystory-plan \
  --name mystory-webapp \
  --runtime "node|20-lts"
```

> **注意**：`--name mystory-webapp` 在 Azure 全局唯一，请替换为自己的应用名称。

获取应用的默认域名：

```bash
az webapp show \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --query defaultHostName -o tsv
# 输出：mystory-webapp.azurewebsites.net
```

---

### 第二步：准备部署文件

Web 应用项目根目录已包含以下部署文件（如果没有请检查 `webapp/` 目录）：

- `web.config` — IIS 配置（用于 SPA 路由回退）
- `server.js` — Node.js Express 服务器（托管静态文件、代理 API）
- `package.json` — 含 `start` 脚本

这些文件都已在项目中，无需额外创建。

---

### 第三步：配置应用设置（环境变量）

设置后端 API 地址和环境变量：

```bash
az webapp config appsettings set \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --settings \
    VITE_API_BASE_URL="https://mystory-api.azurewebsites.net" \
    NODE_ENV="production"
```

> 将 `mystory-api.azurewebsites.net` 替换为你实际的后端应用名。这些变量在 Node.js 中可通过 `process.env.VITE_API_BASE_URL` 访问。

---

### 第四步：配置启动命令

设置应用的启动脚本：

```bash
az webapp config set \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --startup-file "npm install && npm start"
```

> 或在 Azure Portal → 应用服务 → **配置 → 常规设置 → 启动命令** 中手动填写。

---

### 第五步：本地构建

在 `webapp/` 目录下执行：

```bash
cd webapp

# 安装依赖
npm install

# 创建生产环境变量文件
echo "VITE_API_BASE_URL=https://mystory-api.azurewebsites.net" > .env.production

# 生产构建（自动读取 .env.production）
npm run build
# 构建产物输出到 webapp/dist/
```

> **说明**：`.env.production` 勿提交到 Git，它只用于本地构建。Azure 部署时会使用应用设置中的环境变量。

---

### 第六步：打包并部署

在 `webapp/` 项目根目录创建部署包：

**Windows PowerShell**：

```powershell
# 打包所有必要文件（包括 dist, node_modules, 配置文件）
Compress-Archive -Path @(
  'dist',
  'node_modules',
  'web.config',
  'server.js',
  'package.json',
  'package-lock.json'
) -DestinationPath deploy-webapp.zip -Force
```

**或使用 7-Zip**：

```powershell
7z a deploy-webapp.zip dist node_modules web.config server.js package.json package-lock.json
```

> **优化**：如果 `node_modules` 过大（>200MB），可以省略它。Azure 部署后会自动执行 `npm install` 按需安装。

上传并部署到 Azure：

```bash
az webapp deployment source config-zip \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --src deploy-webapp.zip
```

部署过程约 2-5 分钟。完成后访问 `https://mystory-webapp.azurewebsites.net` 验证。

---

### 第七步：配置后端 CORS

更新后端允许来自 Web 应用的请求：

```bash
az webapp config appsettings set \
  --name mystory-api \
  --resource-group mystory-rg \
  --settings ALLOWED_ORIGINS="https://mystory-webapp.azurewebsites.net,https://servicewechat.com"
```

---

### 第八步：验证并测试

```bash
# 查看实时日志（排查问题）
az webapp log tail \
  --resource-group mystory-rg \
  --name mystory-webapp

# 启用应用日志（可选）
az webapp log config \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --application-logging filesystem \
  --level verbose
```

访问前端页面并验证：

- [ ] 页面加载正常，无 404 错误
- [ ] 登录功能正常
- [ ] 创建故事、上传媒体功能正常
- [ ] 图片、视频可正常显示

---

### 后续更新流程

修改代码后，重复以下步骤：

```bash
cd webapp
npm run build           # 重新构建

# 重新打包
Compress-Archive -Path @('dist', 'node_modules', 'web.config', 'server.js', 'package.json', 'package-lock.json') `
  -DestinationPath deploy-webapp.zip -Force

# 重新部署
az webapp deployment source config-zip \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --src deploy-webapp.zip
```

---

### Web 应用部署检查清单

- [ ] App Service Plan 已创建（Linux + Node.js 20 LTS）
- [ ] Web 应用资源已创建
- [ ] 应用设置中 `VITE_API_BASE_URL` 已正确配置（指向后端域名）
- [ ] 启动命令已配置为 `npm install && npm start`
- [ ] `npm run build` 本地构建成功
- [ ] 部署包已上传，Azure 部署完成
- [ ] 访问前端页面正常加载
- [ ] 后端 `ALLOWED_ORIGINS` 已包含前端域名（CORS）
- [ ] 登录、创建故事、上传媒体功能验证通过
- [ ] 查看实时日志确认无错误

---

## 选项：轻量级部署到 Azure Static Web Apps

如果不需要 Node.js 服务器代理，可改用 **Azure Static Web Apps**（更便宜、更简单，但需要通过前端配置来处理 API 调用）。

详见 `webapp/README.md` 中的 "选项：部署到 Azure Static Web Apps（更轻量）" 部分。

## 发布微信小程序

### 前置条件

- 已注册微信小程序账号（[mp.weixin.qq.com](https://mp.weixin.qq.com/)）
- 已安装 **微信开发者工具**（[下载地址](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)）
- 后端服务已部署并使用 **HTTPS** 域名（审核阶段必须）

### 第一步：配置小程序 AppID

打开 `miniprogram/app.json`，确认 `appid` 字段已填写真实的小程序 AppID：

```json
{
  "appid": "wx你的AppID",
  ...
}
```

在微信开发者工具中，点击右上角 **详情** → **基本信息** → 确认 AppID 正确。

### 第二步：修改生产环境 API 地址

将小程序中所有 API 地址改为生产环境 HTTPS 地址：

```js
// miniprogram/utils/request.js 或 app.js 中的全局配置
const apiBaseUrl = 'https://你的域名/api/v1';
const mediaBaseUrl = 'https://你的域名';
```

### 第三步：配置服务器域名白名单

在 [微信公众平台](https://mp.weixin.qq.com/) → **开发** → **开发设置** → **服务器域名** 中添加你的后端域名：

| 类型 | 说明 |
|------|------|
| request 合法域名 | API 请求使用的域名（必须 HTTPS） |
| uploadFile 合法域名 | 文件上传使用的域名（必须 HTTPS） |
| downloadFile 合法域名 | 文件下载/访问使用的域名（必须 HTTPS） |

> ⚠️ 域名必须已完成 ICP 备案，且必须是 HTTPS（不支持 HTTP）。

### 第四步：上传代码

1. 在微信开发者工具中打开项目
2. 确保代码无报错（查看控制台）
3. 点击工具栏右上角 **上传** 按钮
4. 填写**版本号**（如 `1.0.0`）和**项目备注**（如 `初始版本`）
5. 点击**上传**

### 第五步：提交审核

1. 登录 [微信公众平台](https://mp.weixin.qq.com/)
2. 进入 **版本管理** → **开发版本**，找到刚上传的版本
3. 点击 **提交审核**
4. 填写审核信息：
   - **功能描述**：简要描述小程序的主要功能
   - **测试账号**：提供审核人员可以使用的测试账号（如无需登录可留空）
   - **隐私说明**：说明收集用户数据的用途（微信登录需要）
5. 提交审核（通常 1~7 个工作日）

### 第六步：发布上线

审核通过后：

1. 在 **版本管理** → **审核版本** 中找到审核通过的版本
2. 点击 **发布**，选择**全量发布**（面向所有用户）或**灰度发布**（分批推送）
3. 确认发布，用户即可在微信中搜索或扫码进入小程序

### 小程序发布检查清单

- [ ] AppID 已填写真实小程序 AppID（非测试号）
- [ ] API 地址已改为生产环境 HTTPS 域名
- [ ] 服务器域名白名单已在微信公众平台配置
- [ ] 域名已完成 ICP 备案
- [ ] 代码中无 `console.log` 敏感信息输出
- [ ] 测试登录代码（`test_code_*`）已移除或后端已关闭
- [ ] 版本号已更新
- [ ] 隐私协议页面已准备（微信要求）
- [ ] 小程序类目与功能一致（在公众平台设置）

---

## 故障排除

### 后端常见问题

**1. 启动报错 `ModuleNotFoundError`**
```bash
# 确认虚拟环境已激活并安装依赖
pip install -r requirements.txt
```

**2. 文件上传后小程序看不到图片**
- 检查 `mediaBaseUrl` 是否正确（需要和后端地址一致）
- 检查 `uploads/` 目录是否可读写

**3. 微信登录失败（`invalid code`）**
- 检查 `WX_APP_ID` 和 `WX_APP_SECRET` 是否正确
- 开发环境可用 `test_code_xxx` 格式绕过验证

**4. Azure 部署后文件上传数据丢失**
- 必须挂载 Azure Files 到 `uploads/` 和 `data/` 目录（见部署第五步）

### 小程序常见问题

**1. 网络请求失败（`request:fail`）**
- 检查服务器域名是否在白名单中（需要 HTTPS）
- 开发时可在微信开发者工具勾选 **不校验合法域名**（仅开发调试用）

**2. 上传文件失败**
- 微信小程序视频上传限制 50MB，图片限制 20MB
- 检查 `uploadFile` 合法域名是否配置

**3. 富文本编辑器内容为空**
- `editor` 组件需要用户交互才能初始化，不能在 `onLoad` 中直接设置内容，应在 `onEditorReady` 回调后设置

---

## 快速参考

```bash
# 本地启动（JSON 存储）
cd backend && python run.py --backend json

# 本地启动（PostgreSQL 存储）
cd backend && python run.py --backend postgresql

# 数据迁移（旧 stories.json → 分片格式）
cd backend && python migrate_stories.py

# 查看 API 文档（开发模式）
# http://localhost:8000/docs

# Azure 查看日志
az webapp log tail --name mystory-api --resource-group mystory-rg
```

---

**MyStory** — 让每一刻的美好都有迹可循 ✨
