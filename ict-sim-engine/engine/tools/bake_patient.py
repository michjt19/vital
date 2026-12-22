"""bake_patient.py — build the textured sick-call patient from MakeHuman CC0 assets.

Usage: python bake_patient.py <mpfb2 data dir> <makehuman_system_assets dir>
Output: src/assets/patient.json, a file the app fetches from its own site. It only changes what the patient looks like:
hit testing, poses and landmarks still come from src/assets/human.js, and both use the same body shape and skeleton.
Needs numpy; textures are resized with the Chromium that Playwright (the test runner) already installs.
"""
import base64, gzip, io, json, pathlib, sys
import numpy as np
from playwright.sync_api import sync_playwright

D, A = map(pathlib.Path, sys.argv[1:3])
ROOT = pathlib.Path(__file__).resolve().parent.parent
human = (ROOT / 'src/assets/human.js').read_text(encoding='utf-8')
META = json.loads(human.split('export const HUMAN_META = ', 1)[1].split(';\n', 1)[0])
ORDER = [b['name'] for b in META['bones']]
BI = {n: i for i, n in enumerate(ORDER)}


def read_obj(path):
    V, VT, faces, g = [], [], [], None
    for ln in open(path, encoding='utf-8'):
        t = ln.split()
        if not t: continue
        if t[0] == 'v': V.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt': VT.append([float(x) for x in t[1:3]])
        elif t[0] == 'g': g = t[1]
        elif t[0] == 'f':
            c = [p.split('/') for p in t[1:]]
            faces.append((g, [(int(p[0]) - 1, int(p[1]) - 1) for p in c]))
    return np.array(V), np.array(VT), faces


# ---------------- body shape: the same targets as bake_human.py ----------------
V, VT, FACES = read_obj(D / '3dobjs/base.obj')
def target(path, w):
    for ln in gzip.open(D / f'targets/macrodetails/{path}.target.gz', 'rt').read().splitlines():
        if ln and ln[0] != '#':
            p = ln.split(); V[int(p[0])] += w * np.array([float(x) for x in p[1:4]])
for race in ('african', 'asian', 'caucasian'): target(f'{race}-male-young', 1 / 3)
target('universal-male-young-maxmuscle-averageweight', 0.42)
target('universal-male-young-averagemuscle-minweight', 0.25)
target('height/male-young-averagemuscle-averageweight-maxheight', 0.18)
target('proportions/male-young-averagemuscle-averageweight-idealproportions', 0.6)

# ---------------- skin weights for every base vertex ----------------
W = json.load(open(D / 'rigs/standard/weights.game_engine.json', encoding='utf-8'))['weights']
weights = [dict() for _ in range(len(V))]
for bone, pairs in W.items():
    if bone in BI:
        for vi, w in pairs:
            if w > 0: weights[vi][BI[bone]] = weights[vi].get(BI[bone], 0) + w
BODY = sorted({v for g, f in FACES if g == 'body' for v, _ in f})
for i in BODY:
    if not weights[i]: weights[i] = {BI['spine_02']: 1.0}


def top4(d):
    top = sorted(d.items(), key=lambda kv: -kv[1])[:4]
    s = sum(w for _, w in top)
    si, sw = [0] * 4, [0] * 4
    for k, (b, w) in enumerate(top): si[k], sw[k] = b, int(round(255 * w / s))
    sw[0] += 255 - sum(sw)
    return si, sw


def nearest_body(p):
    return BODY[int(np.argmin(((V[BODY] - p) ** 2).sum(1)))]


def proxy(folder, name):
    """A MakeHuman proxy (.mhclo): every vertex is tied to base-mesh vertices, so it follows the body shape."""
    lines = (A / folder / f'{name}.mhclo').read_text(encoding='utf-8', errors='replace').splitlines()
    scale, refs, hide, mode = [1.0, 1.0, 1.0], [], set(), None
    for ln in lines:
        t = ln.split()
        if not t or t[0].startswith('#'): continue
        if t[0] in ('x_scale', 'y_scale', 'z_scale'):
            ax = 'xyz'.index(t[0][0]); scale[ax] = abs(V[int(t[1])][ax] - V[int(t[2])][ax]) / float(t[3])
        elif t[0] == 'verts': mode = 'verts'
        elif t[0] == 'delete_verts': mode = 'delete'
        elif mode == 'verts':
            if len(t) == 1: refs.append(([int(t[0])], [1.0], [0, 0, 0]))
            else: refs.append(([int(x) for x in t[:3]], [float(x) for x in t[3:6]], [float(x) for x in t[6:9]]))
        elif mode == 'delete':
            i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-': hide.update(range(int(t[i]), int(t[i + 2]) + 1)); i += 3
                else: hide.add(int(t[i])); i += 1
    _, vt, faces = read_obj(A / folder / f'{name}.obj')
    pos, wts = [], []
    for ids, ws, off in refs:
        p = sum(w * V[i] for i, w in zip(ids, ws)) + np.array(off) * scale
        pos.append(p)
        mix = {}
        for i, w in zip(ids, ws):
            for b, bw in weights[i].items(): mix[b] = mix.get(b, 0) + bw * max(w, 0)
        wts.append(mix if sum(mix.values()) > 1e-6 else weights[nearest_body(p)])
    return np.array(pos), wts, vt, [f for _, f in faces], hide


def b64(a, t): return base64.b64encode(np.ascontiguousarray(a, t).tobytes()).decode()


def part(pos, wts, vt, faces, cut=None, keep=lambda ids: True):
    """Split vertices on UV seams and triangulate. `cut` is a per-vertex value; the shader discards where it is > 0."""
    out, order, idx = {}, [], []
    for f in faces:
        for k in range(1, len(f) - 1):
            tri = (f[0], f[k], f[k + 1])
            if not keep([v for v, _ in tri]): continue
            for corner in tri:
                if corner not in out: out[corner] = len(order); order.append(corner)
                idx.append(out[corner])
    sk = [top4(wts[v]) for v, _ in order]
    uv = np.array([vt[t] for _, t in order])
    data = {'pos': b64(pos[[v for v, _ in order]] * 0.1, np.float32), 'uv': b64(uv, np.float32), 'idx': b64(idx, np.uint16),
            'si': b64([s for s, _ in sk], np.uint8), 'sw': b64([w for _, w in sk], np.uint8), 'verts': len(order), 'tris': len(idx) // 3}
    if cut is not None: data['cut'] = b64([cut[v] for v, _ in order], np.float32)
    return data


# ---------------- clothes: a T-shirt and jeans, the jeans cut down to shorts ----------------
suit_pos, suit_w, suit_vt, suit_faces, hidden = proxy('clothes/male_casualsuit06', 'male_casualsuit06')
root = list(range(len(suit_pos)))
def find(i):
    while root[i] != i: root[i] = root[root[i]]; i = root[i]
    return i
for f in suit_faces:
    for v, _ in f[1:]: root[find(v)] = find(f[0][0])
low = {}
for i, p in enumerate(suit_pos): low[find(i)] = min(low.get(find(i), 1e9), p[1])
ground = V[BODY][:, 1].min()
is_trousers = [low[find(i)] < ground * 0.5 for i in range(len(suit_pos))]

bones = {b['name']: (np.array(b['head']), np.array(b['tail'])) for b in META['bones']}
def along(name, p):
    h, t = bones[name]; d = t - h
    return float((p * 0.1 - h) @ d / (d @ d))
def dom(w): return ORDER[max(w, key=w.get)]
HEM = 0.62  # fraction of the thigh the shorts cover
SLEEVE = 0.38  # fraction of the upper arm the sleeve covers: short enough that the BP cuff sits on skin
cut = [-1.0] * len(suit_pos)
for i, p in enumerate(suit_pos):
    name = dom(suit_w[i]); side = name[-1]
    if not is_trousers[i]:
        if name.startswith(('upperarm', 'lowerarm')): cut[i] = along(f'upperarm_{side}', p) - SLEEVE
        continue
    if name.startswith('thigh'): cut[i] = along(name, p) - HEM
    elif name.startswith(('calf', 'foot', 'ball')): cut[i] = 1.0
shorts_keep = lambda ids: is_trousers[ids[0]] and min(cut[i] for i in ids) <= 0
shirt_keep = lambda ids: not is_trousers[ids[0]] and min(cut[i] for i in ids) <= 0

# ---------------- body: skin, minus what the clothes cover ----------------
def covered(v):
    if v not in hidden: return False
    name = dom(weights[v])
    if name.startswith(('calf', 'foot', 'ball', 'hand', 'lowerarm', 'head', 'neck', 'clavicle', 'index', 'middle', 'ring', 'pinky', 'thumb')): return False
    if name.startswith('thigh'): return along(name, V[v]) < HEM - 0.12
    if name.startswith('upperarm'): return along(name, V[v]) < SLEEVE - 0.15
    return True
body_faces = [f for g, f in FACES if g == 'body']
body = part(V, weights, VT, body_faces, keep=lambda ids: not all(covered(i) for i in ids))

parts = {'body': body,
         'shirt': part(suit_pos, suit_w, suit_vt, suit_faces, cut=cut, keep=shirt_keep),
         'shorts': part(suit_pos, suit_w, suit_vt, suit_faces, cut=cut, keep=shorts_keep)}
for key, folder, name in (('eyes', 'eyes/low-poly', 'low-poly'), ('hair', 'hair/short01', 'short01'),
                          ('brows', 'eyebrows/eyebrow001', 'eyebrow001'), ('lashes', 'eyelashes/eyelashes01', 'eyelashes01')):
    pos, wts, vt, faces, _ = proxy(folder, name)
    if key == 'eyes': wts = [{BI['head']: 1.0}] * len(pos)
    parts[key] = part(pos, wts, vt, faces)

# ---------------- textures, resized in the browser ----------------
TEX = {'body': ('skins/young_caucasian_male/young_lightskinned_male_diffuse.png', 2048, False),
       'eyes': ('eyes/materials/brown_eye.png', 256, False),
       'hair': ('hair/short01/short01_diffuse.png', 512, True),
       'brows': ('eyebrows/eyebrow001/eyebrow001.png', 512, True),
       'lashes': ('eyelashes/eyelashes01/eyelashes01.png', 512, True)}
JS = '''async ([src, size, alpha]) => { const i = new Image(); i.src = src; await i.decode();
  const k = Math.min(1, size / Math.max(i.width, i.height)), c = document.createElement('canvas');
  c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  return alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86); }'''
textures = {}
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    for key, (path, size, alpha) in TEX.items():
        textures[key] = pg.evaluate(JS, ['data:image/png;base64,' + base64.b64encode((A / path).read_bytes()).decode(), size, alpha])
    b.close()

out = ROOT / 'src/assets/patient.json'
out.write_text(json.dumps({'license': 'CC0 1.0 — MakeHuman system assets and MPFB2 base mesh', 'bones': ORDER, 'parts': parts, 'textures': textures},
                          separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
print({k: (v['verts'], v['tris']) for k, v in parts.items()})
print({k: round(len(v) / 1e6, 2) for k, v in textures.items()}, 'total MB', round(out.stat().st_size / 1e6, 2))
