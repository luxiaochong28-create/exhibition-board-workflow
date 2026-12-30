# 展板工作流 exhibition-board-workflow

给 Antigravity 用的 skill，做建筑、室内、景观、环艺类展板。它管流程和质量底线：先收齐资料，资料一到就开工，自主设计、制图、拼板、自查，最后交付可编辑的 PSD 或 PDF。版式、配色、风格由智能体按项目自己决定，没有固定模板。

## 安装（Windows）

在 PowerShell 里运行，装好后所有项目都能用：

```powershell
git clone https://github.com/luxiaochong28-create/exhibition-board-workflow.git "$HOME\.gemini\config\skills\exhibition-board-workflow"
```

没装 Git 就点页面上的 Code → Download ZIP，解压后把文件夹改名为 `exhibition-board-workflow`，放进 `C:\Users\你的用户名\.gemini\config\skills\`。确认能看到 `…\skills\exhibition-board-workflow\SKILL.md`，中间不要多套一层。

只想给某一个项目用，就放到 `项目文件夹\.agents\skills\`。

## 使用

新开一个对话，说「帮我做展板」，或者输入 `/exhibition-board-workflow`。最少准备四样：**项目说明、地理位置、图纸、成品规格**。完整清单在 [resources/intake-form.md](resources/intake-form.md)。

想严格照某张参考图做，就明说；不说的话它会自己设计。

## 电脑上要有

- 要交可编辑 PSD 的话，得装 Photoshop。
- 用到的字体要先装好。

## 第一次用

先让它「用 skill 里的示例清单试搭一个 PSD」。搭图层的脚本在 Mac 版 Photoshop 2025 上测过，自动连接 Windows 版 Photoshop 的部分还没有实测。连不上时，在 Photoshop 里用「文件 → 脚本 → 浏览…」手动运行 `scripts/build_psd.jsx`。

## 里面有什么

| 文件 | 用途 |
|---|---|
| `SKILL.md` | 工作流正文 |
| `resources/intake-form.md` | 开工前的资料清单，以及缺了怎么补 |
| `references/accuracy.md` | 图纸、数据、地图、图表怎么保证准确 |
| `references/photoshop-windows.md` | 在 Windows 上搭 PSD 的方法和坑 |
| `scripts/` | 可选的搭 PSD 脚本，只管图层，不管设计 |
| `examples/` | 试运行用的小例子 |
