// Toda la lógica del juego vive en el frontend (React);
// el shell de Tauri añade solo el reconocimiento de voz local.
mod speech;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            speech::speech_status,
            speech::speech_transcribe,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
