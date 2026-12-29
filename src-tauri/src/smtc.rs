use serde::Serialize;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager, State};

#[cfg(target_os = "windows")]
use std::sync::mpsc;

pub const SMTC_UPDATE_EVENT: &str = "smtc-update";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum SmtcPlaybackStatus {
    Playing,
    Paused,
    Stopped,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmtcMediaState {
    pub title: String,
    pub artist: String,
    pub album: String,
    pub status: SmtcPlaybackStatus,
    pub is_twice: bool,
}

impl Default for SmtcMediaState {
    fn default() -> Self {
        Self {
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            status: SmtcPlaybackStatus::Stopped,
            is_twice: false,
        }
    }
}

const TWICE_SUBSTRING_KEYWORDS: &[&str] = &[
    "twice",
    "트와이스",
    "兔瓦斯",
    "nayeon",
    "나연",
    "娜琏",
    "jeongyeon",
    "정연",
    "定延",
    "平井桃",
    "凑崎纱夏",
    "纱夏",
    "jihyo",
    "지효",
    "志效",
    "名井南",
    "dahyun",
    "다현",
    "多贤",
    "chaeyoung",
    "채영",
    "彩瑛",
    "tzuyu",
    "쯔위",
    "子瑜",
    "misamo",
    "미사모",
    "모모",
    "사나",
    "미나",
];

const TWICE_WORD_KEYWORDS: &[&str] = &["momo", "sana", "mina"];

fn contains_ascii_word(haystack: &str, needle: &str) -> bool {
    let bytes = haystack.as_bytes();
    let needle_len = needle.len();
    let mut start = 0;
    while let Some(rel_idx) = haystack[start..].find(needle) {
        let idx = start + rel_idx;
        let before_ok = idx == 0 || !bytes[idx - 1].is_ascii_alphanumeric();
        let after_idx = idx + needle_len;
        let after_ok = after_idx >= bytes.len() || !bytes[after_idx].is_ascii_alphanumeric();
        if before_ok && after_ok {
            return true;
        }
        start = idx + needle_len;
    }
    false
}

pub fn detect_is_twice(title: &str, artist: &str) -> bool {
    for raw in [title, artist] {
        if raw.is_empty() {
            continue;
        }
        let lower = raw.to_lowercase();
        if TWICE_SUBSTRING_KEYWORDS.iter().any(|kw| lower.contains(kw)) {
            return true;
        }
        if TWICE_WORD_KEYWORDS
            .iter()
            .any(|kw| contains_ascii_word(&lower, kw))
        {
            return true;
        }
    }
    false
}

pub fn should_emit_update(previous: &SmtcMediaState, next: &SmtcMediaState) -> bool {
    previous != next
}

#[cfg(target_os = "windows")]
enum SmtcThreadMsg {
    Refresh,
}

pub struct SmtcState {
    current: Arc<Mutex<SmtcMediaState>>,
}

impl SmtcState {
    fn snapshot(&self) -> SmtcMediaState {
        self.current
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }
}

#[tauri::command]
pub fn smtc_get_current(state: State<'_, SmtcState>) -> Result<SmtcMediaState, String> {
    Ok(state.snapshot())
}

#[cfg(not(target_os = "windows"))]
pub fn start_monitor(app: AppHandle) {
    app.manage(SmtcState {
        current: Arc::new(Mutex::new(SmtcMediaState::default())),
    });
}

#[cfg(target_os = "windows")]
pub fn start_monitor(app: AppHandle) {
    let current = Arc::new(Mutex::new(SmtcMediaState::default()));
    let (cmd_tx, cmd_rx) = mpsc::channel::<SmtcThreadMsg>();
    let thread_current = Arc::clone(&current);

    app.manage(SmtcState { current });

    let _ = std::thread::Builder::new()
        .name("azureripple-smtc".to_string())
        .spawn(move || {
            win_smtc::run_loop(app, thread_current, cmd_tx, cmd_rx);
        });
}

#[cfg(target_os = "windows")]
mod win_smtc {
    use super::{
        detect_is_twice, should_emit_update, SmtcMediaState, SmtcPlaybackStatus, SmtcThreadMsg,
        SMTC_UPDATE_EVENT,
    };
    use std::sync::mpsc::{self, RecvTimeoutError};
    use std::sync::{Arc, Mutex};
    use std::time::Duration;
    use tauri::{AppHandle, Emitter};
    use windows::Foundation::TypedEventHandler;
    use windows::Media::Control::{
        CurrentSessionChangedEventArgs, GlobalSystemMediaTransportControlsSession,
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus, MediaPropertiesChangedEventArgs,
        PlaybackInfoChangedEventArgs, SessionsChangedEventArgs,
    };
    use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

    struct AttachedSession {
        source_app_id: String,
        session: GlobalSystemMediaTransportControlsSession,
        media_token: i64,
        playback_token: i64,
    }

    impl AttachedSession {
        fn detach(self) {
            let _ = self.session.RemoveMediaPropertiesChanged(self.media_token);
            let _ = self.session.RemovePlaybackInfoChanged(self.playback_token);
        }
    }

    struct ComGuard {
        should_uninit: bool,
    }

    impl ComGuard {
        fn init_mta() -> Self {
            // SAFETY: Called once on our dedicated background SMTC thread.
            let hr = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
            Self {
                should_uninit: hr.is_ok(),
            }
        }
    }

    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.should_uninit {
                // SAFETY: Matches successful CoInitializeEx on this thread.
                unsafe { CoUninitialize() };
            }
        }
    }

    fn session_source_id(session: &GlobalSystemMediaTransportControlsSession) -> String {
        session
            .SourceAppUserModelId()
            .map(|id| id.to_string())
            .unwrap_or_default()
    }

    fn attach_session(
        session: GlobalSystemMediaTransportControlsSession,
        tx: &mpsc::Sender<SmtcThreadMsg>,
    ) -> AttachedSession {
        let source_app_id = session_source_id(&session);

        let tx_media = tx.clone();
        let media_handler = TypedEventHandler::<
            GlobalSystemMediaTransportControlsSession,
            MediaPropertiesChangedEventArgs,
        >::new(move |_, _| {
            let _ = tx_media.send(SmtcThreadMsg::Refresh);
            Ok(())
        });
        let media_token = session.MediaPropertiesChanged(&media_handler).unwrap_or(0);

        let tx_playback = tx.clone();
        let playback_handler = TypedEventHandler::<
            GlobalSystemMediaTransportControlsSession,
            PlaybackInfoChangedEventArgs,
        >::new(move |_, _| {
            let _ = tx_playback.send(SmtcThreadMsg::Refresh);
            Ok(())
        });
        let playback_token = session.PlaybackInfoChanged(&playback_handler).unwrap_or(0);

        AttachedSession {
            source_app_id,
            session,
            media_token,
            playback_token,
        }
    }

    fn read_session_state(session: &GlobalSystemMediaTransportControlsSession) -> SmtcMediaState {
        let status = match session
            .GetPlaybackInfo()
            .and_then(|info| info.PlaybackStatus())
        {
            Ok(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing) => {
                SmtcPlaybackStatus::Playing
            }
            Ok(GlobalSystemMediaTransportControlsSessionPlaybackStatus::Paused) => {
                SmtcPlaybackStatus::Paused
            }
            _ => SmtcPlaybackStatus::Stopped,
        };

        let (title, artist, album) = match session
            .TryGetMediaPropertiesAsync()
            .and_then(|op| op.join())
        {
            Ok(props) => (
                props.Title().map(|s| s.to_string()).unwrap_or_default(),
                props.Artist().map(|s| s.to_string()).unwrap_or_default(),
                props
                    .AlbumTitle()
                    .map(|s| s.to_string())
                    .unwrap_or_default(),
            ),
            Err(_) => (String::new(), String::new(), String::new()),
        };

        let is_twice = detect_is_twice(&title, &artist) || detect_is_twice(&album, "");

        SmtcMediaState {
            title,
            artist,
            album,
            status,
            is_twice,
        }
    }

    fn read_snapshot(manager: &GlobalSystemMediaTransportControlsSessionManager) -> SmtcMediaState {
        let current_state = manager
            .GetCurrentSession()
            .ok()
            .map(|s| read_session_state(&s));

        // Fast path: if the current session is already playing a TWICE track, return it immediately.
        if let Some(ref state) = current_state {
            if state.status == SmtcPlaybackStatus::Playing && state.is_twice {
                return state.clone();
            }
        }

        // Scan all sessions so a playing music app or active browser tab is never
        // shadowed by another paused session.
        let mut best_playing: Option<SmtcMediaState> = current_state
            .as_ref()
            .filter(|s| s.status == SmtcPlaybackStatus::Playing)
            .cloned();

        if let Ok(sessions) = manager.GetSessions() {
            let count = sessions.Size().unwrap_or(0);
            for idx in 0..count {
                let Ok(session) = sessions.GetAt(idx) else {
                    continue;
                };
                let state = read_session_state(&session);
                if state.status == SmtcPlaybackStatus::Playing {
                    if state.is_twice {
                        return state;
                    }
                    if best_playing.is_none() {
                        best_playing = Some(state);
                    }
                }
            }
        }

        if let Some(playing) = best_playing {
            return playing;
        }

        current_state.unwrap_or_default()
    }

    fn sync_and_emit(
        app: &AppHandle,
        manager: &GlobalSystemMediaTransportControlsSessionManager,
        current: &Arc<Mutex<SmtcMediaState>>,
        attached: &mut Option<AttachedSession>,
        tx: &mpsc::Sender<SmtcThreadMsg>,
    ) {
        let active_session = manager.GetCurrentSession().ok();
        match active_session {
            Some(session) => {
                let next_id = session_source_id(&session);
                let needs_reattach = match attached.as_ref() {
                    Some(existing) => existing.source_app_id != next_id,
                    None => true,
                };
                if needs_reattach {
                    if let Some(old) = attached.take() {
                        old.detach();
                    }
                    *attached = Some(attach_session(session, tx));
                }
            }
            None => {
                if let Some(old) = attached.take() {
                    old.detach();
                }
            }
        }

        let next = read_snapshot(manager);
        let changed = {
            let Ok(mut guard) = current.lock() else {
                return;
            };
            if should_emit_update(&guard, &next) {
                *guard = next.clone();
                true
            } else {
                false
            }
        };

        if changed {
            #[cfg(debug_assertions)]
            eprintln!(
                "[smtc] {:?} | {} - {} ({}) [twice={}]",
                next.status, next.title, next.artist, next.album, next.is_twice
            );
            let _ = app.emit(SMTC_UPDATE_EVENT, &next);
        }
    }

    pub fn run_loop(
        app: AppHandle,
        current: Arc<Mutex<SmtcMediaState>>,
        tx: mpsc::Sender<SmtcThreadMsg>,
        rx: mpsc::Receiver<SmtcThreadMsg>,
    ) {
        let _com = ComGuard::init_mta();

        let manager = match GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .and_then(|op| op.join())
        {
            Ok(manager) => manager,
            Err(error) => {
                eprintln!("[smtc] failed to acquire session manager: {error}");
                return;
            }
        };

        let tx_session_changed = tx.clone();
        let session_changed_handler = TypedEventHandler::<
            GlobalSystemMediaTransportControlsSessionManager,
            CurrentSessionChangedEventArgs,
        >::new(move |_, _| {
            let _ = tx_session_changed.send(SmtcThreadMsg::Refresh);
            Ok(())
        });
        let manager_token = manager.CurrentSessionChanged(&session_changed_handler).ok();

        let tx_sessions_changed = tx.clone();
        let sessions_changed_handler = TypedEventHandler::<
            GlobalSystemMediaTransportControlsSessionManager,
            SessionsChangedEventArgs,
        >::new(move |_, _| {
            let _ = tx_sessions_changed.send(SmtcThreadMsg::Refresh);
            Ok(())
        });
        let sessions_token = manager.SessionsChanged(&sessions_changed_handler).ok();

        let mut attached: Option<AttachedSession> = None;
        sync_and_emit(&app, &manager, &current, &mut attached, &tx);

        loop {
            if crate::is_exiting() {
                break;
            }
            match rx.recv_timeout(Duration::from_millis(200)) {
                Ok(SmtcThreadMsg::Refresh) | Err(RecvTimeoutError::Timeout) => {
                    while rx.try_recv().is_ok() {}
                    if crate::is_exiting() {
                        break;
                    }
                    sync_and_emit(&app, &manager, &current, &mut attached, &tx);
                }
                Err(RecvTimeoutError::Disconnected) => break,
            }
        }

        if let Some(old) = attached.take() {
            old.detach();
        }
        if let Some(token) = manager_token {
            let _ = manager.RemoveCurrentSessionChanged(token);
        }
        if let Some(token) = sessions_token {
            let _ = manager.RemoveSessionsChanged(token);
        }
    }
}
