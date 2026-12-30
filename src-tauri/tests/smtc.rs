use azureripple_lib::smtc::{
    detect_is_twice, parse_browser_window_title, parse_desktop_player_window_title,
    reconcile_smtc_with_live_audio, reconcile_with_desktop_player, should_emit_update,
    SmtcMediaState, SmtcPlaybackStatus,
};

#[test]
fn detect_is_twice_matches_all_members_and_group_case_insensitively() {
    assert!(detect_is_twice("Strategy", "TWICE"));
    assert!(detect_is_twice("Feel Special", "twice"));
    assert!(detect_is_twice("WHAT IS LOVE?", "트와이스"));
    assert!(detect_is_twice("POP!", "NAYEON"));
    assert!(detect_is_twice("Track", "jeongyeon"));
    assert!(detect_is_twice("Live", "Momo"));
    assert!(detect_is_twice("OST", "Sana"));
    assert!(detect_is_twice("Killin' Me Good", "JIHYO"));
    assert!(detect_is_twice("Cover", "Mina"));
    assert!(detect_is_twice("Track", "DAHYUN"));
    assert!(detect_is_twice("Track", "Chaeyoung"));
    assert!(detect_is_twice("Run Away", "TZUYU"));
    assert!(detect_is_twice("Do not touch", "MISAMO"));
    assert!(detect_is_twice("노래", "나연"));
    assert!(detect_is_twice("노래", "미사모"));
    assert!(detect_is_twice("【兔瓦斯】舞台直拍合集", ""));
    assert!(detect_is_twice("林娜琏 POP! 现场版", ""));
    assert!(detect_is_twice("周子瑜 Run Away MV", ""));
    assert!(detect_is_twice("凑崎纱夏 混剪", ""));
}

#[test]
fn detect_is_twice_rejects_unrelated_and_substring_false_positives() {
    assert!(!detect_is_twice("Blinding Lights", "The Weeknd"));
    assert!(!detect_is_twice("Minimalism", "Ambient Artist"));
    assert!(!detect_is_twice("Banana Song", "Minions"));
    assert!(!detect_is_twice("Promoting Peace", "Indie Band"));
    assert!(!detect_is_twice("Criminal", "Taemin"));
    assert!(!detect_is_twice("Minasana9/TwicePal", ""));
    assert!(!detect_is_twice("TwicePal Desktop Pet", "TwicePal"));
    assert!(!detect_is_twice("", ""));
}

#[test]
fn should_emit_update_deduplicates_identical_states() {
    let base = SmtcMediaState {
        title: "Fancy".to_string(),
        artist: "TWICE".to_string(),
        album: "FANCY YOU".to_string(),
        status: SmtcPlaybackStatus::Playing,
        is_twice: true,
    };

    assert!(!should_emit_update(&base, &base.clone()));

    let mut paused = base.clone();
    paused.status = SmtcPlaybackStatus::Paused;
    assert!(should_emit_update(&base, &paused));

    let mut next_title = base.clone();
    next_title.title = "I CAN'T STOP ME".to_string();
    assert!(should_emit_update(&base, &next_title));
}

#[test]
fn default_state_serializes_with_expected_camel_case_fields() {
    let json = serde_json::to_value(SmtcMediaState::default()).expect("serialize default state");
    assert_eq!(
        json,
        serde_json::json!({
            "title": "",
            "artist": "",
            "album": "",
            "status": "Stopped",
            "isTwice": false
        })
    );
}

#[test]
fn parse_browser_window_title_extracts_edge_bilibili_and_youtube_titles() {
    let raw_edge = "【4K 中字】TWICE - SIGNAL 打歌舞台170528 SBS Inkigayo_哔哩哔哩_bilibili 和另外 7 个页面 - 个人 - Microsoft\u{200b} Edge";
    let (clean, is_media) = parse_browser_window_title(raw_edge).expect("parsed edge title");
    assert_eq!(
        clean,
        "【4K 中字】TWICE - SIGNAL 打歌舞台170528 SBS Inkigayo"
    );
    assert!(is_media);
    assert!(detect_is_twice(&clean, ""));

    let raw_youtube = "(2) TWICE \"Strategy\" M/V - YouTube - Google Chrome";
    let (clean_yt, is_media_yt) =
        parse_browser_window_title(raw_youtube).expect("parsed youtube title");
    assert_eq!(clean_yt, "TWICE \"Strategy\" M/V");
    assert!(is_media_yt);
}

#[test]
fn reconcile_smtc_eliminates_browser_start_and_stop_delays() {
    // 1. Edge Bilibili just started playing audio, but SMTC hasn't activated yet (still Paused on old video).
    let stale_paused = SmtcMediaState {
        title: "手绘100张密码书".to_string(),
        artist: String::new(),
        album: String::new(),
        status: SmtcPlaybackStatus::Paused,
        is_twice: false,
    };
    let started = reconcile_smtc_with_live_audio(
        &stale_paused,
        true,
        true,
        true,
        Some(("【4K 中字】TWICE - SIGNAL 打歌舞台", true)),
    );
    assert_eq!(started.status, SmtcPlaybackStatus::Playing);
    assert!(started.is_twice);
    assert_eq!(started.title, "【4K 中字】TWICE - SIGNAL 打歌舞台");

    // 2. User clicked Pause on Edge Bilibili: WASAPI audio dropped to silent, while Edge SMTC
    //    is still stuck on `Playing` during Chromium's 5-second debounce.
    let stuck_playing = started.clone();
    let stopped_fast = reconcile_smtc_with_live_audio(
        &stuck_playing,
        true,
        false,
        false,
        Some(("【4K 中字】TWICE - SIGNAL 打歌舞台", true)),
    );
    assert_eq!(stopped_fast.status, SmtcPlaybackStatus::Paused);

    // 3. Background TWICE playback continues while user switches foreground Edge tab to GitHub Docs.
    let bg_twice = started.clone();
    let kept_bg = reconcile_smtc_with_live_audio(
        &bg_twice,
        true,
        true,
        true,
        Some((
            "tauri-apps/tauri: Build smaller desktop apps - GitHub",
            false,
        )),
    );
    assert_eq!(kept_bg.status, SmtcPlaybackStatus::Playing);
    assert!(kept_bg.is_twice);
    assert_eq!(kept_bg.title, "【4K 中字】TWICE - SIGNAL 打歌舞台");

    // 4. Non-TWICE playback must NOT be hijacked into is_twice=true by a non-media tab mentioning TWICE.
    let normal_song = SmtcMediaState {
        title: "Blinding Lights".to_string(),
        artist: "The Weeknd".to_string(),
        album: String::new(),
        status: SmtcPlaybackStatus::Playing,
        is_twice: false,
    };
    let kept_normal = reconcile_smtc_with_live_audio(
        &normal_song,
        true,
        true,
        true,
        Some(("TWICE wiki - Wikipedia", false)),
    );
    assert_eq!(kept_normal.status, SmtcPlaybackStatus::Playing);
    assert!(!kept_normal.is_twice);
    assert_eq!(kept_normal.title, "Blinding Lights");
}

#[test]
fn parse_desktop_player_window_title_handles_netease_qq_spotify_and_filters_generic() {
    assert_eq!(
        parse_desktop_player_window_title("FANCY - TWICE - 网易云音乐").as_deref(),
        Some("FANCY - TWICE")
    );
    assert_eq!(
        parse_desktop_player_window_title("What is Love? - TWICE (트와이스)").as_deref(),
        Some("What is Love? - TWICE (트와이스)")
    );
    assert_eq!(
        parse_desktop_player_window_title("Strategy - TWICE - QQ音乐").as_deref(),
        Some("Strategy - TWICE")
    );
    assert_eq!(
        parse_desktop_player_window_title("TWICE - Feel Special - Spotify").as_deref(),
        Some("TWICE - Feel Special")
    );
    assert_eq!(parse_desktop_player_window_title("网易云音乐"), None);
    assert_eq!(parse_desktop_player_window_title("桌面歌词"), None);
    assert_eq!(parse_desktop_player_window_title("Spotify Free"), None);
    assert_eq!(parse_desktop_player_window_title("GDI+ Window (cloudmusic.exe)"), None);
}

#[test]
fn reconcile_with_desktop_player_detects_twice_when_smtc_is_empty() {
    let empty_smtc = SmtcMediaState::default();
    let playing = reconcile_with_desktop_player(empty_smtc, true, Some("FANCY - TWICE"));
    assert_eq!(playing.status, SmtcPlaybackStatus::Playing);
    assert_eq!(playing.title, "FANCY - TWICE");
    assert!(playing.is_twice);

    let normal = reconcile_with_desktop_player(
        SmtcMediaState::default(),
        true,
        Some("晴天 - 周杰伦"),
    );
    assert_eq!(normal.status, SmtcPlaybackStatus::Playing);
    assert_eq!(normal.title, "晴天 - 周杰伦");
    assert!(!normal.is_twice);
}
