use azureripple_lib::input_sense::{
    compute_typing_speed_cps, detect_clipboard_shortcut, is_late_night_sleepy,
    load_typing_stats_from_path, raw_key_token, save_typing_stats_to_path, side_for_count,
    PersistedTypingStats, PressedKeyFilter,
};
use azureripple_lib::pet_package::collect_pet_living_frames;
use std::collections::VecDeque;
use std::fs;
use std::time::{Duration, Instant};

#[test]
fn is_late_night_sleepy_enforces_time_window_and_idle_threshold() {
    // Late night window 00:00 - 05:30 with >= 180s idle
    assert!(is_late_night_sleepy(0, 0, 180));
    assert!(is_late_night_sleepy(2, 45, 600));
    assert!(is_late_night_sleepy(5, 30, 180));

    // Too short idle duration
    assert!(!is_late_night_sleepy(1, 0, 179));
    assert!(!is_late_night_sleepy(0, 15, 0));

    // Outside late-night window
    assert!(!is_late_night_sleepy(5, 31, 600));
    assert!(!is_late_night_sleepy(14, 0, 3600));
    assert!(!is_late_night_sleepy(23, 59, 600));
}

#[test]
fn side_for_count_alternates_left_and_right_by_parity() {
    assert_eq!(side_for_count(1), "left");
    assert_eq!(side_for_count(2), "right");
    assert_eq!(side_for_count(3), "left");
    assert_eq!(side_for_count(4), "right");
}

#[test]
fn compute_typing_speed_cps_slides_over_two_second_window() {
    let mut ring = VecDeque::new();
    let t0 = Instant::now();

    assert!((compute_typing_speed_cps(&mut ring, t0) - 0.5).abs() < 0.01);
    assert!(
        (compute_typing_speed_cps(&mut ring, t0 + Duration::from_millis(200)) - 1.0).abs() < 0.01
    );
    assert!(
        (compute_typing_speed_cps(&mut ring, t0 + Duration::from_millis(400)) - 1.5).abs() < 0.01
    );

    // After 2.5s, earlier timestamps expire leaving only the new pulse
    let speed_after = compute_typing_speed_cps(&mut ring, t0 + Duration::from_millis(2500));
    assert!((speed_after - 0.5).abs() < 0.01);
    assert_eq!(ring.len(), 1);
}

#[test]
fn typing_stats_persist_roundtrip_and_reset_on_new_day() {
    let temp = tempfile::tempdir().expect("create tempdir");
    let path = temp.path().join("typing-stats.json");

    let saved = PersistedTypingStats {
        date: "2026-12-29".to_string(),
        today_count: 3420,
    };
    save_typing_stats_to_path(&path, &saved).expect("save stats");

    // Same day restores count
    let loaded_same = load_typing_stats_from_path(&path, "2026-12-29");
    assert_eq!(loaded_same, saved);

    // Next day automatically resets to 0
    let loaded_next = load_typing_stats_from_path(&path, "2026-12-30");
    assert_eq!(
        loaded_next,
        PersistedTypingStats {
            date: "2026-12-30".to_string(),
            today_count: 0,
        }
    );
}

#[test]
fn pressed_key_filter_triggers_once_per_press_and_ignores_hold_repeats() {
    let mut filter = PressedKeyFilter::new();
    let key_a = raw_key_token(0x1E, 0, 0x41);
    let key_b = raw_key_token(0x30, 0, 0x42);

    // Initial key-down triggers once; repeated key-downs while held are ignored.
    assert!(filter.on_key_event(key_a, true));
    assert!(!filter.on_key_event(key_a, true));
    assert!(!filter.on_key_event(key_a, true));

    // Pressing a different key while A is still held still triggers once.
    assert!(filter.on_key_event(key_b, true));
    assert!(!filter.on_key_event(key_b, true));

    // Key-up never triggers, and releasing allows the next press to trigger again.
    assert!(!filter.on_key_event(key_a, false));
    assert!(filter.on_key_event(key_a, true));
    assert!(!filter.on_key_event(key_a, true));

    // Stale clear resets all held keys.
    filter.clear();
    assert_eq!(filter.held_len(), 0);
    assert!(filter.on_key_event(key_b, true));
}

#[test]
fn detect_clipboard_shortcut_matches_ctrl_c_and_ctrl_v_only() {
    assert_eq!(detect_clipboard_shortcut(0x43, true, false), Some("copy"));
    assert_eq!(detect_clipboard_shortcut(0x56, true, false), Some("paste"));
    assert_eq!(detect_clipboard_shortcut(0x43, false, false), None);
    assert_eq!(detect_clipboard_shortcut(0x56, false, false), None);
    assert_eq!(detect_clipboard_shortcut(0x43, true, true), None);
    assert_eq!(detect_clipboard_shortcut(0x41, true, false), None);
}

#[test]
fn collect_pet_living_frames_discovers_copy_paste_mute_images() {
    let temp = tempfile::tempdir().expect("create tempdir");
    assert!(collect_pet_living_frames(temp.path()).is_none());

    fs::write(temp.path().join("copy.png"), b"png").expect("write copy.png");
    fs::write(temp.path().join("paste.webp"), b"webp").expect("write paste.webp");
    fs::write(temp.path().join("mute.png"), b"png").expect("write mute.png");

    let frames = collect_pet_living_frames(temp.path()).expect("living frames discovered");
    assert!(frames.copy_src.as_deref().unwrap_or("").ends_with("copy.png"));
    assert!(frames.paste_src.as_deref().unwrap_or("").ends_with("paste.webp"));
    assert!(frames.mute_src.as_deref().unwrap_or("").ends_with("mute.png"));
    assert!(frames.left_tap_src.is_none());
}
