/**
 * Reconocimiento de voz local con Vosk. El modelo y la librería se ejecutan en
 * el dispositivo: se le pasa un WAV de 16 kHz mono al sidecar y devuelve la
 * transcripción. El audio nunca sale del equipo.
 *
 * Configuración (sin recompilar):
 *  - `KINKEL_VOSK_BIN`: ruta al sidecar `kinkel-vosk`.
 *  - `KINKEL_VOSK_MODEL_{ES,EN,PT}` y `KINKEL_VOSK_MODEL`: ruta a la carpeta
 *    del modelo (tiene prioridad el de idioma). Si no se definen, se buscan en
 *    `resources/models/` por prefijo `vosk-model-*`.
 *  - `KINKEL_VOSK_LIB_DIR`: carpeta con `libvosk.so`, `libvosk.dylib` o
 *    `libvosk.dll`. Por defecto se usa `resources/binaries/`.
 *
 * Si no hay sidecar o modelo, la app lo notifica y la actividad usa la API de
 * voz del navegador como respaldo (o autoevaluación si tampoco está).
 */
use serde::Serialize;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Manager};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeechStatus {
    pub available: bool,
    pub reason: String,
}

fn resource_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .resource_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
}

/** Recursos empaquetados y, en desarrollo, los del propio repositorio. */
fn resource_roots(app: &AppHandle) -> Vec<PathBuf> {
    let mut roots = vec![resource_dir(app)];
    if let Ok(cwd) = env::current_dir() {
        for relative in ["resources", "src-tauri/resources"] {
            let candidate = cwd.join(relative);
            if candidate.is_dir() && !roots.contains(&candidate) {
                roots.push(candidate);
            }
        }
    }
    roots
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

fn sidecar_path(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(path) = env::var("KINKEL_VOSK_BIN") {
        let path = PathBuf::from(path.trim());
        if path.is_file() {
            return Some(path);
        }
    }
    for root in resource_roots(app) {
        for name in [
            "binaries/kinkel-vosk",
            "binaries/kinkel-vosk.exe",
            "kinkel-vosk",
            "kinkel-vosk.exe",
        ] {
            let path = root.join(name);
            if path.is_file() {
                return Some(path);
            }
        }
    }
    None
}

/** Vosk guarda el acústico en `am/final.mdl` dentro de cada carpeta de modelo. */
fn valid_model(path: &Path) -> bool {
    path.is_dir() && path.join("am").join("final.mdl").is_file()
}

fn model_from_env(prefix: &str) -> Option<PathBuf> {
    let mut names = Vec::new();
    if !prefix.is_empty() {
        names.push(format!("KINKEL_VOSK_MODEL_{}", prefix.to_uppercase()));
    }
    names.push("KINKEL_VOSK_MODEL".to_string());
    for name in names {
        if let Ok(value) = env::var(name) {
            let path = PathBuf::from(value.trim());
            if path.is_dir() {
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
    let mut candidates: Vec<PathBuf> = resource_roots(app)
        .iter()
        .filter_map(|root| fs::read_dir(root.join("models")).ok())
        .flat_map(|entries| entries.filter_map(|entry| entry.ok().map(|entry| entry.path())))
        .filter(|path| {
            valid_model(path)
                && path
                    .file_name()
                    .and_then(|name| name.to_str())
                    .map(|name| {
                        let name = name.to_lowercase();
                        name.starts_with("vosk-model")
                            && (!prefix.is_empty() && name.contains(&format!("-{prefix}")))
                    })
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

/** Directorio con la librería nativa que necesita el sidecar en tiempo de ejecución. */
fn library_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(value) = env::var("KINKEL_VOSK_LIB_DIR") {
        let path = PathBuf::from(value.trim());
        if path.is_dir() {
            return Some(path);
        }
    }
    for root in resource_roots(app) {
        let path = root.join("binaries");
        let found = ["libvosk.so", "libvosk.dylib", "libvosk.dll", "vosk.dll"]
            .iter()
            .any(|name| path.join(name).is_file());
        if found {
            return Some(path);
        }
    }
    None
}

/** El sidecar busca `libvosk` junto al ejecutable, igual que en el instalador. */
fn with_library_path(command: &mut Command, directory: &Path) {
    let value = directory.to_string_lossy().into_owned();
    let (name, separator) = if cfg!(target_os = "macos") {
        ("DYLD_FALLBACK_LIBRARY_PATH", ":")
    } else if cfg!(windows) {
        ("PATH", ";")
    } else {
        ("LD_LIBRARY_PATH", ":")
    };
    let previous = env::var(name).unwrap_or_default();
    let value = if previous.is_empty() {
        value
    } else {
        format!("{value}{separator}{previous}")
    };
    command.env(name, value);
}

#[tauri::command]
pub fn speech_status(app: AppHandle) -> SpeechStatus {
    if sidecar_path(&app).is_none() {
        return SpeechStatus {
            available: false,
            reason: "Falta el motor de voz local (kinkel-vosk).".into(),
        };
    }
    if find_any_model(&app).is_none() {
        return SpeechStatus {
            available: false,
            reason: "Falta un modelo de Vosk (vosk-model-*) en resources/models.".into(),
        };
    }
    SpeechStatus {
        available: true,
        reason: String::new(),
    }
}

fn write_wav(samples: &[f32]) -> Result<PathBuf, String> {
    let path = std::env::temp_dir().join(format!(
        "kinkel-speech-{}-{}.wav",
        std::process::id(),
        samples.len()
    ));
    let mut bytes = Vec::with_capacity(44 + samples.len() * 2);

    bytes.extend_from_slice(b"RIFF");
    let data_len = (samples.len() * 2) as u32;
    bytes.extend_from_slice(&(36 + data_len).to_le_bytes());
    bytes.extend_from_slice(b"WAVE");
    bytes.extend_from_slice(b"fmt ");
    bytes.extend_from_slice(&16u32.to_le_bytes());
    bytes.extend_from_slice(&1u16.to_le_bytes());
    bytes.extend_from_slice(&1u16.to_le_bytes());
    bytes.extend_from_slice(&16_000u32.to_le_bytes());
    bytes.extend_from_slice(&32_000u32.to_le_bytes());
    bytes.extend_from_slice(&2u16.to_le_bytes());
    bytes.extend_from_slice(&16u16.to_le_bytes());
    bytes.extend_from_slice(b"data");
    bytes.extend_from_slice(&data_len.to_le_bytes());

    for sample in samples {
        let clamped = sample.clamp(-1.0, 1.0);
        let pcm = (clamped * 32_767.0) as i16;
        bytes.extend_from_slice(&pcm.to_le_bytes());
    }

    fs::write(&path, bytes).map_err(|error| format!("No se pudo escribir el audio: {error}"))?;
    Ok(path)
}

#[tauri::command]
pub fn speech_transcribe(
    app: AppHandle,
    samples: Vec<f32>,
    lang: String,
) -> Result<String, String> {
    if samples.len() < 1_600 {
        return Err("La grabación es demasiado corta.".into());
    }
    let sidecar = sidecar_path(&app)
        .ok_or_else(|| "El motor de voz local (Vosk) no está instalado.".to_string())?;
    let model = find_model(&app, &lang)
        .ok_or_else(|| format!("No hay modelo de Vosk para el idioma '{lang}'."))?;
    let wav = write_wav(&samples)?;

    let mut command = Command::new(&sidecar);
    command
        .arg("--model")
        .arg(&model)
        .arg("--file")
        .arg(&wav)
        .arg("--lang")
        .arg(&lang);
    if let Some(directory) = library_dir(&app) {
        with_library_path(&mut command, &directory);
    }

    let output = command.output();
    let _ = fs::remove_file(&wav);

    let output = output.map_err(|error| format!("No se pudo iniciar Vosk: {error}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}
