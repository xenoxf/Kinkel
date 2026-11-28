/**
 * Sidecar de transcripción local para Kinkel con Vosk.
 *
 * Uso: kinkel-vosk --model <carpeta-del-modelo> --file <audio.wav> --lang <es|en|pt>
 * Escribe solo la transcripción en stdout. Todo se ejecuta en el equipo: el
 * audio nunca sale del dispositivo.
 */
use std::env;
use std::path::Path;
use vosk::{CompleteResult, Model, Recognizer};

const SAMPLE_RATE: u32 = 16_000;

fn arg_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|item| item == flag)
        .and_then(|index| args.get(index + 1))
        .cloned()
}

/** Vosk trabaja con PCM de 16 bits a 16 kHz; remuestrea si hace falta. */
fn resample(samples: &[i16], from: u32) -> Vec<i16> {
    if from == SAMPLE_RATE {
        return samples.to_vec();
    }
    let ratio = f64::from(from) / f64::from(SAMPLE_RATE);
    let length = (samples.len() as f64 / ratio).ceil() as usize;
    (0..length)
        .map(|index| {
            let source = ((index as f64) * ratio).round() as usize;
            samples.get(source).copied().unwrap_or(0)
        })
        .collect()
}

fn read_wav(file: &str) -> Result<(Vec<i16>, u32), Box<dyn std::error::Error>> {
    let mut reader = hound::WavReader::open(Path::new(file))?;
    let spec = reader.spec();
    if spec.channels != 1 {
        return Err("El audio debe ser mono".into());
    }

    let samples: Vec<i16> = match spec.sample_format {
        hound::SampleFormat::Int => reader
            .samples::<i16>()
            .collect::<Result<Vec<_>, _>>()?,
        hound::SampleFormat::Float => reader
            .samples::<f32>()
            .map(|sample| {
                let sample = sample?;
                Ok((sample.clamp(-1.0, 1.0) * 32_767.0) as i16)
            })
            .collect::<Result<Vec<_>, hound::Error>>()?,
    };
    Ok((resample(&samples, spec.sample_rate), spec.sample_rate))
}

fn transcribe(model_path: &str, samples: &[i16]) -> Result<String, Box<dyn std::error::Error>> {
    let model = Model::new(model_path).ok_or("No se pudo cargar el modelo de Vosk")?;
    let mut recognizer =
        Recognizer::new(&model, SAMPLE_RATE as f32).ok_or("No se pudo crear el reconocedor")?;

    for chunk in samples.chunks(4_000) {
        let _ = recognizer.accept_waveform(chunk);
    }

    let result = recognizer.final_result();
    let text = match result {
        CompleteResult::Single(result) => result.text.to_string(),
        CompleteResult::Multiple(result) => result
            .alternatives
            .first()
            .map(|alternative| alternative.text.to_string())
            .unwrap_or_default(),
    };
    Ok(text.trim().to_string())
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().collect();
    let model = arg_value(&args, "--model").ok_or("Falta --model")?;
    let file = arg_value(&args, "--file").ok_or("Falta --file")?;
    // El idioma ya viene implícito en el modelo; se acepta por compatibilidad
    // con la interfaz del comando `speech_transcribe`.
    let _lang = arg_value(&args, "--lang").unwrap_or_else(|| "es".to_string());

    let (samples, _) = read_wav(&file)?;
    println!("{}", transcribe(&model, &samples)?);
    Ok(())
}
