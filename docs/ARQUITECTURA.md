# Arquitectura

Este documento describe cómo está organizado Kinkel y cómo fluyen los datos
entre el teclado, la pizarra, la voz y el shell nativo. Para el día a día, mira
también [CONTRIBUYENDO.md](CONTRIBUYENDO.md).

## Visión general

```
entrada de teclado (KeyboardEvent)
        │
        ▼
App.tsx  ── crea celdas (game/board.ts) ──► TextStage (pizarra)
   │                                            ▲
   ├── audio/sounds.ts (piano por tecla)         │ localStorage board-v2
   └── audio/speech.ts (voz) ──► Piper / Web Speech
                                        │
modos (registry + activities/curriculum) ─┘
        │
        ▼
Tauri 2 (src-tauri): tts_* y speech_* → Piper CLI / sidecar Vosk
```

La interfaz es React 19 + TypeScript, servida por Vite (puerto fijo 1420) y
usada tanto en el navegador como dentro de la ventana de Tauri 2. El frontend
compite en `dist/`; Tauri lo empaqueta junto con los recursos nativos.

## Módulos del frontend

| Ruta | Responsabilidad |
|------|-----------------|
| `src/App.tsx` | Estado del juego, entrada de teclado, vuelo de teclas y header (modo/idioma/sonido). |
| `src/keyboard/layout.ts` | Definición LATAM de 55 teclas, dedos, acentos y etiquetas de teclas físicas. |
| `src/keyboard/layouts.ts` | Registro de distribuciones (`es-419`, `en-US`, `pt-BR`), plegado y carácter → tecla/dedo. |
| `src/components/` | Teclado en pantalla, teclas, pizarra (`TextStage`), menú de descargas y límite de errores. |
| `src/game/` | Celdas de la pizarra (carácter + tecla de origen) y cálculo de anchos/medidas. |
| `src/audio/sounds.ts` | Piano sintetizado con Web Audio API (sin archivos de audio). |
| `src/audio/speech.ts` | Voz: intenta Piper y cae a `speechSynthesis`. |
| `src/audio/piper.ts` | Cliente del backend Piper (comando Tauri en escritorio, proxy `/piper` en desarrollo). |
| `src/audio/recognition.ts` | Micrófono y transcripción: Vosk en local o `SpeechRecognition` del navegador. |
| `src/i18n/` | Cadenas de UI en es/en/pt-BR y hook `useI18n`. |
| `src/settings/settings.ts` | Idioma de UI, teclado, contenido y voz; presets por idioma. |
| `src/modes/` | Registro de modos, Mecanografía, Dictado, Pronunciación, contenidos y currículo. |
| `src/progress/progress.ts` | Perfiles, dominio por habilidad, repetición espaciada (Leitner) y racha. |
| `src/debug/log.ts` | Registro ligero con búfer de 500 líneas, desactivable con `localStorage["kinkel:log"] = "0"`. |

### Flujo de una pulsación

1. `App.tsx` recibe el `KeyboardEvent` y resuelve la tecla con el layout activo
   (`KeyboardEvent.code`, independiente del idioma del sistema).
2. Se calcula el carácter resultante (Shift/Bloq Mayús/teclas muertas) y se
   crea una celda con `game/board.ts` que recuerda el código de la tecla, su
   dedo y su tipo.
3. La tecla completa vuela desde el teclado hasta la pizarra (animación con
   Framer Motion; si hay `prefers-reduced-motion`, aparece directo) y suena su
   nota de piano.
4. La pizarra guarda las últimas 80 líneas en `localStorage` para recuperarlas
   al reabrir. En Mecanografía, además, la celda contribuye a PPM, precisión y
   estrellas.

## Modos y progreso

El selector único del header elige entre **Niños 5–7**, **Mecanografía**,
**Dictado** y **Pronunciación**. Cada modo tiene su propio contenido y pizarra,
pero comparten el motor de teclado y el sistema de voz.

- Mecanografía: 20 textos en español y 15 A1 en inglés y portugués; currículo
  de 4 niveles con desbloqueo por dominio (al menos 3 aciertos acumulados y
  ≥95 % de precisión). El nivel 4 solo se alcanza con el paquete español, que
  es el único con 20 textos.
- Dictado: 10 niveles con repaso espaciado.
- Pronunciación: hablar → transcribir en local → feedback por palabra; sin
  motor local ni Web Speech se ofrece práctica de repetición con
  autoevaluación.
- `kinkel:progress-v2` guarda perfiles, dominio, racha y SRS; migra los datos
  antiguos de `kinkel:typing-v1`.

## Persistencia

Todo se guarda en `localStorage`, sin cuentas ni servidor:

| Clave | Contenido |
|-------|-----------|
| `kinkel:board-v2` | Pizarra (migra desde `kinkel:text-v1`). |
| `kinkel:mode-v1` | Modo activo. |
| `kinkel:ui-lang-v1` | Idioma de la interfaz. |
| `kinkel:settings-v1` | Idioma/teclado/contenido/voz y presets. |
| `kinkel:muted-v1` | Silencio global (afecta también a la voz). |
| `kinkel:hands-v1` | Preferencia de manos visibles en Mecanografía. |
| `kinkel:progress-v2` | Perfiles, SRS, racha y currículo (migra desde `kinkel:typing-v1`). |
| `kinkel:log` | Habilita el registro de diagnóstico (`0` lo desactiva). |

## Voz (TTS y STT)

### Síntesis (Piper → Web Speech)

`src/audio/speech.ts` prefiere **Piper** y usa `speechSynthesis` como respaldo.
El mapa de idiomas es `es-* → es-ES`, `en-* → en-US`, `pt-* → pt-BR`.

**En escritorio**, los comandos Tauri viven en `src-tauri/src/tts.rs`:

- `tts_status` → `{ available, backend, reason }`.
- `tts_synthesize(text, lang, rate)` → WAV en base64.

Piper ejecuta un modelo `.onnx` (con su `.onnx.json`) buscado en
`resources/models/` por prefijo `es_`, `en_` o `pt_`. El ejecutable se busca en
`resources/binaries/piper` (`piper.exe` en Windows) o en `PATH`. Se puede
forzar con `KINKEL_PIPER_BIN`, `KINKEL_PIPER_PYTHON`, `KINKEL_PIPER_MODEL` y
`KINKEL_PIPER_MODEL_ES` / `_EN` / `_PT`.

**En desarrollo**, Vite publica el servidor HTTP de Piper en `/piper` y lo
redirige a `http://127.0.0.1:5000` (`PIPER_HTTP_URL` cambia el destino). Sin
servidor, la app cae al respaldo del navegador y lo registra una vez por sesión.

> **Limitación conocida:** los modelos y el ejecutable de Piper **no** se
> incluyen en los instaladores generados por la CI (solo están los marcadores
> `.gitkeep` en `src-tauri/resources/`). Sin una instalación manual de Piper,
> la voz en los releases usa `speechSynthesis`.

### Reconocimiento (Vosk → Web Speech)

`src/audio/recognition.ts` decide una sola vez entre el motor local y el del
navegador, según `speech_status` (`src-tauri/src/speech.rs`):

- Comandos: `speech_status` y `speech_transcribe(samples, lang)`.
- Motor: sidecar `kinkel-vosk` (`src-tauri/binaries/vosk-sidecar/`) con la
  librería nativa `libvosk.so/.dylib/.dll`; modelos small en
  `resources/models/vosk-model-*` con el sufijo de idioma (`-es`, `-en`, `-pt`).
- La CI descarga los modelos y la librería para cada plataforma y los mete en
  `resources/binaries/` y `resources/models/` antes de empaquetar. En macOS se
  crea un binario universal con `lipo`.
- Variables de entorno: `KINKEL_VOSK_BIN`, `KINKEL_VOSK_MODEL`,
  `KINKEL_VOSK_MODEL_ES` / `_EN` / `_PT` y `KINKEL_VOSK_LIB_DIR`.
- Respaldo: `SpeechRecognition` / `webkitSpeechRecognition` del navegador. Si
  no hay ninguno (p. ej. Firefox o WebKitGTK), Pronunciación ofrece repetición
  con autoevaluación.

El audio se procesa en el dispositivo: ni la voz ni la transcripción salen a
la red.

## Shell nativo y releases

`src-tauri/src/lib.rs` registra los cuatro comandosanteriores;
`tauri.conf.json` fija la versión (sincronizada con `package.json` y
`Cargo.toml`) y empaqueta `resources/*`. La configuración de permisos está en
`src-tauri/capabilities/default.json`.

El workflow `.github/workflows/release.yml` se dispara con tags `v*`, ejecuta
`pnpm test` y compila en tres plataformas:

| Sistema | Comandos de build | Artefactos |
|---------|-------------------|------------|
| Windows | `--bundles nsis,msi` | `.exe`, `.msi` |
| macOS | `--target universal-apple-darwin --bundles app,dmg` | `.app`, `.dmg` |
| Linux | `--bundles deb,rpm` | `.deb`, `.rpm` |

AppImage está desactivado por un fallo de `linuxdeploy` en Ubuntu 22.04
(tauri#14796). Windows y macOS comparten los mismos modelos Vosk que Linux;
los detalles de instalación (apps sin firmar, SmartScreen) están en las notas
de cada release.
