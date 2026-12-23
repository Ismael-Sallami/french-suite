# Formato del contenido

Todo está en `site/data/<nivel>/` (`a1`, `a2`, `b1`). `tests/check-content.mjs` comprueba estas reglas.

## Preguntas

`[pregunta, opciones, respuesta, explicación, puntos]`

- Opción múltiple: `["Que boit-il ?", ["Un thé", "Un jus", "De l’eau"], 0, "…"]`, con el índice de la correcta. Una opción puede ser un dibujo: `"🚲|bicicleta"`.
- Vrai/Faux: `["…", "vf", true, "…"]`. Oui/Non: `"on"`.
- Relacionar (ejercicios con `options`): `["situación", "C", "explicación", puntos]`.
- Si no se indican puntos, vale 1. Lo que una explicación pone entre « » tiene que estar tal cual en el texto o en el audio.

## Archivos

- `units.json`: unidades con `videos` (id de YouTube, título y 4 preguntas), `grammar` (ids), `vocab` (id del tema) y `task`.
- `grammar.json`: `theory` admite `**negrita**`, `` `código` ``, listas con `- ` y tablas con `|`. Ejercicios:
  - `["mc", enunciado, opciones, índice, explicación]`
  - `["gap", "frase con ___", [respuestas válidas], explicación]`
  - `["order", "frase en español", [órdenes válidos], explicación]`
- `vocab.tsv`: `# id | Título` abre un tema. Después, `palabra|género|español|ejemplo`. El género es `m`, `f`, `mpl` o `fpl`; en los adjetivos, esa columna lleva la forma femenina.
- `phrases.json`: fórmulas para escribir y hablar.
- `exam-N.json`: `co`, `ce`, `pe` y `po`, una entrada por ejercicio. En `co`, `preview` y `pause` son los segundos para leer y contestar, y `loop` hace sonar todos los diálogos seguidos, dos veces.

## Audio

`server/gen_audio.py` lee los guiones y crea `site/audio/<nivel>/e<N>/h<ejercicio>-<texto>.mp3`, `s<parte>-<paso>.mp3` y `w/<palabra>.mp3`. En los guiones, los números van con letras. Voces: `m1`, `m2`, `f1`, `f2`.
