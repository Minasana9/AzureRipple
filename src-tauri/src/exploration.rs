use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ExplorationPrefs {
    pub window_rest: bool,
    pub cursor_hug: bool,
    pub idle_seconds: u16,
    pub rest_seconds: u16,
}

impl Default for ExplorationPrefs {
    fn default() -> Self {
        Self {
            window_rest: true,
            cursor_hug: true,
            idle_seconds: 60,
            rest_seconds: 90,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopSample {
    cursor: [i32; 2],
    pressed: bool,
    edge: Option<[i64; 3]>,
    area: [i32; 4],
    scale: f64,
}

// Rectangles are in physical desktop pixels, ordered from front to back.
#[derive(Clone, Copy)]
pub struct WindowFrame {
    pub id: i64,
    pub rect: [i32; 4],
    pub eligible: bool,
}

pub fn choose_edge(
    windows: &[WindowFrame],
    area: [i32; 4],
    height: i32,
    scale: f64,
    preferred: i64,
) -> Option<[i64; 3]> {
    let [x, y, width, screen_h] = area;
    let mut fallback = None;
    for (index, window) in windows.iter().enumerate() {
        let [left, top, right, bottom] = window.rect;
        let room = top - y;
        if !window.eligible
            || room < (height + 1) / 2
            || room > screen_h - height / 3
            || bottom - top < 100
        {
            continue;
        }
        let half = (height + 1) / 2;
        let start = left.max(x) + half;
        let end = (right - (152.0 * scale).ceil() as i32).min(x + width) - half;
        if end < start {
            continue;
        }
        // Subtract foreground windows from the entire head and paw footprint.
        let mut gaps = vec![(start, end)];
        for above in &windows[..index] {
            let [l, t, r, b] = above.rect;
            if b <= top - height.min(room) || t >= top + height / 10 {
                continue;
            }
            let mut next = Vec::new();
            for (a, z) in gaps {
                if a <= l - half {
                    next.push((a, z.min(l - half)));
                }
                if z >= r + half {
                    next.push((a.max(r + half), z));
                }
            }
            gaps = next;
            if gaps.is_empty() {
                break;
            }
        }
        if let Some((a, z)) = gaps.into_iter().max_by_key(|(a, z)| z - a) {
            let target = [
                window.id,
                i64::from(a + (z - a) * 2 / 5 - x),
                i64::from(room),
            ];
            if window.id == preferred {
                return Some(target);
            }
            fallback.get_or_insert(target);
        }
    }
    fallback
}

#[cfg(windows)]
fn window_frames(
    settings: Option<windows::Win32::Foundation::HWND>,
    area: [i32; 4],
) -> Vec<WindowFrame> {
    use windows::{
        core::BOOL,
        Win32::{
            Foundation::{HWND, LPARAM, RECT},
            Graphics::Dwm::*,
            UI::WindowsAndMessaging::*,
        },
    };
    unsafe extern "system" fn collect(hwnd: HWND, data: LPARAM) -> BOOL {
        if IsWindowVisible(hwnd).as_bool() && !IsIconic(hwnd).as_bool() {
            (*(data.0 as *mut Vec<HWND>)).push(hwnd);
        }
        BOOL(1)
    }
    let mut handles = Vec::<HWND>::new();
    // EnumWindows invokes the callback synchronously; the vector lives for the whole call.
    unsafe {
        let _ = EnumWindows(
            Some(collect),
            LPARAM((&mut handles as *mut Vec<HWND>) as isize),
        );
    }
    let [x, y, width, height] = area;
    handles
        .into_iter()
        .filter_map(|hwnd| unsafe {
            let mut pid = 0;
            GetWindowThreadProcessId(hwnd, Some(&mut pid));
            if pid == 0
                || (pid == std::process::id() && Some(hwnd) != settings)
                || crate::fullscreen_guard::is_shell_or_desktop_window(hwnd.0 as isize)
            {
                return None;
            }
            let style = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
            if style & WS_EX_TRANSPARENT.0 != 0 {
                return None;
            }
            let mut cloaked = 0u32;
            if DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, (&mut cloaked as *mut u32).cast(), 4)
                .is_ok()
                && cloaked != 0
            {
                return None;
            }
            let mut rect = RECT::default();
            if DwmGetWindowAttribute(
                hwnd,
                DWMWA_EXTENDED_FRAME_BOUNDS,
                (&mut rect as *mut RECT).cast(),
                std::mem::size_of::<RECT>() as u32,
            )
            .is_err()
            {
                GetWindowRect(hwnd, &mut rect).ok()?;
            }
            if rect.left >= x + width
                || rect.right <= x
                || rect.top >= y + height
                || rect.bottom <= y
            {
                return None;
            }
            Some(WindowFrame {
                id: hwnd.0 as i64,
                rect: [rect.left, rect.top, rect.right, rect.bottom],
                eligible: !IsZoomed(hwnd).as_bool()
                    && style & (WS_EX_TOOLWINDOW.0 | WS_EX_NOACTIVATE.0) == 0,
            })
        })
        .collect()
}

#[cfg(windows)]
#[tauri::command]
pub async fn sample_desktop(
    app: AppHandle,
    height: f64,
    find_edge: bool,
    pinned: Option<i64>,
) -> Option<DesktopSample> {
    use windows::Win32::{
        Foundation::{POINT, RECT},
        UI::{Input::KeyboardAndMouse::GetAsyncKeyState, WindowsAndMessaging::*},
    };
    let pet = app.get_webview_window("pet")?;
    let monitor = pet.current_monitor().ok()??;
    let work = monitor.work_area();
    let area = [
        work.position.x,
        work.position.y,
        work.size.width as i32,
        work.size.height as i32,
    ];
    let scale = monitor.scale_factor();
    let mut point = POINT::default();
    let mut rect = RECT::default();
    let fg = unsafe { GetForegroundWindow() };
    unsafe {
        GetCursorPos(&mut point).ok()?;
        if !IsZoomed(fg).as_bool()
            && !crate::fullscreen_guard::is_shell_or_desktop_window(fg.0 as isize)
            && IsWindowVisible(fg).as_bool()
            && !IsIconic(fg).as_bool()
            && GetWindowRect(fg, &mut rect).is_ok()
        {
            let origin = monitor.position();
            let size = monitor.size();
            if rect.left <= origin.x
                && rect.top <= origin.y
                && rect.right >= origin.x + size.width as i32
                && rect.bottom >= origin.y + size.height as i32
            {
                return None;
            }
        }
    }
    let edge = if find_edge {
        let settings = app
            .get_webview_window("settings")
            .and_then(|w| w.hwnd().ok());
        choose_edge(
            &window_frames(settings, area),
            area,
            (height.clamp(20., 300.) * scale).ceil() as i32,
            scale,
            pinned.unwrap_or(fg.0 as i64),
        )
    } else {
        None
    };
    Some(DesktopSample {
        cursor: [point.x - area[0], point.y - area[1]],
        pressed: unsafe { GetAsyncKeyState(1) < 0 || GetAsyncKeyState(2) < 0 },
        edge,
        area,
        scale,
    })
}

#[cfg(not(windows))]
#[tauri::command]
pub async fn sample_desktop(_app: AppHandle, _height: f64) -> Option<DesktopSample> {
    None
}

#[tauri::command]
pub async fn open_exploration(app: AppHandle) -> Result<(), String> {
    crate::pet_parade::open_stage(app, "exploration")
}

#[tauri::command]
pub async fn close_exploration(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("exploration") {
        window.destroy().map_err(|e| e.to_string())?;
    }
    Ok(())
}
