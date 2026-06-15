use base64::Engine;
use serde_json::json;
use std::fs;
use tauri::Manager;

fn config_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let home = app.path().home_dir().map_err(|e| e.to_string())?;
    Ok(home.join(".config/zz-env-switcher/config.json"))
}

/// 读取配置文件，不存在则自动创建默认配置
#[tauri::command]
fn load_config_file(app: tauri::AppHandle) -> Result<String, String> {
    let path = config_path(&app)?;

    if !path.exists() {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let default = json!({
            "version": 1,
            "groups": {
                "app.zhuanzhuan.com": {
                    "host": "app.zhuanzhuan.com",
                    "enabledEnvs": ["test", "sandbox", "local"]
                },
                "bmadmin.zhuanspirit.com": {
                    "host": "bmadmin.zhuanspirit.com",
                    "enabledEnvs": ["test", "sandbox"]
                },
                "example.com": {
                    "host": "example.com",
                    "enabledEnvs": ["test", "sandbox", "local"]
                }
            }
        });
        let content = serde_json::to_string_pretty(&default).map_err(|e| e.to_string())?;
        fs::write(&path, &content).map_err(|e| e.to_string())?;
        return Ok(content);
    }

    fs::read_to_string(&path).map_err(|e| e.to_string())
}

/// 获取配置文件路径（供 UI 显示）
#[tauri::command]
fn get_config_file_path(app: tauri::AppHandle) -> Result<String, String> {
    Ok(config_path(&app)?.to_string_lossy().to_string())
}

/// 保存配置文件
#[tauri::command]
fn save_config_file(app: tauri::AppHandle, content: String) -> Result<(), String> {
    let path = config_path(&app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, &content).map_err(|e| e.to_string())
}

// ── Whistle 认证凭证提取 ──────────────────────────────────────

/// 从 JSON 字符串中提取指定字段的字符串值
fn extract_json_field(s: &str, field: &str) -> Option<String> {
    let pattern = format!("\"{}\":\"", field);
    let start = s.find(&pattern)? + pattern.len();
    let end = s[start..].find('"')? + start;
    Some(s[start..end].to_string())
}

/// 从运行中的 whistle 进程提取认证凭证
/// whistle-client 每次启动随机生成 authKey 或 username/password
fn get_whistle_auth() -> Option<(String, String)> {
    let output = std::process::Command::new("ps")
        .args(["-eo", "pid,args", "-ww"])
        .output()
        .ok()?;

    let stdout = String::from_utf8_lossy(&output.stdout);

    for line in stdout.lines() {
        let Some(idx) = line.find("pfork/lib/main") else {
            continue;
        };
        let encoded = &line[idx + "pfork/lib/main".len()..];
        let decoded = percent_encoding::percent_decode_str(encoded)
            .decode_utf8_lossy()
            .into_owned();

        // 优先 authKey
        if let Some(key) = extract_json_field(&decoded, "authKey") {
            return Some(("x-whistle-auth-key".to_string(), key));
        }

        // 回退 Basic Auth
        if let (Some(user), Some(pass)) = (
            extract_json_field(&decoded, "username"),
            extract_json_field(&decoded, "password"),
        ) {
            let b64 =
                base64::engine::general_purpose::STANDARD.encode(format!("{}:{}", user, pass));
            return Some(("Authorization".to_string(), format!("Basic {}", b64)));
        }
    }

    None
}

// ── 核心 HTTP 请求逻辑 ────────────────────────────────────────

/// 通过 Rust 侧发起 HTTP 请求（绕过 WebView CORS 限制）
/// 自动注入 whistle 认证头
fn do_whistle_request(
    base_url: &str,
    method: &str,
    path: &str,
    body: Option<&str>,
) -> Result<String, String> {
    let url = format!("{}{}", base_url, path);
    let agent = ureq::AgentBuilder::new()
        .timeout(std::time::Duration::from_secs(5))
        .build();

    let mut req = match method {
        "GET" => agent.get(&url),
        "POST" => agent.post(&url),
        _ => return Err(format!("unsupported method: {}", method)),
    };

    // 注入认证头
    if let Some((key, val)) = get_whistle_auth() {
        req = req.set(&key, &val);
    }

    // POST body 始终用 JSON
    let resp = if method == "POST" {
        req.set("Content-Type", "application/json")
            .send_string(body.unwrap_or_default())
    } else {
        req.call()
    };

    match resp {
        Ok(r) => Ok(r.into_string().map_err(|e: std::io::Error| e.to_string())?),
        Err(ureq::Error::Status(code, resp)) => {
            let msg = resp.into_string().unwrap_or_default();
            Err(format!("HTTP {}: {}", code, msg))
        }
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn whistle_request(method: String, path: String, body: Option<String>) -> Result<String, String> {
    do_whistle_request("http://localhost:8899", &method, &path, body.as_deref())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // 绕过系统代理直连 localhost whistle
    std::env::set_var("no_proxy", "localhost,127.0.0.1");

    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            load_config_file,
            get_config_file_path,
            save_config_file,
            whistle_request
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::thread;

    /// 启动 mock HTTP server，记录请求头，返回 JSON
    fn start_mock_server(
        response_body: &'static str,
        status: u16,
    ) -> (
        String,
        thread::JoinHandle<()>,
        std::sync::Arc<std::sync::Mutex<Vec<(String, String)>>>,
    ) {
        std::env::set_var("no_proxy", "localhost,127.0.0.1");

        let headers_log = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
        let headers_clone = headers_log.clone();

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let handle = thread::spawn(move || {
            for stream in listener.incoming() {
                let mut stream = stream.unwrap();
                let mut buf = [0u8; 8192];
                let n = stream.read(&mut buf).unwrap();
                let raw = String::from_utf8_lossy(&buf[..n]).into_owned();

                // 记录请求头
                let captured = headers_clone.clone();
                for line in raw.lines() {
                    if line.contains(':') && !line.starts_with("POST") && !line.starts_with("GET") {
                        let parts: Vec<&str> = line.splitn(2, ':').collect();
                        if parts.len() == 2 {
                            captured
                                .lock()
                                .unwrap()
                                .push((parts[0].trim().to_string(), parts[1].trim().to_string()));
                        }
                    }
                }

                let resp = format!(
                    "HTTP/1.1 {} OK\r\nConnection: close\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n{}",
                    status,
                    response_body.len(),
                    response_body,
                );
                let _ = stream.write_all(resp.as_bytes());
                let _ = stream.flush();
                std::thread::sleep(std::time::Duration::from_millis(50));
            }
        });
        std::thread::sleep(std::time::Duration::from_millis(20));
        (format!("http://127.0.0.1:{}", port), handle, headers_log)
    }

    #[test]
    fn test_get_rules_list() {
        let (base, _h, _) = start_mock_server(r#"{"ec":0,"list":[]}"#, 200);
        let result = do_whistle_request(&base, "GET", "/cgi-bin/rules/list", None);
        assert!(result.is_ok());
        assert!(result.unwrap().contains("\"ec\":0"));
    }

    #[test]
    fn test_post_rules_add_json_body() {
        let (base, _h, _headers) = start_mock_server(r#"{"ec":0,"em":"ok"}"#, 200);
        let json_body = r#"{"name":"test","value":"example.com","selected":true}"#;
        let result = do_whistle_request(&base, "POST", "/cgi-bin/rules/add", Some(json_body));
        assert!(result.is_ok());
        assert!(result.unwrap().contains("\"ec\":0"));
    }

    #[test]
    fn test_post_rules_remove() {
        let (base, _h, _) = start_mock_server(r#"{"ec":0,"em":"success"}"#, 200);
        let result = do_whistle_request(
            &base,
            "POST",
            "/cgi-bin/rules/remove",
            Some(r#"{"name":"test"}"#),
        );
        assert!(result.is_ok());
    }

    #[test]
    fn test_connection_error() {
        let result = do_whistle_request("http://127.0.0.1:1", "GET", "/cgi-bin/rules/list", None);
        assert!(result.is_err());
    }

    #[test]
    fn test_http_error_status() {
        let (base, _h, _) = start_mock_server(r##"{"ec":1,"em":"forbidden"}"##, 403);
        let result = do_whistle_request(&base, "GET", "/cgi-bin/rules/list", None);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("403"));
    }

    #[test]
    fn test_unsupported_method() {
        let (base, _h, _) = start_mock_server("{}", 200);
        let result = do_whistle_request(&base, "DELETE", "/cgi-bin/rules/list", None);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("unsupported method"));
    }

    #[test]
    fn test_extract_json_field() {
        let s = r#"{"authKey":"abc123","username":"admin"}"#;
        assert_eq!(extract_json_field(s, "authKey"), Some("abc123".to_string()));
        assert_eq!(extract_json_field(s, "username"), Some("admin".to_string()));
        assert_eq!(extract_json_field(s, "missing"), None);
    }

    #[test]
    fn test_auth_key_extraction_from_url_encoded() {
        // 模拟 whistle 进程的 URL-encoded JSON 配置
        let raw = r#"{"authKey":"test-key-123","port":8899}"#;
        let encoded =
            percent_encoding::utf8_percent_encode(raw, percent_encoding::NON_ALPHANUMERIC);
        let decoded = percent_encoding::percent_decode_str(&encoded.to_string())
            .decode_utf8_lossy()
            .into_owned();
        assert_eq!(
            extract_json_field(&decoded, "authKey"),
            Some("test-key-123".to_string())
        );
    }
}
