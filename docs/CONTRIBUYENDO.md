# Cómo contribuir

Kinkel es una app React + TypeScript servida por Vite y empaquetada con Tauri 2.
El código de la interfaz vive en `src/` y el shell nativo en `src-tauri/`.

## Requisitos

- **Node.js 22** y **pnpm 10** (las mismas versiones que usa la CI; ver
  `.github/workflows/release.yml`).
- **Rust estable** ([rustup](https://rustup.rs/)) solo para desarrollar o
  compilar la ventana de escritorio en local.
- En Linux, para compilar Tauri hacen falta las dependencias del sistema de
  WebKitGTK (`libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`) y
  `patchelf`. La CI las instala automáticamente.

`pnpm-workspace.yaml` habilita los scripts de build de dependencias que pnpm
bloquea por defecto (por ejemplo, esbuild). No hace falta configuración extra.

## Puesta en marcha

```bash
pnpm install
pnpm dev        # servidor de desarrollo en http://localhost:1420
pnpm build      # typecheck con tsc + build de producción en dist/
pnpm test       # suite de Vitest (34 pruebas)
pnpm preview    # previsualiza dist/
```

Para la ventana de escritorio:

```bash
pnpm tauri dev
pnpm tauri build
```

## Flujo de trabajo

- `main` es la rama principal. Cada cambio terminado se commitea y se empuja a
  `main` (historial lineal, mensajes en español y prefijos `feat:`, `fix:`,
  `chore:`…).
- Antes de publicar, sincroniza la versión en tres archivos:
  `package.json`, `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`.
- Los releases se publican empujando un tag `vX.Y.Z`. El workflow
  [`.github/workflows/release.yml`](../.github/workflows/release.yml) ejecuta
  `pnpm test` y compila los instaladores en Windows, macOS y Linux; no se
  suben binarios desde el equipo local.

```bash
git tag -a v0.7.0 -m "Kinkel v0.7.0"
git push origin v0.7.0
```

## Pruebas

Las pruebas usan **Vitest** con jsdom para los componentes React y Node para
el resto (ver `vitest.config.ts`). Los archivos de prueba viven junto al código
(`*.test.ts` / `*.test.tsx`). Puntos de partida útiles:

- `src/App.test.tsx`: arranque de la app.
- `src/keyboard/layouts.test.ts`: plegado de caracteres y tecla por carácter.
- `src/audio/speech*.test.ts`: selección de backend de voz y respaldos.
- `src/progress/progress.test.ts` y `src/modes/**/*.test.ts`: progreso,
  currículo y contenido de las actividades.

Ejecuta `pnpm test` antes de empujar; la CI lo ejecuta también antes de
publicar un release.

## Espacio de trabajo de OpenCode

`.agents/skills/` contiene habilidades locales para OpenCode (guías de
arquitectura, testing, CI, seguridad, etc.). `skills-lock.json` fija la
procedencia y versión de cada habilidad. No forman parte de la app ni se
empaquetan en los instaladores: solo ayudan al desarrollo.

## Documentación

- [README](../README.md): presentación, características y uso.
- [Arquitectura](ARQUITECTURA.md): módulos, flujo de datos y persistencia.
- [Historial de versiones](CHANGELOG.md): cambios por versión.
