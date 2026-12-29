use azureripple_lib::smtc::{
    detect_is_twice, should_emit_update, SmtcMediaState, SmtcPlaybackStatus,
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
