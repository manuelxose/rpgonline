"""Validate the project's self-contained character GLBs, textures and illustrations."""
import argparse
import hashlib
import json
import re
import struct
import subprocess
import tempfile
from pathlib import Path
from xml.etree import ElementTree

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / 'apps/web/public'
MANIFEST = ROOT / 'art/manifests/assets.json'
CAMPAIGN = {f['runtime']: f for a in json.loads((ROOT / 'art/manifests/campaign.json').read_text('utf-8'))['assets']
            for f in (a, *a.get('variants', []))}
HEROES = {'kael', 'sylra', 'eldric', 'maelis', 'silvia'}
BOSSES = {'varkhul', 'brannoc', 'seradyn'}
ENEMIES = {'hollow_guard', 'grave_archer', 'ashen_cultist', 'crypt_brute', 'goblin_archer', 'barghest'}
CLIPS = set(('idle walk run melee critical heavy ranged cast heal block hit stagger knockback dodge '
             'interact lever door chest potion select roar phase entrance victory death revive').split())


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def validate_glb(raw, normal_atol=.005):
    magic, version, size, length, kind = struct.unpack_from('<4sIII4s', raw)
    require((magic, version, size, kind) == (b'glTF', 2, len(raw), b'JSON'), 'Invalid GLB header')
    doc = json.loads(raw[20:20+length])
    size, kind = struct.unpack_from('<I4s', raw, 20+length)
    binary = memoryview(raw)[28+length:]
    require(kind == b'BIN\0' and size == len(binary) and doc['buffers'] == [{'byteLength': size}],
            'Expected one embedded buffer')

    def read(index):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        cols = {'VEC3': 3, 'SCALAR': 1, 'VEC4': 4, 'MAT4': 16}[a['type']]
        dtype = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']])
        start = a.get('byteOffset', 0)
        count = a['count'] * cols
        require(count > 0 and start >= 0 and view['buffer'] == 0 and
                start + count*dtype.itemsize <= view['byteLength'] and
                view.get('byteStride', cols*dtype.itemsize) == cols*dtype.itemsize, 'Expected packed data')
        data = np.frombuffer(binary, dtype, count, view.get('byteOffset', 0) + start).reshape(-1, cols)
        require(np.isfinite(data).all(), 'Non-finite data')
        return data / np.iinfo(dtype).max if a.get('normalized') else data

    nodes = doc['nodes']
    skin, = doc['skins']
    joints = skin['joints']
    require(len(joints) == len(set(joints)) and all(0 <= j < len(nodes) for j in joints) and
            {nodes[j]['name'] for j in joints} >= {'Head', 'Chest', 'Pelvis', 'WeaponR', 'WeaponL'} and
            any(n.get('skin') == 0 and n.get('mesh') == 0 for n in nodes), 'Invalid skeleton')
    require(read(skin['inverseBindMatrices']).shape == (len(joints), 16), 'Invalid bind pose')
    visited = set()
    queue = [skin['skeleton']]
    while queue:
        node = queue.pop()
        require(node in joints and node not in visited, 'Invalid bone tree')
        visited.add(node)
        queue.extend(nodes[node].get('children', []))
    require(len(visited) == len(joints), 'Unreachable joints')
    mesh, = doc['meshes']
    triangles = 0
    inverted = 0
    points = []
    for part in mesh['primitives']:
        require(part.get('mode', 4) == 4 and 0 <= part['material'] < len(doc['materials'])
                and doc['materials'][part['material']].get('pbrMetallicRoughness'), 'Missing PBR material')
        attrs = part['attributes']
        pos, normals, bones, weights, colors = [read(attrs[k]) for k in
            ('POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0', 'COLOR_0')]
        require(normals.shape == pos.shape == (len(pos), 3) and np.allclose(
            np.linalg.norm(normals, axis=1), 1, atol=normal_atol), 'Invalid vertex normals')
        require(weights.shape == bones.shape == colors.shape == (len(pos), 4) and
                bones.max() < len(joints) and np.allclose(weights.sum(1), 1, atol=.005), 'Invalid skinning')
        faces = read(part['indices']).reshape(-1, 3)
        require(faces.max() < len(pos), 'Index out of bounds')
        a, b, c = pos[faces].transpose(1, 0, 2)
        cross = np.cross(b-a, c-a)
        require((np.linalg.norm(cross, axis=1) > 1e-12).all(), 'Degenerate triangle')
        inverted += int((np.sum(cross * normals[faces].mean(1), axis=1) < 0).sum())
        triangles += len(faces)
        points.append(pos)
    require(triangles and inverted / triangles < .02, 'Normals disagree with face winding')
    pos = np.concatenate(points)  # primitives may share one vertex buffer or each carry their own
    require(-.01 < pos[:, 1].min() < .05 and 1 < pos[:, 1].max() < 3.2, 'Invalid height or base')
    clips = {}
    for anim in doc['animations']:
        name = anim['name']
        require(name not in clips and anim['channels'], 'Duplicate or empty clip')
        duration = 0
        for channel in anim['channels']:
            target = channel['target']
            require(target['node'] in joints, 'Animation without bone')
            sampler = anim['samplers'][channel['sampler']]
            times, values = read(sampler['input']).ravel(), read(sampler['output'])
            width = {'translation': 3, 'scale': 3, 'rotation': 4}[target['path']]
            require(times[0] >= 0 and (np.diff(times) > 0).all() and values.shape == (len(times), width),
                    'Invalid animation samples')
            if width == 4:
                require(np.allclose(np.linalg.norm(values, axis=1), 1, atol=.005), 'Invalid quaternion')
            duration = max(duration, float(times[-1]))
        require(duration > 0, 'Empty animation')
        clips[name] = round(duration, 3)
    require(CLIPS <= clips.keys(), f'Missing clips: {CLIPS - clips.keys()}')
    return dict(dimensions=np.ptp(pos.astype(float), axis=0).round(5).tolist(), triangles=triangles,
                joints=len(joints), clips=clips, opposedNormals=inverted)


def decoded(raw):
    """Character GLBs ship with EXT_meshopt_compression; the checks run on the float copy the decoder gives back."""
    require(b'EXT_meshopt_compression' in raw[:28 + struct.unpack_from('<I', raw, 12)[0]], 'Run tools/compress-character.mjs')
    with tempfile.TemporaryDirectory() as tmp:
        src, out = Path(tmp, 'in.glb'), Path(tmp, 'out.glb')
        src.write_bytes(raw)
        subprocess.run(['node', 'tools/compress-character.mjs', '--decode', str(src), str(out)], cwd=ROOT, check=True,
                       capture_output=True)
        return out.read_bytes()


def validate_environment_glb(raw, islet=False, most=64):
    """Browser-optimised set piece (dungeon_section.py + optimize-glb.mjs): LOD0/LOD1, PBR, compressed, embedded."""
    magic, version, size, length, kind = struct.unpack_from('<4sIII4s', raw)
    require((magic, version, size, kind) == (b'glTF', 2, len(raw), b'JSON'), 'Invalid GLB header')
    doc = json.loads(raw[20:20+length])
    allowed = {'EXT_meshopt_compression', 'KHR_mesh_quantization', 'KHR_texture_basisu', 'EXT_texture_webp'}
    require(set(doc.get('extensionsRequired', [])) <= allowed, 'Unsupported required extension')
    require('EXT_meshopt_compression' in doc.get('extensionsUsed', []), 'Run tools/optimize-glb.mjs')
    nodes = doc['nodes']
    def tris(i):
        n = nodes[i]
        own = sum(doc['accessors'][p['indices']]['count'] // 3 for p in doc['meshes'][n['mesh']]['primitives']) if 'mesh' in n else 0
        return own + sum(tris(c) for c in n.get('children', []))
    lods = {n['name']: tris(i) for i, n in enumerate(nodes) if n.get('name') in ('LOD0', 'LOD1')}
    if islet:
        require(not doc.get('images') and all('COLOR_0' in p['attributes'] for m in doc['meshes'] for p in m['primitives']), 'Expected vertex-coloured islet prop')
        lods = {'LOD0': sum(tris(i) for i in doc['scenes'][doc.get('scene', 0)]['nodes'])}
        require(0 < lods['LOD0'] <= 100000, 'Islet prop outside triangle budget')
    elif not lods:  # instanced kit block (stone_kit.py): a box with its detail baked in, drawn once per cell
        lods = {'LOD0': sum(tris(i) for i, n in enumerate(nodes) if 'mesh' in n)}
        require(0 < lods['LOD0'] <= most, 'A block without LODs must stay under its triangle budget')
    else:
        require(len(lods) == 2 and 0 < lods['LOD1'] < lods['LOD0'], 'Expected LOD0 > LOD1 nodes')
    require(all(m.get('pbrMetallicRoughness') for m in doc['materials']), 'Missing PBR material')
    require(all('bufferView' in im for im in doc.get('images', [])), 'Textures must be embedded')
    sizes = []
    for im in doc.get('images', []):
        view = doc['bufferViews'][im['bufferView']]
        head = raw[28+length+view.get('byteOffset', 0):][:48]
        if im['mimeType'] == 'image/ktx2':
            require(head[:12] == b'\xabKTX 20\xbb\r\n\x1a\n', 'Invalid KTX2')
            sizes.append(struct.unpack_from('<II', head, 20))
    return dict(triangles=lods['LOD0'], textureResolution=list(max(sizes)) if sizes else None,
                lodTriangles=lods, textures=len(doc.get('images', [])))


def inspect(path):
    relative = path.relative_to(PUBLIC)
    raw = path.read_bytes()
    source = path.relative_to(ROOT).as_posix()
    method = 'SVG'
    fields = dict(dimensions=None, triangles=None, textureResolution=None, clips={})
    category = 'icon'
    license = 'Propia del proyecto. Sin licencia pública declarada.'
    if 'narration' in relative.parts:
        # narration recordings and their manifest (docs/NARRACION.md): every file listed, every listed file present
        cues = json.loads((path.parent / 'manifest.json').read_text('utf-8'))['cues'].values()
        if path.name == 'manifest.json':
            for c in cues:
                # the owner's cloned voice is generated locally and never committed (docs/NARRACION.md); the game falls back to text
                require((path.parent / c['src']).is_file() or c.get('profile') == 'owner', 'Missing recording ' + c['src'])
                require(c['status'] in ('temporary', 'final') and len(c['beats']) > 0, 'Invalid cue ' + c['id'])
        else:
            require(path.suffix == '.ogg' and raw[:4] == b'OggS', 'Invalid recording')
            cue = next((c for c in cues if c['src'] == path.name), None)
            require(cue, 'Recording not in manifest.json')
            if cue['status'] == 'temporary':
                license = 'TEMPORAL: voz genérica de Windows sintetizada en local; se sustituye por la del narrador.'
        category = 'narration'
        source = 'art/narration/profiles.json'
        method = 'art/scripts/narration_build.py / FFmpeg'
    elif path.suffix == '.glb' and 'environment' in relative.parts:
        grotto = path.stem in ('cave_wall', 'cave_stalagmites', 'cave_arch')
        islet = grotto or path.stem in ('islet_bridge', 'islet_camp', 'islet_ruin', 'islet_wreck')
        fields.update(validate_environment_glb(raw, islet))
        source = 'art/scripts/stone_kit.py' if path.stem in ('crypt_wall', 'forge_wall') else 'art/scripts/dungeon_section.py'
        method = 'Blender / Cycles bake / glTF 2.0 / gltf-transform (KTX2 + meshopt)'
        if islet:
            source = 'art/scripts/raven_grotto.py' if grotto else 'art/scripts/raven_islet_props.py'
            method = 'Blender / vertex colours / glTF 2.0 / meshopt'
        if path.stem == 'underground_contour':
            source = 'art/scripts/underground_contour.py'
            method = 'Blender / procedural slate + ambientCG CC0 / glTF 2.0 / KTX2 + meshopt'
        category = 'environment'
    elif 'dice' in relative.parts and 'models' in relative.parts:
        # the research dice (docs/dados): every die of the manifest present, every face named once
        listed = json.loads((path.parent / 'manifest.json').read_text('utf-8'))['dice']
        if path.name == 'manifest.json':
            require(all((path.parent / d['glb']).is_file() for d in listed.values()), 'Missing die')
            require(len({f['id'] for d in listed.values() for f in d['faces']}) == 6 * len(listed), 'Repeated face')
        else:
            require(path.stem in listed, 'Die not in manifest.json')
            fields.update(validate_environment_glb(raw, most=1000))
        source = 'art/scripts/dice.py'
        method = 'Blender / NumPy / glTF 2.0 / gltf-transform (KTX2 + meshopt)'
        category = 'dice'
    elif path.suffix in ('.js', '.wasm') and 'basis' in relative.parts:
        category = 'library'
        source = 'tools/optimize-glb.mjs'
        method = 'Copia de three/examples/jsm/libs/basis'
        license = 'Apache-2.0 (Basis Universal, Binomial)'
        require(raw[:4] == b'\0asm' if path.suffix == '.wasm' else b'BASIS' in raw, 'Invalid Basis transcoder')
    elif path.suffix == '.glb':
        require(path.stem in HEROES | BOSSES | ENEMIES, 'Undocumented model')
        fields.update(validate_glb(decoded(raw), normal_atol=1/127))  # meshopt stores normals as 8-bit octahedral
        source = 'art/scripts/characters.py'
        method = 'Blender / Python / glTF 2.0 / meshopt (tools/compress-character.mjs)'
        category = 'hero' if path.stem in HEROES else 'boss' if path.stem in BOSSES else 'enemy'
    elif path.suffix == '.webp':
        with Image.open(path) as image:
            image.load()
            require(image.format == 'WEBP' and max(image.size) <= 4096 and not image.is_animated, 'Invalid WebP')
            fields.update(dimensions=image.size, textureResolution=image.size)
            if 'textures' in relative.parts:
                category = path.parent.name
                source = 'art/scripts/environment.py'
                method = 'Python / Pillow / NumPy'
                if category == 'floors' and path.stem.split('-')[0] in ('limestone', 'basalt'):  # stone kits
                    source, method = 'art/scripts/stone_kit.py', 'Blender / relieve en malla desplazada / horneado Cycles'
                require(image.size == ((1024, 1024) if category == 'floors' else (256, 320)), 'Incorrect atlas size')
                if path.stem.endswith('-normal'):
                    require(np.asarray(image.convert('RGB'))[:,:,2].mean() > 128, 'Inverted Z normals')
            elif 'underground' in relative.parts:
                require(image.width == image.height and image.width >= 1024, 'Expected a square dome painting')
                category = 'environment'
                source = f'art/underground/source/{path.stem}.png'
                method = 'OpenAI Imagegen / art/underground/manifest.json / FFmpeg'
                license = 'OpenAI output terms'
            elif 'illustrations' in relative.parts:
                require(image.size == (256, 256), 'Incorrect icon size')
                category = 'illustration'
                method = 'art/scripts/illustrations.mjs / FFmpeg'
                sheet = 'relics' if path.stem in BOSSES | ENEMIES | {
                    'defeat','healing_potion','antidote','iron_sword','reinforced_shield',
                    'enchanted_bow','arcane_ring','sacred_amulet','backpack'} else 'abilities'
                source = 'art/scripts/illustration-source/' + sheet + '.png'
            elif 'outdoor' in relative.parts:
                category = 'environment'
                source = f'art/outdoor/source/{path.stem}.png'
                method = 'OpenAI / WebP'
            elif 'campaign' in relative.parts:
                known = CAMPAIGN.get(relative.as_posix())
                require(known and known['bytes'] == len(raw) and tuple(known['dimensions']) == image.size,
                        'Not as in art/manifests/campaign.json: run campaign_assets.py')
                category = 'campaign'
                source = 'art/campaign/prompts.json'  # the PNG masters are too big for the repository
                method = 'OpenAI / art/scripts/campaign_assets.py'
            elif path.stem.startswith('citadel-'):
                category = 'menu'
                source = 'art/scripts/citadel_motion.py'
                method = 'Python / Pillow / NumPy'
            else:
                category = 'legacy'
                method = 'OpenAI / WebP / Hito 03'
    elif path.suffix == '.webm' and 'intros' in relative.parts:
        # mission cinematics (ui/mission-intro.ts): WebM (EBML) and small enough to start while the board loads
        require(raw[:4] == b'\x1a\x45\xdf\xa3' and len(raw) <= 4 * 1024 * 1024, 'Invalid or oversized mission intro')
        category = 'cinematic'
        source = 'art/scripts/intro-capture.mjs' if path.stem == 'saradyn_isle' else 'art/scripts/mission_intro.py'
        method = 'three.js / FFmpeg VP9' if path.stem == 'saradyn_isle' else 'art/scripts/board-to-glb.mjs / Blender EEVEE / FFmpeg VP9'
    elif path.suffix == '.svg':
        svg = ElementTree.fromstring(raw)
        fields['dimensions'] = list(map(float, svg.attrib['viewBox'].split()))[2:]
    elif path.suffix in ('.ogg', '.json'):
        category = 'audio'
        source = 'art/scripts/' + ('narration_build.py' if 'narration' in relative.parts else 'theme_music.py')
        method = 'Python / FFmpeg'
        if path.suffix == '.ogg': require(raw[:4] == b'OggS', 'Invalid Ogg')
        else: json.loads(raw)
    else:
        raise ValueError('Unknown format')
    require((ROOT / source).is_file(), 'Missing source ' + source)
    return dict(id=(relative if category == 'library' else relative.with_suffix('')).as_posix(), category=category, version={'legacy': 'M03', 'campaign': 'M03-C', 'narration': 'M03-N', 'environment': 'M03-C2', 'library': 'M03-C2'}.get(category, 'M03-B'),
                source=source, runtime=relative.as_posix(), method=method, provenance='Ashes of the Hollow',
                license=license, bytes=len(raw),
                sha256=hashlib.sha256(raw).hexdigest(), **fields)


def manifest():
    assets = []
    hashes = {}
    ids = set()
    # the owner's voice takes exist only on the machines that generated them (git-ignored): the inventory leaves them out
    for path in sorted(p for p in PUBLIC.rglob('*') if p.is_file() and not re.search(r'\.owner\.v\d+\.ogg$', p.name)):
        try:
            asset = inspect(path)
            require(asset['id'] not in ids, 'Duplicate ID')
            digest = asset['sha256']
            require(digest not in hashes, 'Duplicate of ' + hashes.get(digest, ''))
            hashes[digest] = asset['runtime']
            ids.add(asset['id'])
            assets.append(asset)
        except Exception as error:
            raise ValueError(f'{path}: {error}') from error
    required = {'assets/models/characters/' + k for k in HEROES | BOSSES | ENEMIES}
    required.update(f'art/hero-{i}' for i in range(4))
    required.update(f'art/chapter-{i}' for i in range(3))
    required.update(['art/citadel', 'art/limestone', 'favicon', 'art/emboss'])
    require(sum(a['category'] == 'illustration' for a in assets) >= 36, 'Missing illustrations')
    for folder in ('floors', 'walls'):
        for family in ['limestone', 'basalt', 'marble'] + (['moss'] if folder == 'floors' else []):
            for field in ['color', 'normal'] + (['roughness'] if folder == 'floors' else []):
                required.add(f'assets/textures/{folder}/{family}-{field}')
    required.update({'assets/models/environment/ossuary_wall', 'assets/models/environment/crypt_wall', 'assets/models/environment/forge_wall'})
    required.add('assets/models/environment/underground_contour')
    required.update('assets/underground/' + k for k in ('crypt', 'mine', 'forge', 'sanctum'))
    require(required <= ids, f'Missing assets: {sorted(required-ids)}')
    return dict(version='M03-B', totalBytes=sum(a['bytes'] for a in assets), assets=assets)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Verify without writing')
    args = parser.parse_args()
    result = manifest()
    output = json.dumps(result, indent=2, ensure_ascii=False) + '\n'
    if args.check:
        require(MANIFEST.exists() and MANIFEST.read_text('utf-8') == output, 'Manifest is missing or outdated')
    else:
        MANIFEST.parent.mkdir(parents=True, exist_ok=True)
        MANIFEST.write_text(output, encoding='utf-8', newline='\n')
    print(len(result['assets']), 'assets,', result['totalBytes'], 'bytes')
