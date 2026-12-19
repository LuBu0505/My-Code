# 命理探秘 · 趣味工具集合（tools-collection）

一个可扩展的中国传统命理 / 趣味工具集合，采用古风神秘主题设计，包含 **网页版** 与 **微信小程序版** 两个实现。

> 仅供娱乐参考，命运掌握在自己手中。

## 项目结构

```
tools-collection/
├── README.md                  # 项目总览（本文件）
├── LICENSE                    # MIT 许可证
├── .gitignore
├── web/                       # 网页版（原生 HTML + CSS + JavaScript）
│   ├── index.html             # 首页 · 工具导航 + 四柱/甲子数据展示
│   ├── bone-weight.html       # 称骨算命（核心应用）
│   ├── lunar.js               # lunar-javascript 1.7.7（公历农历转换库，本地化）
│   ├── data/
│   │   ├── boneWeights.json       # 年/月/日/时骨重表
│   │   ├── boneWeightSongs.json   # 称骨歌诀及解读（男命/女命各 52 条）
│   │   └── themes.json            # 主题配色配置
│   └── README.md              # 网页版详细说明
└── miniprogram/               # 微信小程序版（原生 WXML/WXSS/JS）
    ├── app.js / app.json / app.wxss
    ├── project.config.json
    ├── sitemap.json
    ├── data/
    │   ├── boneWeightData.js  # 骨重数据（CommonJS 模块）
    │   └── themes.js          # 主题数据
    ├── pages/
    │   ├── index/             # 首页
    │   └── bone-weight/       # 称骨游戏
    └── README.md              # 小程序版说明
```

## 核心功能：称骨算命

基于袁天罡称骨术的在线测算工具：

- **日期输入**：支持公历 / 农历切换，年、月、日、时下拉选择，12 时辰制
- **四柱推算**：自动计算年柱、月柱、日柱、时柱的天干地支
- **骨重计算**：按男命 / 女命分别查表累加四柱骨重，得出总骨重
- **命理解读**：对照称骨歌诀给出谶言与解读
- **四柱详情**：点击四柱卡片展开独立详情区，再次点击收起；年柱显示干支拼音
- **后台运行日志**：每次测算将输入与结果以格式化日志输出到浏览器控制台，并保留最近 100 条于 `localStorage`（键名 `boneWeightLogs`）
- **视觉主题**：内置 6 套主题（星辰神秘 / 翡翠古韵 / 丹霞云锦 / 清辉月华 / 皇家气度 / 青莲出水），响应式适配移动端

## 快速开始

### 网页版

`bone-weight.html` 通过 `fetch()` 读取 `data/*.json`，需通过 HTTP 服务访问（直接以 `file://` 打开会被浏览器 CORS 拦截）：

```bash
cd web

# 方式一：Python
python -m http.server 8080

# 方式二：Node.js
npx serve .
```

然后浏览器访问 `http://localhost:8080/`。

### 微信小程序版

1. 使用微信开发者工具导入 `miniprogram/` 目录
2. 将 `project.config.json` 中的 `appid` 替换为自己的 AppID（或使用测试号）
3. 编译预览或上传

## 技术栈

| 版本 | 技术 |
|------|------|
| 网页版 | HTML5 / CSS3 / 原生 JavaScript、Tailwind CSS (CDN)、lunar-javascript 1.7.7、Google Fonts |
| 小程序版 | 微信小程序原生框架（WXML / WXSS / JS） |

## 扩展新工具

- **网页版**：新增一个 HTML 页面，并在 `index.html` 的工具列表中添加入口即可
- **小程序版**：在 `pages/` 下新增页面目录，在 `app.json` 的 `pages` 中注册，并更新首页工具列表

## 声明

称骨数据与传统谶言整理自公开资料，仅供娱乐参考，不构成任何决策依据。

## License

[MIT](./LICENSE)
