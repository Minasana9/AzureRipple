<div align="center">
  <img src="./src/assets/logo.png" alt="AzureRipple Logo" width="112" />
  <h1>AzureRipple</h1>
  <p><strong>A Sky Blue + Sakura Pink local-first AI Agent desktop companion (V2.0.1)</strong></p>
  <p>Built with Tauri 2, Rust, and React. Lightweight, local-first, no cloud. Import custom or Codex-compatible pet packages, react in real time to 8 AI Agent CLIs, and enjoy full 9-row animations even without an Agent connected.</p>
</div>

[简体中文](./README.zh.md)

---

## Features

### Visuals & Desktop Ergonomics
- **Sky Blue + Sakura Pink Macaron Theme**: Soft translucent Sky Blue (`#6CC4EE`) and Sakura Pink (`#F9A8C9`) dual-color palette with subtle frosted gradients and crisp readable contrast across all settings views and controls.
- **Custom Frosted Rounded Menus**: Both the pet right-click menu and the Windows system tray right-click menu use a custom frameless rounded macaron popup (`ContextMenuWindow`) matching the app theme instead of legacy native Win32 menus.
- **Single-Instance & Instant Reopen**: Powered by `tauri-plugin-single-instance`. Closing the settings window hides it to the tray; left-clicking the tray icon or launching `AzureRipple.exe` again immediately focuses the existing window without spawning duplicate processes or tray icons.
- **Smooth Native Dragging & Flicker-Free Startup**: Windows pet dragging hands off directly to native DWM `startDragging()` for zero-lag 1:1 cursor tracking, and windows reveal only after the first frame is painted.

### Full 9-Row Animations & Daily Interactions
Even when no AI Agent is connected, all 9 rows of `spritesheet.webp` come alive:
- **Random Idle Variety**: Periodically plays actions from rows 1, 3, 4, 5, 7, 8, and 9 during idle time, then smoothly returns to idle.
- **Click / Double-Click Variety & Speech Bubbles**: Clicking or double-clicking cycles/randomizes playful reactions (waving, jumping, questioning, reviewing, working, crying, strolling) with short speech bubbles. Customize lines and timings anytime in [`src/lib/petPlayfulConfig.ts`](./src/lib/petPlayfulConfig.ts) (`CLICK_INTERACTION_PRESETS`).
- **Right-Click 3×3 Action Preview**: Right-click the pet to open the inline 3×3 action preview grid covering all 9 rows, plus a one-click return to auto mode.

### Real-Time AI Agent Integrations
Toggle any supported Agent CLI in Settings to install, repair, or remove a lightweight local hook that mirrors prompts, editing, inspecting, waiting, completion, and errors onto your desktop pet:

| Agent | Integration | Default config path |
| --- | --- | --- |
| Claude Code | JSON hooks | `~/.claude/settings.json` |
| Codex | JSON hooks + trusted hook hashes | `~/.codex/hooks.json`, `~/.codex/config.toml` |
| Antigravity | JSON hooks | `~/.gemini/config/hooks.json` |
| OpenCode | JS plugin + config entry | `~/.config/opencode/plugins/azureripple.js`, `~/.config/opencode/opencode.json` |
| Cursor | JSON hooks | `~/.cursor/hooks.json` |
| Copilot CLI | JSON hook file | `~/.copilot/hooks/azureripple.json` |
| Pi | TypeScript extension | `~/.pi/agent/extensions/azureripple/index.ts` |
| Gemini | JSON hooks | `~/.gemini/settings.json` |

### Clean Custom Pets & Sound Packs
- **Zero Bundled Clutter**: No pre-bundled built-in pets by default. Import your own Codex-compatible pet packages (`pet.json` + `spritesheet.webp`) from local folders or `~/.codex/pets`; the pet window automatically positions and appears at the bottom-right upon import.
- **Sound Packs**: Ships with the built-in `AzureRipple` sound pack and supports custom or per-pet sound packs.
- **Creation Skills**: Includes [`skills/azureripple-gen`](./skills/azureripple-gen/SKILL.md) and [`skills/azureripple-sound`](./skills/azureripple-sound/SKILL.md) for generating custom pet spritesheets and 11-clip MP3 sound packs.

---

## Quick Start (Windows)

1. Run `AzureRipple.exe` directly from the project root (or create a desktop shortcut to it).
2. Open **Pets → Import** to add your local or Codex-compatible pet packages.
3. **Tray Controls**: Left-click the tray icon to open/focus AzureRipple; right-click for the custom frosted quick menu.

---

## Development & Build

Prerequisites: [Rust](https://www.rust-lang.org/tools/install) (Cargo) and [Node.js](https://nodejs.org/) (with Corepack / pnpm).

```powershell
# Install frontend dependencies
corepack pnpm install

# Development mode
corepack pnpm tauri:dev

# Build frontend & standalone release AzureRipple.exe (embedded frontend)
corepack pnpm build
cargo build --manifest-path src-tauri/Cargo.toml --release --features tauri/custom-protocol --bin AzureRipple
Copy-Item src-tauri\target\release\AzureRipple.exe .\AzureRipple.exe -Force
```

---

## Project Layout

```text
AzureRipple/
├── AzureRipple.exe                  # Standalone Windows release executable
├── assets/                        # Runtime bundled sound pack assets
├── src/                           # React + TypeScript frontend
│   ├── PetWindow.tsx              # Floating pet renderer & interaction engine
│   ├── SettingsWindow.tsx         # Settings center (Pets / Agents / General / About)
│   ├── ContextMenuWindow.tsx      # Custom frosted popup menu (Tray & Pet right-click)
│   ├── lib/petPlayfulConfig.ts    # 9-row labels, random idle & click bubble presets
│   ├── hooks/                     # Layered state, native drag, playful behavior & sounds
│   └── styles.css                 # Sky Blue + Sakura Pink macaron theme styles
├── src-tauri/                     # Tauri 2 + Rust backend
│   ├── src/lib.rs                 # Startup, single-instance guard, tray & window mgmt
│   ├── src/pet_context_menu.rs    # Custom menu positioning & action dispatch
│   ├── src/agents/                # 8 Agent CLI adapters with atomic backups
│   └── src/config_store.rs        # ~/.azureripple config, pet & sound package manager
├── skills/                        # Skills for generating custom pets & sound packs
└── docs/                          # Technical architecture docs
```

---

## Security & Privacy

- All preferences, pet packages, sound packs, and hook backups live locally in `~/.azureripple` with zero telemetry.
- The local runtime event server binds strictly to `127.0.0.1` with Bearer token authentication and rate limiting.
- All Agent config mutations create backups first and use atomic file writes.

---

## License

[MIT](./LICENSE)
