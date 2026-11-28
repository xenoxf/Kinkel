# Kinkel 🐧

App-juego de escritorio para que niños de **5 a 7 años** descubran el teclado
de una forma divertida. El teclado es el protagonista: al pulsar una tecla, la
**tecla completa** se ilumina, sale volando y aterriza en una pizarra donde
queda como una **mini tecla**. No es una app de práctica de escritura: lo
importante es ver, tocar y jugar con el teclado.

Contenido en **español (Latinoamérica)**, teclado **LATAM** con Ñ, acentos,
teclas muertas y su fila superior de números.

![Kinkel](docs/kinkel-mvp.png)

## Estado

| Fase | Contenido | Estado |
|------|-----------|--------|
| 0 | Setup del proyecto y limpieza del template | ✅ |
| 1 | MVP: teclado en pantalla, teclas voladoras, pizarra de teclas | ✅ |
| 2 | Modos: Niños 5–7 · **Mecanografía** (20 textos, manos sobre el teclado, PPM/precisión, estrellas), selector de modo | Parcial ✅ |
| 2b | Pendiente: config de modo (pingüino mascota), confetti, cuentos del pingüino | Pendiente |
| 3 | Empaquetado desktop con Tauri + releases automáticos (Windows/macOS/Linux) | ✅ |
| 4 | Multiidioma, voz y actividades: UI ES/EN/PT-BR, teclados LATAM/US/ABNT2, textos por idioma, TTS, STT local, dictado, pronunciación, cuentos y juego | En curso |

## Modos

| Modo | Público | Qué cambia |
|------|---------|------------|
| **Niños 5–7** | Primeros pasos con el teclado | Tema "cielo" original, pizarra libre con teclas voladoras, sonido de piano por dedo |
| **Mecanografía** | Todos los públicos | Tema "estudio" claro y sobrio (blanco, azul marino, sin neones), pizarra simple solo con el texto a escribir, 20 textos con `titulo` y `contenido` (cuentos, trabalenguas, tabla periódica, ciencia…) elegidos desde el botón del header, manos SVG grandes amarillas tipo Simpson con vidrio *(glassmorphism)* a los lados del teclado, una por mano, con cada dedo pintado del color de sus teclas y cada tecla entera teñida con el color de su dedo (se ocultan con el ojo que aparece al pasar el cursor), PPM/precisión/estrellas guardadas en localStorage |

El modo activo se persiste (`kinkel:mode-v1`) y también en `<html data-mode>` para el tema. El progreso de Mecanografía vive en `kinkel:typing-v1`.

## Multiidioma y voz (fase 4)

- Selector de **idioma y teclado** en el header: `Español · LATAM`, `English · US` y `Português · ABNT2`.
- Cuatro ejes independientes: idioma de la interfaz, distribución del teclado, idioma del contenido e idioma de la voz. Se guardan en `kinkel:settings-v1`.
- **Registro de layouts** (`src/keyboard/layouts.ts`): teclas, teclas muertas, plegado propio por idioma (ñ en español, ç en portugués) e inverso carácter → tecla/dedo.
- **Textos por idioma**: 20 en español y 15 A1 en inglés y portugués; al cambiar de idioma se reinicia la lección con el primer texto del paquete.
- **Voz sintetizada en local con Piper**: botón “Escuchar el texto” en Mecanografía e “Escuchar instrucciones” en Niños (pensado para niños que aún no leen). El botón de silencio afecta también a la voz.
- **Progreso v2** (`kinkel:progress-v2`): perfiles, dominio por habilidad, repetición espaciada (Leitner), racha y migración automática desde `kinkel:typing-v1`.
- **Cuatro actividades nuevas** en el **único selector de modo** del header: **Dictado** (escuchar → escribir, con repaso espaciado visible y mapa de calor de errores), **Pronunciación** (hablar → transcribir localmente → feedback por palabra), **Cuentos del pingüino** (episodios que avanzan al escribir la palabra resaltada) y **Adivina la tecla**.
- **Currículo de 4 niveles** en Mecanografía: se desbloquea el siguiente al dominar el anterior (3 aciertos seguidos con ≥95 % de precisión). El estado vive en el progreso v2.
- **Voz**: Piper (TTS neuronal local) con respaldo en `speechSynthesis` del sistema; sin perfiles de voz ni lógica de karaoke.
- Tests con Vitest: `pnpm test` (30 pruebas: arranque de la app con jsdom, selector único y comprobación real de que `speak()` recibe el texto y el idioma).

### Voz con Piper (TTS local)

La voz ya no depende de que el navegador tenga voces instaladas: se sintetiza
con [Piper](https://github.com/rhasspy/piper) en el dispositivo y se reproduce
como un WAV. El texto nunca se envía a la red. Si Piper no está disponible, se
usa la voz del sistema (`speechSynthesis`) como respaldo.

**App de escritorio (Tauri):** el comando `tts_synthesize` ejecuta el CLI de
Piper con un modelo `.onnx`. Hay dos formas de instalarlo:

1. Con Python: `pip install piper-tts` y define `KINKEL_PIPER_PYTHON=python3`.
2. Con el binario: descárgalo de los [releases de Piper](https://github.com/rhasspy/piper/releases)
   y define `KINKEL_PIPER_BIN=/ruta/a/piper`.

Los modelos se descargan con, por ejemplo:

```sh
python3 -m piper.download_voices es_ES-davefx-medium
python3 -m piper.download_voices en_US-lessac-medium
python3 -m piper.download_voices pt_BR-faber-medium
```

Copia cada par `*.onnx` + `*.onnx.json` en `src-tauri/resources/models/` (ya se
incluyen en el instalador). La app elige el modelo según el prefijo del idioma
(`es_`, `en_`, `pt_`). También puedes forzar modelos concretos con
`KINKEL_PIPER_MODEL` o `KINKEL_PIPER_MODEL_ES`, `KINKEL_PIPER_MODEL_EN` y
`KINKEL_PIPER_MODEL_PT`. El binario o los modelos se pueden colocar también en
`src-tauri/resources/binaries/` con el nombre `piper` (`piper.exe` en Windows).

**Navegador de desarrollo:** el servidor HTTP de Piper se publica en
`http://127.0.0.1:5000` y Vite lo proxya en `/piper` (sin problemas de CORS):

```sh
pip install 'piper-tts[http]'
python3 -m piper.http_server -m es_ES-davefx-medium --port 5000
npm run dev
```

La variable `PIPER_HTTP_URL` cambia el destino del proxy. Si no hay servidor,
la app cae silenciosamente al respaldo del navegador; en los logs se ve
`audio.piper · http-unavailable` una sola vez por sesión.

### Reconocimiento de voz

La pronunciación usa **Vosk Small** en local: la transcripción ocurre en el dispositivo, sin red, sin API externa y sin enviar audio a ningún servicio. Cada instalador de los releases incluye su propio motor, librería y modelos (español, inglés y portugués). Si no hay motor local, se usa la API de voz del navegador (`SpeechRecognition`, disponible en Chrome, Edge y WebView2). En plataformas sin reconocimiento (p. ej. Firefox o WebKitGTK), la actividad ofrece **práctica de repetición con autoevaluación** en vez de un error.

Para compilar Vosk en tu equipo (en los releases lo hace el CI automáticamente):

1. Descarga la librería nativa desde [los releases de Vosk](https://github.com/alphacep/vosk-api/releases): `vosk-linux-x86_64-0.3.45.zip` o `vosk-win64-0.3.45.zip`, y en macOS el `libvosk.dylib` del wheel `vosk-0.3.42-py3-none-macosx_10_6_universal2.whl`. Copia `libvosk.so` / `libvosk.dylib` / `libvosk.dll` (en Windows también los DLL que acompañan) a `src-tauri/resources/binaries/`.
2. Compila el sidecar con `KINKEL_VOSK_LIB_DIR` apuntando a esa carpeta:

   ```bash
   KINKEL_VOSK_LIB_DIR=src-tauri/resources/binaries \
     cargo build --release --manifest-path src-tauri/binaries/vosk-sidecar/Cargo.toml
   ```

   Copia el binario resultante a `src-tauri/resources/binaries/` con el nombre `kinkel-vosk` (`kinkel-vosk.exe` en Windows).
3. Descarga los modelos pequeños y descomprímelos en `src-tauri/resources/models/`: [español (39 MB)](https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip), [inglés (40 MB)](https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip) y [portugués (31 MB)](https://alphacephei.com/vosk/models/vosk-model-small-pt-0.3.zip). Se reconocen por el prefijo `vosk-model-*` y se elige el del idioma de la voz.
4. `pnpm tauri build` incluye binario, librería y modelos (~110 MB extra).

La app prefiere Vosk y cae a Web Speech si no está disponible. Para apuntar a ubicaciones alternativas sin recompilar, usa `KINKEL_VOSK_BIN`, `KINKEL_VOSK_MODEL` (o `KINKEL_VOSK_MODEL_ES`, `KINKEL_VOSK_MODEL_EN`, `KINKEL_VOSK_MODEL_PT`) y `KINKEL_VOSK_LIB_DIR`.

## Qué incluye

- Teclado **LATAM** en pantalla de **55 teclas**, con la distribución real
  (Ñ, ¡¿, `´` y `¨` como teclas muertas) y su **fila superior de números 1–0**.
- **Paleta viva por dedo** (mecanografía), teclas más grandes y radios más
  compactos, con marcas de posición guía en **F** y **J**.
- El teclado está **centrado y es el protagonista**, ocupa todo el ancho;
  la pizarra queda compacta arriba y en segundo plano.
- Al pulsar, la tecla se **hunde y brilla** con un halo de luz.
- La **tecla completa vuela** (fondo, padding, etiqueta y color de dedo) en
  arco desde el teclado hasta la pizarra.
- Al aterrizar, en la pizarra queda la **tecla completa como mini tecla**, no
  una letra suelta. Los acentos se conservan: `´` + `a` queda como una tecla
  con `á`.
- **Cualquier tecla deja su huella**: además de letras, números y signos, se
  dibujan **Ctrl, Alt, Shift, Bloq Mayús, Tab, Enter, teclas muertas, flechas,
  F1–F12 y teclas multimedia**. Las que no existen en el teclado LATAM de la
  app **aparecen desde los alrededores del teclado** con un fundido suave y
  siguen el mismo vuelo en arco hasta la pizarra.
- La barra espaciadora vuela como una tecla y en la pizarra se lee
  **“espacio”**, no una raya ni guiones.
- **Shift** y **Bloq Mayús** cambian mayúsculas; los símbolos con Shift se
  muestran en la tecla. **Enter** abre una línea nueva (y también vuela) y
  **Backspace** borra.
- **Números en la fila superior**: `1–0` escriben dígitos y sus símbolos con
  Shift, igual que en un teclado LATAM real.
- **Cada tecla es una nota de piano**: un sintetizador con armónicos, filtro y
  ruido de martillo (Web Audio API, sin assets). Las filas suenan en octavas
  distintas y cada tecla conserva su nota. Botón de silencio y borrado total
  con confirmación.
- La pizarra se guarda sola (localStorage) con el origen de cada tecla y se
  conserva al reabrir. Los datos de la versión anterior se migran.
- **Descarga desde la web**: junto a sonido y borrar aparece un botón que
  abre un modal mínimo con macOS, Windows y Linux; cada botón **Descargar**
  enlaza directo al instalador de la última versión e indica su tamaño en MB
  (los tamaños de los assets se actualizan en `DownloadModal.tsx` con cada
  release). En la app de escritorio el botón se oculta.
- Respeta `prefers-reduced-motion` (sin vuelos, las teclas aparecen directo).
- **Modo Mecanografía**: selector de modo en el topbar. La pizarra muestra solo
  el texto a escribir, con el carácter actual resaltado y cada acierto
  aterrizando como mini tecla del color de su dedo. Las manos grandes, amarillas
  y translúcidas se dibujan a los lados del teclado —la izquierda a la
  izquierda y la derecha a la derecha—, con cada dedo pintado del color de sus
  teclas y cada tecla entera teñida con ese mismo color; el dedo que toca el
  próximo carácter se resalta y se hunde al pulsar, y la tecla que toca se
  marca con un aro dorado interior que respira. El ojo que aparece al pasar
  el cursor las oculta (y recuerda la preferencia). Trae 20 textos locales con
  `titulo` y `contenido` (cuentos, trabalenguas, tabla periódica, ciencia…)
  elegidos desde el botón libro del header, que abre un menú compacto con solo
  los títulos, más PPM, precisión, estrellas (1–3)
  y progreso guardado. Al validar no distingue mayúsculas de minúsculas ni
  tildes: `h` vale por `H` e `i` por `í`; la ñ sí cuenta como letra aparte.

## Requisitos

- Node.js + pnpm
- [Rust](https://rustup.rs/) solo si quieres compilar la ventana desktop en
  tu equipo. Los releases oficiales se compilan en GitHub Actions.

## Desarrollo

```bash
pnpm install
pnpm dev        # abre la app en http://localhost:1420
pnpm build      # typecheck (tsc) + build de producción
```

### Desktop

```bash
pnpm tauri dev    # requiere Rust instalado
pnpm tauri build  # genera los paquetes de la app para tu sistema
```

Para instalar la app sin compilar, usa los instaladores del último release:
[github.com/xenoxf/Kinkel/releases/latest](https://github.com/xenoxf/Kinkel/releases/latest).

## Estructura

```
src/
  keyboard/layout.ts      # tipos y helpers del teclado (LATAM por defecto)
  keyboard/layouts.ts     # registro de layouts: es-419, en-US, pt-BR (ABNT2)
  i18n/                   # textos de la UI en es/en/pt-BR y hook useI18n
  settings/settings.ts    # idioma, teclado, contenido, voz y presets
  progress/progress.ts    # progreso v2: perfiles, SRS, racha y migración
  audio/speech.ts         # voz del sistema (TTS, sin red)
  audio/recognition.ts    # micrófono + transcripción con Vosk (sidecar local)
  modes/activities/       # dictado, cuentos y juego de teclas
  modes/dictation/        # pizarra de dictado + mapa de calor
  modes/pronunciation/    # transcripción y feedback por palabra
  modes/story/            # cuentos del pingüino
  modes/guess/            # adivina la tecla
  modes/curriculum.ts     # niveles y desbloqueos
  components/ErrorHeatmap.tsx
  keyboard/layout.test.ts # coordenadas, plegado y tecla por carácter
  game/board.ts           # celdas de la pizarra (carácter + tecla de origen)
  game/boardView.ts       # ancho variable y tamaño legible de cada mini tecla
  game/metrics.ts         # métricas de la pizarra (celda y alto de línea)
  audio/sounds.ts         # sonidos sintetizados con Web Audio API (sin assets)
  components/
    Keyboard.tsx          # teclado en pantalla sobre una grilla de 74 columnas
    Key.tsx               # tecla individual (color de dedo, estados, realce de próxima tecla)
    TextStage.tsx         # pizarra con mini teclas, cursor y numeración
    DownloadModal.tsx     # modal de descargas (macOS / Windows / Linux)
    Icons.tsx             # iconos SVG
  modes/
    types.ts              # ModeId / ModeDef
    registry.ts           # modos registrados, carga y guardado (kinkel:mode-v1)
    typing/
      content.ts          # 20 textos { titulo, contenido } en español LATAM
      keysFor.ts          # char → tecla/dedo inverso
      stats.ts            # PPM, precisión, estrellas, kinkel:typing-v1
      TypingStage.tsx     # pizarra simple con progreso y resultado
      Hands.tsx           # manos SVG a los lados del teclado, color por dedo
      TextMenu.tsx        # menú desplegable de textos desde el header
  App.tsx                 # entrada de teclado, vuelos y estado del juego
src-tauri/                # shell desktop (Tauri 2)
  binaries/vosk-sidecar/  # STT local con Vosk (Rust + libvosk)
.github/workflows/
  release.yml             # builds y release automático al empujar un tag v*
```

## Versionado y releases

- `main` es la rama principal; cada tarea terminada se commitea y pushea.
- La versión se mantiene sincronizada en `package.json`,
  `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`.
- Para publicar, empuja un tag `vX.Y.Z`:

```bash
git tag -a v0.4.0 -m "Kinkel v0.4.0"
git push origin v0.4.0
```

El workflow [`.github/workflows/release.yml`](.github/workflows/release.yml)
compila en GitHub Actions y crea el release con los instaladores:

| Sistema | Artefactos |
|---------|------------|
| Windows | `.exe` (NSIS) y `.msi` |
| macOS | `.dmg` universal (Apple Silicon + Intel) |
| Linux | `.AppImage`, `.deb` y `.rpm` |

No hace falta compilar ni subir binarios desde el equipo local. El modal de
descarga de la versión web construye las URLs directas de esos instaladores.
