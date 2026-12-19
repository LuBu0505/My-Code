# MyStory 部署指南

本文档详细说明如何在不同环境中部署 MyStory 项目。

## 目录

1. [环境要求](#环境要求)
2. [快速部署](#快速部署)
3. [详细部署步骤](#详细部署步骤)
4. [生产环境配置](#生产环境配置)
5. [性能优化](#性能优化)
6. [监控与维护](#监控与维护)
7. [故障排除](#故障排除)

## 环境要求

### 硬件要求
- CPU: 2 核以上
- 内存: 4GB 以上
- 磁盘: 50GB 以上（根据文件存储需求调整）

### 软件要求
- **操作系统**: Ubuntu 20.04 LTS / CentOS 8 / Windows Server 2019+
- **Python**: 3.9+
- **PostgreSQL**: 13+
- **Node.js**: 14+（用于构建小程序）
- **微信开发者工具**（仅开发环境）

### 网络要求
- 开放端口: 8000（API）、443（HTTPS）
- 域名解析到服务器 IP
- SSL 证书（生产环境必需）

## 快速部署

### Docker 快速部署（推荐）

```bash
# 1. 克隆项目
git clone <repository-url>
cd mystory

# 2. 创建环境变量文件
cp backend/.env.example backend/.env

# 3. 编辑配置文件
# 修改 backend/.env 中的数据库连接、密钥等

# 4. 使用 Docker Compose 启动
cd backend
docker-compose up -d

# 5. 查看日志
docker-compose logs -f
```

### 一键部署脚本

```bash
#!/bin/bash
# deploy.sh

# 安装依赖
apt-get update
apt-get install -y python3 python3-pip postgresql nginx

# 创建数据库
sudo -u postgres psql -c "CREATE DATABASE mystory;"
sudo -u postgres psql -c "CREATE USER mystory_user WITH PASSWORD 'your_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE mystory TO mystory_user;"

# 安装 Python 依赖
cd /opt/mystory/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件

# 启动服务
python run.py &
```

## 详细部署步骤

### 1. 服务器准备

```bash
# 更新系统
sudo apt update && sudo apt upgrade -y

# 安装基础工具
sudo apt install -y curl wget git vim htop
```

### 2. 安装 PostgreSQL

```bash
# Ubuntu/Debian
sudo apt install -y postgresql postgresql-contrib

# 启动服务
sudo systemctl start postgresql
sudo systemctl enable postgresql

# 创建数据库和用户
sudo -u postgres psql -c "CREATE DATABASE mystory;"
sudo -u postgres psql -c "CREATE USER mystory_user WITH PASSWORD 'your_secure_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE mystory TO mystory_user;"
```

### 3. 安装 Python 环境

```bash
# 安装 Python 3.9+
sudo apt install -y python3.9 python3.9-venv python3.9-dev

# 创建项目目录
sudo mkdir -p /opt/mystory
sudo chown -R $USER:$USER /opt/mystory

# 克隆项目
git clone <repository-url> /opt/mystory
cd /opt/mystory
```

### 4. 配置后端服务

```bash
cd backend

# 创建虚拟环境
python3.9 -m venv venv
source venv/bin/activate

# 安装依赖
pip install --upgrade pip
pip install -r requirements.txt

# 创建环境变量
cp .env.example .env
```

编辑 `.env` 文件：

```env
# 数据库配置
DATABASE_URL=postgresql+asyncpg://mystory_user:your_secure_password@localhost:5432/mystory

# JWT 密钥（使用 openssl 生成）
SECRET_KEY=$(openssl rand -hex 32)

# 微信小程序配置
WX_APP_ID=your_wx_app_id
WX_APP_SECRET=your_wx_app_secret

# 生产环境配置
DEBUG=false
APP_HOST=0.0.0.0
APP_PORT=8000
MAX_FILE_SIZE_MB=100

# CORS 配置
ALLOWED_ORIGINS=https://your-domain.com,https://your-wechat-app.com
```

### 5. 初始化数据库

```bash
# 激活虚拟环境
source venv/bin/activate

# 运行初始化脚本
python scripts/init_db.py

# 创建管理员用户（可选）
python scripts/create_admin.py
```

### 6. 配置 Nginx 反向代理

```bash
# 安装 Nginx
sudo apt install -y nginx

# 创建 Nginx 配置文件
sudo nano /etc/nginx/sites-available/mystory
```

添加以下配置：

```nginx
upstream mystory_backend {
    server 127.0.0.1:8000;
}

server {
    listen 80;
    server_name your-domain.com;
    
    # 重定向到 HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    # SSL 证书路径
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    
    # SSL 配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    
    # 客户端上传文件大小限制
    client_max_body_size 100M;
    
    location / {
        proxy_pass http://mystory_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket 支持
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    
    # 静态文件服务
    location /uploads/ {
        alias /opt/mystory/backend/uploads/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
    
    # API 文档
    location /docs {
        proxy_pass http://mystory_backend/docs;
    }
}
```

启用配置：

```bash
sudo ln -s /etc/nginx/sites-available/mystory /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 7. 配置 SSL 证书

```bash
# 安装 Certbot
sudo apt install -y certbot python3-certbot-nginx

# 获取证书
sudo certbot --nginx -d your-domain.com

# 设置自动续期
sudo certbot renew --dry-run
```

### 8. 配置系统服务

创建 systemd 服务文件：

```bash
sudo nano /etc/systemd/system/mystory.service
```

添加以下内容：

```ini
[Unit]
Description=MyStory Backend Service
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/opt/mystory/backend
Environment="PATH=/opt/mystory/backend/venv/bin"
ExecStart=/opt/mystory/backend/venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=mystory

# 安全设置
PrivateTmp=true
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/opt/mystory/backend/uploads

[Install]
WantedBy=multi-user.target
```

启动服务：

```bash
sudo systemctl daemon-reload
sudo systemctl start mystory
sudo systemctl enable mystory
sudo systemctl status mystory
```

### 9. 配置日志轮转

```bash
sudo nano /etc/logrotate.d/mystory
```

添加：

```bash
/var/log/mystory/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 640 www-data adm
    sharedscripts
    postrotate
        systemctl reload mystory > /dev/null 2>&1 || true
    endscript
}
```

## 生产环境配置

### 安全配置

1. **防火墙设置**

```bash
# 只开放必要端口
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

2. **数据库安全**

```sql
-- 限制连接数
ALTER SYSTEM SET max_connections = 100;

-- 启用 SSL
ALTER SYSTEM SET ssl = on;

-- 定期备份
pg_dump -U mystory_user mystory > backup_$(date +%Y%m%d).sql
```

3. **文件权限**

```bash
# 设置上传目录权限
sudo chown -R www-data:www-data /opt/mystory/backend/uploads
sudo chmod -R 750 /opt/mystory/backend/uploads

# 禁止执行上传的文件
sudo find /opt/mystory/backend/uploads -type f -exec chmod -x {} \;
```

### 性能优化

1. **数据库优化**

```sql
-- 创建索引
CREATE INDEX idx_stories_user_id ON stories(user_id);
CREATE INDEX idx_stories_happened_at ON stories(happened_at);
CREATE INDEX idx_media_files_story_id ON media_files(story_id);
```

2. **FastAPI 配置**

```python
# 修改 app/main.py
app = FastAPI(
    title="MyStory API",
    version="1.0.0",
    docs_url=None,  # 生产环境关闭文档
    redoc_url=None,
    openapi_url=None,
)
```

3. **Gunicorn 配置**

```bash
# 使用 Gunicorn 代替 uvicorn
pip install gunicorn

# 启动命令
gunicorn -w 4 -k uvicorn.workers.UvicornWorker app.main:app \
    --bind 0.0.0.0:8000 \
    --access-logfile - \
    --error-logfile - \
    --timeout 120 \
    --keep-alive 5
```

### 监控配置

1. **安装监控工具**

```bash
# 安装 Prometheus Node Exporter
wget https://github.com/prometheus/node_exporter/releases/download/v1.5.0/node_exporter-1.5.0.linux-amd64.tar.gz
tar xvfz node_exporter-1.5.0.linux-amd64.tar.gz
cd node_exporter-1.5.0.linux-amd64
sudo ./node_exporter &
```

2. **配置日志监控**

```bash
# 安装 Logwatch
sudo apt install -y logwatch

# 配置日志分析
sudo nano /etc/logwatch/conf/logwatch.conf
```

3. **健康检查端点**

```python
# 在 app/main.py 中添加
@app.get("/health")
async def health_check():
    # 检查数据库连接
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_status = "healthy"
    except Exception:
        db_status = "unhealthy"
    
    # 检查磁盘空间
    stat = os.statvfs(settings.UPLOAD_DIR)
    disk_free = stat.f_bavail * stat.f_frsize
    disk_status = "healthy" if disk_free > 1_000_000_000 else "warning"
    
    return {
        "status": "healthy" if db_status == "healthy" else "unhealthy",
        "database": db_status,
        "disk": disk_status,
        "timestamp": datetime.utcnow().isoformat()
    }
```

## 微信小程序配置

### 1. 小程序后台配置

1. 登录 [微信公众平台](https://mp.weixin.qq.com/)
2. 进入「开发」->「开发设置」
3. 配置服务器域名：
   - request 合法域名：`https://your-domain.com`
   - uploadFile 合法域名：`https://your-domain.com`
   - downloadFile 合法域名：`https://your-domain.com`
4. 配置业务域名（如果需要）

### 2. 小程序发布流程

1. 在微信开发者工具中完成开发
2. 点击「上传」按钮提交代码
3. 在微信公众平台提交审核
4. 审核通过后发布

## 备份与恢复

### 数据库备份

```bash
#!/bin/bash
# backup.sh

BACKUP_DIR="/opt/backups/mystory"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/mystory_${DATE}.sql"

# 创建备份目录
mkdir -p $BACKUP_DIR

# 备份数据库
pg_dump -U mystory_user mystory > $BACKUP_FILE

# 压缩备份
gzip $BACKUP_FILE

# 保留最近30天的备份
find $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete

echo "备份完成: ${BACKUP_FILE}.gz"
```

### 文件备份

```bash
#!/bin/bash
# backup_files.sh

BACKUP_DIR="/opt/backups/mystory_files"
DATE=$(date +%Y%m%d)

# 创建备份目录
mkdir -p "${BACKUP_DIR}/${DATE}"

# 备份上传文件
rsync -av /opt/mystory/backend/uploads/ "${BACKUP_DIR}/${DATE}/uploads/"

# 备份配置文件
cp /opt/mystory/backend/.env "${BACKUP_DIR}/${DATE}/"

echo "文件备份完成"
```

### 恢复数据

```bash
# 恢复数据库
gunzip -c backup.sql.gz | psql -U mystory_user mystory

# 恢复文件
rsync -av backup_dir/uploads/ /opt/mystory/backend/uploads/
```

## 故障排除

### 常见问题

1. **服务无法启动**

```bash
# 查看日志
sudo journalctl -u mystory -f

# 检查端口占用
sudo netstat -tlnp | grep :8000

# 检查环境变量
sudo cat /opt/mystory/backend/.env
```

2. **数据库连接失败**

```bash
# 检查 PostgreSQL 服务
sudo systemctl status postgresql

# 测试连接
psql -h localhost -U mystory_user -d mystory

# 查看数据库日志
sudo tail -f /var/log/postgresql/postgresql-*.log
```

3. **文件上传失败**

```bash
# 检查权限
ls -la /opt/mystory/backend/uploads/

# 检查磁盘空间
df -h

# 检查 Nginx 配置
sudo nginx -t
```

### 性能问题排查

1. **慢查询分析**

```sql
-- 查看慢查询
SELECT * FROM pg_stat_activity WHERE state = 'active';

-- 查看表大小
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) 
FROM pg_tables 
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

2. **监控 API 性能**

```python
# 安装监控中间件
pip install prometheus-client

# 在 app/main.py 中添加
from prometheus_client import Counter, Histogram, generate_latest

REQUEST_COUNT = Counter('http_requests_total', 'Total HTTP Requests')
REQUEST_LATENCY = Histogram('http_request_duration_seconds', 'HTTP request latency')
```

## 更新部署

### 常规更新

```bash
#!/bin/bash
# deploy_update.sh

cd /opt/mystory

# 拉取最新代码
git pull origin main

# 更新依赖
cd backend
source venv/bin/activate
pip install -r requirements.txt

# 运行数据库迁移
alembic upgrade head

# 重启服务
sudo systemctl restart mystory

echo "更新完成"
```

### 版本回滚

```bash
#!/bin/bash
# rollback.sh

cd /opt/mystory

# 回滚到指定版本
git reset --hard <commit-hash>

# 恢复数据库备份
gunzip -c backup.sql.gz | psql -U mystory_user mystory

# 重启服务
sudo systemctl restart mystory

echo "回滚完成"
```

## 安全审计清单

- [ ] 定期更新系统和软件包
- [ ] 检查日志中的异常活动
- [ ] 审查数据库访问权限
- [ ] 验证 SSL 证书有效性
- [ ] 测试备份恢复流程
- [ ] 扫描安全漏洞
- [ ] 审核第三方依赖
- [ ] 检查文件上传安全

---

**注意**: 生产环境部署前，请确保完成所有安全配置和性能优化。建议在测试环境充分验证后再部署到生产环境。

如需帮助，请参考 [README.md](README.md) 或提交 Issue。