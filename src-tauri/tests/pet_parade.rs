use azureripple_lib::{app_state::PetInteractionPrefs, pet_parade::parade_origin};

#[test]
fn parade_tracks_the_pet_on_a_monitor_left_of_primary() {
    assert_eq!(
        parade_origin((-1920, 40), (-1840, 100), (180, 210)),
        (170.0, 270.0)
    );
}

#[test]
fn parade_is_enabled_for_old_configs_and_can_be_disabled() {
    let mut prefs: PetInteractionPrefs = serde_json::from_str("{}").unwrap();
    assert!(prefs.pet_parade);
    prefs.pet_parade = false;
    let json = serde_json::to_string(&prefs).unwrap();
    assert!(
        !serde_json::from_str::<PetInteractionPrefs>(&json)
            .unwrap()
            .pet_parade
    );
}
