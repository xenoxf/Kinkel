/**
 * Sidecar de transcripción local para Kinkel.
 *
 * Uso: kinkel-whisper --model <ggml-base.bin> --file <audio.wav> --lang <es|en|pt>
 * Escribe solo la transcripción en stdout. Todo se ejecuta en el equipo.
 */
use std::env;
use std::path::Path;
use whisper_rs::{FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters};

fn arg_value(args: &[String], flag: &str) -> Option<String> {
    args.iter()
        .position(|item| item == flag)
        .and_then(|index| args.get(index + 1))
        .cloned()
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().collect();
    let model = arg_value(&args, "--model").ok_or("Falta --model")?;
    let file = arg_value(&args, "--file").ok_or("Falta --file")?;
    let lang = arg_value(&args, "--lang").unwrap_or_else(|| "es".to_string());

    let mut reader = hound::WavReader::open(Path::new(&file))?;
    let spec = reader.spec();
    if spec.channels != 1 {
        return Err("El audio debe ser mono".into());
    }
    let samples: Vec<f32> = match spec.sample_format {
        hound::SampleFormat::Float => reader
            .samples::<f32>()
            .collect::<Result<Vec<_>, _>>()?,
        hound::SampleFormat::Int => {
            let max = 32_768.0_f32;
            reader
                .samples::<i16>()
                .map(|sample| Ok(sample? as f32 / max))
                .collect::<Result<Vec<_>, hound::Error>>()?
        }
    };

    let samples = if spec.sample_rate == 16_000 {
        samples
    } else {
        let ratio = spec.sample_rate as f64 / 16_000.0;
        let len = (samples.len() as f64 / ratio).ceil() as usize;
        (0..len)
            .map(|index| {
                let source = ((index as f64) * ratio).round() as usize;
                samples.get(source).copied().unwrap_or(0.0)
            })
            .collect()
    };

    let context = WhisperContext::new_with_params(&model, WhisperContextParameters::default())?;
    let mut state = context.create_state()?;

    let mut params = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
    params.set_language(Some(lang.split('-').next().unwrap_or("es")));
    params.set_translate(false);
    params.set_n_threads(4);
    params.set_print_special(false);
    params.set_print_progress(false);
    params.set_print_realtime(false);
    params.set_print_timestamps(false);

    state.full(params, &samples)?;

    let segments = state.full_n_segments()?;
    for index in 0..segments {
        print!("{}", state.full_get_segment_text(index)?);
    }
    println!();
    Ok(())
}
