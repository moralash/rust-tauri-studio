use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

mod scaffold;

const MAX_FILE_BYTES: u64 = 2 * 1024 * 1024;
const MAX_TREE_DEPTH: usize = 12;
const IGNORED_DIRS: &[&str] = &[
    "target",
    "node_modules",
    "dist",
    ".git",
    "gen",
    ".turbo",
    ".next",
    ".svelte-kit",
    ".idea",
    ".vscode",
];

#[derive(Default)]
pub struct TaskState {
    child: Arc<Mutex<Option<Child>>>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct TaskOutput {
    task: String,
    kind: String,
    stream: String,
    line: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct TaskFinished {
    task: String,
    code: Option<i32>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileNode {
    name: String,
    path: String,
    is_dir: bool,
    children: Vec<FileNode>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    root: String,
    name: String,
    identifier: String,
    config_path: String,
    config: Value,
    deps_installed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Toolchain {
    rustc: String,
    cargo: String,
    node: String,
    npm: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct McpConnectRequest {
    url: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct McpConnectResponse {
    success: bool,
    message: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LaunchEmulatorRequest {
    avd_name: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LaunchEmulatorResponse {
    started: bool,
    message: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateProjectOpts {
    name: String,
    identifier: String,
    directory: String,
    template: String,
}

fn now_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

fn absolutize(path: &Path) -> Result<PathBuf, String> {
    if path.is_absolute() {
        Ok(path.to_path_buf())
    } else {
        std::env::current_dir()
            .map(|cwd| cwd.join(path))
            .map_err(|e| format!("Cannot resolve current directory: {e}"))
    }
}

fn read_project(root: &Path) -> Result<ProjectInfo, String> {
    let root = absolutize(root)?;
    if !root.is_dir() {
        return Err(format!("`{}` is not a folder.", root.display()));
    }

    let config_path = root.join("src-tauri").join("tauri.conf.json");
    if !config_path.is_file() {
        return Err(format!(
            "No `src-tauri/tauri.conf.json` in {}.\nOpen the root folder of a Tauri 2 project.",
            root.display()
        ));
    }

    let raw = fs::read_to_string(&config_path)
        .map_err(|e| format!("Cannot read tauri.conf.json: {e}"))?;
    let config: Value = serde_json::from_str(&raw)
        .map_err(|e| format!("tauri.conf.json is not valid JSON: {e}"))?;

    let name = config
        .get("productName")
        .and_then(Value::as_str)
        .map(str::to_string)
        .or_else(|| {
            root.file_name()
                .map(|name| name.to_string_lossy().to_string())
        })
        .unwrap_or_else(|| "Tauri App".into());

    let identifier = config
        .get("identifier")
        .and_then(Value::as_str)
        .unwrap_or_default()
        .to_string();

    let bin = root.join("node_modules").join(".bin");
    let deps_installed = bin.join("tauri").exists() || bin.join("tauri.cmd").exists();

    Ok(ProjectInfo {
        root: root.to_string_lossy().to_string(),
        name,
        identifier,
        config_path: config_path.to_string_lossy().to_string(),
        config,
        deps_installed,
    })
}

#[tauri::command]
fn studio_toolchain() -> Toolchain {
    Toolchain {
        rustc: shell_version("rustc --version"),
        cargo: shell_version("cargo --version"),
        node: shell_version("node --version"),
        npm: shell_version("npm --version"),
    }
}

fn shell_version(command: &str) -> String {
    let mut cmd = shell_command(command);
    match cmd.output() {
        Ok(output) if output.status.success() => {
            let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if text.is_empty() {
                String::from_utf8_lossy(&output.stderr).trim().to_string()
            } else {
                text
            }
        }
        _ => "not found".into(),
    }
}

#[tauri::command]
fn create_project(opts: CreateProjectOpts) -> Result<ProjectInfo, String> {
    let name = opts.name.trim();
    if name.is_empty() || name.len() > 64 {
        return Err("Project name must be between 1 and 64 characters.".into());
    }
    if !scaffold::valid_identifier(opts.identifier.trim()) {
        return Err(
            "Identifier must look like `com.example.app` (letters, digits, dots and dashes)."
                .into(),
        );
    }
    if opts.directory.trim().is_empty() {
        return Err("Pick a location for the project.".into());
    }

    let parent = absolutize(Path::new(opts.directory.trim()))?;
    if !parent.is_dir() {
        return Err(format!("Location `{}` does not exist.", parent.display()));
    }

    let folder = scaffold::slug(name);
    let root = parent.join(&folder);
    if root.exists() {
        let empty = fs::read_dir(&root)
            .map(|mut entries| entries.next().is_none())
            .unwrap_or(false);
        if !empty {
            return Err(format!(
                "`{}` already exists and is not empty. Choose another name or location.",
                root.display()
            ));
        }
    }

    let crate_name = scaffold::crate_name(&folder);
    let files = scaffold::text_files(name, &crate_name, opts.identifier.trim(), &opts.template)?;

    fs::create_dir_all(&root).map_err(|e| format!("Cannot create project folder: {e}"))?;

    for (relative, contents) in files {
        let target = root.join(&relative);
        if let Some(dir) = target.parent() {
            fs::create_dir_all(dir).map_err(|e| format!("Cannot create folders: {e}"))?;
        }
        fs::write(&target, contents)
            .map_err(|e| format!("Cannot write `{}`: {e}", target.display()))?;
    }

    for (relative, bytes) in scaffold::icons() {
        let target = root.join(relative);
        if let Some(dir) = target.parent() {
            fs::create_dir_all(dir).map_err(|e| format!("Cannot create folders: {e}"))?;
        }
        fs::write(&target, bytes)
            .map_err(|e| format!("Cannot write `{}`: {e}", target.display()))?;
    }

    read_project(&root)
}

#[tauri::command]
fn open_project(root: String) -> Result<ProjectInfo, String> {
    read_project(Path::new(&root))
}

fn collect_tree(dir: &Path, depth: usize) -> Vec<FileNode> {
    if depth > MAX_TREE_DEPTH {
        return Vec::new();
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };

    let mut items: Vec<fs::DirEntry> = entries.filter_map(Result::ok).collect();
    items.sort_by(|a, b| {
        let a_dir = a.path().is_dir();
        let b_dir = b.path().is_dir();
        b_dir
            .cmp(&a_dir)
            .then_with(|| a.file_name().to_string_lossy().to_lowercase().cmp(&b.file_name().to_string_lossy().to_lowercase()))
    });

    let mut nodes = Vec::new();
    for entry in items {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || IGNORED_DIRS.contains(&name.as_str()) {
            continue;
        }
        let is_dir = path.is_dir();
        let children = if is_dir {
            collect_tree(&path, depth + 1)
        } else {
            Vec::new()
        };
        nodes.push(FileNode {
            name,
            path: path.to_string_lossy().to_string(),
            is_dir,
            children,
        });
    }
    nodes
}

#[tauri::command]
fn list_tree(root: String) -> Result<Vec<FileNode>, String> {
    let root = absolutize(Path::new(&root))?;
    if !root.is_dir() {
        return Err("Project folder not found.".into());
    }
    Ok(collect_tree(&root, 0))
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    let path = PathBuf::from(&path);
    let meta = fs::metadata(&path).map_err(|e| format!("Cannot open file: {e}"))?;
    if meta.len() > MAX_FILE_BYTES {
        return Err("File is larger than 2 MB; open it in an external editor.".into());
    }
    let mut file = fs::File::open(&path).map_err(|e| format!("Cannot open file: {e}"))?;
    let mut buf = Vec::new();
    file.read_to_end(&mut buf)
        .map_err(|e| format!("Cannot read file: {e}"))?;
    String::from_utf8(buf).map_err(|_| "File is not valid UTF-8 text.".to_string())
}

#[tauri::command]
fn write_file(path: String, contents: String) -> Result<(), String> {
    let path = PathBuf::from(&path);
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("Cannot create folders: {e}"))?;
    }
    fs::write(&path, contents).map_err(|e| format!("Cannot save file: {e}"))
}

#[tauri::command]
fn reveal_in_folder(path: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    if !target.exists() {
        return Err("Path does not exist.".into());
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(format!("/select,{}", target.display()))
            .spawn()
            .map_err(|e| format!("Cannot open Explorer: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg("-R")
            .arg(&target)
            .spawn()
            .map_err(|e| format!("Cannot open Finder: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let dir = if target.is_dir() {
            target.clone()
        } else {
            target.parent().map(Path::to_path_buf).unwrap_or(target.clone())
        };
        Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| format!("Cannot open file manager: {e}"))?;
    }

    Ok(())
}

fn shell_command(command: &str) -> Command {
    let mut cmd = if cfg!(windows) {
        let mut cmd = Command::new("cmd.exe");
        cmd.arg("/C").arg(command);
        cmd
    } else {
        let mut cmd = Command::new("sh");
        cmd.arg("-lc").arg(command);
        cmd
    };

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    cmd
}

fn pump<R: Read + Send + 'static>(
    app: AppHandle,
    reader: R,
    task: String,
    kind: String,
    stream: &'static str,
) {
    std::thread::spawn(move || {
        for line in BufReader::new(reader).lines().map_while(Result::ok) {
            let _ = app.emit(
                "task://output",
                TaskOutput {
                    task: task.clone(),
                    kind: kind.clone(),
                    stream: stream.into(),
                    line,
                },
            );
        }
    });
}

#[tauri::command]
fn start_task(
    app: AppHandle,
    state: State<'_, TaskState>,
    root: String,
    kind: String,
) -> Result<String, String> {
    {
        let guard = state.child.lock().map_err(|_| "Task lock poisoned")?;
        if guard.is_some() {
            return Err("A task is already running. Stop it first.".into());
        }
    }

    let project = absolutize(Path::new(&root))?;
    if !project.is_dir() {
        return Err("Project folder not found.".into());
    }

    let has_package_json = project.join("package.json").is_file();
    let has_node_modules = project.join("node_modules").is_dir();

    let command = match kind.as_str() {
        "install" => "npm install".to_string(),
        "dev" | "build" => {
            if has_package_json {
                if !has_node_modules {
                    return Err(
                        "Dependencies are not installed yet. Run Install first.".to_string()
                    );
                }
                format!("npm run tauri {kind}")
            } else {
                format!("cargo tauri {kind}")
            }
        }
        other => return Err(format!("Unknown task `{other}`")),
    };

    let mut child = shell_command(&command)
        .current_dir(&project)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to start `{command}`: {e}"))?;

    let task_id = format!("{kind}-{}", now_ms());

    if let Some(stdout) = child.stdout.take() {
        pump(app.clone(), stdout, task_id.clone(), kind.clone(), "stdout");
    }
    if let Some(stderr) = child.stderr.take() {
        pump(app.clone(), stderr, task_id.clone(), kind.clone(), "stderr");
    }

    {
        let mut guard = state.child.lock().map_err(|_| "Task lock poisoned")?;
        *guard = Some(child);
    }

    let _ = app.emit(
        "task://output",
        TaskOutput {
            task: task_id.clone(),
            kind: kind.clone(),
            stream: "system".into(),
            line: format!("$ {command}  ({})", project.display()),
        },
    );

    // Supervise the process so the UI knows when it exits on its own.
    let slot = state.child.clone();
    let app_handle = app.clone();
    let finished_id = task_id.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(300));

        let mut guard = match slot.lock() {
            Ok(guard) => guard,
            Err(_) => return,
        };
        let Some(child) = guard.as_mut() else {
            // Cleared by stop_task, which emits its own finished event.
            return;
        };

        match child.try_wait() {
            Ok(Some(status)) => {
                *guard = None;
                drop(guard);
                let _ = app_handle.emit(
                    "task://finished",
                    TaskFinished {
                        task: finished_id,
                        code: status.code(),
                    },
                );
                return;
            }
            Ok(None) => {}
            Err(_) => {
                *guard = None;
                drop(guard);
                let _ = app_handle.emit(
                    "task://finished",
                    TaskFinished {
                        task: finished_id,
                        code: None,
                    },
                );
                return;
            }
        }
    });

    Ok(task_id)
}

#[tauri::command]
fn stop_task(app: AppHandle, state: State<'_, TaskState>) -> Result<(), String> {
    let mut guard = state.child.lock().map_err(|_| "Task lock poisoned")?;
    let Some(mut child) = guard.take() else {
        return Ok(());
    };

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = Command::new("taskkill")
            .args(["/PID", &child.id().to_string(), "/T", "/F"])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }

    let _ = child.kill();
    let _ = child.wait();
    drop(guard);

    let _ = app.emit(
        "task://output",
        TaskOutput {
            task: "system".into(),
            kind: "system".into(),
            stream: "system".into(),
            line: "Task stopped.".into(),
        },
    );
    let _ = app.emit(
        "task://finished",
        TaskFinished {
            task: "stopped".into(),
            code: None,
        },
    );

    Ok(())
}

#[tauri::command]
fn task_running(state: State<'_, TaskState>) -> bool {
    state
        .child
        .lock()
        .map(|guard| guard.is_some())
        .unwrap_or(false)
}

#[tauri::command]
fn mcp_connect(req: McpConnectRequest) -> Result<McpConnectResponse, String> {
    let msg = format!("MCP connection acknowledged: {}", req.url);
    Ok(McpConnectResponse {
        success: true,
        message: msg,
    })
}

#[tauri::command]
fn launch_android_emulator(req: LaunchEmulatorRequest) -> Result<LaunchEmulatorResponse, String> {
    let avd = req.avd_name.trim();
    if avd.is_empty() {
        return Err("AVD name is required.".into());
    }
    let _child = Command::new("emulator")
        .args(&["-avd", avd])
        .spawn()
        .map_err(|e| format!("Failed to launch emulator: {}", e))?;
    Ok(LaunchEmulatorResponse {
        started: true,
        message: format!("Android emulator starting with AVD '{}'.", avd),
    })
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(TaskState::default())
        .invoke_handler(tauri::generate_handler![
            studio_toolchain,
            create_project,
            open_project,
            list_tree,
            read_file,
            write_file,
            reveal_in_folder,
            start_task,
            stop_task,
            task_running,
            mcp_connect,
            launch_android_emulator
        ])
        .run(tauri::generate_context!())
        .expect("error while running Rust Studio");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn read_project_rejects_non_tauri_folders() {
        let dir = std::env::temp_dir().join(format!("rust-studio-test-{}", now_ms()));
        fs::create_dir_all(&dir).unwrap();
        let result = read_project(&dir);
        assert!(result.is_err());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn file_roundtrip() {
        let dir = std::env::temp_dir().join(format!("rust-studio-io-{}", now_ms()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("note.txt");
        write_file(file.to_string_lossy().to_string(), "hello".into()).unwrap();
        assert_eq!(read_file(file.to_string_lossy().to_string()).unwrap(), "hello");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn create_project_writes_a_tauri_project() {
        let dir = std::env::temp_dir().join(format!("rust-studio-create-{}", now_ms()));
        fs::create_dir_all(&dir).unwrap();
        let info = create_project(CreateProjectOpts {
            name: "Demo Studio App".into(),
            identifier: "com.example.demo".into(),
            directory: dir.to_string_lossy().to_string(),
            template: "vanilla".into(),
        })
        .unwrap();

        assert!(Path::new(&info.config_path).is_file());
        assert!(Path::new(&info.root).join("src-tauri/icons/icon.ico").is_file());
        assert!(Path::new(&info.root).join("src/index.html").is_file());
        assert_eq!(info.identifier, "com.example.demo");
        assert!(!info.deps_installed);
        let _ = fs::remove_dir_all(&dir);
    }
}
