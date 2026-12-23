# French Suite

Francés de cero a B1, con vídeos, gramática, vocabulario y simulacros con el formato del DELF tout public A1, A2 y B1. Gratis, sin registro y sin publicidad propia.

**Web:** https://ismael-sallami.github.io/french-suite/

## Qué incluye

| | A1 | A2 | B1 |
|---|---|---|---|
| Unidades con vídeo y preguntas | 12 | 10 | 10 |
| Temas de gramática con ejercicios | 15 | 10 | 10 |
| Palabras con audio, género y ejemplo | 352 | 260 | 260 |
| Simulacros completos | 3 | 2 | 2 |

- **Aprender:** cada unidad lleva un vídeo de Easy French con preguntas propias, su gramática, su vocabulario y una tarea para hablar.
- **Tarjetas:** repaso espaciado (1, 2, 4, 8, 16 y 32 días), escribiendo la palabra con su artículo y sus acentos.
- **Practicar por partes:** cualquier ejercicio del examen, sin reloj, con explicación de cada respuesta y transcripción del audio.
- **Simulacro:** tiempos y pausas del examen, dos escuchas que no se pueden parar, grabación del oral y nota sobre 100 con el mínimo de 5 por prueba.
- **Micrófono:** prueba antes de hablar, nivel en directo y aviso si una grabación sale cortada.
- **Tu propia IA:** un botón copia el prompt de corrección, con el baremo, para pegarlo en ChatGPT, Claude o Gemini.
- **Progreso:** fecha de examen con ritmo semanal, historial y tus respuestas corregidas. Se guarda en tu navegador y puedes descargar una copia.

## Corrección con IA (opcional, solo en local)

En la web te puntúas tú con el baremo y un modelo delante. En tu ordenador, el servidor local transcribe lo que dices con Whisper y propone los puntos con la CLI de IA que tengas instalada (`agy`, `copilot` o `claude`).

```bash
git clone https://github.com/Ismael-Sallami/french-suite.git
cd french-suite
./start.sh
```

Hace falta Python 3.10+ y `ffmpeg`. El servidor solo escucha en `127.0.0.1` y no guarda ni textos ni audios. Al corregir, el texto de tu respuesta se envía al proveedor de la CLI elegida; el audio se transcribe en tu ordenador. Para fijar una: `FR_GRADER=claude ./start.sh`.

## Desarrollo

La web es estática, sin dependencias ni compilación. El contenido está en `site/data` y su formato, en [docs/contenido.md](docs/contenido.md).

```bash
node tests/check-site.mjs      # enlaces, sintaxis y datos sensibles
node tests/check-content.mjs   # formato oficial, puntos, respuestas, citas y audios
server/.venv/bin/python server/gen_audio.py   # rehace los audios que hayan cambiado
```

## Límites

- Los textos y las preguntas son originales y siguen el formato público del DELF, pero no los ha revisado un examinador. Haz también los [modelos oficiales](https://www.france-education-international.fr/diplome/delf-tout-public).
- Las voces son sintéticas.
- El examinador del oral está grabado y no reacciona a lo que dices.

Este proyecto no tiene relación con France Éducation international ni con Easy French.

## Créditos

- Vídeos incrustados desde YouTube: Easy French, Français avec Pierre, innerFrench, French Comprehensible Input, Alice Ayel, French School TV y Piece of French. Los derechos son de sus autores.
- Voces: [Piper](https://github.com/OHF-Voice/piper1-gpl) con los modelos Siwis (CC BY 4.0) y Jessica y Pierre de la UPMC (CC BY-SA 4.0).

Código con licencia [MIT](LICENSE). Autor: Ismael Sallami Moreno.
