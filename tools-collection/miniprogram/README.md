# 微信小程序版 · 称骨游戏

微信小程序原生实现，与网页版功能对应，作为 `tools-collection` 的小程序端。

## 目录结构

```
miniprogram/
├── app.js / app.json / app.wxss   # 小程序入口与全局配置、样式
├── project.config.json            # 开发者工具项目配置（appid 为占位符）
├── sitemap.json
├── data/
│   ├── boneWeightData.js          # 年/月/日/时骨重数据（CommonJS）
│   └── themes.js                  # 主题配色
└── pages/
    ├── index/                     # 首页：工具入口
    └── bone-weight/               # 称骨游戏页面
```

## 运行方式

1. 打开微信开发者工具
2. 导入本目录 `miniprogram/`
3. 将 `project.config.json` 中的 `appid` 替换为自己的 AppID（或选择测试号）
4. 编译并预览

## 说明

- 数据通过 `require('../../data/boneWeightData.js')` 与 `require('../../data/themes.js')` 引入
- 主题切换结果保存在 `wx.setStorageSync('currentTheme', ...)`
