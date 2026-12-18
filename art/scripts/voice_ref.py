"""Prepares the narrator's reference recording: any audio -> checked, cleaned WAV outside the repository.

  C:/Users/Admin/.venvs/aoth-tts/Scripts/python.exe art/scripts/voice_ref.py RECORDING     # writes reference/owner.wav
  C:/Users/Admin/.venvs/aoth-tts/Scripts/python.exe art/scripts/voice_ref.py --selftest

Refuses recordings that are too short, clipped or noisy, or that have music under the voice: the clone would copy the
music too, and a voice over a score is usually somebody else's finished production. docs/NARRACION.md §5.
"""
import argparse, sys, tempfile
from pathlib import Path

import librosa
import numpy as np
from scipy.signal import find_peaks

from narration_build import OWNER_REF, RATE, ffmpeg

SR = 16000
HOP = 160  # 10 ms
MIN_SPEECH, WINDOW = 12, 10  # seconds; Chatterbox conditions on the first 10 s


def pauses(y: np.ndarray) -> tuple[np.ndarray, float, list[tuple[int, int]]]:
    """Level per 10 ms, speech level, and the pauses of 0.5 s or more (in frames)."""
    db = 20 * np.log10(librosa.feature.rms(y=y, frame_length=800, hop_length=HOP)[0] + 1e-6)
    speech = float(np.median(db[db > db.max() - 25]))
    quiet, runs, start = db < speech - 14, [], None
    for i, q in enumerate([*quiet, False]):
        if q and start is None: start = i
        if not q and start is not None:
            if i - start >= 50: runs.append((start, i))
            start = None
    return db, speech, runs


def sustained_tones(y: np.ndarray, runs: list[tuple[int, int]]) -> int:
    """Most narrow peaks 20 dB over the background in both halves of one pause. Room noise has none; a score has several."""
    n = 1 << 16
    hz = np.fft.rfftfreq(n, 1 / SR)
    band = (hz > 210) & (hz < 3500)  # above mains hum
    worst = 0
    for a, b in runs:
        w = y[(a + 12) * HOP:(b - 12) * HOP]  # leave out the decay of the last word and the attack of the next
        halves = np.array_split(w, 2)
        if min(np.sqrt((h ** 2).mean()) for h in halves) < 10 ** (-70 / 20): continue  # digital silence, or a reverb tail dying into it
        over = []
        for h in halves:
            db = 20 * np.log10(np.abs(np.fft.rfft(h * np.hanning(len(h)), n)) + 1e-9)[band]
            over.append(db - np.median(db))
        peaks, _ = find_peaks(np.minimum(*over), height=20, prominence=12, distance=int(25 / hz[1]))  # a held note stays; an echo does not
        worst = max(worst, len(peaks))
    return worst


def check(y: np.ndarray) -> tuple[dict, list[str]]:
    db, speech, runs = pauses(y)
    talk = float((db > speech - 14).mean() * len(y) / SR)
    floor = float(np.median(np.concatenate([db[a:b] for a, b in runs]))) if runs else float('nan')
    report = {'speech_s': round(talk, 1), 'speech_db': round(speech, 1), 'pauses': len(runs), 'snr_db': round(speech - floor, 1),
              'clipped': int((np.abs(y) > 0.999).sum()), 'tones': sustained_tones(y, runs)}
    bad = []
    if talk < MIN_SPEECH: bad.append(f'solo {talk:.1f} s de voz; hacen falta {MIN_SPEECH} o más')
    if not runs: bad.append('no hay pausas de medio segundo, así que no se puede comprobar el fondo')
    elif speech - floor < 20: bad.append(f'demasiado ruido de fondo (la voz solo lo supera en {speech - floor:.0f} dB)')
    if report['clipped'] > 20: bad.append('el nivel satura')
    if report['tones'] >= 5:  # measured: clean voice 0, studio reverb 3, voice over music 9-10
        bad.append(f'hay música o tonos sostenidos bajo la voz ({report["tones"]} a la vez en una pausa)')
    return report, bad


def clean(src: Path, y: np.ndarray, out: Path):
    """Light cleaning only, so the voice stays itself; starts at the phrase with the most speech in the next 10 s."""
    db, speech, runs = pauses(y)
    last = max(0, len(db) - WINDOW * 100)
    starts = [s for s in [0, *[b - 10 for _, b in runs]] if s <= last]
    best = max(starts, key=lambda s: (db[s:s + WINDOW * 100] > speech - 14).mean()) * HOP / SR
    out.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg('-ss', f'{best:.2f}', '-i', str(src), '-af',
           'highpass=f=60,adeclick,afftdn=nr=8:nf=-50,silenceremove=stop_periods=-1:stop_duration=0.6:stop_threshold=-45dB:stop_silence=0.4,'
           'loudnorm=I=-20:TP=-2:LRA=11', '-ar', str(RATE), '-ac', '1', '-c:a', 'pcm_s24le', str(out))


def selftest():
    """Speech-like bursts over room noise and hum pass; the same over a soft chord, or too short, do not."""
    rng, t = np.random.default_rng(1), np.arange(24 * SR) / SR
    voice = sum(np.sin(2 * np.pi * 120 * k * t + 3 * np.sin(2 * np.pi * 0.7 * t)) / k for k in range(1, 12)) * 0.12
    voice *= (t % 4 < 3.2) * (0.6 + 0.4 * np.sin(2 * np.pi * 4 * t))
    room = voice + rng.normal(0, 0.0015, len(t)) + 0.002 * np.sin(2 * np.pi * 50 * t) + 0.001 * np.sin(2 * np.pi * 150 * t)
    chord = 0.004 * sum(np.sin(2 * np.pi * f * t) for f in (293.66, 440, 587.33, 880, 1174.66, 1760))
    assert check(room)[1] == [], check(room)
    echo = sum(np.roll(voice, int(d * SR)) * g for d, g in ((0.07, 0.22), (0.18, 0.14), (0.26, 0.08)))
    assert check(room + echo)[1] == [], check(room + echo)
    assert any('música' in b for b in check(room + chord)[1]), check(room + chord)
    assert any('solo' in b for b in check(room[:8 * SR])[1]), check(room[:8 * SR])
    print('selftest ok')


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('recording', nargs='?')
    ap.add_argument('--out', default=str(OWNER_REF))
    ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args()
    if a.selftest: return selftest()
    if not a.recording: ap.error('falta la grabación')
    src = Path(a.recording)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / 'in.wav'
        ffmpeg('-i', str(src), '-ar', str(SR), '-ac', '1', str(wav))
        y, _ = librosa.load(wav, sr=SR)
    report, bad = check(y)
    print(report)
    if bad: sys.exit('Grabación no utilizable:\n- ' + '\n- '.join(bad))
    clean(src, y, Path(a.out))
    print(f'referencia lista -> {a.out}')


if __name__ == '__main__':
    main()
