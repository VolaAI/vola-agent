//! Native helpers for the Vola GUI: start and stop the `vola-agent serve` core.

use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};

use nsh_core::prelude::*;

/// What the GUI imports from `vola-gui-native`.
#[native_module("vola-gui-native")]
fn native(registry: &mut Registry) {
    registry.class::<CoreServer>();
    registry.class::<SettingsFile>();
}

/// Starts the vola core server as a child process.
#[class]
pub struct CoreServer {
    child: Option<Child>,
}

#[class]
impl CoreServer {
    /// A handle that has started nothing yet.
    pub fn new() -> Self {
        CoreServer { child: None }
    }

    /// Starts `vola-agent serve --addr <addr>` from the workspace build.
    ///
    /// `program` empty picks `VOLA_AGENT_BIN`, then `target/release/vola-agent`, then
    /// `target/debug/vola-agent`, then `vola-agent` from `PATH`. The child runs in the
    /// repository root so `config.json` is found. A non-empty `proxy` is passed as the
    /// child's `HTTP_PROXY` / `HTTPS_PROXY` / `ALL_PROXY`, with localhost kept direct.
    /// The returned line is shown in the UI.
    pub fn start(&mut self, program: String, addr: String, proxy: String) -> String {
        self.stop();
        let root = workspace_root();
        let program = resolve_program(&program, &root);
        let mut command = Command::new(&program);
        command
            .arg("serve")
            .arg("--addr")
            .arg(&addr)
            .current_dir(&root)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        let proxy = proxy.trim();
        if !proxy.is_empty() {
            command
                .env("HTTP_PROXY", proxy)
                .env("HTTPS_PROXY", proxy)
                .env("ALL_PROXY", proxy)
                .env("NO_PROXY", "127.0.0.1,localhost");
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            // CREATE_NO_WINDOW: serving happens headless behind the GUI.
            command.creation_flags(0x0800_0000);
        }
        match command.spawn() {
            Ok(child) => {
                let pid = child.id();
                self.child = Some(child);
                format!(
                    "started {} serve --addr {} (pid {})",
                    program.display(),
                    addr,
                    pid
                )
            }
            Err(error) => format!("failed to start {}: {}", program.display(), error),
        }
    }

    /// Stops the server this handle started, if it is still running.
    pub fn stop(&mut self) {
        if let Some(mut child) = self.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }

    /// Whether the started server is still running.
    pub fn is_running(&mut self) -> bool {
        match self.child.as_mut() {
            Some(child) => matches!(child.try_wait(), Ok(None)),
            None => false,
        }
    }
}

/// Reads and writes the GUI's `settings.json` (JSONC) next to the app.
#[class]
pub struct SettingsFile {
    path: PathBuf,
}

#[class]
impl SettingsFile {
    /// A handle on the settings file this build uses.
    pub fn new() -> Self {
        SettingsFile {
            path: settings_path(),
        }
    }

    /// The absolute path it reads and writes.
    pub fn path(&self) -> String {
        self.path.display().to_string()
    }

    /// The file's text, or `""` when it does not exist or cannot be read.
    pub fn read(&mut self) -> String {
        std::fs::read_to_string(&self.path).unwrap_or_default()
    }

    /// Replaces the file with `text`; returns `""` on success, else the error.
    pub fn write(&mut self, text: String) -> String {
        if let Some(parent) = self.path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        match std::fs::write(&self.path, text) {
            Ok(()) => String::new(),
            Err(error) => error.to_string(),
        }
    }
}

/// The settings file this run uses: the app's `vola-gui/settings.json` in the
/// repository, else `settings.json` beside the working directory.
fn settings_path() -> PathBuf {
    let root = workspace_root();
    let app = root.join("vola-gui");
    if app.is_dir() {
        return app.join("settings.json");
    }
    if let Ok(cwd) = std::env::current_dir() {
        if cwd.join("vola-gui").is_dir() {
            return cwd.join("vola-gui").join("settings.json");
        }
        return cwd.join("settings.json");
    }
    PathBuf::from("settings.json")
}

fn workspace_root() -> PathBuf {
    // ext/vola-gui-native -> ext -> vola-gui -> repository root
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .nth(3)
        .map(Path::to_path_buf)
        .unwrap_or_else(|| PathBuf::from("."))
}

fn resolve_program(program: &str, root: &Path) -> PathBuf {
    if !program.trim().is_empty() {
        return PathBuf::from(program);
    }
    if let Ok(bin) = std::env::var("VOLA_AGENT_BIN") {
        if !bin.trim().is_empty() {
            return PathBuf::from(bin);
        }
    }
    let exe = if cfg!(windows) {
        "vola-agent.exe"
    } else {
        "vola-agent"
    };
    for profile in ["release", "debug"] {
        let candidate = root.join("target").join(profile).join(exe);
        if candidate.is_file() {
            return candidate;
        }
    }
    PathBuf::from("vola-agent")
}
