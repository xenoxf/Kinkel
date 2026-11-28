// Toda la lógica del juego vive en el frontend (React);
// el shell de Tauri añade solo la voz local (Piper y reconocimiento).
mod speech;
mod tts;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            speech::speech_status,
            speech::speech_transcribe,
            tts::tts_status,
            tts::tts_synthesize,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
