"""Records what the figures say in play: apps/web/public/assets/voice/lines.json -> es/<who>-<situation>-<n>.ogg + es/manifest.json

    C:/Users/Admin/.venvs/aoth-tts/Scripts/python.exe art/scripts/bark_build.py [--who kael,sylra]

All local. Silvia speaks with the cloned voice of whoever lent it (reference outside the repository, recordings out of git); the rest with the
voice built into Chatterbox, moved in pitch and pace for each figure (docs/NARRACION.md §6). A line already recorded with the same text and voice is skipped.
"""
import argparse, json, sys, tempfile
from pathlib import Path
import narration_build as nb

OUT = nb.ROOT / 'apps/web/public/assets/voice'
# who: semitones, pace, expressiveness, echo of a tomb
VOICES = {
    'silvia': (0, 1, .55, 0),  # her own voice: never moved in pitch
    'kael': (-2.5, 1, .6, 0), 'sylra': (3.5, 1.06, .5, 0), 'eldric': (-1, .92, .55, 0), 'maelis': (3, .96, .5, 0),
    'hollow_guard': (-5, .85, .4, 1), 'grave_archer': (-3.5, .85, .4, 1), 'ashen_cultist': (-1, 1.05, .9, 0), 'crypt_brute': (-7, .85, .8, 0),
    'goblin_archer': (6, 1.15, .95, 0), 'chain_jailer': (-5, .92, .6, 0), 'drowned': (-4, .82, .4, 1),
    'varkhul': (-6, .88, .7, 1), 'brannoc': (-5, .95, .8, 0), 'seradyn': (3, .88, .5, 1), 'morvane': (2, .92, .7, 1), 'ilvar': (-3.5, .92, .6, 1),
    'hollow_maw': (-9, .8, .5, 1), 'townsfolk': (1, 1.06, .9, 0), 'ennis': (2.5, .96, .6, 0), 'votary': (0, 1, .8, 0), 'tavia': (2, 1.05, .7, 0),
}
PROFILES = nb.CFG['profiles']


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(); ap.add_argument('--who', default=','.join(VOICES)); who = ap.parse_args().who.split(',')
    lines = json.loads((OUT / 'lines.json').read_text('utf-8'))
    path = OUT / 'es/manifest.json'; path.parent.mkdir(exist_ok=True)
    done = json.loads(path.read_text('utf-8')) if path.exists() else {}
    import whisper; nb._asr = whisper.load_model('small', device='cpu')  # an 8 GB card does not hold both models
    for w in who:
        semis, pace, feel, tomb = VOICES[w]
        prof = PROFILES.get(w, PROFILES['cbx-default'])
        for situation, options in lines[w].items():
            for i, (text, _) in enumerate(options):
                key, voice = f'{w}-{situation}-{i}', f'{semis}/{pace}/{feel}/{tomb}'
                out = path.parent / f'{key}.ogg'
                if done.get(key, {}).get('text') == text and done[key]['voice'] == voice and out.exists(): continue
                with tempfile.TemporaryDirectory() as tmp:
                    raw, cut = Path(tmp) / 'raw.wav', Path(tmp) / 'cut.wav'
                    nb.SCORES.clear()
                    nb.synth_chatterbox(text, raw, prof, {'exaggeration': feel, 'cfg': .4})
                    nb.shape(raw, cut, {'pitch': semis, 'tempo': pace}, prof)
                    echo = 'aecho=0.9:0.8:60|110:0.3|0.2,' if tomb else ''
                    nb.ffmpeg('-i', str(cut), '-af', f'highpass=f=60,{echo}loudnorm=I=-18:TP=-2', '-c:a', 'libopus', '-b:a', '48k', '-ar', '48000', str(out))
                done[key] = {'text': text, 'voice': voice, 'heard': nb.SCORES[0], 'seconds': round(nb.duration(out), 2)}
                path.write_text(json.dumps(dict(sorted(done.items())), ensure_ascii=False, indent=1) + '\n', 'utf-8', newline='\n')
                print(key, done[key]['heard'], done[key]['seconds'], flush=True)


if __name__ == '__main__': main()
