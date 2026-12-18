"""Records the campaign narration: script -> voice per paragraph -> timing -> processing -> game asset + manifest.

  pnpm --filter @aoth/game-core exec tsx src/tools/narration-script.ts > art/narration/ashes.es.script.json
  python art/scripts/narration_build.py --ids prologue,prologue_bells            # game assets, default variant
  python art/scripts/narration_build.py --ids prologue,prologue_bells --demo     # + variants A/B/C, clean and mixed
  python art/scripts/narration_build.py --all                                    # every scene of the book

Engines: `sapi` (Windows voices, TEMPORARY placeholder) and `chatterbox` (local voice cloning, needs a consented
reference in AOTH_VOICE_REF, outside the repository). Unchanged lines are skipped: the cache key covers text,
direction, profile, variant and mastering. docs/NARRACION.md has the whole pipeline.
"""
import argparse, difflib, hashlib, json, os, re, shutil, subprocess, sys, tempfile, unicodedata
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CFG = json.loads((ROOT / 'art/narration/profiles.json').read_text(encoding='utf-8'))
PUBLIC = ROOT / 'apps/web/public/assets/narration'
DEMO = ROOT / 'art/narration/demo'
RATE = CFG['encode']['rate']


def run(*cmd: str) -> str:
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: raise RuntimeError(f'{cmd[0]} failed: {r.stderr[-800:]}')
    return r.stdout


def ffmpeg(*args: str): run('ffmpeg', '-hide_banner', '-nostats', '-loglevel', 'error', '-y', *args)
def duration(f: Path) -> float: return float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)))


# ------------------------------------------------------------------ engines
def synth_sapi(text: str, out: Path, prof: dict, var: dict):
    ssml = (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="es-ES">'
            f'<prosody rate="{prof["rate"]:+d}%">{text.replace("&", "&amp;").replace("<", "&lt;")}</prosody></speak>')
    ps = ("Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; "
          "$s.SelectVoice($env:V); $s.SetOutputToWaveFile($env:O); $s.SpeakSsml($env:T); $s.Dispose()")
    r = subprocess.run(['powershell', '-NoProfile', '-Command', ps], env={**os.environ, 'V': prof['voice'], 'O': str(out), 'T': ssml}, capture_output=True, text=True)
    if r.returncode or not out.exists(): raise RuntimeError(f'SAPI: {r.stderr[-400:]}')


_model = _asr = None
SCORES: list[float] = []
TAKES, GOOD = 4, 0.85


def words(t: str) -> list[str]:
    t = unicodedata.normalize('NFKD', t.lower())
    return re.findall(r'[a-z0-9]+', ''.join(c for c in t if not unicodedata.combining(c)))


def heard(wav: Path, text: str) -> float:
    """How much of the text a local Whisper hears in the take, 0-1. Catches cut, repeated or invented words."""
    global _asr
    import whisper
    _asr = _asr or whisper.load_model('small')
    names = ', '.join(dict.fromkeys(w for w in re.findall(r'\b[A-ZÁÉÍÓÚÑ]\w+', text)))  # spell the proper nouns, nothing else
    got = _asr.transcribe(str(wav), language='es', fp16=False, initial_prompt=names or None)['text']
    return difflib.SequenceMatcher(None, words(text), words(got)).ratio()


def synth_chatterbox(text: str, out: Path, prof: dict, var: dict):
    # runs in its own venv (docs/NARRACION.md §5): C:/Users/Admin/.venvs/aoth-tts/Scripts/python.exe art/scripts/narration_build.py ...
    ref = os.environ.get(prof['reference_env'], '') if 'reference_env' in prof else None  # no reference: the model's own generic voice
    if ref is not None and not Path(ref).is_file():
        sys.exit(f'{prof["reference_env"]} must point to the consented reference recording (kept outside the repository).')
    if ref and ROOT in Path(ref).resolve().parents: sys.exit('The voice reference must live outside the repository, never in git.')
    global _model
    import torch, torchaudio
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    _model = _model or ChatterboxMultilingualTTS.from_pretrained(device='cuda' if torch.cuda.is_available() else 'cpu')
    seed = int(hashlib.sha1(text.encode()).hexdigest()[:8], 16)  # same text, same takes: regenerations are reproducible
    best = (-1.0, None)
    for take in range(TAKES):
        torch.manual_seed(seed + take)
        wav = _model.generate(text, language_id=prof['language'], audio_prompt_path=ref, exaggeration=var['exaggeration'], cfg_weight=var['cfg'])
        torchaudio.save(str(out), wav, _model.sr)
        score = heard(out, text)
        if score > best[0]: best = (score, wav)
        if score >= GOOD: break
    torchaudio.save(str(out), best[1], _model.sr)
    SCORES.append(round(best[0], 3))
    if best[0] < GOOD: print(f'  WARNING: best of {TAKES} takes only {best[0]:.2f} for «{text[:60]}»')


ENGINES = {'sapi': synth_sapi, 'chatterbox': synth_chatterbox}


# ------------------------------------------------------------------ processing
def master_chain(var: dict) -> str:
    """Clean voice -> processed voice. Timing-neutral, so the subtitle marks stay valid (reverb only adds a tail)."""
    c = var['compress']
    f = ['highpass=f=70', 'adeclick', 'afftdn=nr=10:nf=-50', 'agate=threshold=0.012:ratio=1.6:range=0.35:attack=8:release=180',  # breaths and room tone down, not out
         *[f'equalizer=f={hz}:t=q:w=1.1:g={g}' for hz, g in var['eq']], 'deesser=i=0.35:m=0.5',
         f'acompressor=threshold={c["threshold"]}dB:ratio={c["ratio"]}:attack=12:release=220:makeup=2']
    if var['saturation']: f.append('asoftclip=type=tanh:param=0.9')
    r = var['reverb']
    f.append(f'aecho=0.9:0.85:{r["delays"]}:{r["decays"]}')
    l = CFG['loudness']
    f.append(f'loudnorm=I={l["I"]}:TP={l["TP"]}:LRA={l["LRA"]}')
    return ','.join(f)


def shape(raw: Path, out: Path, var: dict, prof: dict):
    """One paragraph: trimmed, at the variant's pace and pitch, 48 kHz mono."""
    semis = var['pitch'] + prof.get('pitch', 0)
    k = 2 ** (semis / 12)
    trim = 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse'
    ffmpeg('-i', str(raw), '-af', f'{trim},aresample={RATE},asetrate={RATE * k:.0f},aresample={RATE},atempo={var["tempo"] / k:.4f}', '-ac', '1', str(out))


def bed(seconds: float, out: Path, scene: str):
    """Cinematic layer for the demo mixes only: in the game, ambience and music are live, on their own buses."""
    bell = 'sine=f=196:d=6,volume=0.5,afade=t=out:st=0.05:d=5.5' if 'bells' in scene else 'sine=f=73.4:d=6,volume=0.25'
    ffmpeg('-f', 'lavfi', '-i', f'anoisesrc=c=brown:a=0.35:d={seconds}:r={RATE}', '-f', 'lavfi', '-i', f'sine=f=55:d={seconds}:r={RATE}',
           '-f', 'lavfi', '-i', f'{bell},aresample={RATE},apad=whole_dur={seconds}',
           '-filter_complex', '[0]lowpass=f=260,volume=eval=frame:volume=0.6+0.3*sin(2*PI*t*0.08)[w];[1]volume=eval=frame:volume=0.1+0.04*sin(2*PI*t*0.11)[d];'
           '[2]aecho=0.8:0.9:700|1300:0.4|0.25[b];[w][d][b]amix=inputs=3:normalize=0,afade=t=in:d=2,'
           f'afade=t=out:st={max(0, seconds - 3)}:d=3', '-ac', '1', str(out))


def mixdown(voice: Path, music: Path, out: Path):
    ffmpeg('-i', str(voice), '-i', str(music), '-filter_complex',
           '[1]volume=0.55[m];[m][0]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=900[d];[0][d]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5',
           '-c:a', 'libopus', '-b:a', '96k', str(out))


# ------------------------------------------------------------------ one line
def record(line: dict, prof: dict, var: dict, work: Path) -> tuple[Path, Path, list, float]:
    """Returns clean voice, processed voice, paragraph marks and duration."""
    synth = ENGINES[prof['engine']]
    SCORES.clear()
    pause = line['direction']['pause'] / 1000 * var['pause'] / line['direction']['rate']
    lead, tail, parts, marks, t = 0.4, 1.2, [], [], 0.4
    for i, text in enumerate(line['beats']):
        raw, beat = work / f'raw{i}.wav', work / f'beat{i}.wav'
        synth(text, raw, prof, var)
        shape(raw, beat, {**var, 'tempo': var['tempo'] * line['direction']['rate']}, prof)
        d = duration(beat)
        marks.append([round(t, 3), round(t + d, 3)])
        parts.append(beat)
        t += d + pause
    total = t - pause + tail
    inputs, labels = [], []
    for i, p in enumerate(parts):
        inputs += ['-i', str(p)]
        gap = lead if i == 0 else pause
        labels.append(f'[{i}]adelay={round(gap * 1000)}:all=1[a{i}];')
    concat = ''.join(labels) + ''.join(f'[a{i}]' for i in range(len(parts))) + f'concat=n={len(parts)}:v=0:a=1,apad=whole_dur={total:.3f}'
    clean, done = work / 'clean.wav', work / 'processed.wav'
    ffmpeg(*inputs, '-filter_complex', concat, '-ar', str(RATE), '-ac', '1', str(clean))
    ffmpeg('-i', str(clean), '-af', master_chain(var), '-ar', str(RATE), '-ac', '1', str(done))
    return clean, done, marks, round(duration(done), 3)


def slug(s: str) -> str: return re.sub(r'[^a-z0-9_-]+', '-', s.lower()).strip('-')


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser()
    ap.add_argument('--script', default=str(ROOT / 'art/narration/ashes.es.script.json'))
    ap.add_argument('--profile', default='temp-pablo')
    ap.add_argument('--variant', default='C', help='variant used in the game')
    ap.add_argument('--ids', default='prologue,prologue_bells')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--demo', action='store_true', help='also write A/B/C clean and mixed versions for listening')
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()

    script = json.loads(Path(a.script).read_text(encoding='utf-8'))
    prof = CFG['profiles'][a.profile]
    lines = script['lines'] if a.all else [l for l in script['lines'] if l['id'] in a.ids.split(',')]
    if not lines: sys.exit('No line matches --ids')
    out = PUBLIC / script['book'] / script['lang']
    out.mkdir(parents=True, exist_ok=True)
    mpath = out / 'manifest.json'
    manifest = json.loads(mpath.read_text(encoding='utf-8')) if mpath.exists() else {'book': script['book'], 'lang': script['lang'], 'cues': {}}
    # a personal voice never lands in a folder that git or the web build publishes by accident
    demo = Path(os.environ.get('AOTH_PRIVATE_DIR', Path.home() / 'rpgonline-voice-private')) / 'demo' if prof['status'] == 'final' else DEMO

    for line in lines:
        var = CFG['variants'][a.variant]
        key = hashlib.sha1(json.dumps([line['hash'], line['direction'], prof, var, CFG['loudness'], CFG['encode']], sort_keys=True).encode()).hexdigest()[:12]
        old = manifest['cues'].get(line['id'])
        fresh = old and old.get('key') == key and (out / old['src']).exists()
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            if not fresh or a.force:
                clean, done, marks, dur = record(line, prof, var, work)
                version = (old or {}).get('version', 0) + 1
                name = f'{slug(line["id"])}.{a.profile}.v{version}.ogg'
                e = CFG['encode']
                ffmpeg('-i', str(done), '-c:a', e['codec'], '-b:a', e['bitrate'], '-ar', str(e['rate']), str(out / name))
                if old and old['src'] != name: (out / old['src']).unlink(missing_ok=True)
                manifest['cues'][line['id']] = {
                    'id': line['id'], 'lang': script['lang'], 'hash': line['hash'], 'profile': a.profile, 'status': prof['status'],
                    'version': version, 'src': name, 'duration': dur, 'beats': marks, 'direction': line['direction'],
                    'engine': prof['engine'] + (f':{prof["voice"]}' if 'voice' in prof else ''), 'variant': a.variant, 'key': key, **({'heard': min(SCORES)} if SCORES else {}),
                    'generatedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
                }
                mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
                print(f'recorded {line["id"]} v{version} {dur}s [{prof["status"]}]')
            else:
                print(f'cached   {line["id"]} v{old["version"]}')

            if a.demo:
                for vid, v in CFG['variants'].items():
                    d = demo / slug(line['id'])
                    d.mkdir(parents=True, exist_ok=True)
                    w = work / vid
                    w.mkdir()
                    clean, done, _, dur = record(line, prof, v, w)
                    tag = f'{vid}.{a.profile}'
                    ffmpeg('-i', str(clean), '-af', f'loudnorm=I={CFG["loudness"]["I"]}', '-c:a', 'flac', str(d / f'{tag}.clean.flac'))
                    shutil.copy(done, d / f'{tag}.processed.wav')
                    bed(dur, w / 'bed.wav', line['id'])
                    shutil.copy(w / 'bed.wav', d / f'{tag}.bed.wav')
                    mixdown(done, w / 'bed.wav', d / f'{tag}.mixed.ogg')
                    print(f'demo     {line["id"]} {vid} ({v["name"]}) heard {min(SCORES) if SCORES else "-"} -> {d}')

    mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
