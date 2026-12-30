use serde::Serialize;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShelfFileEntry {
    pub path: String,
    pub name: String,
    pub extension: String,
    pub is_image: bool,
    pub is_dir: bool,
}

fn is_image_extension(ext: &str) -> bool {
    matches!(
        ext.to_ascii_lowercase().as_str(),
        "png"
            | "jpg"
            | "jpeg"
            | "gif"
            | "webp"
            | "bmp"
            | "svg"
            | "ico"
            | "avif"
            | "heic"
            | "heif"
            | "tif"
            | "tiff"
    )
}

#[tauri::command]
pub fn inspect_dropped_files(paths: Vec<String>) -> Vec<ShelfFileEntry> {
    let mut entries = Vec::with_capacity(paths.len());
    for raw in paths {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let path = Path::new(trimmed);
        let is_dir = path.is_dir();
        let name = path
            .file_name()
            .and_then(|n| n.to_str())
            .map(ToString::to_string)
            .unwrap_or_else(|| trimmed.to_string());
        let extension = if is_dir {
            String::new()
        } else {
            path.extension()
                .and_then(|e| e.to_str())
                .map(|e| e.to_ascii_lowercase())
                .unwrap_or_default()
        };
        let is_image = !is_dir && is_image_extension(&extension);
        entries.push(ShelfFileEntry {
            path: trimmed.to_string(),
            name,
            extension,
            is_image,
            is_dir,
        });
    }
    entries
}

#[tauri::command]
pub fn reveal_file_in_folder(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Err("文件不存在或已被移动".to_string());
    }

    #[cfg(windows)]
    {
        let mut cmd = std::process::Command::new("explorer");
        if target.is_dir() {
            cmd.arg(&path);
        } else {
            cmd.arg(format!("/select,{}", path));
        }
        cmd.spawn().map_err(|e| e.to_string())?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let dir = if target.is_dir() {
            target
        } else {
            target.parent().unwrap_or(target)
        };
        std::process::Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[tauri::command]
pub fn copy_text_to_clipboard(text: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        return win_clipboard::copy_unicode_text(&text);
    }

    #[cfg(not(windows))]
    {
        let _ = text;
        Err("clipboard helper is only implemented on Windows".to_string())
    }
}

/// Builds a Windows `CF_HDROP` (`DROPFILES` + double-null-terminated UTF-16LE paths)
/// byte buffer suitable for `SetClipboardData(CF_HDROP, ...)`.
pub fn build_hdrop_payload(paths: &[String]) -> Vec<u8> {
    // DROPFILES struct (20 bytes):
    //   pFiles: u32 (offset = 20)
    //   pt.x:   i32 (0)
    //   pt.y:   i32 (0)
    //   fNC:    i32 (0)
    //   fWide:  i32 (1 = UTF-16LE)
    const HEADER_SIZE: u32 = 20;
    let mut wide_units: Vec<u16> = Vec::new();
    for path in paths {
        wide_units.extend(path.encode_utf16());
        wide_units.push(0);
    }
    wide_units.push(0); // final double-null terminator

    let mut bytes = Vec::with_capacity(HEADER_SIZE as usize + wide_units.len() * 2);
    bytes.extend_from_slice(&HEADER_SIZE.to_le_bytes());
    bytes.extend_from_slice(&0i32.to_le_bytes());
    bytes.extend_from_slice(&0i32.to_le_bytes());
    bytes.extend_from_slice(&0i32.to_le_bytes());
    bytes.extend_from_slice(&1i32.to_le_bytes());
    for unit in wide_units {
        bytes.extend_from_slice(&unit.to_le_bytes());
    }
    bytes
}

#[tauri::command]
pub fn copy_files_to_clipboard(paths: Vec<String>) -> Result<usize, String> {
    let existing: Vec<String> = paths
        .into_iter()
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty() && Path::new(p).exists())
        .collect();
    if existing.is_empty() {
        return Err("没有可复制的有效文件".to_string());
    }

    #[cfg(windows)]
    {
        let payload = build_hdrop_payload(&existing);
        win_clipboard::copy_hdrop_bytes(&payload)?;
        return Ok(existing.len());
    }

    #[cfg(not(windows))]
    {
        let _ = existing;
        Err("file clipboard copy is only implemented on Windows".to_string())
    }
}

#[tauri::command]
pub fn start_file_drag_out(app: tauri::AppHandle, paths: Vec<String>) -> Result<(), String> {
    let existing: Vec<String> = paths
        .into_iter()
        .filter(|p| Path::new(p).exists())
        .collect();
    if existing.is_empty() {
        return Err("文件不存在或已被移动".to_string());
    }

    #[cfg(windows)]
    {
        // DoDragDrop must run on the UI/OLE STA thread that owns mouse capture.
        let _ = app.run_on_main_thread(move || {
            let _ = win_drag::do_drag_drop_files(&existing);
        });
        return Ok(());
    }

    #[cfg(not(windows))]
    {
        let _ = (app, existing);
        Err("native file drag-out is currently supported on Windows".to_string())
    }
}

#[cfg(windows)]
mod win_clipboard {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::ptr;

    const CF_UNICODETEXT: u32 = 13;
    const CF_HDROP: u32 = 15;
    const GMEM_MOVEABLE: u32 = 0x0002;
    const GMEM_ZEROINIT: u32 = 0x0040;

    #[link(name = "user32")]
    extern "system" {
        fn OpenClipboard(hwnd_new_owner: isize) -> i32;
        fn EmptyClipboard() -> i32;
        fn SetClipboardData(u_format: u32, h_mem: isize) -> isize;
        fn CloseClipboard() -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalAlloc(u_flags: u32, dw_bytes: usize) -> isize;
        fn GlobalLock(h_mem: isize) -> *mut u8;
        fn GlobalUnlock(h_mem: isize) -> i32;
        fn GlobalFree(h_mem: isize) -> isize;
    }

    pub fn copy_unicode_text(text: &str) -> Result<(), String> {
        let wide: Vec<u16> = OsStr::new(text)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let byte_len = wide.len() * std::mem::size_of::<u16>();

        unsafe {
            if OpenClipboard(0) == 0 {
                return Err("无法打开系统剪贴板".to_string());
            }
            EmptyClipboard();
            let hmem = GlobalAlloc(GMEM_MOVEABLE, byte_len);
            if hmem == 0 {
                CloseClipboard();
                return Err("内存分配失败".to_string());
            }
            let ptr_mem = GlobalLock(hmem);
            if ptr_mem.is_null() {
                GlobalFree(hmem);
                CloseClipboard();
                return Err("剪贴板内存锁定失败".to_string());
            }
            ptr::copy_nonoverlapping(wide.as_ptr() as *const u8, ptr_mem, byte_len);
            GlobalUnlock(hmem);

            if SetClipboardData(CF_UNICODETEXT, hmem) == 0 {
                GlobalFree(hmem);
                CloseClipboard();
                return Err("写入剪贴板失败".to_string());
            }
            CloseClipboard();
        }
        Ok(())
    }

    pub fn copy_hdrop_bytes(payload: &[u8]) -> Result<(), String> {
        unsafe {
            if OpenClipboard(0) == 0 {
                return Err("无法打开系统剪贴板".to_string());
            }
            EmptyClipboard();
            let hmem = GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, payload.len());
            if hmem == 0 {
                CloseClipboard();
                return Err("内存分配失败".to_string());
            }
            let ptr_mem = GlobalLock(hmem);
            if ptr_mem.is_null() {
                GlobalFree(hmem);
                CloseClipboard();
                return Err("剪贴板内存锁定失败".to_string());
            }
            ptr::copy_nonoverlapping(payload.as_ptr(), ptr_mem, payload.len());
            GlobalUnlock(hmem);

            if SetClipboardData(CF_HDROP, hmem) == 0 {
                GlobalFree(hmem);
                CloseClipboard();
                return Err("写入文件到剪贴板失败".to_string());
            }
            CloseClipboard();
        }
        Ok(())
    }
}

#[cfg(windows)]
mod win_drag {
    use std::ffi::{c_void, OsStr};
    use std::os::windows::ffi::OsStrExt;
    use std::ptr;
    use std::sync::atomic::{AtomicU32, Ordering};

    const S_OK: i32 = 0;
    const E_NOINTERFACE: i32 = 0x8000_4002_u32 as i32;
    const DRAGDROP_S_DROP: i32 = 0x0004_0100;
    const DRAGDROP_S_CANCEL: i32 = 0x0004_0101;
    const DRAGDROP_S_USEDEFAULTCURSORS: i32 = 0x0004_0102;
    const MK_LBUTTON: u32 = 0x0001;
    const DROPEFFECT_COPY: u32 = 1;
    const DROPEFFECT_LINK: u32 = 4;

    #[repr(C)]
    #[derive(Clone, Copy, PartialEq, Eq)]
    struct GUID {
        data1: u32,
        data2: u16,
        data3: u16,
        data4: [u8; 8],
    }

    const IID_IUNKNOWN: GUID = GUID {
        data1: 0x0000_0000,
        data2: 0x0000,
        data3: 0x0000,
        data4: [0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46],
    };
    const IID_IDROPSOURCE: GUID = GUID {
        data1: 0x0000_0121,
        data2: 0x0000,
        data3: 0x0000,
        data4: [0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46],
    };
    const IID_IDATAOBJECT: GUID = GUID {
        data1: 0x0000_010E,
        data2: 0x0000,
        data3: 0x0000,
        data4: [0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46],
    };

    #[repr(C)]
    struct DropSourceVtbl {
        query_interface:
            unsafe extern "system" fn(*mut DropSource, *const GUID, *mut *mut c_void) -> i32,
        add_ref: unsafe extern "system" fn(*mut DropSource) -> u32,
        release: unsafe extern "system" fn(*mut DropSource) -> u32,
        query_continue_drag: unsafe extern "system" fn(*mut DropSource, i32, u32) -> i32,
        give_feedback: unsafe extern "system" fn(*mut DropSource, u32) -> i32,
    }

    #[repr(C)]
    struct DropSource {
        vtbl: *const DropSourceVtbl,
        ref_count: AtomicU32,
    }

    static DROP_SOURCE_VTBL: DropSourceVtbl = DropSourceVtbl {
        query_interface: ds_query_interface,
        add_ref: ds_add_ref,
        release: ds_release,
        query_continue_drag: ds_query_continue_drag,
        give_feedback: ds_give_feedback,
    };

    unsafe extern "system" fn ds_query_interface(
        this: *mut DropSource,
        riid: *const GUID,
        ppv: *mut *mut c_void,
    ) -> i32 {
        if ppv.is_null() {
            return E_NOINTERFACE;
        }
        let iid = *riid;
        if iid == IID_IUNKNOWN || iid == IID_IDROPSOURCE {
            *ppv = this as *mut c_void;
            ds_add_ref(this);
            S_OK
        } else {
            *ppv = ptr::null_mut();
            E_NOINTERFACE
        }
    }

    unsafe extern "system" fn ds_add_ref(this: *mut DropSource) -> u32 {
        (*this).ref_count.fetch_add(1, Ordering::Relaxed) + 1
    }

    unsafe extern "system" fn ds_release(this: *mut DropSource) -> u32 {
        let prev = (*this).ref_count.fetch_sub(1, Ordering::Release);
        if prev == 1 {
            std::sync::atomic::fence(Ordering::Acquire);
            drop(Box::from_raw(this));
            0
        } else {
            prev - 1
        }
    }

    unsafe extern "system" fn ds_query_continue_drag(
        _this: *mut DropSource,
        escape_pressed: i32,
        grf_key_state: u32,
    ) -> i32 {
        if escape_pressed != 0 {
            return DRAGDROP_S_CANCEL;
        }
        if (grf_key_state & MK_LBUTTON) == 0 {
            return DRAGDROP_S_DROP;
        }
        S_OK
    }

    unsafe extern "system" fn ds_give_feedback(_this: *mut DropSource, _effect: u32) -> i32 {
        DRAGDROP_S_USEDEFAULTCURSORS
    }

    #[repr(C)]
    struct IUnknownVtbl {
        _qi: *const c_void,
        _add_ref: *const c_void,
        release: unsafe extern "system" fn(*mut c_void) -> u32,
    }

    #[link(name = "shell32")]
    extern "system" {
        fn ILCreateFromPathW(psz_path: *const u16) -> *mut c_void;
        fn ILFree(pidl: *mut c_void);
        fn SHCreateDataObject(
            pidl_folder: *const c_void,
            cidl: u32,
            apidl: *const *const c_void,
            pdt_inner: *mut c_void,
            riid: *const GUID,
            ppv: *mut *mut c_void,
        ) -> i32;
    }

    #[link(name = "ole32")]
    extern "system" {
        fn DoDragDrop(
            p_data_obj: *mut c_void,
            p_drop_source: *mut c_void,
            dw_ok_effects: u32,
            pdw_effect: *mut u32,
        ) -> i32;
    }

    pub fn do_drag_drop_files(paths: &[String]) -> Result<(), String> {
        let mut pidls: Vec<*mut c_void> = Vec::with_capacity(paths.len());
        for path in paths {
            let wide: Vec<u16> = OsStr::new(path)
                .encode_wide()
                .chain(std::iter::once(0))
                .collect();
            let pidl = unsafe { ILCreateFromPathW(wide.as_ptr()) };
            if !pidl.is_null() {
                pidls.push(pidl);
            }
        }
        if pidls.is_empty() {
            return Err("无法解析文件路径".to_string());
        }

        let const_pidls: Vec<*const c_void> = pidls.iter().map(|&p| p as *const c_void).collect();
        let mut data_obj: *mut c_void = ptr::null_mut();

        unsafe {
            let hr = SHCreateDataObject(
                ptr::null(),
                const_pidls.len() as u32,
                const_pidls.as_ptr(),
                ptr::null_mut(),
                &IID_IDATAOBJECT,
                &mut data_obj,
            );
            for pidl in pidls {
                ILFree(pidl);
            }
            if hr != S_OK || data_obj.is_null() {
                return Err(format!("SHCreateDataObject failed: 0x{hr:08x}"));
            }

            let drop_source = Box::into_raw(Box::new(DropSource {
                vtbl: &DROP_SOURCE_VTBL,
                ref_count: AtomicU32::new(1),
            }));

            let mut effect: u32 = 0;
            let _ = DoDragDrop(
                data_obj,
                drop_source as *mut c_void,
                DROPEFFECT_COPY | DROPEFFECT_LINK,
                &mut effect,
            );

            ds_release(drop_source);
            let vtbl = *(data_obj as *const *const IUnknownVtbl);
            ((*vtbl).release)(data_obj);
        }

        Ok(())
    }
}
