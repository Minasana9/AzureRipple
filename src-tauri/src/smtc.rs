use serde::Serialize;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::{AppHandle, Manager, State};

#[cfg(target_os = "windows")]
use std::sync::mpsc;

pub const SMTC_UPDATE_EVENT: &str = "smtc-update";
pub const SYSTEM_MUTE_CHANGE_EVENT: &str = "system-mute-change";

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

const TWICE_WORD_KEYWORDS: &[&str] = &["twice", "momo", "sana", "mina"];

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

fn strip_english_edge_more_pages(input: &str) -> &str {
    // Matches Edge's English suffix: " and 7 more pages..." or " and 1 more page..."
    let lower = input.to_lowercase();
    let mut search_from = 0;
    while let Some(rel) = lower[search_from..].find(" and ") {
        let idx = search_from + rel;
        let after_and = &lower[idx + 5..];
        let digits_len = after_and.chars().take_while(|c| c.is_ascii_digit()).count();
        if digits_len > 0 {
            let after_digits = &after_and[digits_len..];
            if after_digits.starts_with(" more page") {
                return &input[..idx];
            }
        }
        search_from = idx + 5;
    }
    input
}

/// Parses a top-level browser window title into `(clean_tab_title, is_media_site)`.
/// Strips zero-width characters, browser brand/profile suffixes, Edge multi-tab counts,
/// and common video/music site suffixes (`_哔哩哔哩_bilibili`, `- YouTube`, etc.).
pub fn parse_browser_window_title(raw_title: &str) -> Option<(String, bool)> {
    let cleaned_zw: String = raw_title
        .chars()
        .filter(|&c| c != '\u{200b}' && c != '\u{feff}')
        .collect();
    let mut s = cleaned_zw.trim();
    if s.is_empty() {
        return None;
    }

    for suffix in [
        " - Microsoft Edge",
        " - Google Chrome",
        " - Mozilla Firefox",
        " - Brave",
        " - Vivaldi",
        " - Opera",
        " - Arc",
    ] {
        if let Some(prefix) = s.strip_suffix(suffix) {
            s = prefix.trim();
            break;
        }
    }

    if let Some(idx) = s.find(" 和另外 ") {
        s = s[..idx].trim();
    } else {
        s = strip_english_edge_more_pages(s).trim();
    }

    // Single-tab Edge windows may still carry a trailing profile label like " - 个人" / " - Personal".
    for profile_suffix in [
        " - 个人",
        " - Personal",
        " - Work",
        " - 工作",
        " - InPrivate",
    ] {
        if let Some(prefix) = s.strip_suffix(profile_suffix) {
            s = prefix.trim();
            break;
        }
    }

    let lower = s.to_lowercase();
    let is_media_site = [
        "_哔哩哔哩",
        "bilibili",
        "- youtube",
        "youtube music",
        "网易云音乐",
        "qq音乐",
        "spotify",
        "apple music",
        "soundcloud",
        "汽水音乐",
        "酷狗音乐",
        "酷我音乐",
    ]
    .iter()
    .any(|marker| lower.contains(marker));

    for site_suffix in [
        "_哔哩哔哩_bilibili",
        " - 哔哩哔哩",
        " - YouTube Music",
        " - YouTube",
        " - 网易云音乐",
        " - QQ音乐",
        " - Spotify",
    ] {
        if let Some(prefix) = s.strip_suffix(site_suffix) {
            s = prefix.trim();
            break;
        }
    }

    // Strip leading unread/playing notification count like "(1) " on YouTube/Bilibili tabs.
    if s.starts_with('(') {
        if let Some(close_idx) = s.find(") ") {
            let inside = &s[1..close_idx];
            if !inside.is_empty() && inside.chars().all(|c| c.is_ascii_digit()) {
                s = s[close_idx + 2..].trim();
            }
        }
    }

    if s.is_empty() {
        None
    } else {
        Some((s.to_string(), is_media_site))
    }
}

/// Parses a desktop music/media player window title (e.g. NetEase Cloud Music,
/// QQ Music, Kugou, Kuwo, Soda/Qishui, Spotify, Apple Music, foobar2000, PotPlayer)
/// into a clean track title, filtering out generic app-only and auxiliary windows.
pub fn parse_desktop_player_window_title(raw_title: &str) -> Option<String> {
    let cleaned_zw: String = raw_title
        .chars()
        .filter(|&c| c != '\u{200b}' && c != '\u{feff}')
        .collect();
    let mut s = cleaned_zw.trim();
    if s.is_empty() {
        return None;
    }

    for suffix in [
        " - 网易云音乐",
        " - QQ音乐",
        " - 酷狗音乐",
        " - 酷我音乐",
        " - 汽水音乐",
        " - Spotify",
        " - Apple Music",
        " - PotPlayer",
        " - VLC media player",
        " [foobar2000]",
        " - foobar2000",
        " - MusicBee",
        " - AIMP",
        " - YesPlayMusic",
        " - LX Music",
    ] {
        if let Some(prefix) = s.strip_suffix(suffix) {
            s = prefix.trim();
            break;
        }
    }

    let lower = s.to_lowercase();
    let is_generic = matches!(
        lower.as_str(),
        "" | "网易云音乐"
            | "桌面歌词"
            | "迷你模式"
            | "迷你播放器"
            | "cloudmusic"
            | "qq音乐"
            | "qqmusic"
            | "酷狗音乐"
            | "kugou"
            | "酷我音乐"
            | "汽水音乐"
            | "spotify"
            | "spotify free"
            | "spotify premium"
            | "apple music"
            | "itunes"
            | "foobar2000"
            | "aimp"
            | "musicbee"
            | "yesplaymusic"
            | "lx music"
            | "落雪音乐"
            | "musicfree"
            | "listen1"
            | "potplayer"
            | "vlc media player"
            | "default ime"
            | "msctfime ui"
            | "gdi+ window"
            | "tooltip"
    ) || lower.starts_with("gdi+ window");

    if is_generic {
        None
    } else {
        Some(s.to_string())
    }
}

/// Bridges desktop music players (e.g. NetEase Cloud Music, QQ Music, Kugou, Spotify)
/// whose Windows SMTC integration may be disabled or lagging behind WASAPI audio.
pub fn reconcile_with_desktop_player(
    state: SmtcMediaState,
    player_audible: bool,
    player_title: Option<&str>,
) -> SmtcMediaState {
    if !player_audible {
        return state;
    }

    if let Some(track) = player_title.map(str::trim).filter(|t| !t.is_empty()) {
        let track_is_twice = detect_is_twice(track, "");
        let needs_override = state.status != SmtcPlaybackStatus::Playing
            || state.title.is_empty()
            || (track_is_twice && !state.is_twice)
            || (!state.is_twice && state.title != track);
        if needs_override {
            return SmtcMediaState {
                title: track.to_string(),
                artist: String::new(),
                album: String::new(),
                status: SmtcPlaybackStatus::Playing,
                is_twice: track_is_twice,
            };
        }
    } else if state.status != SmtcPlaybackStatus::Playing {
        let mut playing = state;
        playing.status = SmtcPlaybackStatus::Playing;
        return playing;
    }

    state
}

/// Reconciles potentially lagging Windows SMTC state (e.g. Chromium/Edge's 5–10s start
/// and 5s pause debounce on HTML5 video sites like Bilibili) with real-time WASAPI audio
/// session activity and the active browser media tab title.
pub fn reconcile_smtc_with_live_audio(
    smtc: &SmtcMediaState,
    audio_meter_available: bool,
    any_external_audible: bool,
    browser_audible: bool,
    browser_tab: Option<(&str, bool)>,
) -> SmtcMediaState {
    // 1. Instant pause/stop: if WASAPI reports all external apps have been silent past the
    //    grace window, immediately downgrade a stale SMTC `Playing` state to `Paused`.
    if audio_meter_available && !any_external_audible {
        if smtc.status == SmtcPlaybackStatus::Playing {
            let mut paused = smtc.clone();
            paused.status = SmtcPlaybackStatus::Paused;
            return paused;
        }
        return smtc.clone();
    }

    // 2. Instant browser start / tab handover: if a browser process is actively outputting
    //    audio right now, bridge the 5–10s Chromium SMTC activation/switch gap using the
    //    browser's live media tab title.
    if browser_audible {
        if let Some((tab_title, is_media_site)) = browser_tab {
            let tab_is_twice = is_media_site && detect_is_twice(tab_title, "");
            let smtc_not_playing = smtc.status != SmtcPlaybackStatus::Playing;
            let active_media_tab_switched = is_media_site && smtc.title != tab_title;

            if (smtc_not_playing && is_media_site) || active_media_tab_switched {
                return SmtcMediaState {
                    title: tab_title.to_string(),
                    artist: String::new(),
                    album: String::new(),
                    status: SmtcPlaybackStatus::Playing,
                    is_twice: tab_is_twice,
                };
            }
            if smtc_not_playing && !smtc.title.is_empty() {
                let mut resumed = smtc.clone();
                resumed.status = SmtcPlaybackStatus::Playing;
                return resumed;
            }
        } else if smtc.status != SmtcPlaybackStatus::Playing && !smtc.title.is_empty() {
            // Browser resumed playing the already-known SMTC track before SMTC flipped to Playing.
            let mut resumed = smtc.clone();
            resumed.status = SmtcPlaybackStatus::Playing;
            return resumed;
        }
    }

    smtc.clone()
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
    muted: Arc<AtomicBool>,
}

impl SmtcState {
    fn snapshot(&self) -> SmtcMediaState {
        self.current
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }

    fn is_muted(&self) -> bool {
        self.muted.load(Ordering::SeqCst)
    }
}

#[tauri::command]
pub fn smtc_get_current(state: State<'_, SmtcState>) -> Result<SmtcMediaState, String> {
    Ok(state.snapshot())
}

#[tauri::command]
pub fn get_system_mute(state: State<'_, SmtcState>) -> Result<bool, String> {
    Ok(state.is_muted())
}

#[cfg(not(target_os = "windows"))]
pub fn start_monitor(app: AppHandle) {
    app.manage(SmtcState {
        current: Arc::new(Mutex::new(SmtcMediaState::default())),
        muted: Arc::new(AtomicBool::new(false)),
    });
}

#[cfg(target_os = "windows")]
pub fn start_monitor(app: AppHandle) {
    let current = Arc::new(Mutex::new(SmtcMediaState::default()));
    let muted = Arc::new(AtomicBool::new(false));
    let (cmd_tx, cmd_rx) = mpsc::channel::<SmtcThreadMsg>();
    let thread_current = Arc::clone(&current);
    let thread_muted = Arc::clone(&muted);

    app.manage(SmtcState { current, muted });

    let _ = std::thread::Builder::new()
        .name("azureripple-smtc".to_string())
        .spawn(move || {
            win_smtc::run_loop(app, thread_current, thread_muted, cmd_tx, cmd_rx);
        });
}

#[cfg(target_os = "windows")]
mod win_smtc {
    use super::{
        detect_is_twice, parse_browser_window_title, parse_desktop_player_window_title,
        reconcile_smtc_with_live_audio, reconcile_with_desktop_player, should_emit_update,
        SmtcMediaState, SmtcPlaybackStatus, SmtcThreadMsg, SMTC_UPDATE_EVENT,
        SYSTEM_MUTE_CHANGE_EVENT,
    };
    use std::collections::{HashMap, HashSet};
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::mpsc::{self, RecvTimeoutError};
    use std::sync::{Arc, Mutex};
    use std::time::{Duration, Instant};
    use tauri::{AppHandle, Emitter};
    use windows::core::{Interface, BOOL, PWSTR};
    use windows::Foundation::TypedEventHandler;
    use windows::Media::Control::{
        CurrentSessionChangedEventArgs, GlobalSystemMediaTransportControlsSession,
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus, MediaPropertiesChangedEventArgs,
        PlaybackInfoChangedEventArgs, SessionsChangedEventArgs,
    };
    use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM};
    use windows::Win32::Media::Audio::Endpoints::{
        IAudioEndpointVolume, IAudioMeterInformation,
    };
    use windows::Win32::Media::Audio::{
        eConsole, eMultimedia, eRender, IAudioSessionControl2, IAudioSessionManager2,
        IMMDeviceEnumerator, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
    };
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
        IsWindowVisible,
    };

    const POLL_TICK: Duration = Duration::from_millis(120);
    const SMTC_POLL_INTERVAL: Duration = Duration::from_millis(600);
    const SILENCE_GRACE: Duration = Duration::from_millis(380);
    const AUDIO_PEAK_THRESHOLD: f32 = 0.0003;

    const BROWSER_EXES: &[&str] = &[
        "msedge.exe",
        "chrome.exe",
        "brave.exe",
        "firefox.exe",
        "vivaldi.exe",
        "opera.exe",
        "arc.exe",
    ];

    const DESKTOP_PLAYER_EXES: &[&str] = &[
        "cloudmusic.exe",
        "qqmusic.exe",
        "kugou.exe",
        "kwmusic.exe",
        "soda.exe",
        "qishuimusic.exe",
        "douyinmusic.exe",
        "spotify.exe",
        "applemusic.exe",
        "itunes.exe",
        "foobar2000.exe",
        "aimp.exe",
        "musicbee.exe",
        "yesplaymusic.exe",
        "lx-music-desktop.exe",
        "musicfree.exe",
        "listen1.exe",
        "potplayermini64.exe",
        "potplayermini.exe",
        "vlc.exe",
    ];

    const IGNORED_AUDIO_EXES: &[&str] = &[
        "twicepal.exe",
        "azureripple.exe",
        "msedgewebview2.exe",
        "audiodg.exe",
        "explorer.exe",
    ];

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

    struct LiveAudioProbe {
        pid_exe_cache: HashMap<u32, String>,
        last_external_sound_at: Option<Instant>,
        last_browser_sound_at: Option<Instant>,
        last_player_sound_at: Option<Instant>,
        active_browser_exes: HashSet<String>,
        active_player_exes: HashSet<String>,
    }

    struct AudioSnapshot {
        meter_available: bool,
        any_external_audible: bool,
        browser_audible: bool,
        browser_tab: Option<(String, bool)>,
        player_audible: bool,
        player_title: Option<String>,
        system_muted: Option<bool>,
    }

    impl LiveAudioProbe {
        fn new() -> Self {
            Self {
                pid_exe_cache: HashMap::with_capacity(32),
                last_external_sound_at: None,
                last_browser_sound_at: None,
                last_player_sound_at: None,
                active_browser_exes: HashSet::with_capacity(4),
                active_player_exes: HashSet::with_capacity(4),
            }
        }

        fn exe_name_for_pid(&mut self, pid: u32) -> Option<String> {
            if pid == 0 {
                return None;
            }
            if let Some(cached) = self.pid_exe_cache.get(&pid) {
                return Some(cached.clone());
            }
            if self.pid_exe_cache.len() > 256 {
                self.pid_exe_cache.clear();
            }
            // SAFETY: Standard Win32 limited process image query; handle is closed immediately.
            let exe = unsafe {
                let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
                let mut buf = [0u16; 512];
                let mut len = buf.len() as u32;
                let ok = QueryFullProcessImageNameW(
                    handle,
                    PROCESS_NAME_WIN32,
                    PWSTR(buf.as_mut_ptr()),
                    &mut len,
                );
                let _ = CloseHandle(handle);
                ok.ok()?;
                let full_path = String::from_utf16_lossy(&buf[..len as usize]);
                full_path
                    .rsplit(['\\', '/'])
                    .next()
                    .map(|name| name.to_ascii_lowercase())?
            };
            self.pid_exe_cache.insert(pid, exe.clone());
            Some(exe)
        }

        fn sample(&mut self, now: Instant) -> AudioSnapshot {
            let self_pid = std::process::id();
            let mut external_peak_now = false;
            let mut browser_peak_now = false;
            let mut player_peak_now = false;
            let mut now_browsers = HashSet::new();
            let mut now_players = HashSet::new();
            let mut system_muted: Option<bool> = None;

            // SAFETY: Thread initialized COM MTA; WASAPI interfaces are released before returning.
            let meter_result: windows::core::Result<()> = (|| unsafe {
                let enumerator: IMMDeviceEnumerator =
                    CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
                let device = enumerator
                    .GetDefaultAudioEndpoint(eRender, eMultimedia)
                    .or_else(|_| enumerator.GetDefaultAudioEndpoint(eRender, eConsole))?;
                if let Ok(endpoint_vol) = device.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None)
                {
                    if let Ok(muted_bool) = endpoint_vol.GetMute() {
                        system_muted = Some(muted_bool.as_bool());
                    }
                }
                let session_mgr: IAudioSessionManager2 = device.Activate(CLSCTX_ALL, None)?;
                let session_enum = session_mgr.GetSessionEnumerator()?;
                let count = session_enum.GetCount()?;

                for idx in 0..count {
                    let Ok(ctrl) = session_enum.GetSession(idx) else {
                        continue;
                    };
                    let Ok(meter) = ctrl.cast::<IAudioMeterInformation>() else {
                        continue;
                    };
                    let Ok(peak) = meter.GetPeakValue() else {
                        continue;
                    };
                    if peak <= AUDIO_PEAK_THRESHOLD {
                        continue;
                    }

                    let pid = ctrl
                        .cast::<IAudioSessionControl2>()
                        .and_then(|c2| c2.GetProcessId())
                        .unwrap_or(0);
                    if pid == 0 || pid == self_pid {
                        continue;
                    }
                    let Some(exe) = self.exe_name_for_pid(pid) else {
                        external_peak_now = true;
                        continue;
                    };
                    if IGNORED_AUDIO_EXES.contains(&exe.as_str()) {
                        continue;
                    }

                    external_peak_now = true;
                    if BROWSER_EXES.contains(&exe.as_str()) {
                        browser_peak_now = true;
                        now_browsers.insert(exe);
                    } else if DESKTOP_PLAYER_EXES.contains(&exe.as_str()) {
                        player_peak_now = true;
                        now_players.insert(exe);
                    }
                }
                Ok(())
            })();

            let meter_available = meter_result.is_ok();
            if external_peak_now {
                self.last_external_sound_at = Some(now);
            }
            if browser_peak_now {
                self.last_browser_sound_at = Some(now);
                self.active_browser_exes = now_browsers;
            }
            if player_peak_now {
                self.last_player_sound_at = Some(now);
                self.active_player_exes = now_players;
            }

            let any_external_audible = self
                .last_external_sound_at
                .is_some_and(|t| now.saturating_duration_since(t) <= SILENCE_GRACE);
            let browser_audible = self
                .last_browser_sound_at
                .is_some_and(|t| now.saturating_duration_since(t) <= SILENCE_GRACE);
            let player_audible = self
                .last_player_sound_at
                .is_some_and(|t| now.saturating_duration_since(t) <= SILENCE_GRACE);

            if !browser_audible {
                self.active_browser_exes.clear();
            }
            if !player_audible {
                self.active_player_exes.clear();
            }

            let browser_tab = if browser_audible && !self.active_browser_exes.is_empty() {
                self.find_best_browser_tab()
            } else {
                None
            };

            let player_title = if player_audible && !self.active_player_exes.is_empty() {
                self.find_best_desktop_player_title()
            } else {
                None
            };

            AudioSnapshot {
                meter_available,
                any_external_audible,
                browser_audible,
                browser_tab,
                player_audible,
                player_title,
                system_muted,
            }
        }

        fn find_best_desktop_player_title(&mut self) -> Option<String> {
            struct EnumCtx {
                raw_candidates: Vec<(u32, String)>,
            }

            // Include non-visible windows so minimized-to-tray players (like NetEase Cloud Music
            // and QQ Music) still report their active track title.
            unsafe extern "system" fn enum_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
                let len = GetWindowTextLengthW(hwnd);
                if len <= 0 {
                    return BOOL(1);
                }
                let mut pid: u32 = 0;
                GetWindowThreadProcessId(hwnd, Some(&mut pid));
                if pid == 0 {
                    return BOOL(1);
                }
                let mut buf = vec![0u16; (len as usize) + 1];
                let copied = GetWindowTextW(hwnd, &mut buf);
                if copied <= 0 {
                    return BOOL(1);
                }
                let title = String::from_utf16_lossy(&buf[..copied as usize]);
                let ctx = &mut *(lparam.0 as *mut EnumCtx);
                ctx.raw_candidates.push((pid, title));
                BOOL(1)
            }

            let mut ctx = EnumCtx {
                raw_candidates: Vec::with_capacity(24),
            };
            // SAFETY: Synchronous EnumWindows passes stack pointer valid for duration of call.
            unsafe {
                let _ = EnumWindows(Some(enum_proc), LPARAM((&mut ctx as *mut EnumCtx) as isize));
            }

            let mut best_hyphen: Option<String> = None;
            let mut fallback: Option<String> = None;

            for (pid, raw_title) in ctx.raw_candidates {
                let Some(exe) = self.exe_name_for_pid(pid) else {
                    continue;
                };
                if !self.active_player_exes.contains(&exe) {
                    continue;
                }
                let Some(clean) = parse_desktop_player_window_title(&raw_title) else {
                    continue;
                };
                if detect_is_twice(&clean, "") {
                    return Some(clean);
                }
                if best_hyphen.is_none() && (clean.contains(" - ") || clean.contains(" — ")) {
                    best_hyphen = Some(clean);
                } else if fallback.is_none() {
                    fallback = Some(clean);
                }
            }
            best_hyphen.or(fallback)
        }

        fn find_best_browser_tab(&mut self) -> Option<(String, bool)> {
            struct EnumCtx {
                raw_candidates: Vec<(u32, String)>,
            }

            unsafe extern "system" fn enum_proc(hwnd: HWND, lparam: LPARAM) -> BOOL {
                if !IsWindowVisible(hwnd).as_bool() {
                    return BOOL(1);
                }
                let len = GetWindowTextLengthW(hwnd);
                if len <= 0 {
                    return BOOL(1);
                }
                let mut pid: u32 = 0;
                GetWindowThreadProcessId(hwnd, Some(&mut pid));
                if pid == 0 {
                    return BOOL(1);
                }
                let mut buf = vec![0u16; (len as usize) + 1];
                let copied = GetWindowTextW(hwnd, &mut buf);
                if copied <= 0 {
                    return BOOL(1);
                }
                let title = String::from_utf16_lossy(&buf[..copied as usize]);
                let ctx = &mut *(lparam.0 as *mut EnumCtx);
                ctx.raw_candidates.push((pid, title));
                BOOL(1)
            }

            let mut ctx = EnumCtx {
                raw_candidates: Vec::with_capacity(16),
            };
            // SAFETY: Synchronous EnumWindows passes stack pointer valid for duration of call.
            unsafe {
                let _ = EnumWindows(Some(enum_proc), LPARAM((&mut ctx as *mut EnumCtx) as isize));
            }

            let mut fallback: Option<(String, bool)> = None;
            // EnumWindows iterates in top-to-bottom Z-order, so the first matching
            // media window is the user's most recently active browser window.
            for (pid, raw_title) in ctx.raw_candidates {
                let Some(exe) = self.exe_name_for_pid(pid) else {
                    continue;
                };
                if !self.active_browser_exes.contains(&exe) {
                    continue;
                }
                let Some((clean_title, is_media_site)) = parse_browser_window_title(&raw_title)
                else {
                    continue;
                };
                if is_media_site {
                    return Some((clean_title, is_media_site));
                }
                if fallback.is_none() {
                    fallback = Some((clean_title, is_media_site));
                }
            }
            fallback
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

        if let Some(ref state) = current_state {
            if state.status == SmtcPlaybackStatus::Playing && state.is_twice {
                return state.clone();
            }
        }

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

    fn refresh_smtc_cache(
        manager: &GlobalSystemMediaTransportControlsSessionManager,
        attached: &mut Option<AttachedSession>,
        tx: &mpsc::Sender<SmtcThreadMsg>,
    ) -> SmtcMediaState {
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
        read_snapshot(manager)
    }

    fn emit_if_changed(
        app: &AppHandle,
        current: &Arc<Mutex<SmtcMediaState>>,
        next: SmtcMediaState,
    ) {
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

    fn emit_mute_if_changed(
        app: &AppHandle,
        muted_state: &Arc<AtomicBool>,
        next_muted: Option<bool>,
    ) {
        let Some(next) = next_muted else {
            return;
        };
        let prev = muted_state.swap(next, Ordering::SeqCst);
        if prev != next {
            #[cfg(debug_assertions)]
            eprintln!("[smtc] system-mute-change muted={next}");
            let _ = app.emit(SYSTEM_MUTE_CHANGE_EVENT, next);
        }
    }

    pub fn run_loop(
        app: AppHandle,
        current: Arc<Mutex<SmtcMediaState>>,
        muted: Arc<AtomicBool>,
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
        let mut audio_probe = LiveAudioProbe::new();
        let mut cached_smtc = refresh_smtc_cache(&manager, &mut attached, &tx);
        let mut last_smtc_refresh = Instant::now();

        {
            let now = Instant::now();
            let audio = audio_probe.sample(now);
            emit_mute_if_changed(&app, &muted, audio.system_muted);
            let reconciled = reconcile_with_desktop_player(
                reconcile_smtc_with_live_audio(
                    &cached_smtc,
                    audio.meter_available,
                    audio.any_external_audible,
                    audio.browser_audible,
                    audio
                        .browser_tab
                        .as_ref()
                        .map(|(title, is_media)| (title.as_str(), *is_media)),
                ),
                audio.player_audible,
                audio.player_title.as_deref(),
            );
            emit_if_changed(&app, &current, reconciled);
        }

        loop {
            if crate::is_exiting() {
                break;
            }
            let event_triggered = match rx.recv_timeout(POLL_TICK) {
                Ok(SmtcThreadMsg::Refresh) => {
                    while rx.try_recv().is_ok() {}
                    true
                }
                Err(RecvTimeoutError::Timeout) => false,
                Err(RecvTimeoutError::Disconnected) => break,
            };
            if crate::is_exiting() {
                break;
            }

            let now = Instant::now();
            if event_triggered
                || now.saturating_duration_since(last_smtc_refresh) >= SMTC_POLL_INTERVAL
            {
                cached_smtc = refresh_smtc_cache(&manager, &mut attached, &tx);
                last_smtc_refresh = now;
            }

            let audio = audio_probe.sample(now);
            emit_mute_if_changed(&app, &muted, audio.system_muted);
            let reconciled = reconcile_with_desktop_player(
                reconcile_smtc_with_live_audio(
                    &cached_smtc,
                    audio.meter_available,
                    audio.any_external_audible,
                    audio.browser_audible,
                    audio
                        .browser_tab
                        .as_ref()
                        .map(|(title, is_media)| (title.as_str(), *is_media)),
                ),
                audio.player_audible,
                audio.player_title.as_deref(),
            );
            emit_if_changed(&app, &current, reconciled);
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
