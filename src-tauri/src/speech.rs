/**
 * Reconocimiento de voz local. El motor es un sidecar opcional que corre en el
 * dispositivo: se le pasa un WAV de 16 kHz mono y devuelve la transcripción.
 * Si el sidecar o el modelo no están instalados, la app lo notifica y la
 * pronunciación queda desactivada (nunca se envía audio a la red).
 */
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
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

fn sidecar_path(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(path) = std::env::var("KINKEL_WHISPER_BIN") {
        return Some(PathBuf::from(path));
    }
    let root = resource_dir(app);
    let candidates = [
        "binaries/kinkel-whisper",
        "binaries/kinkel-whisper.exe",
        "kinkel-whisper",
        "kinkel-whisper.exe",
    ];
    candidates
        .iter()
        .map(|name| root.join(name))
        .find(|path| path.exists())
}

fn model_path(app: &AppHandle, lang: &str) -> Option<PathBuf> {
    if let Ok(path) = std::env::var("KINKEL_WHISPER_MODEL") {
        return Some(PathBuf::from(path));
    }
    let root = resource_dir(app);
    let preferred: &[&str] = if lang.to_lowercase().starts_with("en") {
        &["models/ggml-base.en.bin", "models/ggml-base.bin"]
    } else {
        &["models/ggml-base.bin", "models/ggml-base.en.bin"]
    };
    preferred
        .iter()
        .map(|name| root.join(name))
        .find(|path| path.exists())
}

#[tauri::command]
pub fn speech_status(app: AppHandle) -> SpeechStatus {
    if sidecar_path(&app).is_none() {
        return SpeechStatus {
            available: false,
            reason: "Falta el motor de voz local (kinkel-whisper).".into(),
        };
    }
    if model_path(&app, "es").is_none() {
        return SpeechStatus {
            available: false,
            reason: "Falta el modelo local (ggml-base.bin).".into(),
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
        .ok_or_else(|| "El motor de voz local no está instalado.".to_string())?;
    let model = model_path(&app, &lang)
        .ok_or_else(|| "El modelo de voz local no está instalado.".to_string())?;
    let wav = write_wav(&samples)?;

    let output = Command::new(&sidecar)
        .arg("--model")
        .arg(&model)
        .arg("--file")
        .arg(&wav)
        .arg("--lang")
        .arg(&lang)
        .output();

    let _ = fs::remove_file(&wav);

    let output = output.map_err(|error| format!("No se pudo iniciar el motor de voz: {error}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}
