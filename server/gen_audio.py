#!/usr/bin/env python3
"""Genera con Piper los MP3 de site/audio a partir de los textos de site/data.

Solo rehace lo que ha cambiado (server/audio-manifest.json guarda una huella de cada texto).
Uso: server/.venv/bin/python server/gen_audio.py [a1 a2 b1] [--only exams|words] [--prune]

@author Ismael Sallami Moreno
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "2")
import numpy as np  # noqa: E402
from piper_tts import PiperVoice, SynthesisConfig  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA, OUT = ROOT / "site/data", ROOT / "site/audio"
MANIFEST = ROOT / "server/audio-manifest.json"
CACHE = Path(os.environ.get("PIPER_VOICES", Path.home() / ".cache/piper-voices"))
# voz, locutor y tono: m2 es m1 algo más grave, porque las demás voces masculinas libres se entienden peor (medido con Whisper)
VOICES = {"f1": ("siwis-medium", None, 1), "f2": ("upmc-medium", 0, 1), "m1": ("upmc-medium", 1, 1), "m2": ("upmc-medium", 1, 1.12)}
SPEED = {"a1": 1.18, "a2": 1.1, "b1": 1.02}  # más alto = más despacio
RATE = 22050
_loaded = {}


def voice(key):
    name = VOICES[key][0]
    if name not in _loaded:
        path = CACHE / f"fr_FR-{name}.onnx"
        for f in (path, Path(f"{path}.json")):
            if not f.exists():
                CACHE.mkdir(parents=True, exist_ok=True)
                speaker, quality = name.rsplit("-", 1)
                url = f"https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/{speaker}/{quality}/{f.name}"
                print("Descargando", f.name, flush=True)
                urllib.request.urlretrieve(url, f)
        _loaded[name] = PiperVoice.load(str(path))
    return _loaded[name]


def say(key, text, speed):
    v, pitch = voice(key), VOICES[key][2]
    parts = [np.concatenate([c.audio_float_array for c in v.synthesize(text, SynthesisConfig(speaker_id=VOICES[key][1], length_scale=speed / pitch))])]
    x = np.concatenate(parts)
    sr = v.config.sample_rate / pitch  # leer las muestras más despacio baja el tono
    if sr != RATE:
        x = np.interp(np.arange(0, len(x), sr / RATE), np.arange(len(x)), x)
    peak = np.sqrt(np.mean(x ** 2)) or 1
    return np.clip(x * (0.09 / peak), -1, 1).astype(np.float32)


def silence(sec):
    return np.zeros(int(RATE * sec), np.float32)


def write_mp3(x, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-threads", "1", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-ac", "1", "-b:a", "40k", str(dest)], input=x.tobytes(), check=True)


def slug(w):
    w = unicodedata.normalize("NFD", w.lower().replace("œ", "oe").replace("æ", "ae"))
    w = re.sub("[\u0300-\u036f]", "", w)
    return re.sub(r"[^a-z0-9]+", "-", w).strip("-")


def jobs(level):
    """Cada audio como (ruta, [(voz, texto), …], pausa, velocidad)."""
    speed = SPEED[level]
    for path in sorted((DATA / level).glob("exam-*.json")):
        ex = json.loads(path.read_text())
        n = ex["n"]
        for t, part in enumerate(ex["co"], 1):
            for b, block in enumerate(part["blocks"], 1):
                yield f"{level}/e{n}/h{t}-{b}.mp3", [tuple(x) for x in block["script"]], .45, speed
        for t, part in enumerate(ex["po"], 1):
            for i, step in enumerate(part["steps"], 1):
                if step.get("hear"):
                    yield f"{level}/e{n}/s{t}-{i}.mp3", [("f1", step["hear"])], .3, speed  # la voz más clara: hay que entenderla para contestar
    for line in (DATA / level / "vocab.tsv").read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            w, _, _, ex = line.split("|")
            end = "" if w[-1] in "!?." else "."
            yield f"{level}/w/{slug(w)}.mp3", [("f1", w + end), ("f1", ex)], .55, 1.12


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("levels", nargs="*", default=["a1", "a2", "b1"])
    ap.add_argument("--only", choices=["exams", "words"])
    ap.add_argument("--prune", action="store_true", help="borra los MP3 que ya no usa ningún texto")
    a = ap.parse_args()
    man = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    todo, wanted = [], set()
    for level in a.levels:
        for rel, script, gap, speed in jobs(level):
            wanted.add(rel)
            if a.only and (a.only == "words") != ("/w/" in rel):
                continue
            h = hashlib.sha1(json.dumps([[*VOICES[v], t] for v, t in script] + [gap, speed], ensure_ascii=False).encode()).hexdigest()[:12]
            if man.get(rel) != h or not (OUT / rel).exists():
                todo.append((rel, script, gap, speed, h))
    print(f"{len(todo)} audios por generar", flush=True)
    t0 = time.time()
    for i, (rel, script, gap, speed, h) in enumerate(todo, 1):
        x = [silence(.25)]
        for v, text in script:
            x += [say(v, text, speed), silence(gap)]
        write_mp3(np.concatenate(x), OUT / rel)
        man[rel] = h
        if i % 25 == 0 or i == len(todo):
            MANIFEST.write_text(json.dumps(dict(sorted(man.items())), indent=0) + "\n")
            print(f"{i}/{len(todo)} · {time.time() - t0:.0f} s", flush=True)
    if a.prune:
        for f in OUT.rglob("*.mp3"):
            rel = str(f.relative_to(OUT))
            if rel.split("/")[0] in a.levels and rel not in wanted:
                f.unlink()
                man.pop(rel, None)
                print("Borrado", rel)
        MANIFEST.write_text(json.dumps(dict(sorted(man.items())), indent=0) + "\n")


if __name__ == "__main__":
    sys.exit(main())
