# MyStory Web App

基于 **React 19 + TypeScript + Vite + Tailwind CSS v4** 构建的 Web 前端，与微信小程序功能完全对应，可通过浏览器直接使用 MyStory 的全部功能。

---

## 技术栈

| 技术 | 版本 | 说明 |
|------|------|------|
| React | 19 | UI 框架 |
| TypeScript | ~5.9 | 类型安全 |
| Vite | ^8 | 构建工具 |
| Tailwind CSS | v4 | 样式系统 |
| Tiptap | ^3 | 富文本编辑器 |
| Zustand | ^5 | 状态管理 |
| Axios | ^1 | HTTP 请求 |
| React Router | v7 | 客户端路由 |
| lucide-react | ^1 | 图标库 |

---

## 本地开发

### 前置条件

- Node.js 18+（推荐 20 LTS）
- 后端服务运行在 `http://localhost:8000`

### 安装依赖并启动

```bash
cd webapp
npm install
npm run dev
# 访问 http://localhost:5173
```

开发模式下，Vite 自动将 `/api` 和 `/uploads` 请求代理到 `http://localhost:8000`，无需配置跨域。

### 构建生产包

```bash
npm run build
# 产物输出到 webapp/dist/
```

预览生产构建：

```bash
npm run preview
# 访问 http://localhost:4173
```

---

## 环境变量

在 `webapp/` 根目录创建以下文件：

| 文件 | 用途 |
|------|------|
| `.env.development` | 本地开发环境（可选，通常不需要） |
| `.env.production` | 生产环境构建（**勿提交到 Git**） |

`.env.production` 示例：

```env
VITE_API_BASE_URL=https://mystory-api.azurewebsites.net
```

> 本地开发时不需要配置 `VITE_API_BASE_URL`，Vite 代理会自动处理。

---

## 部署到 Azure App Service

**部署方式**：本地构建 → ZIP 包上传，通过 Azure App Service 托管 Node.js + 静态文件。

### 前置条件

- 后端已部署到 Azure App Service（参考主 README）
- 本地安装 Azure CLI (`az`)

### 第一步：创建 Azure App Service

```bash
az login

# 创建资源组（如果还没有）
az group create \
  --name mystory-rg \
  --location eastasia

# 创建 App Service Plan（B1 免费或 F1）
az appservice plan create \
  --name mystory-plan \
  --resource-group mystory-rg \
  --sku B1 \
  --is-linux

# 创建 Web App（Node.js 20 LTS）
az webapp create \
  --resource-group mystory-rg \
  --plan mystory-plan \
  --name mystory-webapp \
  --runtime "node|20-lts"
```

获取应用的默认域名：

```bash
az webapp show \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --query defaultHostName -o tsv
# 输出：mystory-webapp.azurewebsites.net
```

### 第二步：准备部署包

在 webapp 项目根目录创建 `web.config`（用于 IIS 反向代理到 Node.js）：

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <webSocket enabled="true" />
    <rewrite>
      <rules>
        <rule name="SPA Route" patternSyntax="Wildcard">
          <match url="*" />
          <action type="Rewrite" url="/" />
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
            <add input="{REQUEST_URI}" pattern="^/api/|^/uploads/" negate="true" />
          </conditions>
        </rule>
      </rules>
    </rewrite>
    <httpErrors>
      <remove statusCode="404" subStatusCode="-1" />
      <error statusCode="404" prefixLanguageFilePath="" path="/" responseMode="ExecuteURL" />
    </httpErrors>
  </system.webServer>
</configuration>
```

创建简单的 Node.js 应用服务器 `server.js`（在 webapp 根目录）：

```javascript
const express = require('express');
const path = require('path');
const app = express();

const PORT = process.env.PORT || 3000;

// 托管静态文件
app.use(express.static(path.join(__dirname, 'dist')));

// API 和媒体文件代理转发到后端
const apiBaseUrl = process.env.VITE_API_BASE_URL || 'http://localhost:8000';

app.use('/api', (req, res) => {
  const { http } = require(apiBaseUrl.startsWith('https') ? 'https' : 'http');
  const options = {
    hostname: new URL(apiBaseUrl).hostname,
    port: new URL(apiBaseUrl).port || (apiBaseUrl.startsWith('https') ? 443 : 80),
    path: req.url,
    method: req.method,
    headers: req.headers,
  };
  
  http(options, (response) => {
    res.writeHead(response.statusCode, response.headers);
    response.pipe(res);
  }).on('error', (e) => {
    console.error(`proxy error: ${e.message}`);
    res.writeHead(502);
    res.end('Bad Gateway');
  }).end();
});

// SPA 路由回退：所有未匹配的路由返回 index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
```

> 如果不需要代理功能，简化版 `server.js` 可以只包含托管静态文件和 SPA 路由回退。

创建 `package.json` 的 `start` 脚本（如果还没有）或更新：

```json
{
  "scripts": {
    "start": "node server.js",
    "build": "tsc -b && vite build",
    "dev": "vite",
    "preview": "vite preview"
  }
}
```

### 第三步：构建和打包

在本地构建产物：

```bash
cd webapp

# 安装依赖
npm install

# 创建生产环境变量文件
echo "VITE_API_BASE_URL=https://mystory-api.azurewebsites.net" > .env.production

# 构建
npm run build
# 输出到 webapp/dist/
```

打包成 ZIP（包含必要的文件）：

```bash
# Windows PowerShell
Compress-Archive -Path @(
  'dist',
  'node_modules',
  'web.config',
  'server.js',
  'package.json',
  'package-lock.json'
) -DestinationPath deploy-webapp.zip -Force

# 或使用 7-Zip
7z a deploy-webapp.zip dist node_modules web.config server.js package.json package-lock.json
```

> **大小优化**：如果 node_modules 过大（>200MB），上传时会很慢。可以省略 `node_modules`，在 App Service 上执行 `npm install`。

### 第四步：部署到 Azure App Service

```bash
# 方式 A：使用 Azure CLI
az webapp deployment source config-zip \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --src deploy-webapp.zip

# 方式 B：使用 Azure Portal
# 1. 进入 Azure Portal → App Service → mystory-webapp
# 2. 左侧菜单 → "开发工具" → "高级工具" (Kudu)
# 3. 拖拽 deploy-webapp.zip 到部署区域

# 方式 C：使用 Kudu API（via curl/PowerShell）
$authHeader = @{Authorization = "Basic " + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("user:password")) }
$url = "https://mystory-webapp.scm.azurewebsites.net/api/zipdeploy"
Invoke-WebRequest -Uri $url -Headers $authHeader -InFile deploy-webapp.zip -Method Post
```

部署完成后，访问 `https://mystory-webapp.azurewebsites.net` 验证。

### 第五步：配置应用设置

设置后端 API 地址和其他环境变量：

```bash
az webapp config appsettings set \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --settings \
    VITE_API_BASE_URL="https://mystory-api.azurewebsites.net" \
    NODE_ENV="production"
```

> 这些设置会作为 Node.js 环境变量可用（如 `process.env.VITE_API_BASE_URL`）。

### 第六步：配置后端 CORS

更新后端允许来自 Web App 的请求：

```bash
az webapp config appsettings set \
  --name mystory-api \
  --resource-group mystory-rg \
  --settings ALLOWED_ORIGINS="https://mystory-webapp.azurewebsites.net,https://servicewechat.com"
```

### 第七步：启用日志和监控（可选）

查看实时日志：

```bash
az webapp log tail \
  --resource-group mystory-rg \
  --name mystory-webapp
```

启用应用日志：

```bash
az webapp log config \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --application-logging filesystem \
  --level verbose
```

### 部署检查清单

- [ ] 后端 API 已部署到 Azure App Service
- [ ] Web App 资源已创建（Node.js 20 LTS）
- [ ] `.env.production` 已配置（`VITE_API_BASE_URL` 指向后端域名）
- [ ] `npm run build` 成功生成 `dist/`
- [ ] `web.config` 和 `server.js` 已创建
- [ ] `deploy-webapp.zip` 已成功上传
- [ ] 访问前端页面正常，无 404 错误
- [ ] 后端 CORS 已配置（包含前端域名）
- [ ] 登录、创建故事、上传媒体功能验证通过
- [ ] 查看实时日志，确认无错误

### 后续更新流程

修改代码后，重复以下步骤：

```bash
cd webapp
npm run build           # 重新构建
# 打包
Compress-Archive -Path @('dist', 'node_modules', 'web.config', 'server.js', 'package.json', 'package-lock.json') `
  -DestinationPath deploy-webapp.zip -Force

# 部署
az webapp deployment source config-zip \
  --resource-group mystory-rg \
  --name mystory-webapp \
  --src deploy-webapp.zip
```

---

## 选项：部署到 Azure Static Web Apps（更轻量）

如果不需要 Node.js 服务器的代理功能，可以改用 **Azure Static Web Apps**（更简单、更便宜）：

**部署方式**：本地构建 → SWA CLI 上传 `dist/`。

### 创建 Static Web App

```bash
az staticwebapp create \
  --name mystory-webapp \
  --resource-group mystory-rg \
  --location eastasia
```

### 部署

```bash
npm install -g @azure/static-web-apps-cli

swa deploy ./dist \
  --deployment-token <token> \
  --env production
```

> 优点：更便宜（免费套餐），CDN 加速。缺点：无法在服务器端处理路由。通常需要配置 `staticwebapp.config.json`。

---

## 目录结构

```
webapp/
├── public/
│   └── staticwebapp.config.json  # Azure SPA 路由回退配置（防刷新 404）
├── src/
│   ├── components/               # 共用 UI 组件
│   ├── lib/
│   │   ├── api.ts                # Axios 实例 + 所有 API 方法 + getMediaUrl
│   │   └── store.ts              # Zustand 全局状态
│   ├── pages/                    # 页面组件
│   │   ├── LoginPage.tsx
│   │   ├── HomePage.tsx
│   │   ├── TimelinePage.tsx
│   │   ├── CreateStoryPage.tsx
│   │   ├── StoryDetailPage.tsx
│   │   └── ProfilePage.tsx
│   ├── App.tsx                   # 路由配置
│   └── main.tsx                  # 入口
├── .env.production               # 生产环境变量（勿提交到 Git）
├── vite.config.ts                # Vite 配置（含开发代理）
└── package.json
```
