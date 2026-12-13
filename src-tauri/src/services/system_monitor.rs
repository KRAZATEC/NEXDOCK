use serde::Serialize;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use sysinfo::{Disks, Networks, System};

#[cfg(windows)]
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatteryInfo {
    pub percent: u8,
    pub is_charging: bool,
    pub ac_online: bool,
    pub status_label: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInfo {
    pub interface_name: String,
    pub rx_bytes_per_sec: u64,
    pub tx_bytes_per_sec: u64,
    pub total_rx_bytes: u64,
    pub total_tx_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskInfo {
    pub name: String,
    pub mount_point: String,
    pub total_bytes: u64,
    pub available_bytes: u64,
    pub used_bytes: u64,
    pub usage_percent: f32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GpuInfo {
    pub name: String,
    pub vram_total_mb: Option<u64>,
    pub usage_percent: Option<f32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemMetrics {
    pub cpu_usage_percent: f32,
    pub cpu_cores: usize,
    pub cpu_brand: String,
    pub ram_total_bytes: u64,
    pub ram_used_bytes: u64,
    pub ram_available_bytes: u64,
    pub ram_usage_percent: f32,
    pub uptime_seconds: u64,
    pub battery: Option<BatteryInfo>,
    pub network: NetworkInfo,
    pub disks: Vec<DiskInfo>,
    pub gpu: Option<GpuInfo>,
    pub timestamp_ms: u128,
}

pub struct MonitorState {
    pub sys: Mutex<System>,
    pub networks: Mutex<Networks>,
    pub disks: Mutex<Disks>,
    pub last_sample_ms: Mutex<u128>,
    pub cached_gpu: Option<GpuInfo>,
}

impl MonitorState {
    pub fn new() -> Self {
        let mut sys = System::new_all();
        sys.refresh_cpu_usage();
        sys.refresh_memory();
        let networks = Networks::new_with_refreshed_list();
        let disks = Disks::new_with_refreshed_list();
        let cached_gpu = detect_gpu();

        Self {
            sys: Mutex::new(sys),
            networks: Mutex::new(networks),
            disks: Mutex::new(disks),
            last_sample_ms: Mutex::new(now_ms()),
            cached_gpu,
        }
    }
}

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

#[cfg(windows)]
fn read_battery() -> Option<BatteryInfo> {
    unsafe {
        let mut status = SYSTEM_POWER_STATUS::default();
        if GetSystemPowerStatus(&mut status).is_err() {
            return None;
        }
        // BatteryFlag == 128 means no system battery
        if status.BatteryFlag == 128 || status.BatteryLifePercent == 255 {
            return None;
        }
        let ac_online = status.ACLineStatus == 1;
        let is_charging = (status.BatteryFlag & 8) != 0;
        let status_label = if is_charging {
            "Charging".into()
        } else if ac_online {
            "AC Power".into()
        } else {
            "On Battery".into()
        };
        Some(BatteryInfo {
            percent: status.BatteryLifePercent.min(100),
            is_charging,
            ac_online,
            status_label,
        })
    }
}

#[cfg(not(windows))]
fn read_battery() -> Option<BatteryInfo> {
    None
}

#[cfg(windows)]
fn detect_gpu() -> Option<GpuInfo> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x08000000;
    let output = Command::new("reg")
        .creation_flags(CREATE_NO_WINDOW)
        .args([
            "query",
            r"HKLM\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0000",
            "/v",
            "DriverDesc",
        ])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&output.stdout);
    for line in stdout.lines() {
        if line.contains("DriverDesc") {
            if let Some(idx) = line.find("REG_SZ") {
                let name = line[idx + 6..].trim().to_string();
                if !name.is_empty() {
                    return Some(GpuInfo {
                        name,
                        vram_total_mb: None,
                        usage_percent: None,
                    });
                }
            }
        }
    }
    None
}

#[cfg(not(windows))]
fn detect_gpu() -> Option<GpuInfo> {
    None
}

pub fn sample_system_metrics(state: &MonitorState) -> SystemMetrics {
    let current_ms = now_ms();
    let elapsed_sec = {
        let mut last = state.last_sample_ms.lock().unwrap();
        let diff_ms = current_ms.saturating_sub(*last).max(250);
        *last = current_ms;
        (diff_ms as f64) / 1000.0
    };

    let (cpu_usage, cpu_cores, cpu_brand, ram_total, ram_used, ram_avail) = {
        let mut sys = state.sys.lock().unwrap();
        sys.refresh_cpu_usage();
        sys.refresh_memory();
        let cpu_usage = sys.global_cpu_usage();
        let cpu_cores = sys.cpus().len();
        let cpu_brand = sys
            .cpus()
            .first()
            .map(|c| c.brand().trim().to_string())
            .unwrap_or_else(|| "Unknown CPU".into());
        let ram_total = sys.total_memory();
        let ram_used = sys.used_memory();
        let ram_avail = sys.available_memory();
        (cpu_usage, cpu_cores, cpu_brand, ram_total, ram_used, ram_avail)
    };

    let ram_usage_percent = if ram_total > 0 {
        ((ram_used as f64 / ram_total as f64) * 100.0) as f32
    } else {
        0.0
    };

    let network = {
        let mut nets = state.networks.lock().unwrap();
        nets.refresh();
        let mut best_name = "No active interface".to_string();
        let mut rx_delta = 0u64;
        let mut tx_delta = 0u64;
        let mut total_rx = 0u64;
        let mut total_tx = 0u64;

        for (name, data) in nets.iter() {
            let rx = data.received();
            let tx = data.transmitted();
            rx_delta += rx;
            tx_delta += tx;
            total_rx += data.total_received();
            total_tx += data.total_transmitted();
            if rx + tx > 0 || best_name == "No active interface" {
                best_name = name.clone();
            }
        }

        NetworkInfo {
            interface_name: best_name,
            rx_bytes_per_sec: ((rx_delta as f64) / elapsed_sec).round() as u64,
            tx_bytes_per_sec: ((tx_delta as f64) / elapsed_sec).round() as u64,
            total_rx_bytes: total_rx,
            total_tx_bytes: total_tx,
        }
    };

    let disks = {
        let mut dks = state.disks.lock().unwrap();
        dks.refresh();
        dks.iter()
            .map(|d| {
                let total = d.total_space();
                let avail = d.available_space();
                let used = total.saturating_sub(avail);
                let pct = if total > 0 {
                    ((used as f64 / total as f64) * 100.0) as f32
                } else {
                    0.0
                };
                DiskInfo {
                    name: d.name().to_string_lossy().to_string(),
                    mount_point: d.mount_point().to_string_lossy().to_string(),
                    total_bytes: total,
                    available_bytes: avail,
                    used_bytes: used,
                    usage_percent: pct,
                }
            })
            .collect()
    };

    SystemMetrics {
        cpu_usage_percent: cpu_usage,
        cpu_cores,
        cpu_brand,
        ram_total_bytes: ram_total,
        ram_used_bytes: ram_used,
        ram_available_bytes: ram_avail,
        ram_usage_percent,
        uptime_seconds: System::uptime(),
        battery: read_battery(),
        network,
        disks,
        gpu: state.cached_gpu.clone(),
        timestamp_ms: current_ms,
    }
}
