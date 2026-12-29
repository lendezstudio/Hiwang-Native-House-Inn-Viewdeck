"""Prepare site images from assets/original -> assets/images.
Light, consistent edit: crop out overlays/people, mild denoise, gentle saturation
pullback, Lanczos resize (max 1.5x upscale), light unsharp. WebP + JPG at several widths.
Run:  python tools/process_images.py
"""
import os, json
import numpy as np, cv2
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'original')
OUT = os.path.join(ROOT, 'assets', 'images')

# name: (source, crop box as fractions (l,t,r,b), widths, saturation)
JOBS = {
  'hero-sunrise-wide':  ('22-sunrise-houses-caption.jpg', (0, 0, 1, 800/960), [800, 1280, 1920], 0.92),
  'hero-sunrise-tall':  ('22-sunrise-houses-caption.jpg', (110/1280, 0, 710/1280, 1), [480, 720, 900], 0.92),
  'sunrise-ridges':     ('21-sunrise-ridges-caption.jpg', (0, 0, 1, 800/960), [800, 1280, 1600], 0.92),
  'sunrise-flare':      ('20-sunrise-flare-caption.jpg', (0, 0, 1, 840/960), [800, 1280], 0.9),
  'house-garden':       ('17-house-garden.jpg', (0, 0, 1, 1), [640, 1280, 1600], 0.86),
  'house-sea-of-clouds':('18-house-sea-of-clouds.jpg', (0, 0, 1, 1), [640, 1080, 1400], 0.86),
  'houses-path':        ('19-houses-path.jpg', (0, 0, 1, 1), [640, 1280, 1600], 0.86),
  'house-stone-steps':  ('14-house-stone-steps.jpg', (0, 0, 1, 1), [640, 1280], 0.86),
  'houses-valley':      ('16-houses-valley.jpg', (0, 0, 1, 1), [640, 1280, 1600], 0.86),
  'grounds-garden':     ('13-grounds-bulul-garden.jpg', (0, 0, 1, 1), [640, 1280, 1600], 0.86),
  'welcome-sign':       ('10-welcome-sign.jpg', (0, 0, 1, 1), [640, 1280], 0.88),
  'viewdeck-railing':   ('15-house-viewdeck-caption.jpg', (0, 160/960, 665/1280, 1), [480, 800], 0.86),
  'batad-amphitheatre': ('04-batad-terraces-logo.jpg', (0, 0, 1, 850/1200), [800, 1280, 1920], 0.82),
  'batad-overview':     ('03-batad-overview-logo.jpg', (0, 480/1600, 1, 1), [640, 1200], 0.82),
  'valley-terraces':    ('05-valley-terraces-logo.jpg', (430/1600, 0, 1, 1), [640, 1170], 0.82),
  'terraces-green':     ('07-terraces-caption.jpg', (0, 0, 1, 750/960), [800, 1280], 0.84),
  'waterfall-cairn':    ('08-tapiyah-cairn-caption.jpg', (0, 170/1280, 1, 1), [560, 962], 0.88),
  'meal-batad':         ('09-batad-meal-caption.jpg', (0, 0.14, 1, 1), [560, 960], 0.88),
  'van-shuttle':        ('50-van-guests-caption.jpg', (0, 0.12, 0.40, 0.68), [480, 640], 0.88),
  'bonfire-pit':        ('fb-firepit-hut1.jpg', (0, 0, 1, 0.81), [480, 720], 0.92),
  'living-area-hut1':   ('fb-living-area-hut1.jpg', (0, 0, 1, 0.72), [640, 960], 0.92),
  'living-area-hut3':   ('fb-living-area-hut3.jpg', (0, 0.26, 1, 1), [640, 960], 0.92),
  'noel-seated-figures':   ('fb-noel-seated-figures.jpg', (0, 0.12, 1, 0.6825), [640, 960, 1200], 0.92),
  'noel-dressed-figures':  ('fb-noel-dressed-figures.jpg', (0, 0.08, 1, 0.645), [640, 960, 1200], 0.92),
  'noel-carved-bird':      ('fb-noel-carved-bird.jpg', (0, 0.16, 1, 0.7225), [640, 960], 0.92),
  'noel-granary-carvings': ('fb-noel-granary-carvings.jpg', (0, 0.47, 1, 1), [640, 960], 0.92),
  'noel-huts':             ('fb-noel-huts.jpg', (0, 0.05, 1, 0.735), [640, 960], 0.92),
  'noel-carved-wall':      ('fb-noel-carved-wall.jpg', (0.61, 0.1, 1, 0.8), [480, 600], 0.92),
  'noel-carved-post':      ('fb-noel-carved-post.jpg', (0, 0, 1, 0.535), [640, 960], 0.92),
  'noel-carved-stone':     ('fb-noel-carved-stone.jpg', (0, 0.39, 1, 1), [640, 960], 0.92),
  'noel-stone-figure':     ('fb-noel-stone-figure.jpg', (0, 0.16, 1, 0.685), [640, 960], 0.92),
  'noel-garden-figure':    ('fb-noel-garden-figure.jpg', (0.42, 0.38, 1, 0.85), [480, 880], 0.92),
  'hapao-terraces':     ('commons-hapao-terraces-roque.jpg', (0, 0.1, 1, 0.9), [640, 1200, 1600], 0.92),  # CC BY-SA 4.0, Patrickroque01; credited by link
  'waterfall-gorge':    ('02-tapiyah-falls-logo.jpg', (0, 0, 860/1200, 1), [480, 860], 0.88),
}

def enhance(im, sat):
    arr = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)
    arr = cv2.fastNlMeansDenoisingColored(arr, None, 3, 3, 5, 15)   # light: compression blocks only
    im = Image.fromarray(cv2.cvtColor(arr, cv2.COLOR_BGR2RGB))
    im = ImageEnhance.Color(im).enhance(sat)
    return im

def save(im, name, w, report):
    h = round(im.height * w / im.width)
    r = im.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.1, percent=45, threshold=3))
    big = w >= 800
    for ext, kw in (('webp', dict(quality=76, method=6)), ('jpg', dict(quality=80, optimize=True, progressive=True))):
        p = os.path.join(OUT, f'{name}-{w}.{ext}')
        q = kw['quality']
        while True:
            r.save(p, **{**kw, 'quality': q})
            kb = os.path.getsize(p) / 1024
            if kb <= (340 if big else 145) or q <= 55: break
            q -= 5
        report.append(f'{name}-{w}.{ext}\t{w}x{h}\t{kb:.0f}KB\tq{q}')
    return h

def main():
    os.makedirs(OUT, exist_ok=True)
    report, manifest = [], {}
    for name, (src, (l, t, rr, b), widths, sat) in JOBS.items():
        im = ImageOps.exif_transpose(Image.open(os.path.join(SRC, src))).convert('RGB')
        W, H = im.size
        im = im.crop((round(l*W), round(t*H), round(rr*W), round(b*H)))
        im = enhance(im, sat)
        out = []
        for w in widths:
            w = min(w, int(im.width * 1.5))
            out.append((w, save(im, name, w, report)))
        manifest[name] = {'sizes': out, 'ratio': f'{im.width}/{im.height}'}
    with open(os.path.join(OUT, 'manifest.json'), 'w') as f: json.dump(manifest, f, indent=1)
    print('\n'.join(report))

if __name__ == '__main__':
    main()
