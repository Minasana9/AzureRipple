; TwicePal custom NSIS installer styling (included before MUI pages in Tauri 2.13.1)

; Soft blush-white brand palette matching TwicePal settings window
!define MUI_BGCOLOR "FFF7FA"
!define MUI_TEXTCOLOR "362838"

; Place the custom TwicePal logo banner on the right side of inner headers
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADER_TRANSPARENT_TEXT

; Soft blush log area on the installing progress page
!define MUI_INSTFILESPAGE_COLORS "362838 FFF9FB"
!define MUI_INSTFILESPAGE_PROGRESSBAR "colored"

; Welcome page copy (generous 3-line title box for high-DPI displays)
!define MUI_WELCOMEPAGE_TITLE_3LINES
!define MUI_WELCOMEPAGE_TITLE "欢迎使用 TwicePal 安装向导"
!define MUI_WELCOMEPAGE_TEXT "TWICE 9 只 Lovely 桌面应援伙伴已准备就绪！$\r$\n$\r$\n• 内置 9 位成员专属 Lovely 与应援色主题$\r$\n• 打字互动 / 听歌应援 / 文件暂存 / 全屏避让$\r$\n• 分宠物自定义音效与每日自动更新提醒$\r$\n$\r$\n点击「下一步」开始安装到你的电脑。"

; Finish page copy
!define MUI_FINISHPAGE_TITLE_3LINES
!define MUI_FINISHPAGE_TITLE "TwicePal 安装完成！"
!define MUI_FINISHPAGE_TEXT "TwicePal 已成功安装到你的电脑！$\r$\n$\r$\n你可以勾选下方选项，立即召唤可爱的 Lovely 桌宠陪你一起听歌、打字和工作。"

!macro NSIS_HOOK_PREFINISHPAGE
  !ifndef MUI_FINISHPAGE_RUN_TEXT
    !define MUI_FINISHPAGE_RUN_TEXT "立即启动 TwicePal"
  !endif
!macroend