use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use image::{ImageBuffer, Rgba};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use sysinfo::System;

#[cfg(windows)]
use windows::{
    core::{Interface, PCWSTR},
    Win32::Graphics::Gdi::{
        CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, GetObjectW, BITMAP, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
    },
    Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, IPersistFile, CLSCTX_INPROC_SERVER,
        COINIT_APARTMENTTHREADED, STGM_READ,
    },
    Win32::UI::Shell::{IShellLinkW, SHGetFileInfoW, ShellLink, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON},
    Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, ICONINFO},
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredApp {
    pub id: String,
    pub name: String,
    pub exec_path: String,
    pub args: String,
    pub icon_data_url: Option<String>,
    pub category: String,
    pub process_name: String,
}

fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn categorize_app(name: &str, path: &str) -> String {
    let lower = format!("{} {}", name.to_lowercase(), path.to_lowercase());
    if lower.contains("chrome")
        || lower.contains("firefox")
        || lower.contains("edge")
        || lower.contains("brave")
        || lower.contains("opera")
    {
        "Browsers".into()
    } else if lower.contains("code")
        || lower.contains("visual studio")
        || lower.contains("terminal")
        || lower.contains("powershell")
        || lower.contains("git")
        || lower.contains("docker")
        || lower.contains("python")
        || lower.contains("node")
        || lower.contains("jetbrains")
    {
        "Developer".into()
    } else if lower.contains("spotify")
        || lower.contains("vlc")
        || lower.contains("obs")
        || lower.contains("music")
        || lower.contains("media")
        || lower.contains("audacity")
    {
        "Media".into()
    } else if lower.contains("word")
        || lower.contains("excel")
        || lower.contains("powerpoint")
        || lower.contains("notion")
        || lower.contains("obsidian")
        || lower.contains("slack")
        || lower.contains("discord")
        || lower.contains("teams")
        || lower.contains("zoom")
    {
        "Productivity".into()
    } else if lower.contains("settings")
        || lower.contains("control")
        || lower.contains("taskmgr")
        || lower.contains("calc")
        || lower.contains("notepad")
        || lower.contains("explorer")
    {
        "System".into()
    } else {
        "Utilities".into()
    }
}

#[cfg(windows)]
fn resolve_lnk(lnk_path: &Path) -> Option<(String, String)> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let shell_link: IShellLinkW =
            CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).ok()?;
        let persist_file: IPersistFile = shell_link.cast().ok()?;
        let wide_path = to_wide(&lnk_path.to_string_lossy());
        persist_file
            .Load(PCWSTR(wide_path.as_ptr()), STGM_READ)
            .ok()?;

        let mut target_buf = [0u16; 1024];
        shell_link
            .GetPath(
                &mut target_buf,
                std::ptr::null_mut(),
                0,
            )
            .ok()?;

        let target_len = target_buf
            .iter()
            .position(|&c| c == 0)
            .unwrap_or(target_buf.len());
        let target = String::from_utf16_lossy(&target_buf[..target_len])
            .trim()
            .to_string();

        let mut args_buf = [0u16; 1024];
        let _ = shell_link.GetArguments(&mut args_buf);
        let args_len = args_buf
            .iter()
            .position(|&c| c == 0)
            .unwrap_or(args_buf.len());
        let args = String::from_utf16_lossy(&args_buf[..args_len])
            .trim()
            .to_string();

        CoUninitialize();

        if target.is_empty() {
            None
        } else {
            Some((target, args))
        }
    }
}

#[cfg(not(windows))]
fn resolve_lnk(_lnk_path: &Path) -> Option<(String, String)> {
    None
}

#[cfg(windows)]
pub fn extract_icon_data_url(file_path: &str) -> Option<String> {
    unsafe {
        let wide = to_wide(file_path);
        let mut shfi = SHFILEINFOW::default();
        let res = SHGetFileInfoW(
            PCWSTR(wide.as_ptr()),
            windows::Win32::Storage::FileSystem::FILE_ATTRIBUTE_NORMAL,
            Some(&mut shfi),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_ICON | SHGFI_LARGEICON,
        );
        if res == 0 || shfi.hIcon.is_invalid() {
            return None;
        }

        let hicon = shfi.hIcon;
        let mut icon_info = ICONINFO::default();
        if GetIconInfo(hicon, &mut icon_info).is_err() {
            let _ = DestroyIcon(hicon);
            return None;
        }

        let mut bmp = BITMAP::default();
        let hbm = if !icon_info.hbmColor.is_invalid() {
            icon_info.hbmColor
        } else {
            icon_info.hbmMask
        };

        let obj_size = GetObjectW(
            hbm,
            std::mem::size_of::<BITMAP>() as i32,
            Some(&mut bmp as *mut _ as *mut _),
        );
        if obj_size == 0 || bmp.bmWidth <= 0 || bmp.bmHeight <= 0 {
            if !icon_info.hbmColor.is_invalid() {
                let _ = DeleteObject(icon_info.hbmColor);
            }
            if !icon_info.hbmMask.is_invalid() {
                let _ = DeleteObject(icon_info.hbmMask);
            }
            let _ = DestroyIcon(hicon);
            return None;
        }

        let width = bmp.bmWidth as u32;
        let height = bmp.bmHeight as u32;

        let mut bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width as i32,
                biHeight: -(height as i32), // top-down
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };

        let mut pixels = vec![0u8; (width * height * 4) as usize];
        let hdc = CreateCompatibleDC(None);
        let scanlines = GetDIBits(
            hdc,
            hbm,
            0,
            height,
            Some(pixels.as_mut_ptr() as *mut _),
            &mut bmi,
            DIB_RGB_COLORS,
        );
        let _ = DeleteDC(hdc);

        if !icon_info.hbmColor.is_invalid() {
            let _ = DeleteObject(icon_info.hbmColor);
        }
        if !icon_info.hbmMask.is_invalid() {
            let _ = DeleteObject(icon_info.hbmMask);
        }
        let _ = DestroyIcon(hicon);

        if scanlines == 0 {
            return None;
        }

        // Convert BGRA to RGBA
        for chunk in pixels.chunks_exact_mut(4) {
            chunk.swap(0, 2);
        }

        let img: ImageBuffer<Rgba<u8>, Vec<u8>> = ImageBuffer::from_raw(width, height, pixels)?;
        let mut png_bytes = Vec::new();
        let mut cursor = std::io::Cursor::new(&mut png_bytes);
        img.write_to(&mut cursor, image::ImageFormat::Png).ok()?;
        Some(format!("data:image/png;base64,{}", BASE64.encode(&png_bytes)))
    }
}

#[cfg(not(windows))]
pub fn extract_icon_data_url(_file_path: &str) -> Option<String> {
    None
}

fn collect_lnk_files(dir: &Path, out: &mut Vec<PathBuf>, depth: usize) {
    if depth > 4 || !dir.exists() {
        return;
    }
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                collect_lnk_files(&path, out, depth + 1);
            } else if path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("lnk"))
                .unwrap_or(false)
            {
                out.push(path);
            }
        }
    }
}

pub fn discover_start_menu_apps() -> Vec<DiscoveredApp> {
    let mut dirs_to_scan = Vec::new();
    if let Ok(program_data) = std::env::var("ProgramData") {
        dirs_to_scan.push(
            PathBuf::from(program_data)
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs"),
        );
    }
    if let Some(app_data) = dirs::data_dir() {
        dirs_to_scan.push(
            app_data
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs"),
        );
    }

    let mut lnk_files = Vec::new();
    for dir in &dirs_to_scan {
        collect_lnk_files(dir, &mut lnk_files, 0);
    }

    let mut seen_paths: HashSet<String> = HashSet::new();
    let mut apps = Vec::new();

    // Add built-in reliable Windows utilities
    let system_root = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".into());
    let builtins = [
        ("File Explorer", format!("{system_root}\\explorer.exe"), ""),
        ("Windows Terminal", "wt.exe".to_string(), ""),
        ("Notepad", format!("{system_root}\\System32\\notepad.exe"), ""),
        ("Calculator", format!("{system_root}\\System32\\calc.exe"), ""),
        ("Task Manager", format!("{system_root}\\System32\\Taskmgr.exe"), ""),
        ("Windows Settings", "ms-settings:".to_string(), ""),
    ];

    for (name, exec_path, args) in builtins {
        let key = exec_path.to_lowercase();
        if seen_paths.insert(key.clone()) {
            let icon = if exec_path.ends_with(".exe") && Path::new(&exec_path).exists() {
                extract_icon_data_url(&exec_path)
            } else {
                None
            };
            let proc_name = Path::new(&exec_path)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(name)
                .to_lowercase();
            apps.push(DiscoveredApp {
                id: format!("sys-{}", name.to_lowercase().replace(' ', "-")),
                name: name.to_string(),
                exec_path,
                args: args.to_string(),
                icon_data_url: icon,
                category: "System".to_string(),
                process_name: proc_name,
            });
        }
    }

    for lnk in lnk_files {
        let name = lnk
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .trim()
            .to_string();

        if name.is_empty() {
            continue;
        }
        let lower_name = name.to_lowercase();
        if lower_name.contains("uninstall")
            || lower_name.contains("readme")
            || lower_name.contains("help")
            || lower_name.contains("documentation")
            || lower_name.contains("release notes")
        {
            continue;
        }

        if let Some((target, args)) = resolve_lnk(&lnk) {
            let target_lower = target.to_lowercase();
            if !target_lower.ends_with(".exe") {
                continue;
            }
            if !Path::new(&target).exists() {
                continue;
            }
            if !seen_paths.insert(format!("{}|{}", target_lower, args.to_lowercase())) {
                continue;
            }

            let icon = extract_icon_data_url(&target);
            let proc_name = Path::new(&target)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("")
                .to_lowercase();
            let id = format!(
                "app-{}",
                lower_name
                    .chars()
                    .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
                    .collect::<String>()
            );

            apps.push(DiscoveredApp {
                id,
                name: name.clone(),
                exec_path: target.clone(),
                args,
                icon_data_url: icon,
                category: categorize_app(&name, &target),
                process_name: proc_name,
            });
        }
    }

    apps.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    apps
}

pub fn launch_executable(exec_path: &str, args: &str) -> Result<(), String> {
    let trimmed = exec_path.trim();
    if trimmed.is_empty() {
        return Err("Executable path is empty".into());
    }

    // Handle Windows URI schemes like ms-settings: safely via cmd /C start
    if trimmed.starts_with("ms-settings:") {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", trimmed])
            .spawn()
            .map_err(|e| format!("Failed to open Windows Settings: {e}"))?;
        return Ok(());
    }

    let mut cmd = std::process::Command::new(trimmed);
    if !args.trim().is_empty() {
        let split_args: Vec<&str> = args.split_whitespace().collect();
        cmd.args(split_args);
    }
    cmd.spawn()
        .map_err(|e| format!("Failed to launch {trimmed}: {e}"))?;
    Ok(())
}

pub fn get_running_process_names() -> Vec<String> {
    let mut sys = System::new();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
    let mut names: HashSet<String> = HashSet::new();
    for proc_info in sys.processes().values() {
        names.insert(proc_info.name().to_string_lossy().to_lowercase());
    }
    names.into_iter().collect()
}
