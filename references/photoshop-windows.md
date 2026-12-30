# 在 Windows 上搭出可编辑的 PSD

目录：[用现成脚本](#用现成脚本) · [清单格式](#清单格式) · [自己写脚本时的坑](#自己写脚本时的坑) · [检查](#检查)

## 用现成脚本

```powershell
powershell -ExecutionPolicy Bypass -File <skill>\scripts\build_psd.ps1 -Manifest C:\path\board.json
```

它通过 COM 接口让本机 Photoshop 执行 `build_psd.jsx`：建文档 → 逐层画 → 存 PSD → 导预览 PNG → 关掉重开，试改一处文字。先检查字体和文件，有缺的就一层都不画。看到 `ALL DONE` 才算成功，日志在成品旁边的 `.log.txt`。

先拿 `examples/manifest.json` 试一次，确认这台机器没问题（把 `examples` 复制到工作区再跑，别往 skill 文件夹里写东西）。

**已测和未测：** `build_psd.jsx` 在 Mac 版 Photoshop 2025 上测过，包括中文路径、SVG 置入、PSB、同名保护。`build_psd.ps1` 还没有在 Windows 上实际跑过，第一次用先跑示例。

跑不起来时：
- 在 Photoshop 里「文件 → 脚本 → 浏览…」选 `build_psd.jsx`，它会弹窗让你选清单。这条路不经过 PowerShell。
- 提示无法创建 COM 对象：Photoshop 没装好，或它和终端一个以管理员身份运行、另一个不是，两边要一致。
- 装了多个版本：`-ProgId` 可以指定，例如 `Photoshop.Application.190`，末尾数字随版本变化，用注册表查。
- 一直不动：Photoshop 可能弹着对话框。

运行期间不要操作 Photoshop。用户已经打开的文档，脚本不会保存、修改或关闭。

## 清单格式

UTF-8 的 JSON。单位毫米，原点左上角，后写的在上面。`file`、`out`、`preview` 可以用相对路径（从清单所在文件夹算）。路径用 `/`，文件名里不要有 `%`。

```json
{ "size": [900, 1200], "dpi": 200, "out": "board.psd", "preview": "board.png",
  "overwrite": false, "guides": { "x": [], "y": [] }, "layers": [ … ] }
```

超过 30000 像素或 2 GB 时，`out` 用 `.psb`。

| type | 字段 |
|---|---|
| `group` | `name`、`children`、`opacity`、`hidden` |
| `rect` `ellipse` | `x y w h`、`fill`、`stroke`、`strokeWidth`、`radius`、`dash`（线宽的倍数）、`gradient: {angle, style, stops: [[位置, 颜色, 不透明度]]}` |
| `text` | `text`、`x y`（首行基线）、`size`（毫米）、`font`（PostScript 名）、`color`、`align`、`leading`（毫米）、`tracking`、`vertical`、`runs: [[字数, {color, font, size}]]` |
| `image` | `file`、`x y w h`、`fit`：不写为拉满，`contain` 完整放下，`cover` 裁切填满并自动建画框，`focus: [0.5, 0.5]` 裁切位置，`shape: "ellipse"` 圆框 |

所有图层都能写 `opacity`（0–1）、`blend`（Photoshop 的混合模式 id，如 `multiply` `screen` `softLight` `linearDodge` `color`）、`clip`（剪贴到下一层）、`hidden`。

`image` 能放 PNG、JPG、SVG、PDF、AI、PSD，进去都是智能对象。复杂线稿用 SVG 放进去仍是矢量。需要对方改的字不要画在 SVG 里，单独做成 `text`。

查字体的 PostScript 名：在 Photoshop 里跑一段脚本遍历 `app.fonts`，或用 Python 的 fontTools 读 name 表第 6 项。名字和字体菜单里显示的往往不同。

脚本不支持的效果（图层样式、蒙版、调整图层）可以直接扩展 `build_psd.jsx`，把它复制到工作区再改。

## 自己写脚本时的坑

| 现象 | 原因和做法 |
|---|---|
| 中文变乱码 | Windows 上脚本文件可能按本地编码读。脚本只用 ASCII，中文写成 `\uXXXX`，或放进 UTF-8 的 JSON 再读 |
| 语法报错 | ExtendScript 是 ES3：没有 `let`、箭头函数、模板串，嵌套三元要加括号 |
| 全角标点挤成半角宽 | 中文字距不要用度量标准，用手动 |
| 灰度图置入后颜色变浅 | 先转成 RGB 再置入 |
| 相邻色块之间有一条细缝 | 毫米换像素不是整数，色块边缘要取整 |
| 小图放大后四边发虚 | 直接按成稿像素出图 |
| 置入后位置偏了 | 用智能对象四角的变换数据定位，不要用图层的 bounds，它不含透明边 |
| 图层跑进错误的组，或名字不对 | 新形状和文字会占用当前的空图层，要先放占位图层再清理 |
| 「颜色查找」层建出来了但没有效果 | 只写 .cube 不够，还要同时写入设备链接特性文件（.icc） |
| 网页预览和 PSD 的字宽不一样 | 预览要加载同一个字体文件，不要用浏览器的替代字体 |

## 检查

把 `preview` 图和你的设计预览放在一起看，重点看文字换行、渐变、混合模式。渐变会差一点，Photoshop 自己会再平滑一次。
