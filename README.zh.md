<div align="center">
  <img src="./src/assets/logo.png" alt="AzureRipple Logo" width="112" />
  <h1>AzureRipple</h1>
  <p><strong>清透「天蓝 + 樱花粉」马卡龙双色主题的纯净桌面宠物伴侣（V2.0.3）</strong></p>
  <p>基于 Tauri 2 + Rust + React 构建，纯本地运行、轻量无云端依赖。内置 9 只桌面宠物与默认音效包，支持自由导入自定义 / Codex 兼容宠物包、完整 9 行动作互动、拖文件临时暂存区、全屏自动躲猫猫与应用内自动更新。</p>
</div>

[English](./README.md)

---

## 核心特性

### 视觉与交互设计
- **天蓝 + 樱花粉马卡龙双色主题**：以清透柔和的天蓝（`#6CC4EE`）与樱花粉（`#F9A8C9`）为主辅色调，搭配通透浅色渐变背景与高对比度文字，覆盖全部设置页面与控件。
- **自定义圆角毛玻璃菜单**：桌宠右键菜单与 Windows 任务栏托盘右键菜单均采用与主界面风格统一的自定义圆角渐变浮窗（`ContextMenuWindow`），并支持智能避让桌宠位置与置顶显示。
- **单实例防多开与秒开唤醒**：集成 `tauri-plugin-single-instance`，关闭主窗口后常驻系统托盘；左键单击托盘图标或再次启动 `AzureRipple.exe` 直接唤醒已有窗口。
- **流畅原生拖拽、丝滑缩放与无闪烁启动**：Windows 端拖拽由原生 DWM `startDragging()` 接管；宠物尺寸滑块使用本地零延迟预览与 Windows 原生原子化居中缩放（`SetWindowPos`），不卡顿不瞬移；首帧加载完后再呈现窗口。

### 9 行动作全覆盖与日常趣味互动
- **随机待机动作**：正常待机时每隔数秒随机穿插播放第 1、3、4、5、7、8、9 行动作，播放数秒后自动切回待机。
- **点击 / 连点 / 双击轮播互动**：点击桌宠可轮播挥手、跳跃、冒问号、抱牌查看、忙碌干活、委屈哭哭、左右溜达等动作并弹出短气泡台词；可在 [`src/lib/petPlayfulConfig.ts`](./src/lib/petPlayfulConfig.ts) 的 `CLICK_INTERACTION_PRESETS` 中自由修改台词与动作。
- **右键九宫格动作预览与快捷切宠**：右键点击桌宠即可切换宠物、打开文件暂存区或预览全部 9 行动作（拖拽期间保持当前自选动作）。
- **定时随机切换宠物**：可在「通用」开启每 10 分钟让当前桌宠跑出屏幕、随机换另一只桌宠跑进来。
- **拖文件接住 → 临时文件暂存区**：支持把电脑文件直接拖给桌宠暂存（仅记录路径不占磁盘空间），支持复制路径、打开所在目录、移除及拖出到其他应用。
- **全屏自动躲猫猫 & 开机自启动**：检测全屏游戏（含无边框）、看剧或演示时自动缩起隐藏；支持在「通用 → 系统」中开关开机自启。

### 内置与自定义宠物及音效系统
- **内置 9 只桌面宠物**：开箱即用，同时支持从本地文件夹或 `~/.codex/pets` 导入符合 Codex 规范的宠物包（`pet.json` + `spritesheet.webp`）。
- **全局与自定义音效**：内置 `AzureRipple` 音效包，支持自定义音效包及互动音效开关。
- **应用内自动更新**：在「关于」页面一键检查 GitHub Releases 新版本、查看更新日志并实时进度下载重启安装。
- **配套创作 Skills**：提供 [`skills/azureripple-gen`](./skills/azureripple-gen/SKILL.md) 与 [`skills/azureripple-sound`](./skills/azureripple-sound/SKILL.md)，可配合生成自定义宠物精灵图与 11 段 MP3 音效包。

---

## 快速使用（Windows）

1. 直接运行项目根目录编译好的 `AzureRipple.exe`（或使用 GitHub Releases 安装包安装）。
2. 右键桌宠即可切换宠物、预览动作或打开文件暂存区；在「宠物」页面可导入更多自定义宠物包。
3. **托盘交互**：左键点击任务栏托盘图标打开/聚焦主界面，右键点击弹出圆角快捷菜单。

---

## 开发与构建

环境要求：[Rust](https://www.rust-lang.org/tools/install)（Cargo）、[Node.js](https://nodejs.org/)（含 Corepack / pnpm）。

```powershell
# 安装前端依赖
corepack pnpm install

# 开发模式
corepack pnpm tauri:dev

# 构建前端并编译独立发布版 AzureRipple.exe（内嵌前端资源）
corepack pnpm build
cargo build --manifest-path src-tauri/Cargo.toml --release --features tauri/custom-protocol --bin AzureRipple
Copy-Item src-tauri\target\release\AzureRipple.exe .\AzureRipple.exe -Force
```

---

## 项目结构

```text
AzureRipple/
├── AzureRipple.exe                  # Windows 发布版可执行文件（构建后生成）
├── assets/                          # 运行时内置宠物与音效资源
├── src/                             # React + TypeScript 前端
│   ├── PetWindow.tsx                # 桌宠渲染窗口与互动逻辑
│   ├── SettingsWindow.tsx           # 主设置中心（宠物 / 通用 / 关于）
│   ├── ContextMenuWindow.tsx        # 自定义圆角毛玻璃菜单（托盘 & 桌宠右键）
│   ├── lib/petPlayfulConfig.ts      # 9 行动作名称、随机待机与点击气泡台词配置
│   ├── hooks/                       # 状态分层、原生拖拽、文件暂存区、轮换与音效 Hooks
│   └── styles.css                   # 天蓝 + 樱花粉马卡龙全局主题样式
├── src-tauri/                       # Tauri 2 + Rust 后端
│   ├── src/lib.rs                   # 应用启动、单实例控制、托盘与窗口管理
│   ├── src/pet_context_menu.rs      # 自定义菜单定位与事件派发
│   ├── src/file_shelf.rs            # 拖文件临时暂存区与原生 OLE 拖出
│   ├── src/fullscreen_guard.rs      # 全屏 / 无边框全屏检测
│   ├── src/autostart.rs             # Windows 开机自启注册表管理
│   └── src/config_store.rs          # ~/.azureripple 本地配置与宠物包管理
├── skills/                          # 自定义宠物与音效包生成 Skills
└── docs/                            # 架构设计文档
```

---

## 本地安全与隐私

- 所有配置、宠物包与音效包均存储在本地 `~/.azureripple`，无任何遥测或云端上传。
- 不再启动后台本地 HTTP 服务或注入外部工具钩子，占用更低、更纯净。

---

## 许可证

[MIT](./LICENSE)
