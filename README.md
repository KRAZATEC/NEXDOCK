# NEXDOCK

**A Next-Generation Windows Desktop Dock & Productivity Environment**

NEXDOCK is a lightweight, modular Windows 10/11 (x64) desktop productivity environment built with **Tauri 2**, **Rust**, **React**, **TypeScript**, **Tailwind CSS**, and **SQLite**. Inspired by Pinbar, macOS Dock, Raycast, and Windows 11 Fluent Design, NEXDOCK combines a floating glassmorphic application dock, a global `Alt + Space` Quick Launcher, a modular desktop widget engine, native Win32 window management, and real-time Windows system telemetry in a single native executable.

---

## Download & Install

- **Windows x64 Installer**: [`releases/NEXDOCK_0.1.0_x64-setup.exe`](releases/NEXDOCK_0.1.0_x64-setup.exe) (`2.64 MiB` NSIS installer)
- Double-click `NEXDOCK_0.1.0_x64-setup.exe` to install for the current user and launch NEXDOCK.
- NEXDOCK runs in the background with a **Windows System Tray** icon and coexists cleanly with the standard Windows taskbar.

---

## Core Features

### 1. Floating Dock Engine
- **Borderless & Translucent**: Always-on-top glassmorphic pill with configurable blur and transparency.
- **Flexible Placement**: Dock to **Bottom**, **Top**, **Left**, or **Right** screen edges.
- **Auto-Hide & Magnification**: Automatically tucks to the screen edge when idle and expands on hover, with spring-physics icon magnification.
- **Drag-and-Drop**: Reorder pinned applications directly on the dock, or drop an image file (`.png`, `.jpg`, `.svg`, `.webp`) onto any dock icon to replace its icon.
- **Running App Indicators**: Live process monitoring highlights currently running applications.
- **Context Menus**: Right-click any dock icon to Launch, Move Left/Right, Replace Icon, Unpin, or toggle Auto-Hide.
- **Multi-Monitor Support**: Detect connected displays and choose which monitor hosts the dock.

### 2. Application Manager
- **Automatic Windows Discovery**: Indexes installed applications from Windows Start Menu `.lnk` shortcuts via COM `IShellLinkW` / `IPersistFile`.
- **Native Icon Extraction**: Extracts crisp application icons directly from Windows executables using `SHGetFileInfoW` and `GetDIBits`.
- **Custom Executables**: Pin any `.exe`, `.bat`, `.cmd`, or `.lnk` via the native file picker.
- **Category Filtering**: Browse by `Browsers`, `Developer`, `Media`, `Productivity`, `System`, `Utilities`, and `Custom`.

### 3. Modular Widget Engine (18 Built-in Widgets)
Widgets are isolated in individual React error boundaries and persisted per profile in SQLite. Users can add, remove, resize (`1x1` / `2x1`), and reorder widgets.

| Category | Widgets |
| :--- | :--- |
| **Time** | Digital Clock (12h/24h), Analog Clock, World Clock (NY / London / Tokyo / UTC), Stopwatch (with laps), Countdown Timer |
| **Productivity** | Pomodoro Timer (25m/5m + cycle counter), Quick Notes (auto-saved to SQLite), Todo List (SQLite), Daily Goals |
| **System Monitoring** | CPU Monitor (live Recharts area graph + cores/brand), RAM Monitor, Network Monitor (RX/TX speed), Storage Monitor, Battery & Power (`GetSystemPowerStatus`), Uptime & GPU |
| **Information** | Interactive Monthly Calendar |
| **Developer** | Clipboard Clips (live Windows clipboard history) |
| **File Management** | Recent Downloads (direct Explorer reveal) |

### 4. Quick Launcher (`Alt + Space`)
- **Global Hotkey**: Summon the Raycast-inspired command palette from any Windows application with `Alt + Space`.
- **Unified Search**:
  - Installed & custom applications
  - Safe built-in math calculator (e.g., `150 * 4` → `600`, copy to clipboard on Enter)
  - Windows Settings shortcuts (`settings`, `display`, `network`, `bluetooth`, `apps`)
  - Workspace profile switching
  - Local file & folder search across Desktop, Documents, and Downloads
  - Web search fallback

### 5. Native Window Management
- Enumerates visible top-level desktop windows via Win32 `EnumWindows`.
- Displays active, minimized, and maximized states with process name and PID.
- Supports **Activate / Focus**, **Minimize**, **Maximize**, **Restore**, and **Close** (`WM_CLOSE`).

### 6. Workspace Profiles, Themes & Settings
- **Default Profiles**: *Study Mode*, *Developer Mode*, and *Personal Mode*, plus custom profile creation, renaming, and deletion.
- **5 Glassmorphic Themes**: `Midnight`, `Obsidian`, `Frost`, `Violet Glass`, and `Minimal Light`.
- **11 Settings Sections**: `General`, `Appearance`, `Dock`, `Applications`, `Widgets`, `Launcher`, `Keyboard Shortcuts`, `Profiles`, `Automation`, `Startup`, and `About`.
- **Windows Startup & Backup**: One-click Windows autostart toggle and SQLite database backup export.

---

## Technology Stack

- **Desktop Framework**: Tauri 2
- **Backend**: Rust (`windows` crate v0.58, `rusqlite` bundled SQLite, `sysinfo`, `image`, `chrono`)
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion, Lucide React, Zustand, Recharts
- **Packaging**: NSIS Windows x64 installer (`pnpm tauri build`)

---

## Project Structure

```text
NEXDOCK/
├── releases/
│   └── NEXDOCK_0.1.0_x64-setup.exe    # Ready-to-install Windows x64 setup
├── src/                               # React + TypeScript frontend
│   ├── components/
│   │   ├── apps/                      # Application directory & custom .exe pinning
│   │   ├── dock/                      # Floating dock bar & context menus
│   │   ├── launcher/                  # Alt+Space Quick Launcher & math evaluator
│   │   ├── profiles/                  # Workspace profile manager
│   │   ├── settings/                  # 11-section settings & automation UI
│   │   ├── shared/                    # Workspace panel window shell
│   │   ├── widgets/                   # Widget registry, error boundary & 18 widgets
│   │   └── windows/                   # Native Win32 window manager UI
│   ├── services/                      # Typed Tauri IPC client
│   ├── stores/                        # Zustand state store & cross-window sync
│   ├── types/                         # Shared TypeScript interfaces
│   └── utils/                         # Theme tokens & helpers
├── src-tauri/                         # Rust backend
│   ├── capabilities/                  # Strict Tauri 2 window & plugin permissions
│   ├── icons/                         # Application & tray icons
│   ├── src/
│   │   ├── commands/                  # Tauri IPC command handlers
│   │   ├── database/                  # SQLite schema, migrations & seeding
│   │   ├── services/                  # Win32 APIs, system monitor, app discovery
│   │   └── lib.rs                     # App setup, system tray & global shortcut
│   ├── Cargo.toml
│   └── tauri.conf.json
├── package.json
└── README.md
```

---

## Data Storage

All persistent data is stored in the Windows AppData Roaming directory:
- **Database**: `%APPDATA%\NEXDOCK\nexdock.db`
- **Backups**: `%APPDATA%\NEXDOCK\backups\nexdock_backup_YYYYMMDD_HHMMSS.db`

Tables: `settings`, `applications`, `widgets`, `widget_instances`, `profiles`, `profile_widgets`, `shortcuts`, `automation_rules`, `notes`, `todos`.

---

## Building from Source

### Prerequisites
- **OS**: Windows 10 or Windows 11 (x64)
- **Node.js**: v20+ & **pnpm**
- **Rust**: `rustc` & `cargo` (`stable-x86_64-pc-windows-msvc`)
- **Visual Studio Build Tools**: *Desktop development with C++* workload + Windows 10/11 SDK
- **WebView2**: Microsoft Edge WebView2 Runtime (pre-installed on Windows 11)

### Setup & Run
```powershell
# Install frontend dependencies
pnpm install

# Run in development mode
pnpm tauri dev

# Run Rust backend unit tests
cargo test --manifest-path src-tauri/Cargo.toml

# Build production executable & NSIS installer
pnpm tauri build
```

Generated build outputs:
- `src-tauri/target/release/nexdock.exe`
- `src-tauri/target/release/bundle/nsis/NEXDOCK_0.1.0_x64-setup.exe`

---

## Troubleshooting

- **`error: linker 'link.exe' not found`**: Install Visual Studio Build Tools with the **Desktop development with C++** workload and Windows 10/11 SDK, then open a new terminal.
- **`Alt + Space` does not open the launcher**: Another utility (such as PowerToys Run) may already claim `Alt + Space`. Disable or rebind it in that tool, or open the Quick Launcher from the dock/tray icon.
- **Battery widget shows "No battery detected"**: Expected on desktop PCs without a UPS/battery; NEXDOCK reports real hardware state from `GetSystemPowerStatus`.
