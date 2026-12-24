"""bodyshape.py — the body shape of each patient, shared by bake_human.py (rig) and bake_patient.py (textured look) so the two
always match. Data: MPFB2, github.com/makehumancommunity/mpfb2, src/mpfb/data (CC0 1.0, LICENSE.ASSETS.md); the current bodies
were baked from commit 30c159e4632ce72a6c0c6ec9650987cf432608cc.
"""
import gzip, pathlib
import numpy as np

# (target file under data/targets, weight)
def _macro(sex, muscle, lean, tall, ideal):
    return [(f'macrodetails/{race}-{sex}-young', 1 / 3) for race in ('african', 'asian', 'caucasian')] + [
        (f'macrodetails/universal-{sex}-young-maxmuscle-averageweight', muscle), (f'macrodetails/universal-{sex}-young-averagemuscle-minweight', lean),
        (f'macrodetails/height/{sex}-young-averagemuscle-averageweight-maxheight', tall),
        (f'macrodetails/proportions/{sex}-young-averagemuscle-averageweight-idealproportions', ideal)]
SHAPES = {
    'male': _macro('male', 0.42, 0.25, 0.18, 0.6),
    'female': _macro('female', 0.42, 0.25, 0.18, 0.6) + [('breast/female-young-averagemuscle-averageweight-mincup-averagefirmness', 0.5)],
}


def apply_shape(V, data, sex):
    """Add the targets to the base vertices (decimeters), in order."""
    for path, w in SHAPES[sex]:
        for ln in gzip.open(pathlib.Path(data) / f'targets/{path}.target.gz', 'rt').read().splitlines():
            if ln and ln[0] != '#':
                p = ln.split(); V[int(p[0])] += w * np.array([float(x) for x in p[1:4]])
