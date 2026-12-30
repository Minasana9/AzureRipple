use azureripple_lib::pet_custom_sounds::CustomSoundStore;
use std::fs;
use tempfile::tempdir;

#[test]
fn custom_sound_store_copies_persists_updates_and_resets_per_pet() {
    let dir = tempdir().expect("tempdir");
    let store = CustomSoundStore::new(dir.path().join("custom_sounds"));

    let source_dir = tempdir().expect("source dir");
    let src_audio = source_dir.path().join("navely_hello.mp3");
    fs::write(&src_audio, b"ID3-mock-mp3-payload").expect("write mock mp3");

    let all = store
        .import_slot_file("system:navely", "spawn", &src_audio)
        .expect("import slot");
    let profile = all.get("system:navely").expect("navely profile");
    assert!(profile.enabled);
    let slot = profile.slots.get("spawn").expect("spawn slot");
    assert_eq!(slot.file_name, "navely_hello.mp3");
    assert_eq!(slot.volume, 80);
    assert!(std::path::Path::new(&slot.file_path).is_file());

    // Delete original source file — copied file inside app data dir must remain valid
    fs::remove_file(&src_audio).expect("remove source");
    let reloaded = store.load_all().expect("reload");
    assert!(reloaded
        .get("system:navely")
        .and_then(|p| p.slots.get("spawn"))
        .is_some());

    // Update volume & toggle enabled off (retaining slots)
    let updated = store
        .set_slot_volume("system:navely", "spawn", 45)
        .expect("set volume");
    assert_eq!(updated["system:navely"].slots["spawn"].volume, 45);

    let disabled = store
        .set_enabled("system:navely", false)
        .expect("disable");
    assert!(!disabled["system:navely"].enabled);
    assert!(disabled["system:navely"].slots.contains_key("spawn"));

    // Reset single slot
    let after_slot_reset = store
        .reset_slot("system:navely", "spawn")
        .expect("reset slot");
    assert!(after_slot_reset["system:navely"].slots.is_empty());

    // Reset all for pet
    let after_all_reset = store
        .reset_all_for_pet("system:navely")
        .expect("reset all");
    assert!(!after_all_reset.contains_key("system:navely"));
}

#[test]
fn custom_sound_store_rejects_unsupported_extension() {
    let dir = tempdir().expect("tempdir");
    let store = CustomSoundStore::new(dir.path().join("custom_sounds"));
    let bad = dir.path().join("note.txt");
    fs::write(&bad, b"hello").expect("write txt");

    let err = store
        .import_slot_file("system:navely", "click", &bad)
        .expect_err("should reject .txt");
    assert!(err.contains("unsupported audio format"));
}
