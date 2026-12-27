use serde_json::{json, Value};
use std::{
    env, fs,
    io::{Read, Write},
    net::{SocketAddr, TcpStream},
    path::PathBuf,
    time::Duration,
};

const MAX_STDIN_BYTES: u64 = 64 * 1024;
const HTTP_TIMEOUT: Duration = Duration::from_millis(450);

/// If invoked as `AzureRipple.exe --hook <agent> <kind>`, runs the lightweight
/// event forwarder synchronously without initializing Tauri or single-instance
/// locks, and returns `Some(exit_code)`.
pub fn try_run_hook_from_args() -> Option<i32> {
    let mut args = env::args().skip(1);
    let flag = args.next()?;
    if flag != "--hook" {
        return None;
    }

    let agent = args.next().unwrap_or_else(|| "unknown".to_string());
    let kind = args.next().unwrap_or_else(|| "unknown".to_string());
    run_hook(&agent, &kind);
    Some(0)
}

fn run_hook(agent: &str, raw_kind: &str) {
    let mut stdin_buf = String::new();
    let _ = std::io::stdin()
        .take(MAX_STDIN_BYTES)
        .read_to_string(&mut stdin_buf);

    let parsed: Option<Value> = serde_json::from_str(&stdin_buf).ok();

    if agent == "claude-code"
        && parsed
            .as_ref()
            .and_then(|v| v.get("cursor_version"))
            .is_some()
    {
        write_hook_output(agent, raw_kind);
        return;
    }

    let mut kind = raw_kind.to_string();
    if agent == "antigravity" && raw_kind == "session.stop" {
        if let Some(err) = parsed
            .as_ref()
            .and_then(|v| v.get("error"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            kind = "session.error".to_string();
            let _ = err;
        }
    }

    if let Some((endpoint, token)) = load_runtime_credentials() {
        let payload = build_event_payload(agent, &kind, parsed.as_ref());
        let _ = post_event_http(&endpoint, &token, &payload);
    }

    write_hook_output(agent, raw_kind);
}

fn write_hook_output(agent: &str, kind: &str) {
    let output = if agent == "antigravity" && matches!(kind, "tool.before" | "session.stop") {
        r#"{"decision":"allow"}"#
    } else if agent == "cursor" && kind == "user.prompt" {
        r#"{"continue":true}"#
    } else {
        "{}"
    };
    let mut out = std::io::stdout();
    let _ = out.write_all(output.as_bytes());
    let _ = out.write_all(b"\n");
    let _ = out.flush();
}

fn load_runtime_credentials() -> Option<(String, String)> {
    let runtime_dir = env::var_os("AZURERIPPLE_RUNTIME_DIR")
        .map(PathBuf::from)
        .or_else(|| dirs::home_dir().map(|h| h.join(".azureripple").join("runtime")))?;

    let endpoint = fs::read_to_string(runtime_dir.join("event-endpoint"))
        .ok()?
        .trim()
        .to_string();
    let token = fs::read_to_string(runtime_dir.join("event-token"))
        .ok()?
        .trim()
        .to_string();

    if endpoint.is_empty() || token.is_empty() {
        return None;
    }
    Some((endpoint, token))
}

fn build_event_payload(agent: &str, kind: &str, parsed: Option<&Value>) -> String {
    let mut obj = serde_json::Map::new();
    obj.insert("agent".to_string(), json!(agent));
    obj.insert("kind".to_string(), json!(kind));

    if let Some(root) = parsed {
        if let Some(tool) = extract_tool_name(root) {
            obj.insert("tool".to_string(), json!(tool));
        }
        if let Some(tool_input) = extract_tool_input(root) {
            obj.insert("toolInput".to_string(), tool_input);
        }
        if let Some(session_id) = root
            .get("sessionId")
            .or_else(|| root.get("session_id"))
            .or_else(|| root.get("conversationId"))
            .and_then(Value::as_str)
            .filter(|s| !s.is_empty())
        {
            obj.insert("sessionId".to_string(), json!(session_id));
        }
    }

    Value::Object(obj).to_string()
}

fn extract_tool_name(root: &Value) -> Option<String> {
    let candidates = [
        root.get("tool_name"),
        root.get("tool"),
        root.get("toolName"),
        root.get("toolCall").and_then(|v| v.get("name")),
    ];
    for candidate in candidates {
        if let Some(s) = candidate.and_then(Value::as_str) {
            let trimmed = s.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn extract_tool_input(root: &Value) -> Option<Value> {
    const FIELD_MAP: &[(&str, &str)] = &[
        ("file_path", "file_path"),
        ("filePath", "filePath"),
        ("file", "file"),
        ("path", "path"),
        ("command", "command"),
        ("CommandLine", "command"),
        ("pattern", "pattern"),
        ("url", "url"),
        ("description", "description"),
        ("subject", "subject"),
        ("prompt", "subject"),
        ("message", "subject"),
        ("error", "subject"),
        ("initialPrompt", "subject"),
        ("lastUserInput", "subject"),
        ("AbsolutePath", "filePath"),
        ("TargetFile", "filePath"),
        ("Path", "filePath"),
        ("DirectoryPath", "path"),
        ("SearchDirectory", "path"),
        ("SearchPath", "path"),
        ("Cwd", "path"),
        ("Query", "pattern"),
        ("query", "pattern"),
        ("Pattern", "pattern"),
        ("Url", "url"),
        ("Description", "description"),
        ("Instruction", "subject"),
        ("Prompt", "subject"),
        ("Input", "subject"),
        ("Message", "subject"),
        ("Reason", "subject"),
        ("Action", "subject"),
        ("Target", "subject"),
        ("ImageName", "subject"),
    ];

    let containers = [
        Some(root),
        root.get("tool_input"),
        root.get("toolInput"),
        root.get("toolCall").and_then(|v| v.get("args")),
    ];

    for (source_key, output_key) in FIELD_MAP {
        for container in containers.iter().flatten() {
            if let Some(value) = container.get(*source_key).and_then(Value::as_str) {
                let trimmed = value.trim();
                if !trimmed.is_empty() {
                    let truncated: String = trimmed.chars().take(240).collect();
                    let mut map = serde_json::Map::new();
                    map.insert((*output_key).to_string(), json!(truncated));
                    return Some(Value::Object(map));
                }
            }
        }
    }

    None
}

fn post_event_http(endpoint: &str, token: &str, body: &str) -> Result<(), ()> {
    let without_scheme = endpoint.strip_prefix("http://").ok_or(())?;
    let (host_port, path) = match without_scheme.find('/') {
        Some(idx) => (&without_scheme[..idx], &without_scheme[idx..]),
        None => (without_scheme, "/v1/events"),
    };
    let addr: SocketAddr = host_port.parse().map_err(|_| ())?;
    if !addr.ip().is_loopback() {
        return Err(());
    }

    let mut stream = TcpStream::connect_timeout(&addr, HTTP_TIMEOUT).map_err(|_| ())?;
    let _ = stream.set_read_timeout(Some(HTTP_TIMEOUT));
    let _ = stream.set_write_timeout(Some(HTTP_TIMEOUT));

    let body_bytes = body.as_bytes();
    let request = format!(
        "POST {path} HTTP/1.1\r\nHost: {host_port}\r\nAuthorization: Bearer {token}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body_bytes.len()
    );

    stream.write_all(request.as_bytes()).map_err(|_| ())?;
    stream.write_all(body_bytes).map_err(|_| ())?;
    let _ = stream.flush();

    let mut resp = [0u8; 64];
    let _ = stream.read(&mut resp);
    Ok(())
}
