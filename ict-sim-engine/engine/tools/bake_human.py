"""bake_human.py — build the engine's casualty asset from MakeHuman CC0 data (MPFB2 repository).

Usage: python bake_human.py <mpfb2 data dir> [--sex male|female] [--out file]
Output, deterministic: male = src/assets/human.js (inline base64 buffers + JSON metadata, part of the page); female =
src/assets/human-f.json (the same data, fetched from our own site by a task that needs her; engine/bodies.js).
Coordinates: MakeHuman rest space in meters (y up, +z anterior, patient's right = -x).
Pipeline: base mesh -> macro targets (young adult, athletic; bodyshape.py) -> joints (CUBE strategy) ->
game_engine skin weights (top 4) -> garment/eye/hair masks -> landmark vertices -> poses (bone local quats).
"""
import argparse, json, base64, math, pathlib
import numpy as np
from scipy.optimize import minimize
from bodyshape import apply_shape

ap = argparse.ArgumentParser(); ap.add_argument('data'); ap.add_argument('--sex', choices=['male', 'female'], default='male'); ap.add_argument('--out')
ARGS = ap.parse_args()
D = ARGS.data
OUT = pathlib.Path(ARGS.out or pathlib.Path(__file__).resolve().parent.parent / 'src/assets' / ('human.js' if ARGS.sex == 'male' else 'human-f.json'))

# ---------------- mesh ----------------
V, faces, g = [], [], None
for line in open(f'{D}/3dobjs/base.obj', encoding='utf-8'):
    if line.startswith('v '): V.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('g '): g = line.split()[1]
    elif line.startswith('f '): faces.append((g, [int(t.split('/')[0]) - 1 for t in line.split()[1:]]))
V = np.array(V)

apply_shape(V, D, ARGS.sex)
V *= 0.1  # decimeters -> meters

# ---------------- skeleton ----------------
rig = json.load(open(f'{D}/rigs/standard/rig.game_engine.json', encoding='utf-8'))
group_verts = {}
for gname, idx in faces:
    group_verts.setdefault(gname, set()).update(idx)
def joint_pos(spec):
    if spec['strategy'] == 'CUBE': return V[sorted(group_verts[spec['cube_name']])].mean(0)
    return V[spec['vertex_indices']].mean(0)
order, seen = [], set()
def visit(b):
    if b in seen: return
    if rig[b]['parent']: visit(rig[b]['parent'])
    seen.add(b); order.append(b)
for b in rig: visit(b)
bidx = {b: i for i, b in enumerate(order)}
head = {b: joint_pos(rig[b]['head']) for b in order}
tail = {b: joint_pos(rig[b]['tail']) for b in order}
parent = {b: rig[b]['parent'] for b in order}

# ---------------- keep body + eyes ----------------
keep_groups = {'body', 'helper-l-eye', 'helper-r-eye'}
kept_faces = [(gn, f) for gn, f in faces if gn in keep_groups]
used = sorted({i for _, f in kept_faces for i in f})
remap = {o: n for n, o in enumerate(used)}
P = V[used].copy()
tris = []
eye_verts = set()
for gn, f in kept_faces:
    f = [remap[i] for i in f]
    if gn != 'body': eye_verts.update(f)
    for k in range(1, len(f) - 1): tris.append((f[0], f[k], f[k + 1]))
tris = np.array(tris, dtype=np.uint16)
N = len(P)

# ---------------- weights ----------------
W = json.load(open(f'{D}/rigs/standard/weights.game_engine.json', encoding='utf-8'))['weights']
per = [dict() for _ in range(N)]
for b, lst in W.items():
    if b not in bidx: continue
    for vi, w in lst:
        if vi in remap and w > 0: per[remap[vi]][bidx[b]] = per[remap[vi]].get(bidx[b], 0) + w
for i in eye_verts: per[i] = {bidx['head']: 1.0}
SI = np.zeros((N, 4), np.uint8); SW = np.zeros((N, 4), np.uint8)
dom = np.zeros(N, int)
for i, d in enumerate(per):
    if not d: d = {bidx['spine_02']: 1.0}
    top = sorted(d.items(), key=lambda kv: -kv[1])[:4]
    s = sum(w for _, w in top)
    ws = [int(round(255 * w / s)) for _, w in top]
    ws[0] += 255 - sum(ws)
    for k, (bi, _) in enumerate(top): SI[i, k] = bi; SW[i, k] = ws[k]
    dom[i] = top[0][0]
domname = np.array([order[d] for d in dom])

# ---------------- masks: 0 skin, 1 shirt, 2 shorts, 3 hair, 4 sclera, 5 iris, 6 pupil ----------------
M = np.zeros(N, np.uint8)
def along(b, pts):  # fraction along bone b (head->tail)
    h, t = head[b], tail[b]; d = t - h
    return ((pts - h) @ d) / (d @ d)
torso = np.isin(domname, ['spine_01', 'spine_02', 'spine_03', 'clavicle_r', 'clavicle_l'])
M[torso] = 1
pel = domname == 'pelvis'
pel_y = head['pelvis'][1]
M[pel & (P[:, 1] > pel_y + 0.035)] = 1
M[pel & (P[:, 1] <= pel_y + 0.035)] = 2
for s in 'rl':
    ua = domname == f'upperarm_{s}'
    M[ua & (along(f'upperarm_{s}', P) < 0.42)] = 1
    th = domname == f'thigh_{s}'
    M[th & (along(f'thigh_{s}', P) < 0.30)] = 2
neck = domname == 'neck_01'
M[neck & (P[:, 1] < head['neck_01'][1] - 0.005) & (P[:, 2] > head['neck_01'][2] - 0.02)] = 1   # crew neck front
# hair (high-and-tight): scalp above brow, behind hairline
hd = domname == 'head'
eye_c = {s: P[[i for i in eye_verts if (P[i, 0] < 0) == (s == 'r')]].mean(0) for s in 'rl'}
brow_y = (eye_c['r'][1] + eye_c['l'][1]) / 2 + 0.045
top_y = P[hd, 1].max()
hair = hd & (P[:, 1] > brow_y) & ((P[:, 2] < eye_c['r'][2] - 0.035) | (P[:, 1] > top_y - 0.035))
hair |= hd & (P[:, 1] > head['head'][1] + 0.02) & (P[:, 2] < head['head'][2] - 0.02)
M[hair] = 3
for s in 'rl':
    ids = [i for i in eye_verts if (P[i, 0] < 0) == (s == 'r')]
    c = P[ids].mean(0)
    for i in ids:
        v = P[i] - c; v /= np.linalg.norm(v) + 1e-9
        ang = math.degrees(math.acos(max(-1, min(1, v[2]))))
        M[i] = 6 if ang < 11 else 5 if ang < 26 else 4

# continuous fields (meters; >0 = inside) so hemlines are smooth lines, not vertex staircases
FS = np.full(N, -0.05); FP = np.full(N, -0.05); FH = np.full(N, -0.05)
FS[torso] = 0.05
FS[pel] = P[pel, 1] - (pel_y + 0.035); FP[pel] = (pel_y + 0.035) - P[pel, 1] + 0.0
for s in 'rl':
    ua = domname == f'upperarm_{s}'; Lu = np.linalg.norm(tail[f'upperarm_{s}'] - head[f'upperarm_{s}'])
    FS[ua] = (0.42 - along(f'upperarm_{s}', P[ua])) * Lu
    th = domname == f'thigh_{s}'; Lt = np.linalg.norm(tail[f'thigh_{s}'] - head[f'thigh_{s}'])
    FP[th] = (0.30 - along(f'thigh_{s}', P[th])) * Lt
nk = domname == 'neck_01'
FS[nk] = np.minimum((head['neck_01'][1] - 0.012) - P[nk, 1], 0.02) + np.minimum(P[nk, 2] - (head['neck_01'][2] - 0.025), 0) * 2
hdm = domname == 'head'
ez = eye_c['r'][2]
FH[hdm] = np.minimum(P[hdm, 1] - brow_y, np.maximum((ez - 0.035) - P[hdm, 2], P[hdm, 1] - (top_y - 0.035)))
for arr_, m_ in ((FS, M == 1), (FP, M == 2), (FH, M == 3)): pass
M[(M == 1) | (M == 2) | (M == 3)] = 0   # garments/hair now come from fields; mask keeps eyes only

# ---------------- landmarks (vertex indices on the body) ----------------
body_ids = np.array([i for i in range(N) if i not in eye_verts])
def pick(mask, score):
    ids = body_ids[mask[body_ids]]
    return int(ids[np.argmax(score(P[ids]))])
def seg_t(b, pts): return along(b, pts)
L = {}
th = domname == 'thigh_r'
t_th = seg_t('thigh_r', P)
L['thigh_wound'] = pick(th & (np.abs(t_th - 0.62) < 0.02), lambda q: q[:, 2])
L['thigh_hem'] = pick(th & (np.abs(t_th - 0.30) < 0.02), lambda q: q[:, 2])
cf = domname == 'calf_r'; t_cf = seg_t('calf_r', P)
L['shin_abrasion'] = pick(cf & (np.abs(t_cf - 0.45) < 0.03), lambda q: q[:, 2])
ft = domname == 'foot_r'; t_ft = seg_t('foot_r', P)
L['dorsalis_pedis'] = pick(ft & (np.abs(t_ft - 0.55) < 0.12), lambda q: q[:, 1])
ank = head['foot_r']
near_ank = (np.abs(P[:, 1] - (ank[1] - 0.005)) < 0.018) & np.isin(domname, ['foot_r', 'calf_r'])
L['posterior_tibial'] = pick(near_ank, lambda q: (q[:, 0] - ank[0]) * 1.0 - (q[:, 2] - ank[2]) * 0.6)
sh = head['upperarm_r']
ua = np.isin(domname, ['upperarm_r', 'clavicle_r'])
dsh = np.linalg.norm(P - sh, axis=1)
lat_ant = np.array([-1.0, 0, 0.45]); lat_ant /= np.linalg.norm(lat_ant)
L['greater_tubercle'] = pick(ua & (np.abs(P[:, 1] - (sh[1] - 0.03)) < 0.012) & (dsh < 0.09), lambda q: (q - sh) @ lat_ant)
# umbilicus: deepest point of the anterior midline between pelvis and spine_02
mid = (np.abs(P[:, 0]) < 0.006) & (P[:, 1] > pel_y + 0.04) & (P[:, 1] < head['spine_02'][1]) & (P[:, 2] > head['pelvis'][2])
mids = body_ids[mid[body_ids]]
ys = np.round(P[mids, 1], 3)
prof = {}
for i in mids:
    yy = round(P[i, 1] * 200) / 200
    if P[i, 2] > prof.get(yy, (-9, 0))[0]: prof[yy] = (P[i, 2], i)
ks = sorted(prof)
best, bi = 9, None
for k in range(1, len(ks) - 1):
    z0, z1, z2 = prof[ks[k - 1]][0], prof[ks[k]][0], prof[ks[k + 1]][0]
    dent = z1 - (z0 + z2) / 2
    if dent < best: best, bi = dent, prof[ks[k]][1]
L['umbilicus'] = int(bi)
hand_ids = body_ids[(domname == 'hand_r')[body_ids]]
L['palm_r'] = int(hand_ids[np.argmin(np.linalg.norm(P[hand_ids] - P[hand_ids].mean(0), axis=1))])
L['knee_r'] = pick(cf & (np.abs(t_cf - 0.02) < 0.03), lambda q: q[:, 2])

# ---------------- posing (FK; bind rotations are identity) ----------------
def qmul(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1*x2 + x1*w2 + y1*z2 - z1*y2, w1*y2 - x1*z2 + y1*w2 + z1*x2, w1*z2 + x1*y2 - y1*x2 + z1*w2, w1*w2 - x1*x2 - y1*y2 - z1*z2])
def qinv(q): return np.array([-q[0], -q[1], -q[2], q[3]])
def qaxis(ax, ang):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); s = math.sin(ang / 2); return np.array([ax[0]*s, ax[1]*s, ax[2]*s, math.cos(ang / 2)])
def qrot(q, v):
    u = np.array(q[:3]); w = q[3]; return v + 2 * np.cross(u, np.cross(u, v) + w * v)
def qalign(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b
    if d < -0.9999: return qaxis([1, 0, 0] if abs(a[0]) < 0.9 else [0, 1, 0], math.pi)
    q = np.array([c[0], c[1], c[2], 1 + d]); return q / np.linalg.norm(q)
I = np.array([0, 0, 0, 1.0])
def world_rots(local):
    Wq = {}
    for b in order:
        p = parent[b]; Wq[b] = qmul(Wq[p], local.get(b, I)) if p else local.get(b, I)
    return Wq
def joints(local):
    Wq = world_rots(local); J = {}
    for b in order:
        p = parent[b]; J[b] = head[b].copy() if not p else J[p] + qrot(Wq[p], head[b] - head[p])
    return J, Wq
def set_world(local, b, Wtarget):  # choose local so that bone b has world rotation Wtarget
    Wq = world_rots(local); p = parent[b]
    local[b] = qmul(qinv(Wq[p]), Wtarget) if p else Wtarget

def bonedir(b): d = tail[b] - head[b]; return d / np.linalg.norm(d)
# palm normal in rest: perpendicular to the metacarpal plane, oriented toward finger flexion side
def palm_normal_rest(s):
    a = head[f'index_01_{s}'] - head[f'pinky_01_{s}']; f = head[f'middle_01_{s}'] - head[f'hand_{s}']
    n = np.cross(a, f); n /= np.linalg.norm(n)
    flex = (head[f'middle_03_{s}'] - head[f'middle_01_{s}']); flex -= (flex @ (f / np.linalg.norm(f))) * f / np.linalg.norm(f)
    return n if n @ flex >= 0 else -n

base = {}
# legs straight, right leg exactly along -y (so supine it lies along +x); left slightly abducted
for s, abd in (('r', 0.0), ('l', 0.07)):
    hip, ank = head[f'thigh_{s}'], head[f'foot_{s}']
    want = np.array([(-1 if s == 'r' else 1) * math.sin(abd), -math.cos(abd), 0.0])
    Wt = qalign(ank - hip, want); set_world(base, f'thigh_{s}', Wt)
    knee_dir = head[f'foot_{s}'] - head[f'calf_{s}']
    set_world(base, f'calf_{s}', qalign(knee_dir, want))
    Jc, Wc = joints(base)
    set_world(base, f'foot_{s}', qmul(qaxis([1, 0, 0], 0.22), Wc[f'calf_{s}']))  # relaxed plantarflexion
# arms at sides, palms up (supinated, anatomical)
def arm_rest(s, local):
    sign = -1 if s == 'r' else 1
    upw = np.array([sign * math.sin(0.12), -math.cos(0.12), 0.03]); upw /= np.linalg.norm(upw)
    best = None
    for tw in np.linspace(-math.pi, math.pi, 73):
        loc = dict(local)
        Wu = qmul(qaxis(upw, tw), qalign(bonedir(f'upperarm_{s}'), upw)); set_world(loc, f'upperarm_{s}', Wu)
        fw = upw + np.array([0, 0, 0.12]); fw /= np.linalg.norm(fw)
        for tw2 in np.linspace(-math.pi, math.pi, 73):
            l2 = dict(loc)
            Wl = qmul(qaxis(fw, tw2), qalign(bonedir(f'lowerarm_{s}'), fw)); set_world(l2, f'lowerarm_{s}', Wl)
            set_world(l2, f'hand_{s}', Wl)
            J, Wq = joints(l2)
            pn = qrot(Wq[f'hand_{s}'], palm_normal_rest(s))
            hinge_ok = qrot(Wu, np.cross(bonedir(f'upperarm_{s}'), bonedir(f'lowerarm_{s}')))
            score = pn[2] * 2 + 0.6 * (np.cross(upw, fw) @ hinge_ok) - 0.3 * abs(tw)
            if best is None or score > best[0]: best = (score, l2)
    local.update(best[1])
for s in 'rl': arm_rest(s, base)
base['head'] = qaxis([0, 0, 1], 0.06)
for s in 'rl':
    for fname, curl in (('index', (0.25, 0.35, 0.3)), ('middle', (0.3, 0.4, 0.3)), ('ring', (0.35, 0.45, 0.35)), ('pinky', (0.4, 0.5, 0.4)), ('thumb', (0.1, 0.2, 0.2))):
        for k in range(3):
            b_ = f'{fname}_0{k+1}_{s}'
            Wq = world_rots(base); dirW = qrot(Wq[b_], bonedir(b_)); pnW = qrot(Wq[f'hand_{s}'], palm_normal_rest(s))
            ax = np.cross(dirW, pnW)
            if np.linalg.norm(ax) < 1e-6: continue
            set_world(base, b_, qmul(qaxis(ax, curl[k]), Wq[b_]))
POSES = {'supine': base}

# IO target (male only, for the IO task): right hand resting on the umbilicus, elbow at the side (humeral internal rotation)
if ARGS.sex == 'male':
    umb = P[L['umbilicus']]
    J0, _ = joints(base)
    palm_local = P[L['palm_r']] - head['hand_r']
    hand_target = umb + np.array([0, 0.012, 0.03])
    pn_rest = palm_normal_rest('r')
    def io_pose(x):
        fl, ad, tw, el, pr, hf = x
        loc = dict(base)
        upw = np.array([-math.sin(0.05 + ad), -math.cos(0.05 + ad) * math.cos(fl), math.sin(fl)]); upw /= np.linalg.norm(upw)
        Wu = qmul(qaxis(upw, tw), qalign(bonedir('upperarm_r'), upw)); set_world(loc, 'upperarm_r', Wu)
        hinge = qrot(Wu, np.cross(bonedir('upperarm_r'), bonedir('lowerarm_r'))); hinge /= np.linalg.norm(hinge)
        Wl = qmul(qaxis(hinge, el), Wu)
        fdir = qrot(Wl, bonedir('lowerarm_r'))
        Wl = qmul(qaxis(fdir, pr), Wl); set_world(loc, 'lowerarm_r', Wl)
        hinge_h = qrot(Wl, np.cross(bonedir('lowerarm_r'), pn_rest))
        set_world(loc, 'hand_r', qmul(qaxis(hinge_h, hf), Wl))
        return loc
    def io_cost(x):
        loc = io_pose(x); J, Wq = joints(loc)
        palm = J['hand_r'] + qrot(Wq['hand_r'], palm_local)
        pn = qrot(Wq['hand_r'], pn_rest)
        elbow = J['lowerarm_r']
        c = np.sum((palm - hand_target) ** 2) * 400
        c += (1 + pn @ np.array([0, 0, 1.0])) * 0.6          # palm faces the body (-z)
        c += max(0, elbow[0] - (head['upperarm_r'][0] + 0.02)) ** 2 * 300   # elbow stays lateral, at the side
        c += max(0, elbow[2] - 0.12) ** 2 * 100
        c += 0.002 * (x[0] ** 2 + x[1] ** 2 + x[5] ** 2)
        return c
    best = None
    for tw0 in (-1.6, -0.8, 0.0, 0.8):
        for el0 in (1.2, 1.6, 2.0):
            r = minimize(io_cost, [0.15, -0.05, tw0, el0, 0.0, 0.0], method='Nelder-Mead', options={'maxiter': 4000, 'xatol': 1e-5, 'fatol': 1e-8})
            if best is None or r.fun < best.fun: best = r
    POSES['io_target'] = io_pose(best.x)
    Jt, Wt = joints(POSES['io_target'])
    palm_t = Jt['hand_r'] + qrot(Wt['hand_r'], palm_local)
    print('IO solve cost', round(best.fun, 5), 'palm err cm', round(float(np.linalg.norm(palm_t - hand_target) * 100), 2), 'params', np.round(best.x, 3))

# ---------------- export ----------------
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
meta = {
    'license': 'CC0 1.0 — MakeHuman/MPFB2 assets (makehumancommunity/mpfb2, LICENSE.ASSETS.md)',
    'units': 'meters; rest space y-up, +z anterior, patient right = -x',
    'bones': [{'name': b, 'parent': bidx[parent[b]] if parent[b] else -1, 'head': [round(float(v), 6) for v in head[b]], 'tail': [round(float(v), 6) for v in tail[b]]} for b in order],
    'landmarks': L,
    'poses': {k: {b: [round(float(v), 6) for v in q] for b, q in p.items()} for k, p in POSES.items()},
    'counts': {'verts': int(N), 'tris': int(len(tris))},
}
buf = {'pos': b64(P.astype(np.float32)), 'idx': b64(tris), 'si': b64(SI), 'sw': b64(SW), 'mask': b64(M), **{k: b64(np.clip(F * 10000, -32000, 32000).astype(np.int16)) for k, F in (('fs', FS), ('fp', FP), ('fh', FH))}}
compact = json.dumps(meta, separators=(',', ':'))
if ARGS.sex == 'male':
    text = ('// Generated by tools/bake_human.py from MakeHuman CC0 assets. Do not edit by hand.\n' f'export const HUMAN_META = {compact};\n'
            'export const HUMAN_BUF = { ' + ', '.join(f'{k}: "{v}"' for k, v in buf.items()) + ' };\n')
else:
    text = json.dumps({'meta': meta, 'buf': buf}, separators=(',', ':'))
OUT.write_text(text, encoding='utf-8', newline='\n')
print('verts', N, 'tris', len(tris), 'landmarks', L, 'bytes', OUT.stat().st_size)
