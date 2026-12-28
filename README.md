<div align="center">
  <img src="./src/assets/logo.png" alt="AzureRipple Logo" width="112" />
  <h1>AzureRipple</h1>
  <p><strong>A Sky Blue + Sakura Pink local-first desktop pet companion (V2.0.3)</strong></p>
  <p>Built with Tauri 2, Rust, and React. Lightweight, local-first, no cloud. Ships with 9 built-in pets and supports custom or Codex-compatible pet packages, full 9-row animations, a drag-and-drop file shelf, fullscreen hide-and-seek, and in-app auto-updates.</p>
</div>

[简体中文](./README.zh.md)

---

## Features

### Visuals & Desktop Ergonomics
- **Sky Blue + Sakura Pink Macaron Theme**: Soft translucent Sky Blue (`#6CC4EE`) and Sakura Pink (`#F9A8C9`) dual-color palette with subtle frosted gradients and crisp readable contrast across all settings views and controls.
- **Custom Frosted Rounded Menus**: Both the pet right-click menu and the Windows system tray right-click menu use a custom frameless rounded macaron popup (`ContextMenuWindow`) matching the app theme instead of legacy native Win32 menus.
- **Single-Instance & Instant Reopen**: Powered by `tauri-plugin-single-instance`. Closing the settings window hides it to the tray; left-clicking the tray icon or launching `AzureRipple.exe` again immediately focuses the existing window without spawning duplicate processes or tray icons.
- **Smooth Native Dragging, Atomic Resize & Flicker-Free Startup**: Windows pet dragging hands off directly to native DWM `startDragging()` with jitter-free direction hysteresis; resizing via the Pet Size slider uses atomic `SetWindowPos` updates for zero teleport; windows reveal only after the first frame is painted.

### Full 9-Row Animations & Daily Interactions
- **Random Idle Variety**: Periodically plays actions from rows 1, 3, 4, 5, 7, 8, and 9 during idle time, then smoothly returns to idle.
- **Click / Double-Click Variety & Speech Bubbles**: Clicking or double-clicking cycles/randomizes playful reactions with short speech bubbles. Customize lines and timings anytime in [`src/lib/petPlayfulConfig.ts`](./src/lib/petPlayfulConfig.ts) (`CLICK_INTERACTION_PRESETS`).
- **Right-Click 3×3 Action Preview & Pet Switcher**: Right-click the pet to preview all 9 animation rows (preserved even while dragging), switch pets, or toggle the File Shelf.
- **10-Minute Relay Auto-Rotate**: Optional setting to send the current pet running off-screen every 10 minutes and bring in another random pet.
- **Drag-and-Drop File Shelf**: Drop files onto the pet to stash their paths temporarily without copying disk files; open, copy path, remove, or drag back out anytime.
- **Fullscreen Hide-and-Seek & Autostart**: Automatically tucks away during fullscreen games (including borderless), videos, or presentations, and supports optional launch at Windows startup.

### Built-In & Custom Pets & Sound Packs
- **9 Built-In Pets**: Ready to use out of the box, plus support for importing custom Codex-compatible pet packages (`pet.json` + `spritesheet.webp`) from local folders or `~/.codex/pets`.
- **Sound Packs**: Ships with the built-in `AzureRipple` sound pack and supports custom sound packs.
- **In-App Auto-Updater**: Check for new GitHub Releases, review notes, download with live progress, and auto-relaunch from **About**.
- **Creation Skills**: Includes [`skills/azureripple-gen`](./skills/azureripple-gen/SKILL.md) and [`skills/azureripple-sound`](./skills/azureripple-sound/SKILL.md) for generating custom pet spritesheets and 11-clip MP3 sound packs.

---

## Quick Start (Windows)

1. Run `AzureRipple.exe` directly from the project root (or install via the GitHub Releases setup exe).
2. Right-click the pet to switch pets, preview actions, or open the File Shelf.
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
├── assets/                          # Runtime bundled built-in pets & sound pack assets
├── src/                             # React + TypeScript frontend
│   ├── PetWindow.tsx                # Floating pet renderer & interaction engine
│   ├── SettingsWindow.tsx           # Settings center (Pets / General / About)
│   ├── ContextMenuWindow.tsx        # Custom frosted popup menu (Tray & Pet right-click)
│   ├── lib/petPlayfulConfig.ts      # 9-row labels, random idle & click bubble presets
│   ├── hooks/                       # Layered state, native drag, file shelf, relay & sounds
│   └── styles.css                   # Sky Blue + Sakura Pink macaron theme styles
├── src-tauri/                       # Tauri 2 + Rust backend
│   ├── src/lib.rs                   # Startup, single-instance guard, tray & window mgmt
│   ├── src/pet_context_menu.rs      # Custom menu positioning & action dispatch
│   ├── src/file_shelf.rs            # Drag-and-drop file shelf & OLE drag-out
│   ├── src/fullscreen_guard.rs      # Fullscreen / borderless game detection
│   ├── src/autostart.rs             # Windows startup registry toggle
│   └── src/config_store.rs          # ~/.azureripple config, pet & sound package manager
├── skills/                          # Skills for generating custom pets & sound packs
└── docs/                            # Technical architecture docs
```

---

## Security & Privacy

- All preferences, pet packages, and sound packs live locally in `~/.azureripple` with zero telemetry.
- No background HTTP server or external hook injection runs at startup.

---

## License

[MIT](./LICENSE)
