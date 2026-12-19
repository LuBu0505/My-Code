const express = require('express');
const path = require('path');
const http = require('http');
const https = require('https');
const app = express();

const PORT = process.env.PORT || 3000;
const DIST_DIR = path.join(__dirname, 'dist');

// 中间件：解析 JSON（为了后续代理）
app.use(express.json());

// 静态文件托管
app.use(express.static(DIST_DIR));

// 获取后端 API 基础 URL（支持环境变量或默认值）
const apiBaseUrl = process.env.VITE_API_BASE_URL || 'http://localhost:8000';

/**
 * API 代理转发到后端
 * 将前端的 /api/* 请求转发到后端
 */
app.use('/api', (req, res) => {
  try {
    const targetUrl = new URL(apiBaseUrl);
    const options = {
      hostname: targetUrl.hostname,
      port: targetUrl.port || (targetUrl.protocol === 'https:' ? 443 : 80),
      path: req.url,
      method: req.method,
      headers: req.headers,
    };

    // 移除 Host 和其他不必要的头部
    delete options.headers.host;

    const protocol = targetUrl.protocol === 'https:' ? https : http;

    const proxyReq = protocol.request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    });

    proxyReq.on('error', (e) => {
      console.error(`[API Proxy] Error:`, e.message);
      res.writeHead(502);
      res.end(JSON.stringify({ error: 'Bad Gateway' }));
    });

    req.pipe(proxyReq);
  } catch (err) {
    console.error('[API Proxy] Unexpected error:', err);
    res.writeHead(500);
    res.end(JSON.stringify({ error: 'Internal Server Error' }));
  }
});

/**
 * 媒体文件代理转发到后端
 * 将前端的 /uploads/* 请求转发到后端
 */
app.use('/uploads', (req, res) => {
  try {
    const targetUrl = new URL(apiBaseUrl);
    const options = {
      hostname: targetUrl.hostname,
      port: targetUrl.port || (targetUrl.protocol === 'https:' ? 443 : 80),
      path: req.url,
      method: req.method,
      headers: req.headers,
    };

    delete options.headers.host;

    const protocol = targetUrl.protocol === 'https:' ? https : http;

    const proxyReq = protocol.request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    });

    proxyReq.on('error', (e) => {
      console.error(`[Uploads Proxy] Error:`, e.message);
      res.writeHead(502);
      res.end('Bad Gateway');
    });

    req.pipe(proxyReq);
  } catch (err) {
    console.error('[Uploads Proxy] Unexpected error:', err);
    res.writeHead(500);
    res.end('Internal Server Error');
  }
});

/**
 * SPA 路由回退：所有未匹配的请求返回 index.html
 * 这样允许 React Router 在客户端处理路由
 */
app.get('*', (req, res) => {
  const indexPath = path.join(DIST_DIR, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      console.error('[SPA Fallback] Error sending index.html:', err);
      res.writeHead(500);
      res.end('Error loading page');
    }
  });
});

// 错误处理中间件
app.use((err, req, res, next) => {
  console.error('[Unhandled Error]', err);
  res.writeHead(500);
  res.end(JSON.stringify({ error: 'Internal Server Error' }));
});

// 启动服务器
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Server] Listening on port ${PORT}`);
  console.log(`[Server] Backend API: ${apiBaseUrl}`);
  console.log(`[Server] Serving static files from: ${DIST_DIR}`);
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM received, shutting down...');
  server.close(() => {
    console.log('[Server] Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('[Server] SIGINT received, shutting down...');
  server.close(() => {
    console.log('[Server] Server closed');
    process.exit(0);
  });
});
