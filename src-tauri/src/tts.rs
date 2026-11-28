/**
 * Síntesis de voz local con Piper. El texto nunca sale del dispositivo: se
 * ejecuta el CLI de Piper con un modelo `.onnx` y se devuelve el WAV en base64.
 *
 * Configuración (sin recompilar):
 *  - `KINKEL_PIPER_BIN`: ruta al ejecutable de Piper.
 *  - `KINKEL_PIPER_PYTHON`: intérprete que ejecuta `python -m piper`
 *    (útil con `pip install piper-tts`). Tiene prioridad el binario.
 *  - `KINKEL_PIPER_MODEL` y `KINKEL_PIPER_MODEL_{ES,EN,PT}`: modelos
 *    concretos. Si no se definen, se buscan en `resources/models/` por
 *    prefijo de idioma (`es_*.onnx`, `en_*.onnx`, `pt_*.onnx`).
 */
use serde::Serialize;
use std::env;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TtsStatus {
    pub available: bool,
    pub backend: String,
    pub reason: String,
}

fn resource_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .resource_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
}

fn language_prefix(lang: &str) -> &str {
    let lower = lang.to_lowercase();
    if lower.starts_with("es") {
        "es"
    } else if lower.starts_with("en") {
        "en"
    } else if lower.starts_with("pt") {
        "pt"
    } else {
        ""
    }
}

fn valid_model(path: &Path) -> bool {
    path.is_file()
        && path.extension().and_then(|value| value.to_str()) == Some("onnx")
        && path.with_extension("onnx.json").is_file()
}

fn model_from_env(prefix: &str) -> Option<PathBuf> {
    let mut names = Vec::new();
    if !prefix.is_empty() {
        names.push(format!("KINKEL_PIPER_MODEL_{}", prefix.to_uppercase()));
    }
    names.push("KINKEL_PIPER_MODEL".to_string());
    for name in names {
        if let Ok(value) = env::var(name) {
            let path = PathBuf::from(value.trim());
            if valid_model(&path) {
                return Some(path);
            }
        }
    }
    None
}

fn find_model(app: &AppHandle, lang: &str) -> Option<PathBuf> {
    if let Some(path) = model_from_env(language_prefix(lang)) {
        return Some(path);
    }
    let prefix = language_prefix(lang);
    let root = resource_dir(app).join("models");
    let mut candidates: Vec<PathBuf> = fs::read_dir(root)
        .ok()?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| {
            valid_model(path)
                && path
                    .file_name()
                    .and_then(|name| name.to_str())
                    .map(|name| name.to_lowercase().starts_with(prefix))
                    .unwrap_or(false)
        })
        .collect();
    candidates.sort();
    candidates.into_iter().next()
}

fn find_any_model(app: &AppHandle) -> Option<PathBuf> {
    for lang in ["es", "en", "pt"] {
        if let Some(path) = find_model(app, lang) {
            return Some(path);
        }
    }
    None
}

fn piper_command(app: &AppHandle) -> Option<Command> {
    if let Ok(value) = env::var("KINKEL_PIPER_BIN") {
        let value = value.trim();
        if !value.is_empty() {
            return Some(Command::new(value));
        }
    }
    if let Ok(value) = env::var("KINKEL_PIPER_PYTHON") {
        let value = value.trim();
        if !value.is_empty() {
            let mut command = Command::new(value);
            command.arg("-m").arg("piper");
            return Some(command);
        }
    }
    for name in ["piper", "piper.exe"] {
        let candidate = resource_dir(app).join("binaries").join(name);
        if candidate.is_file() {
            return Some(Command::new(candidate));
        }
    }
    let in_path = if cfg!(windows) { "piper.cmd" } else { "piper" };
    // `output()` falla solo si el ejecutable no existe (no por su código de salida).
    if Command::new(in_path).arg("--version").output().is_ok() {
        return Some(Command::new(in_path));
    }
    None
}

fn base64(data: &[u8]) -> String {
    const ALPHABET: &[u8; 64] =
        b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((data.len() + 2) / 3 * 4);
    for chunk in data.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = *chunk.get(1).unwrap_or(&0) as u32;
        let b2 = *chunk.get(2).unwrap_or(&0) as u32;
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(ALPHABET[((triple >> 18) & 63) as usize] as char);
        out.push(ALPHABET[((triple >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 {
            ALPHABET[((triple >> 6) & 63) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            ALPHABET[(triple & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

#[tauri::command]
pub fn tts_status(app: AppHandle) -> TtsStatus {
    let reason = if piper_command(&app).is_none() {
        Some("Falta Piper: instala piper-tts o define KINKEL_PIPER_BIN.")
    } else if find_any_model(&app).is_none() {
        Some("Falta un modelo Piper (.onnx y .onnx.json) en resources/models.")
    } else {
        None
    };
    match reason {
        Some(reason) => TtsStatus {
            available: false,
            backend: "none".into(),
            reason: reason.into(),
        },
        None => TtsStatus {
            available: true,
            backend: "piper".into(),
            reason: String::new(),
        },
    }
}

#[tauri::command]
pub fn tts_synthesize(app: AppHandle, text: String, lang: String, rate: f64) -> Result<String, String> {
    let text = text.trim();
    if text.is_empty() {
        return Err("No hay texto para sintetizar.".into());
    }
    let model = find_model(&app, &lang)
        .ok_or_else(|| format!("No hay modelo Piper para el idioma '{}'.", lang))?;
    let mut command = piper_command(&app).ok_or_else(|| "Piper no está instalado.".to_string())?;
    let length_scale = if rate.is_finite() && rate > 0.0 {
        1.0 / rate
    } else {
        1.0
    };

    // `-f -` (WAV en stdout) está roto en piper-tts 1.8: escribe un archivo
    // temporal y copia un descriptor vacío. Un archivo temporal real funciona
    // tanto en el CLI C++ como en el módulo Python.
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let wav_path = env::temp_dir().join(format!("kinkel-piper-{}-{stamp}.wav", std::process::id()));
    let mut child = command
        .arg("-m")
        .arg(&model)
        .arg("-f")
        .arg(&wav_path)
        .arg("--length-scale")
        .arg(length_scale.to_string())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|error| format!("No se pudo iniciar Piper: {error}"))?;

    if let Some(mut stdin) = child.stdin.take() {
        if let Err(error) = stdin.write_all(text.as_bytes()) {
            let _ = fs::remove_file(&wav_path);
            return Err(format!("No se pudo enviar el texto a Piper: {error}"));
        }
    }

    let output = child
        .wait_with_output()
        .map_err(|error| format!("Piper terminó con error: {error}"))?;
    if !output.status.success() {
        let _ = fs::remove_file(&wav_path);
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    let wav = fs::read(&wav_path).map_err(|error| format!("No se pudo leer el audio: {error}"))?;
    let _ = fs::remove_file(&wav_path);
    if wav.is_empty() {
        return Err("Piper no devolvió audio.".into());
    }
    Ok(base64(&wav))
}
