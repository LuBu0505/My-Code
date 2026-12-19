# 网页版 · 命理探秘

基于原生 HTML / CSS / JavaScript 的古风命理工具网页。

## 目录结构

```
web/
├── index.html          # 首页：工具导航、四柱说明、甲子对照表、上次测算结果展示
├── bone-weight.html    # 称骨算命应用
├── lunar.js            # lunar-javascript 1.7.7（公历农历转换库）
├── data/
│   ├── boneWeights.json       # 年/月/日/时骨重表
│   ├── boneWeightSongs.json   # 称骨歌诀与解读（male / female）
│   └── themes.json            # 主题配色配置
└── README.md
```

## 运行方式

页面使用 `fetch()` 加载 `data/*.json`，请通过本地 HTTP 服务访问：

```bash
cd web

# Python
python -m http.server 8080

# 或 Node.js
npx serve .
```

浏览器访问 `http://localhost:8080/`。

## 称骨算命（bone-weight.html）

**输入**
- 公历 / 农历切换（农历选项由 `lunar.js` 转换）
- 年、月、日下拉选择
- 十二时辰选择
- 男命 / 女命

**输出**
- 四柱卡片：年柱、月柱、日柱、时柱的天干地支与各自骨重；年柱附干支拼音
- 总骨重与命理谶言、解读
- 点击任一柱，在其下方展开独立详情区（再次点击或点击关闭按钮收起）
- 每次测算将输入与结果输出为格式化后台日志到浏览器控制台（F12 查看），并保存最近 100 条到 `localStorage['boneWeightLogs']`

**数据约定**
- `lunar.js` 全局导出 `Solar`、`Lunar` 等对象，公历转农历调用 `Solar.fromYmd(year, month, day).getLunar()`
- 库返回的农历月份为负数时表示闰月，填入下拉框时取绝对值

## 主题

主题配置位于 `data/themes.json`：

| id | 名称 | 风格 |
|----|------|------|
| mystic | 星辰神秘 | 深邃星空，阴阳八卦 |
| jade | 翡翠古韵 | 翠玉生辉，古典雅致 |
| sunset | 丹霞云锦 | 落霞满天，云锦灿烂 |
| moonlight | 清辉月华 | 清辉如洗，月华如水 |
| royal | 皇家气度 | 紫禁威严，尊贵典雅 |
| lotus | 青莲出水 | 亭亭净植，超然物外 |

## 技术栈

- HTML5 + CSS3 + 原生 JavaScript
- Tailwind CSS（CDN）
- lunar-javascript 1.7.7（本地文件 `lunar.js`）
- Google Fonts（Ma Shan Zheng + Noto Serif SC）

## 免责声明

仅供娱乐参考，请勿用于任何决策依据。
