/**
 * El crate `vosk` enlaza contra la librería nativa de Vosk (libvosk). No se
 * incluye en el repo: se busca en KINKEL_VOSK_LIB_DIR o junto a este sidecar.
 * El instalador copia la librería al mismo directorio que el ejecutable.
 */
use std::env;
use std::path::PathBuf;

fn main() {
    println!("cargo:rerun-if-env-changed=KINKEL_VOSK_LIB_DIR");

    let mut directories: Vec<PathBuf> = Vec::new();
    if let Ok(value) = env::var("KINKEL_VOSK_LIB_DIR") {
        directories.push(PathBuf::from(value));
    }
    if let Ok(root) = env::var("CARGO_MANIFEST_DIR") {
        let root = PathBuf::from(root);
        directories.push(root.join("lib"));
        directories.push(root);
    }

    for directory in directories {
        if directory.is_dir() {
            println!("cargo:rustc-link-search=native={}", directory.display());
        }
    }
    // `vosk-sys` ya declara el enlace (`vosk` / `libvosk` en Windows); aquí solo
    // se indica dónde está la librería.
}
