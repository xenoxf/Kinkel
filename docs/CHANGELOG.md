# Historial de versiones

Todas las versiones publicadas tienen un tag `vX.Y.Z` y generan instaladores
automáticos desde GitHub Actions. Las notas de cada release están en
[Releases](https://github.com/xenoxf/Kinkel/releases).

## [0.6.0] — 2026-11-28

**Multiidioma, voz y actividades**

- Interfaz, textos y teclados en español (LATAM), inglés (US) y portugués
  (ABNT2), con cuatro ejes independientes: idioma de la UI, distribución del
  teclado, idioma del contenido e idioma de la voz.
- Síntesis de voz local con **Piper** en la app de escritorio (y vía proxy en
  desarrollo), con respaldo en `speechSynthesis` del navegador.
- Reconocimiento de voz local con **Vosk Small** en el escritorio, con respaldo
  en `SpeechRecognition` del navegador y práctica de repetición donde no hay
  reconocimiento disponible.
- Actividades de **Dictado** y **Pronunciación** integradas en el selector
  único de modos, con progreso v2 (perfiles, repetición espaciada, racha) y
  currículo de cuatro niveles en Mecanografía.
- Pizarra y menús unificados; selector de idioma compacto en el header y
  altura estable de la pizarra entre idiomas.
- Corrección del empaquetado de Linux: se publican `.deb` y `.rpm`.

## [0.5.1] — 2026-11-11

- Medidor de PPM con reloj monotónico, estable en WebKitGTK y en el escritorio.
- Tamaños exactos de los instaladores en el modal de descarga.

## [0.5.0] — 2026-11-11

- **Modo Mecanografía**: manos ilustradas a los lados del teclado coloreadas
  por dedo, menú de textos en el header, PPM/precisión/estrellas y progreso
  guardado en `localStorage`.
- Mini teclas con ancho variable y letra legible; pizarra y teclado del mismo
  ancho, apilados en columna.

## [0.4.1] — 2026-11-06

- Modal de descarga con enlaces directos por sistema operativo y paquete
  `.rpm` para Linux.

## [0.4.0] — 2026-11-06

- Releases automáticos multiplataforma (Windows, macOS y Linux) compilados en
  GitHub Actions.
- Cualquier tecla física deja su huella en la pizarra, incluidos modificadores,
  flechas y teclas de función; la barra espaciadora se lee como «espacio».
- Cada tecla suena como una nota de piano sintetizada con Web Audio API.

## [0.3.0] — 2026-11-05

- Teclado más grande con fila superior de números y paleta viva por dedo.
- Ajustes responsivos posteriores (0.3.1–0.3.5): sin pad numérico lateral,
  márgenes, proporción y separación entre pizarra y teclado.

## [0.2.0] — 2026-11-05

- La **tecla completa** vuela desde el teclado hasta la pizarra y queda como
  mini tecla; el teclado pasa a ser el protagonista.

## [0.1.0] — 2026-11-05

- MVP: teclado interactivo en pantalla y letras voladoras.
