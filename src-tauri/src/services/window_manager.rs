use serde::Serialize;

#[cfg(windows)]
use windows::{
    core::PWSTR,
    Win32::Foundation::{BOOL, HWND, LPARAM, WPARAM},
    Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    },
    Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetForegroundWindow, GetWindowLongW, GetWindowTextLengthW, GetWindowTextW,
        GetWindowThreadProcessId, IsIconic, IsWindowVisible, IsZoomed, PostMessageW,
        SetForegroundWindow, ShowWindow, GWL_EXSTYLE, SW_MAXIMIZE, SW_MINIMIZE, SW_RESTORE,
        SW_SHOW, WM_CLOSE, WS_EX_TOOLWINDOW,
    },
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeWindowInfo {
    pub hwnd: isize,
    pub title: String,
    pub pid: u32,
    pub process_name: String,
    pub exe_path: String,
    pub is_minimized: bool,
    pub is_maximized: bool,
    pub is_active: bool,
}

#[cfg(windows)]
fn get_process_exe_path(pid: u32) -> (String, String) {
    unsafe {
        if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            let mut buf = [0u16; 1024];
            let mut len = buf.len() as u32;
            let ok = QueryFullProcessImageNameW(
                handle,
                PROCESS_NAME_WIN32,
                PWSTR(buf.as_mut_ptr()),
                &mut len,
            )
            .is_ok();
            let _ = windows::Win32::Foundation::CloseHandle(handle);
            if ok && len > 0 {
                let path = String::from_utf16_lossy(&buf[..len as usize]);
                let name = std::path::Path::new(&path)
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("")
                    .to_string();
                return (name, path);
            }
        }
        (String::new(), String::new())
    }
}

#[cfg(windows)]
unsafe extern "system" fn enum_windows_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
    let list = unsafe { &mut *(lparam.0 as *mut Vec<NativeWindowInfo>) };
    if !unsafe { IsWindowVisible(hwnd).as_bool() } {
        return BOOL(1);
    }

    let ex_style = unsafe { GetWindowLongW(hwnd, GWL_EXSTYLE) } as u32;
    if (ex_style & WS_EX_TOOLWINDOW.0) != 0 {
        return BOOL(1);
    }

    let title_len = unsafe { GetWindowTextLengthW(hwnd) };
    if title_len <= 0 {
        return BOOL(1);
    }

    let mut title_buf = vec![0u16; (title_len + 1) as usize];
    let copied = unsafe { GetWindowTextW(hwnd, &mut title_buf) };
    if copied <= 0 {
        return BOOL(1);
    }
    let title = String::from_utf16_lossy(&title_buf[..copied as usize]);
    if title.trim().is_empty() || title == "NEXDOCK" || title == "Program Manager" {
        return BOOL(1);
    }

    let mut pid: u32 = 0;
    unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    let (process_name, exe_path) = get_process_exe_path(pid);

    let fg = unsafe { GetForegroundWindow() };
    let is_active = fg == hwnd;
    let is_minimized = unsafe { IsIconic(hwnd).as_bool() };
    let is_maximized = unsafe { IsZoomed(hwnd).as_bool() };

    list.push(NativeWindowInfo {
        hwnd: hwnd.0 as isize,
        title,
        pid,
        process_name,
        exe_path,
        is_minimized,
        is_maximized,
        is_active,
    });

    BOOL(1)
}

#[cfg(windows)]
pub fn list_open_windows() -> Vec<NativeWindowInfo> {
    let mut list: Vec<NativeWindowInfo> = Vec::new();
    unsafe {
        let _ = EnumWindows(
            Some(enum_windows_cb),
            LPARAM(&mut list as *mut Vec<NativeWindowInfo> as isize),
        );
    }
    list
}

#[cfg(not(windows))]
pub fn list_open_windows() -> Vec<NativeWindowInfo> {
    Vec::new()
}

#[cfg(windows)]
pub fn perform_window_action(hwnd_val: isize, action: &str) -> Result<(), String> {
    let hwnd = HWND(hwnd_val as *mut _);
    unsafe {
        match action {
            "activate" => {
                if IsIconic(hwnd).as_bool() {
                    let _ = ShowWindow(hwnd, SW_RESTORE);
                } else {
                    let _ = ShowWindow(hwnd, SW_SHOW);
                }
                let _ = SetForegroundWindow(hwnd);
            }
            "minimize" => {
                let _ = ShowWindow(hwnd, SW_MINIMIZE);
            }
            "maximize" => {
                let _ = ShowWindow(hwnd, SW_MAXIMIZE);
            }
            "restore" => {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            }
            "close" => {
                PostMessageW(hwnd, WM_CLOSE, WPARAM(0), LPARAM(0))
                    .map_err(|e| format!("Failed to close window: {e}"))?;
            }
            _ => return Err(format!("Unknown window action: {action}")),
        }
    }
    Ok(())
}

#[cfg(not(windows))]
pub fn perform_window_action(_hwnd_val: isize, _action: &str) -> Result<(), String> {
    Err("Window actions only supported on Windows".into())
}
