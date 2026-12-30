use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    fs, io,
    path::{Path, PathBuf},
};

pub const CUSTOM_SOUNDS_CHANGED_EVENT: &str = "twicepal-custom-sounds-changed";
const MAX_CUSTOM_SOUND_BYTES: u64 = 15 * 1024 * 1024; // 15 MB safety cap
const ALLOWED_EXTENSIONS: &[&str] = &["mp3", "wav", "ogg"];

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetCustomSoundSlot {
    pub file_path: String,
    pub file_name: String,
    #[serde(default = "default_volume")]
    pub volume: u8,
}

fn default_volume() -> u8 {
    80
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetCustomSoundProfile {
    #[serde(default = "default_enabled")]
    pub enabled: bool,
    #[serde(default)]
    pub slots: BTreeMap<String, PetCustomSoundSlot>,
}

fn default_enabled() -> bool {
    true
}

impl Default for PetCustomSoundProfile {
    fn default() -> Self {
        Self {
            enabled: true,
            slots: BTreeMap::new(),
        }
    }
}

pub type AllPetCustomSounds = BTreeMap<String, PetCustomSoundProfile>;

#[derive(Debug, Clone)]
pub struct CustomSoundStore {
    root_dir: PathBuf,
}

impl CustomSoundStore {
    pub fn from_home() -> Result<Self, String> {
        let home = dirs::home_dir().ok_or_else(|| "home directory not found".to_string())?;
        Ok(Self::new(home.join(".azureripple").join("custom_sounds")))
    }

    pub fn new(root_dir: impl Into<PathBuf>) -> Self {
        Self {
            root_dir: root_dir.into(),
        }
    }

    fn config_path(&self) -> PathBuf {
        self.root_dir.join("config.json")
    }

    fn pet_dir(&self, pet_id: &str) -> PathBuf {
        self.root_dir.join(sanitize_segment(pet_id))
    }

    pub fn load_all(&self) -> Result<AllPetCustomSounds, String> {
        let path = self.config_path();
        if !path.is_file() {
            return Ok(BTreeMap::new());
        }
        let bytes = fs::read(&path).map_err(|e| format!("failed to read custom sounds config: {e}"))?;
        let mut all: AllPetCustomSounds =
            serde_json::from_slice(&bytes).map_err(|e| format!("invalid custom sounds config: {e}"))?;
        // Prune slots whose copied files were manually removed from disk
        for profile in all.values_mut() {
            profile
                .slots
                .retain(|_, slot| Path::new(&slot.file_path).is_file());
        }
        Ok(all)
    }

    fn save_all(&self, all: &AllPetCustomSounds) -> Result<(), String> {
        fs::create_dir_all(&self.root_dir)
            .map_err(|e| format!("failed to create custom sounds dir: {e}"))?;
        let json = serde_json::to_vec_pretty(all)
            .map_err(|e| format!("failed to serialize custom sounds config: {e}"))?;
        fs::write(self.config_path(), json)
            .map_err(|e| format!("failed to write custom sounds config: {e}"))
    }

    pub fn set_enabled(&self, pet_id: &str, enabled: bool) -> Result<AllPetCustomSounds, String> {
        let mut all = self.load_all()?;
        let entry = all.entry(pet_id.to_string()).or_default();
        entry.enabled = enabled;
        self.save_all(&all)?;
        Ok(all)
    }

    pub fn import_slot_file(
        &self,
        pet_id: &str,
        slot_key: &str,
        source_path: &Path,
    ) -> Result<AllPetCustomSounds, String> {
        if !source_path.is_file() {
            return Err("selected audio file does not exist".to_string());
        }
        let ext = source_path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .filter(|e| ALLOWED_EXTENSIONS.contains(&e.as_str()))
            .ok_or_else(|| "unsupported audio format (supported: .mp3, .wav, .ogg)".to_string())?;

        let meta = fs::metadata(source_path)
            .map_err(|e| format!("failed to inspect audio file: {e}"))?;
        if meta.len() == 0 || meta.len() > MAX_CUSTOM_SOUND_BYTES {
            return Err("audio file must be non-empty and under 15 MB".to_string());
        }

        let file_name = source_path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("custom.mp3")
            .to_string();

        let pet_dir = self.pet_dir(pet_id);
        fs::create_dir_all(&pet_dir)
            .map_err(|e| format!("failed to create pet custom sound directory: {e}"))?;

        let safe_slot = sanitize_segment(slot_key);
        // Remove any previous copy for this slot with a different extension
        for old_ext in ALLOWED_EXTENSIONS {
            let candidate = pet_dir.join(format!("{safe_slot}.{old_ext}"));
            if candidate.is_file() && *old_ext != ext {
                let _ = fs::remove_file(candidate);
            }
        }

        let dest_path = pet_dir.join(format!("{safe_slot}.{ext}"));
        fs::copy(source_path, &dest_path)
            .map_err(|e| format!("failed to copy audio file: {e}"))?;

        let mut all = self.load_all()?;
        let profile = all.entry(pet_id.to_string()).or_default();
        let existing_volume = profile
            .slots
            .get(slot_key)
            .map(|s| s.volume)
            .unwrap_or_else(default_volume);
        profile.enabled = true;
        profile.slots.insert(
            slot_key.to_string(),
            PetCustomSoundSlot {
                file_path: dest_path.to_string_lossy().to_string(),
                file_name,
                volume: existing_volume,
            },
        );
        self.save_all(&all)?;
        Ok(all)
    }

    pub fn set_slot_volume(
        &self,
        pet_id: &str,
        slot_key: &str,
        volume: u8,
    ) -> Result<AllPetCustomSounds, String> {
        let clamped = volume.min(100);
        let mut all = self.load_all()?;
        if let Some(profile) = all.get_mut(pet_id) {
            if let Some(slot) = profile.slots.get_mut(slot_key) {
                slot.volume = clamped;
                self.save_all(&all)?;
            }
        }
        Ok(all)
    }

    pub fn reset_slot(&self, pet_id: &str, slot_key: &str) -> Result<AllPetCustomSounds, String> {
        let mut all = self.load_all()?;
        if let Some(profile) = all.get_mut(pet_id) {
            if let Some(removed) = profile.slots.remove(slot_key) {
                let _ = remove_file_if_inside(&self.root_dir, Path::new(&removed.file_path));
            }
            self.save_all(&all)?;
        }
        Ok(all)
    }

    pub fn reset_all_for_pet(&self, pet_id: &str) -> Result<AllPetCustomSounds, String> {
        let mut all = self.load_all()?;
        all.remove(pet_id);
        let pet_dir = self.pet_dir(pet_id);
        if pet_dir.is_dir() {
            let _ = fs::remove_dir_all(&pet_dir);
        }
        self.save_all(&all)?;
        Ok(all)
    }
}

fn sanitize_segment(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c.to_ascii_lowercase()
            } else {
                '_'
            }
        })
        .collect();
    if cleaned.is_empty() {
        "default".to_string()
    } else {
        cleaned
    }
}

fn remove_file_if_inside(root: &Path, target: &Path) -> io::Result<()> {
    if target.starts_with(root) && target.is_file() {
        fs::remove_file(target)?;
    }
    Ok(())
}
