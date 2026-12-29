# Uso: uv run --with pillow --with numpy --with scipy python tools/rami.py <cartella dei modelli Poly Haven> img
# Rami, chiome ed erba da fotografie Poly Haven (CC0): ritaglia le foglie e le rimonta in ciuffi pronti per i piani delle piante.
import sys, math, random
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np
PH, OUT = sys.argv[1], sys.argv[2]
def sheet(d, a, s=2048):
    c = Image.open(f'{PH}/{d}').convert('RGB').resize((s, s)); m = Image.open(f'{PH}/{a}').convert('L').resize((s, s)); m = m.point(lambda v: max(0, min(255, (v - 90) * 3))); c.putalpha(m); return c
from scipy import ndimage
def crop(im, x0, y0, x1, y1, k=2048 / 560, many=False):
    r = im.crop([int(v * k) for v in (x0, y0, x1, y1)]); al = np.asarray(r.getchannel('A')).copy(); lab, n = ndimage.label(al > 60); size = ndimage.sum(al > 60, lab, range(1, n + 1)); keep = np.zeros(n + 1, bool)
    if many:
        edge = set(lab[0]) | set(lab[:, 0]) | set(lab[:, -1])
        for i in range(1, n + 1): keep[i] = size[i - 1] > 60 and (i not in edge or size[i - 1] == max(size))
    else: keep[1 + int(np.argmax(size))] = True
    al[~keep[lab]] = 0; r.putalpha(Image.fromarray(al)); b = r.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox(); return r.crop(b)
def grade(im, mul=(1, 1, 1), gain=1.0, sat=1.0):
    a = im.getchannel('A'); c = ImageEnhance.Color(im.convert('RGB')).enhance(sat); n = np.asarray(c).astype(float) * np.array(mul) * gain; c = Image.fromarray(np.clip(n, 0, 255).astype('uint8')); c.putalpha(a); return c
def put(base, im, x, y, ang, length, pivot=(.5, 1.0), shade=1.0, axis=1):
    k = length / im.size[axis]; w, h = max(2, int(im.size[0] * k)), max(2, int(im.size[1] * k)); s = im.resize((w, h), Image.LANCZOS)
    if shade != 1: s = grade(s, gain=shade)
    R = int(math.hypot(w, h)) + 4; c = Image.new('RGBA', (2 * R, 2 * R)); c.alpha_composite(s, (int(R - w * pivot[0]), int(R - h * pivot[1]))); c = c.rotate(ang, Image.BICUBIC)
    bx, by = int(x - R), int(y - R); sx, sy = max(0, -bx), max(0, -by); c = c.crop((sx, sy, 2 * R, 2 * R)); ox, oy = max(0, bx), max(0, by)
    if ox >= base.size[0] or oy >= base.size[1]: return
    c = c.crop((0, 0, min(c.size[0], base.size[0] - ox), min(c.size[1], base.size[1] - oy))); base.alpha_composite(c, (ox, oy))
def blur(a, r):
    for ax in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(2)], mode='edge'); c = np.cumsum(p, ax); n = a.shape[ax]; a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, range(0, n), ax)) / (2 * r + 1)
    return a
def save(im, name, size):
    # colore allargato oltre i bordi: senza, da lontano le foglie prendono un alone scuro
    im = im.resize(size, Image.LANCZOS); a = np.asarray(im.getchannel('A')).astype(float) / 255; rgb = np.asarray(im.convert('RGB')).astype(float); acc = rgb * a[..., None]; w = a.copy(); out, ow = acc.copy(), w.copy()
    for r in (2, 4, 8, 16, 32, 64):
        A = np.stack([blur(acc[..., i], r) for i in range(3)], -1); W = blur(w, r); m = (ow < .02) & (W > 1e-3); out[m] = A[m]; ow[m] = W[m]
    fill = out / np.maximum(ow, 1e-3)[..., None]; mean = acc.sum((0, 1)) / w.sum(); fill[ow < 1e-3] = mean; k = np.clip(a * 1.0, 0, 1)[..., None]; rgb = np.where(k > .5, rgb, fill)
    o = Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')); o.putalpha(im.getchannel('A')); o.save(f'{OUT}/{name}.webp', quality=78, method=6, exact=True, alpha_quality=70); print(name, o.size, round(100 * (a > .5).mean()), '% pieno')
R = random.Random(4)
fir = sheet('fir_tree_01/textures/fir_tree_01_twig_diff_2k.png', 'fir_tree_01/textures/fir_tree_01_twig_alpha_2k.png'); F = [crop(fir, 172, 224, 362, 442), crop(fir, 366, 24, 530, 212), crop(fir, 106, 24, 242, 182), crop(fir, 356, 252, 540, 470)]
def bough(snow):
    im = Image.new('RGBA', (1024, 1024)); tw = [grade(t, (1.0, 1.0, .92) if not snow else (.92, 1.0, 1.0), 1.25, 1.05) for t in F]
    for p in range(3):
        for i in range(13):
            t = i / 12; y = 1010 - t * 800; L = 430 * (1 - t) ** .8 + 130
            for s in (-1, 1): put(im, R.choice(tw), 512 + R.uniform(-6, 6), y + R.uniform(-16, 16), -s * (58 - 26 * t + R.uniform(-9, 9)), L * R.uniform(.85, 1.08), shade=.55 + .22 * p + R.uniform(-.05, .08))
        put(im, tw[0], 512, 330, R.uniform(-6, 6), 320, shade=.8 + .2 * p)
    if snow: # neve appoggiata sui rametti: a grani, più fitta verso le punte
        n = blur(np.asarray(im.getchannel('A')).astype(float) / 255, 5); g = np.random.default_rng(3); f = lambda c: np.asarray(Image.fromarray((g.random((c, c)) * 255).astype('uint8')).resize((1024, 1024), Image.BICUBIC)).astype(float) / 255
        q = f(150) * .5 + f(60) * .35 + f(16) * .25; k = np.clip((n - .35) * 2.5, 0, 1) * np.clip((q - .46) * 5, 0, 1); arr = np.asarray(im).astype(float).copy(); lum = arr[..., :3].mean(-1, keepdims=True) / 90; arr[..., :3] = arr[..., :3] * (1 - k[..., None] * .85) + np.array([232, 240, 255]) * np.clip(.72 + .28 * lum, 0, 1) * k[..., None] * .85; im = Image.fromarray(np.clip(arr, 0, 255).astype('uint8'))
    return im
save(bough(False), 'abete', (512, 512)); save(bough(True), 'abete-neve', (512, 512))
tl = sheet('tree_small_02/textures/tree_small_02_leaves_diff_2k.png', 'tree_small_02/textures/tree_small_02_leaves_alpha_2k.png'); sh = sheet('shrub_01/textures/shrub_01_diff_2k.png', 'shrub_01/textures/shrub_01_alpha_2k.png') if len(sys.argv) > 3 else None
isl = sheet('island_tree_01/textures/island_tree_01_leaves_diff_2k.png', 'island_tree_01/textures/island_tree_01_leaves_alpha_2k.png'); I = [crop(isl, *b) for b in ((8, 8, 88, 225), (92, 8, 195, 222), (200, 14, 280, 205), (288, 24, 370, 208), (10, 350, 110, 540), (120, 320, 205, 548), (238, 335, 320, 545))]
def tuft(leaves, n, ln, spread=.40, mul=(1, 1, 1), sat=1.0, lo=.45, hi=1.35, stem=(74, 56, 38)):
    im = Image.new('RGBA', (1024, 1024)); lv = [grade(l.resize((max(2, l.size[0] // 2), max(2, l.size[1] // 2))), mul, 1, sat) for l in leaves]; tips = []
    for k in range(24):
        a = R.uniform(0, 6.283); r = 1024 * spread * R.uniform(.45, 1.0) * (1 + .12 * math.sin(a * 5)); tips.append((a, r))
    from PIL import ImageDraw; d = ImageDraw.Draw(im)
    for a, r in tips: d.line([(512, 512), (512 + math.cos(a) * r * .9, 512 + math.sin(a) * r * .9)], fill=stem + (255,), width=6)
    for i in range(n):
        q = i / n; a, r = R.choice(tips); t = R.uniform(.02, 1.0) ** .62; x = 512 + math.cos(a) * r * t; y = 512 + math.sin(a) * r * t; put(im, R.choice(lv), x, y, -math.degrees(a) - 90 + R.uniform(-85, 85), ln * R.uniform(.75, 1.2), shade=lo + (hi - lo) * q * R.uniform(.7, 1.0))
    return im
save(tuft(I, 900, 104, mul=(.92, 1.06, .86), hi=1.55), 'quercia', (512, 512)); save(tuft(I, 860, 104, mul=(1.75, .82, .42), sat=.9, hi=1.45, lo=.5), 'autunno', (512, 512))
save(tuft([l.resize((max(2, l.size[0] // 2), l.size[1])) for l in I], 1100, 92, mul=(1.1, 1.12, 1.28), sat=.42, hi=1.9, lo=.6), 'olivo', (512, 512))
pn = sheet('pine_tree_01/textures/pine_tree_01_twig_diff_2k.png', 'pine_tree_01/textures/pine_tree_01_twig_alpha_2k.png'); N = [crop(pn, 18, 22, 122, 250)]
save(tuft(N, 150, 330, spread=.36, mul=(.95, 1.12, .8), hi=1.6, lo=.55), 'pino', (512, 512))
gr = sheet('grass_medium_01/textures/grass_medium_01_diff_2k.jpg', 'grass_medium_01/textures/grass_medium_01_alpha_2k.png'); K = 2048 / 560; G = [crop(gr, 118, 416, 252, 500, many=True), crop(gr, 330, 420, 440, 482, many=True), crop(gr, 14, 488, 104, 552, many=True), crop(gr, 138, 496, 268, 556, many=True), crop(gr, 322, 494, 412, 560, many=True)]
def sward(mul, sat, hi):
    im = Image.new('RGBA', (1024, 512)); g = [grade(t, mul, 1, sat) for t in G]
    for p in range(4):
        for i in range(7): put(im, R.choice(g), 1024 * (.16 + .68 * R.random()), 512 + 6, R.uniform(-9, 9), R.uniform(230, 420) * (.75 + .1 * p), shade=.55 + (hi - .55) * p / 3)
    return im
save(sward((1.0, 1.05, .8), 1.0, 1.35), 'erba', (512, 256)); save(sward((1.75, 1.15, .7), .75, 1.5), 'paglia', (512, 256))
