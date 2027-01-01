use azureripple_lib::{
    app_state::PetInteractionPrefs,
    exploration::{choose_edge, WindowFrame},
};

fn frame(id: i64, rect: [i32; 4]) -> WindowFrame {
    WindowFrame {
        id,
        rect,
        eligible: true,
    }
}

#[test]
fn avoids_buttons_and_requires_clearance() {
    let area = [-1920, 40, 1920, 1040];
    let pick = |rect| choose_edge(&[frame(1, rect)], area, 120, 1.5, 1);
    assert_eq!(pick([-1900, 80, -1100, 900]), None);
    assert_eq!(pick([-1900, 240, -1600, 900]), None);
    let [_, x, y] = pick([-1900, 240, -1100, 900]).unwrap();
    assert_eq!(y, 200);
    assert!((80..=532).contains(&x));
    assert!(pick([200, 200, 900, 800]).is_none());
}

#[test]
fn active_window_wins_and_current_target_can_stay() {
    let app = frame(1, [0, 200, 640, 820]);
    let settings = frame(2, [650, 121, 1850, 980]);
    let pick = |id| choose_edge(&[app, settings], [0, 0, 1920, 1040], 180, 1.5, id).unwrap()[0];
    assert_eq!(pick(2), 2);
    assert_eq!(pick(1), 1);
    assert_eq!(pick(3), 1);
}

#[test]
fn uses_exposed_segments_and_rejects_fully_covered_windows() {
    let front = frame(1, [0, 20, 670, 750]);
    let back = frame(2, [100, 350, 1500, 900]);
    let pick = |front| choose_edge(&[front, back], [0, 0, 1920, 1040], 120, 1., 1);
    let [id, x, _] = pick(front).unwrap();
    assert_eq!(id, 2);
    assert!(x >= 730);
    assert!(pick(frame(1, [0, 0, 1920, 1040])).is_none());
}

#[test]
fn old_preferences_and_changed_settings_round_trip() {
    let mut prefs: PetInteractionPrefs = serde_json::from_str("{}").unwrap();
    assert_eq!(prefs.exploration.idle_seconds, 60);
    assert!(prefs.exploration.window_rest && prefs.exploration.cursor_hug);
    prefs.exploration.idle_seconds = 120;
    prefs.exploration.window_rest = false;
    let encoded = serde_json::to_string(&prefs).unwrap();
    assert_eq!(
        serde_json::from_str::<PetInteractionPrefs>(&encoded).unwrap(),
        prefs
    );
}
