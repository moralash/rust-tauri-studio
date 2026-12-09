; --------------------------------------------------------------
; Inno Setup Script for Rust Studio
; --------------------------------------------------------------

[Setup]
; Basic information
AppName=Rust Studio
AppVersion=0.1.0
AppPublisher=moralash
AppPublisherURL=https://github.com/moralash
DefaultDirName={pf}\Rust Studio
UninstallDisplayIcon={app}\rust-studio.exe
UninstallDisplayName=Rust Studio
UninstallAfterDisplay=uninst000.exe
SetupIconFile=D:\rust studio\src-tauri\assets\icon.ico
; Compression level
SolidCompression=yes

; Tasks
[Tasks]
desktopicon=0; "Create a desktop shortcut"

[Files]
; Copy the Tauri executable (release build)
Source: "D:\rust studio\src-tauri\target\release\rust-studio.exe"; DestDir: "{pf}\Rust Studio"; Flags: ignoreversion
; Copy the Tauri configuration file
Source: "D:\rust studio\src-tauri\tauri.conf.json"; DestDir: "{pf}\Rust Studio"; Flags: ignoreversion

; Shortcuts
[Icons]
Name: "{com}\Programs\Rust Studio"; Filename: "{pf}\Rust Studio\rust-studio.exe"
Name: "{desktop}\Rust Studio"; Filename: "{pf}\Rust Studio\rust-studio.exe"; Tasks: desktopicon

[Run]
Filename: "{pf}\Rust Studio\rust-studio.exe"; Description: "Launch Rust Studio"; Flags: nowait

[Uninstall]
; Inno Setup will automatically generate the uninstaller based on the Files section
; The uninstaller removes the files listed in the [Files] section