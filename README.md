# Kinkel 🐧

App-juego de escritorio para que niños de **5 a 7 años** descubran el teclado
de una forma divertida. El teclado es el protagonista: al pulsar una tecla, la
**tecla completa** se ilumina, sale volando y aterriza en una pizarra donde
queda como una **mini tecla**. No es una app de práctica de escritura: lo
importante es ver, tocar y jugar con el teclado.

Contenido en **español (Latinoamérica)**, teclado **LATAM** con Ñ, acentos,
teclas muertas y su fila superior de números. También hay interfaz, textos y
teclados en inglés y portugués brasileño.

![Kinkel](docs/kinkel-mvp.png)

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md): módulos, flujo de datos, voz, Tauri y releases.
- [Cómo contribuir](docs/CONTRIBUYENDO.md): requisitos, comandos, pruebas y flujo de trabajo.
- [Historial de versiones](docs/CHANGELOG.md): cambios de cada versión publicada.

## Estado

| Fase | Contenido | Estado |
|------|-----------|--------|
| 0 | Setup del proyecto y limpieza del template | ✅ |
| 1 | MVP: teclado en pantalla, teclas voladoras, pizarra de teclas | ✅ |
| 2 | Modos Niños 5–7 y **Mecanografía** (20 textos, manos sobre el teclado, PPM/precisión, estrellas), selector único de modo | ✅ |
| 2b | Confeti y menú de textos en Mecanografía; pendiente: pantalla de configuración con mascota | Parcial |
| 3 | Empaquetado desktop con Tauri + releases automáticos (Windows/macOS/Linux) | ✅ |
| 4 | Multiidioma, voz y actividades: UI ES/EN/PT-BR, teclados LATAM/US/ABNT2, textos por idioma, TTS, STT local, dictado y pronunciación | ✅ (ver [limitaciones](#limitaciones-conocidas)) |

Versión actual: **0.6.0** (sincronizada en `package.json`,
`src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`).

## Modos

| Modo | Público | Qué cambia |
|------|---------|------------|
| **Niños 5–7** | Primeros pasos con el teclado | Tema "cielo" original, pizarra libre con teclas voladoras, sonido de piano por dedo y botón «Escuchar instrucciones». |
| **Mecanografía** | Todos los públicos | Tema "estudio" claro y sobrio (blanco, azul marino, sin neones), pizarra simple solo con el texto a escribir, textos con `titulo` y `contenido` elegidos desde el menú del header, manos SVG grandes amarillas tipo Simpson con vidrio *(glassmorphism)* a los lados del teclado —una por mano, con cada dedo pintado del color de sus teclas y cada tecla teñida con el color de su dedo—, dedo siguiente resaltado, aro dorado en la tecla, confeti al completar y PPM/precisión/estrellas guardados. El botón de ojo del header oculta o muestra las manos y recuerda la preferencia. |
| **Dictado** | Práctica de escuchar y escribir | Escuchar una palabra o frase → escribirla; 10 niveles generados desde los textos del idioma de contenido, con aciertos tolerantes a tildes y mayúsculas, repaso espaciado visible («Repasar ahora») y sonido de error. |
| **Pronunciación** | Práctica de hablar | Escuchar una frase → hablar → transcribir en local → comparar palabra por palabra con distancia de Levenshtein y feedback visual/sonoro. Comparte el menú de textos de Mecanografía. |

El selector de modos del header es **único** (un `tablist` con cuatro
botones). El modo activo se persiste (`kinkel:mode-v1`) y también se refleja en
`<html data-mode>` para aplicar el tema. El progreso vive en
`kinkel:progress-v2`; los datos antiguos de `kinkel:typing-v1` se migran al
abrir la app y se eliminan.

## Multiidioma y voz (fase 4)

- Selector de **idioma y teclado** en el header: `Español · LATAM`, `English · US` y `Português · ABNT2`, con atajos de preset para los cuatro ejes.
- Cuatro ejes configurables en `kinkel:settings-v1`: idioma de la interfaz, distribución del teclado, idioma del contenido e idioma de la voz. El idioma de la UI tiene además su clave histórica `kinkel:ui-lang-v1`, que se migra automáticamente.
- **Registro de layouts** (`src/keyboard/layouts.ts`): teclas, teclas muertas, plegado propio por idioma (ñ en español, ç en portugués) e inverso carácter → tecla/dedo.
- **Textos por idioma**: 20 en español, 15 A1 en inglés y 15 A1 en portugués; al cambiar el idioma del contenido se reinicia la lección con el primer texto del paquete.
- **Voz sintetizada en local con Piper**: botón «Escuchar el texto» en Mecanografía y Pronunciación, y «Escuchar instrucciones» en Niños (pensado para niños que aún no leen). El botón de silencio afecta también a la voz. Si Piper no está disponible se usa `speechSynthesis` del sistema.
- **Progreso v2** (`kinkel:progress-v2`): dominio por habilidad, repetición espaciada (Leitner), racha y migración automática desde `kinkel:typing-v1`. La estructura admite perfiles, aunque la interfaz usa el perfil principal.
- **Currículo de 4 niveles** en Mecanografía: se desbloquea el siguiente al dominar el anterior (al menos 3 aciertos acumulados con ≥95 % de precisión). El nivel 4 solo se alcanza en español, único paquete con 20 textos.
- Tests con Vitest: `pnpm test` (34 pruebas en 12 archivos: arranque de la app, selector de modos, layouts, voz con Piper y Web Speech, reconocimiento, progreso, currículo y contenido).

### Voz con Piper (TTS local)

Cuando Piper está disponible, la síntesis se hace en el dispositivo y se
reproduce como un WAV: el texto nunca se envía a la red. Si no lo está, se usa
la voz del sistema (`speechSynthesis`) como respaldo.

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

Copia cada par `*.onnx` + `*.onnx.json` en `src-tauri/resources/models/` (se
empaquetan si están presentes) y el binario en `src-tauri/resources/binaries/`
con el nombre `piper` (`piper.exe` en Windows). La app elige el modelo según el
prefijo del idioma (`es_`, `en_`, `pt_`). También puedes forzar modelos
concretos con `KINKEL_PIPER_MODEL` o `KINKEL_PIPER_MODEL_ES`,
`KINKEL_PIPER_MODEL_EN` y `KINKEL_PIPER_MODEL_PT`. Consulta
[Arquitectura](docs/ARQUITECTURA.md#síntesis-piper--web-speech) para los comandos
Tauri y el resto de variables.

**Navegador de desarrollo:** el servidor HTTP de Piper se publica en
`http://127.0.0.1:5000` y Vite lo proxya en `/piper` (sin problemas de CORS):

```sh
pip install 'piper-tts[http]'
python3 -m piper.http_server -m es_ES-davefx-medium --port 5000
npm run dev
```

La variable `PIPER_HTTP_URL` cambia el destino del proxy. Si no hay servidor,
la app cae silenciosamente al respaldo del navegador; el motivo
(`http-unavailable` o `http-failed`) se registra una sola vez por sesión.

### Reconocimiento de voz

La pronunciación usa **Vosk Small** en local: la transcripción ocurre en el
dispositivo, sin red, sin API externa y sin enviar audio a ningún servicio.
Cada instalador de los releases incluye su propio motor, librería y modelos
(español, inglés y portugués), descargados por la CI durante el build. Si no
hay motor local, se usa la API de voz del navegador (`SpeechRecognition`,
disponible en Chrome, Edge y WebView2). En plataformas sin reconocimiento (p.
ej. Firefox o WebKitGTK), la actividad ofrece **práctica de repetición con
autoevaluación** en vez de un error.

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

La app prefiere Vosk y cae a Web Speech si no está disponible. Para apuntar a
ubicaciones alternativas sin recompilar, usa `KINKEL_VOSK_BIN`, `KINKEL_VOSK_MODEL`
(o `KINKEL_VOSK_MODEL_ES`, `KINKEL_VOSK_MODEL_EN`, `KINKEL_VOSK_MODEL_PT`) y
`KINKEL_VOSK_LIB_DIR`.

### Limitaciones conocidas

- Los instaladores **no incluyen Piper** ni sus modelos (a diferencia de Vosk): sin una instalación manual, la voz de los releases usa `speechSynthesis`.
- El dictado usa el idioma del contenido para la voz, no el de la voz; su nivel no se persiste al cerrar.
- La pronunciación no acumula progreso ni repaso espaciado.
- El modal de descarga muestra tamaños de referencia de v0.4.1; actualízalos en `DownloadModal.tsx` cuando cambien los assets.
- No hay interfaz para crear ni seleccionar perfiles, aunque el progreso v2 los soporte.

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
- La pizarra se guarda sola (`kinkel:board-v2`) y se conserva al reabrir; los
  datos de `kinkel:text-v1` se migran automáticamente.
- **Descarga desde la web**: junto a sonido y borrar aparece un botón que
  abre un modal mínimo con macOS, Windows y Linux; cada botón **Descargar**
  enlaza al instalador de la versión declarada en `package.json` e indica un
  tamaño de referencia en MB (ver [limitaciones](#limitaciones-conocidas)).
  En la app de escritorio el botón se oculta.
- Respeta `prefers-reduced-motion` (sin vuelos, las teclas aparecen directo).
- **Modo Mecanografía**: el texto a escribir resalta el carácter actual y cada
  acierto aterriza como mini tecla del color de su dedo. La tecla que toca se
  marca con un aro dorado interior que respira y, al terminar, caen 30 piezas
  de confeti. Trae 20 textos locales en español y 15 A1 en inglés y portugués,
  con `titulo` y `contenido` (cuentos, trabalenguas, tabla periódica,
  ciencia…) elegibles desde el menú del header, más PPM, precisión, estrellas
  (1★ completar, 2★ ≥90 %, 3★ ≥97 %) y progreso guardado. Al validar no
  distingue mayúsculas de minúsculas ni tildes: `h` vale por `H` e `i` por `í`;
  la ñ y la ç sí cuentan como letras aparte.

## Requisitos

- Node.js 22 y pnpm 10 (las versiones usadas por la CI).
- [Rust](https://rustup.rs/) estable solo si quieres compilar la ventana
  desktop en tu equipo. Los releases oficiales se compilan en GitHub Actions.

## Desarrollo

```bash
pnpm install
pnpm dev        # abre la app en http://localhost:1420
pnpm build      # typecheck (tsc) + build de producción
pnpm test       # 34 pruebas con Vitest
pnpm preview    # previsualiza el build de producción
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
  App.tsx                 # entrada de teclado, vuelos, header y estado del juego
  main.tsx                # montaje de React y registro de errores globales
  App.css                 # temas (cielo/estudio) y layout responsive
  keyboard/
    layout.ts             # tipos y helpers del teclado (LATAM por defecto, 55 teclas)
    layouts.ts            # registro de layouts: es-419, en-US, pt-BR (ABNT2)
    layouts.test.ts       # coordenadas, plegado y tecla por carácter
  i18n/                   # textos de la UI en es/en/pt-BR y hook useI18n
  settings/settings.ts    # idioma, teclado, contenido, voz y presets
  progress/progress.ts    # progreso v2: SRS, racha y migración
  audio/
    sounds.ts             # sonidos sintetizados con Web Audio API (sin assets)
    speech.ts             # voz: Piper primero, respaldo speechSynthesis
    piper.ts              # cliente Piper (comando Tauri o proxy /piper)
    recognition.ts        # micrófono + transcripción (Vosk o Web Speech)
    *.test.ts             # pruebas de voz y reconocimiento
  game/
    board.ts              # celdas de la pizarra (carácter + tecla de origen)
    boardView.ts          # ancho variable y tamaño legible de cada mini tecla
    metrics.ts            # métricas de la pizarra (celda y alto de línea)
  components/
    Keyboard.tsx          # teclado en pantalla sobre una grilla de 60/64 columnas
    Key.tsx               # tecla individual (color de dedo y estados)
    TextStage.tsx         # pizarra con mini teclas, cursor y numeración
    DownloadModal.tsx     # modal de descargas (macOS / Windows / Linux)
    Icons.tsx             # iconos SVG
    ErrorBoundary.tsx     # límite de errores de renderizado
  debug/log.ts            # registro ligero de diagnóstico
  test/localStorage.ts    # ayuda para los tests
  modes/
    types.ts              # ModeId / ModeDef
    registry.ts           # modos registrados, carga y guardado (kinkel:mode-v1)
    curriculum.ts         # niveles 1–4 y desbloqueos
    typing/               # textos, manos, menú, métricas y pizarra de Mecanografía
    activities/content.ts # generador de los 10 niveles de Dictado
    dictation/            # pizarra de Dictado
    pronunciation/        # transcripción, puntuación y feedback por palabra
src-tauri/                # shell desktop (Tauri 2)
  src/lib.rs              # registro de comandos tts_* y speech_*
  src/tts.rs              # Piper (TTS local)
  src/speech.rs           # Vosk (STT local)
  binaries/vosk-sidecar/  # sidecar Rust + libvosk
  resources/              # modelos y binarios incluidos en el instalador
  tauri.conf.json         # versión, ventana y recursos empaquetados
.github/workflows/
  release.yml             # builds y release automático al empujar un tag v*
docs/                     # documentación del proyecto (ver docs/README.md)
```

## Versionado y releases

- `main` es la rama principal; cada tarea terminada se commitea y pushea.
- La versión se mantiene sincronizada en `package.json`,
  `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`.
- Para publicar, empuja un tag `vX.Y.Z`:

```bash
git tag -a v0.6.0 -m "Kinkel v0.6.0"
git push origin v0.6.0
```

El workflow [`.github/workflows/release.yml`](.github/workflows/release.yml)
ejecuta `pnpm test` y compila los instaladores en GitHub Actions:

| Sistema | Artefactos |
|---------|------------|
| Windows | `.exe` (NSIS) y `.msi` |
| macOS | `.app` y `.dmg` universal (Apple Silicon + Intel) |
| Linux | `.deb` y `.rpm` (sin AppImage: `linuxdeploy` falla en Ubuntu 22.04) |

No hace falta compilar ni subir binarios desde el equipo local. El modal de
descarga de la versión web construye las URLs directas de los instaladores a
partir de la versión de `package.json`.
