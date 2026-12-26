## AzureRose V2.0.0

### ✨ 新功能
- **应用内自动检查更新与一键升级**：
  - 集成 `tauri-plugin-updater` 与 `tauri-plugin-process`，在「关于」页面新增 **检查更新** 按钮。
  - 支持自动检测 GitHub Releases 最新版本、展示新版本号与更新日志；点击 **立即更新** 后实时显示下载进度条与百分比，安装完成后自动重启生效。
  - 内置友好的网络超时、代理异常及未找到 `latest.json` 错误提示，不会导致崩溃。
- **GitHub Actions 自动发版流水线**：
  - 新增 `.github/workflows/release.yml`，推送 `v*` / `V*` 标签即可自动构建 Windows 安装包、使用签名密钥签名并自动生成 `latest.json` 发布到 GitHub Release。

### 📦 使用方式（Windows）
1. 下载并运行 `AzureRose_2.0.0_x64-setup.exe` 安装包（或解压便携版 `AzureRose-V2.0.0-windows-x64.zip` 后运行 `AzureRose.exe`）。
2. 软件已内置 9 个 Lovelys 桌宠与默认音效包，开箱即用。
3. 后续版本可直接在「关于」页面点击 **检查更新** 一键升级。
