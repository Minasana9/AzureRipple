<div align="center">
  <img src="./src/assets/logo.png" alt="AzureRipple Logo" width="112" />
  <h1>AzureRipple</h1>
  <p><strong>清透「天蓝 + 樱花粉」马卡龙双色主题的本地 AI Agent 桌面宠物伴侣（V2.0.2）</strong></p>
  <p>基于 Tauri 2 + Rust + React 构建，纯本地运行、无云端依赖。支持自由导入自定义 / Codex 兼容宠物包，既可实时响应 8 款主流 AI Agent CLI 的工作状态，也能在日常无 Agent 时陪伴互动。</p>
</div>

[English](./README.md)

---

## 核心特性

### 视觉与交互设计
- **天蓝 + 樱花粉马卡龙双色主题**：以清透柔和的天蓝（`#6CC4EE`）与樱花粉（`#F9A8C9`）为主辅色调，搭配通透浅色渐变背景与高对比度文字，覆盖全部设置页面与控件。
- **自定义圆角毛玻璃菜单**：桌宠右键菜单与 Windows 任务栏托盘右键菜单均采用与主界面风格统一的自定义圆角渐变浮窗（`ContextMenuWindow`），告别老式系统菜单。
- **单实例防多开与秒开唤醒**：集成 `tauri-plugin-single-instance`，关闭主窗口后程序常驻系统托盘；左键单击托盘图标或再次启动 `AzureRipple.exe` 直接唤醒已有窗口，不会出现重复进程与重复托盘图标。
- **流畅原生拖拽与无闪烁启动**：Windows 端拖拽由系统原生 DWM `startDragging()` 接管，1:1 跟手无掉帧；主窗口加载完首帧后再一次性居中呈现，启动无透明空框闪烁。

### 9 行动作全覆盖与日常趣味互动
不连接 Agent 时，桌宠依然可以触发 `spritesheet.webp` 全部 9 行动画：
- **随机待机动作**：正常待机时每隔数秒随机穿插播放第 1、3、4、5、7、8、9 行动作，播放数秒后自动切回待机。
- **点击 / 连点 / 双击轮播互动**：点击桌宠可轮播挥手、跳跃、冒问号、抱牌查看、忙碌干活、委屈哭哭、左右溜达等动作并弹出短气泡台词；可在 [`src/lib/petPlayfulConfig.ts`](./src/lib/petPlayfulConfig.ts) 的 `CLICK_INTERACTION_PRESETS` 中自由修改台词与动作。
- **右键九宫格动作预览**：右键点击桌宠，在「切换动作 / 预览表情」九宫格中一键预览全部 9 行动作，支持一键恢复自动模式。

### AI Agent 实时状态联动
支持为以下 8 款 Agent CLI 一键安装/修复/卸载轻量本地 Hook，将提示、编辑、检查、等待确认、完成与报错实时映射为桌宠动画与消息气泡：

| Agent | 集成方式 | 默认配置路径 |
| --- | --- | --- |
| Claude Code | JSON Hooks | `~/.claude/settings.json` |
| Codex | JSON Hooks + 可信哈希值 | `~/.codex/hooks.json`, `~/.codex/config.toml` |
| Antigravity | JSON Hooks | `~/.gemini/config/hooks.json` |
| OpenCode | JS 插件 + 配置入口 | `~/.config/opencode/plugins/azureripple.js`, `~/.config/opencode/opencode.json` |
| Cursor | JSON Hooks | `~/.cursor/hooks.json` |
| Copilot CLI | JSON Hook 文件 | `~/.copilot/hooks/azureripple.json` |
| Pi | TypeScript 扩展 | `~/.pi/agent/extensions/azureripple/index.ts` |
| Gemini | JSON Hooks | `~/.gemini/settings.json` |

### 纯净自定义宠物与音效系统
- **零冗余内置宠物**：默认不捆绑内置宠物，保持列表整洁，支持直接从本地文件夹或 `~/.codex/pets` 导入符合 Codex 规范的宠物包（`pet.json` + `spritesheet.webp`），导入后自动在屏幕右下角显示桌宠。
- **全局与宠物专属音效**：内置 `AzureRipple` 音效包，支持自定义音效包及互动/Agent 状态音效开关。
- **配套创作 Skills**：提供 [`skills/azureripple-gen`](./skills/azureripple-gen/SKILL.md) 与 [`skills/azureripple-sound`](./skills/azureripple-sound/SKILL.md)，可配合生成自定义宠物精灵图与 11 段 MP3 音效包。

---

## 快速使用（Windows）

1. 直接运行项目根目录编译好的 `AzureRipple.exe`（可右键创建桌面快捷方式）。
2. 打开后在「宠物」页面点击 **导入**，选择你的本地宠物文件夹或 Codex 宠物目录即可在桌面显示桌宠。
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
├── assets/                        # 运行时内置音效资源
├── src/                           # React + TypeScript 前端
│   ├── PetWindow.tsx              # 桌宠渲染窗口与互动逻辑
│   ├── SettingsWindow.tsx         # 主设置中心（宠物 / Agent / 通用 / 关于）
│   ├── ContextMenuWindow.tsx      # 自定义圆角毛玻璃菜单（托盘 & 桌宠右键）
│   ├── lib/petPlayfulConfig.ts    # 9 行动作名称、随机待机与点击气泡台词配置
│   ├── hooks/                     # 状态分层、原生拖拽、趣味互动与音效 Hooks
│   └── styles.css                 # 天蓝 + 樱花粉马卡龙全局主题样式
├── src-tauri/                     # Tauri 2 + Rust 后端
│   ├── src/lib.rs                 # 应用启动、单实例控制、托盘与窗口管理
│   ├── src/pet_context_menu.rs    # 自定义菜单定位与事件派发
│   ├── src/agents/                # 8 款 Agent CLI 适配器与安全 Hook 管理
│   └── src/config_store.rs        # ~/.azureripple 本地配置与宠物包管理
├── skills/                        # 自定义宠物与音效包生成 Skills
└── docs/                          # 架构设计文档
```

---

## 本地安全与隐私

- 所有配置、宠物包、音效包与备份均存储在本地 `~/.azureripple`，无任何遥测或云端上传。
- 本地运行时事件服务仅绑定 `127.0.0.1`，启用 Bearer Token 校验与限流保护。
- 所有 Agent 配置文件修改前均执行自动备份与原子写入。

---

## 许可证

[MIT](./LICENSE)
