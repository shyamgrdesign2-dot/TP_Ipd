"""Render public/ipd-mock/pages/*.png (handwritten pages) and public/ipd-mock/docs/*.png.

Usage (repo root): python3 src/pages/ipd/mock/tools/render_assets.py <manifest.json> public/ipd-mock
Needs Pillow and macOS fonts (Bradley Hand, Noteworthy, Helvetica).
"""
import json, os, re, sys, math, random, textwrap
from datetime import datetime, timedelta, timezone
from PIL import Image, ImageDraw, ImageFont

manifest, out_root = sys.argv[1], sys.argv[2]
m = json.load(open(manifest))
FS = "/System/Library/Fonts/Supplemental/"
HAND = [FS + "Bradley Hand Bold.ttf", "/System/Library/Fonts/Noteworthy.ttc"]
SANS = "/System/Library/Fonts/Helvetica.ttc"
def font(p, size):
    try: return ImageFont.truetype(p, size)
    except Exception: return ImageFont.load_default()

IST = timezone(timedelta(hours=5, minutes=30))
def fmt_date(iso):
    try:
        d = datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(IST)
        h = d.strftime("%I").lstrip("0")
        return d.strftime(f"%d %b %Y, {h}:%M %p")
    except Exception: return ""

def human(k):
    k = re.sub(r"__", " ", k); k = k.replace("_", " ")
    k = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", k).strip()
    return k[:1].upper() + k[1:]

def flatten(values):
    lines = []
    def val(v):
        if isinstance(v, dict): return ", ".join(f"{human(a)} {val(b)}" for a, b in v.items() if b not in ("", None, [], {}))
        if isinstance(v, list): return "; ".join(val(x) for x in v)
        return str(v)
    for k, v in values.items():
        if v in ("", None, [], {}): continue
        if isinstance(v, dict):
            if k != "root": lines.append(("h", human(k)))
            for a, b in v.items():
                if b in ("", None, [], {}) or a.endswith("__unit"): continue
                if isinstance(b, list) and b and isinstance(b[0], dict):
                    lines.append(("t", human(a) + ":"))
                    for row in b: lines.append(("t", "  - " + val(row)))
                else:
                    lines.append(("t", f"{human(a)}: {val(b)}"))
        elif isinstance(v, list):
            lines.append(("h", human(k)))
            for row in v: lines.append(("t", "  - " + val(row)))
        else:
            lines.append(("t", f"{human(k)}: {val(v)}"))
    return lines

W, H = 1240, 1754
def page(title, patient, when, period, items, idx, total, seed):
    rnd = random.Random(seed)
    img = Image.new("RGB", (W, H), (252, 250, 243))
    d = ImageDraw.Draw(img)
    # ruled lines + margin
    for y in range(300, H - 80, 52): d.line([(70, y), (W - 70, y)], fill=(208, 222, 238), width=2)
    d.line([(150, 230), (150, H - 60)], fill=(236, 178, 178), width=2)
    # printed header
    d.rectangle([0, 0, W, 200], fill=(240, 244, 250))
    d.text((70, 38), "Demo Hospital, Department of General Surgery", font=font(SANS, 30), fill=(40, 60, 100))
    d.text((70, 86), f"{title}   |   Page {idx} of {total}", font=font(SANS, 26), fill=(70, 80, 100))
    d.text((70, 132), f"Patient: {patient}", font=font(SANS, 24), fill=(70, 80, 100))
    d.text((700, 132), f"{when}{'  (' + period + ')' if period else ''}", font=font(SANS, 24), fill=(70, 80, 100))
    ink = (24, 42, 120)
    rows = sum(len(textwrap.wrap(t, width=46 if k == "h" else 62) or [""]) for k, t in items)
    avail = (H - 300) - (H - 1450 if idx == total else 0) * 0
    lh = 52 if rows * 52 <= H - 330 - (160 if idx == total else 0) else max(34, int((H - 330 - (160 if idx == total else 0)) / max(rows, 1)))
    scale = lh / 52.0
    y = 255
    fh = font(HAND[0], int(38 * scale)); ft = font(HAND[1], int(33 * scale))
    for kind, text in items:
        f = fh if kind == "h" else ft
        width = 46 if kind == "h" else 62
        for j, part in enumerate(textwrap.wrap(text, width=width) or [""]):
            x = 175 + (0 if j == 0 else 30) + rnd.randint(-4, 4)
            d.text((x, y - int(40 * scale) + rnd.randint(-3, 3)), part, font=f, fill=ink)
            if kind == "h": d.line([(x, y - 2), (x + d.textlength(part, font=f), y - 2 + rnd.randint(-2, 2))], fill=ink, width=2)
            y += lh
    # signature scribble on last page
    if idx == total:
        y = min(max(y + 40, 1450), H - 160)
        pts = [(820 + i * 6, y + 25 * math.sin(i / 3.0) + rnd.randint(-6, 6)) for i in range(50)]
        d.line(pts, fill=ink, width=3)
        d.text((820, y + 50), "Signature", font=font(SANS, 22), fill=(90, 90, 110))
    return img

pages_dir = os.path.join(out_root, "pages"); os.makedirs(pages_dir, exist_ok=True)
names = {"stylus": "Demo Stylus Patient", "typed": "Demo Typed Patient"}
count = 0
for p in m["pages"]:
    items = flatten(p["values"])
    files = p["files"]; n = len(files)
    weights = [len(textwrap.wrap(t, width=46 if k == "h" else 62) or [""]) for k, t in items]
    target = sum(weights) / n if n else 1
    chunks = [[] for _ in range(n)]; acc = 0; ci = 0
    for item, w in zip(items, weights):
        if ci < n - 1 and acc + w > target * (ci + 1) and chunks[ci] and not (item[0] == "t" and chunks[ci][-1][0] == "h"):
            ci += 1
        chunks[ci].append(item); acc += w
    for i, name in enumerate(files):
        img = page(p["title"], names["stylus"], fmt_date(p.get("date") or ""), p.get("period") or "", chunks[i], i + 1, n, name)
        out = os.path.join(pages_dir, re.sub(r"\.(jpe?g|png|webp)$", ".png", name))
        img.convert("P", palette=Image.ADAPTIVE, colors=32).save(out, optimize=True); count += 1

docs_dir = os.path.join(out_root, "docs"); os.makedirs(docs_dir, exist_ok=True)
DW, DH = 1000, 1300
for a in m["docs"]:
    name = os.path.basename(a["path"]); desc = a.get("describe") or a.get("description") or ""
    key = a.get("patientKey") or ("typed" if name.startswith("typed") else "stylus")
    img = Image.new("RGB", (DW, DH), (255, 255, 255)); d = ImageDraw.Draw(img)
    d.rectangle([0, 0, DW, 120], fill=(232, 238, 248))
    d.text((40, 30), "Demo Hospital Diagnostics", font=font(SANS, 34), fill=(30, 50, 100))
    d.text((40, 76), f"{names[key]}   |   UHID {'DEMO-IPD-0001' if key == 'stylus' else 'DEMO-IPD-0002'}", font=font(SANS, 22), fill=(80, 90, 110))
    base = re.sub(r"-?\d{4}-\d{2}-\d{2}$", "", re.sub(r"^(stylus|typed)-", "", name[:-4]))
    title = " ".join(w.upper() if w in ("ecg", "usg", "mrcp", "lft", "cbc", "rbs", "ercp", "pa") else ("2D" if w == "2d" else ("X-ray" if w == "xray" else w)) for w in base.split("-"))
    title = title[:1].upper() + title[1:]
    d.text((40, 150), title, font=font(SANS, 34), fill=(20, 20, 30))
    box = [40, 220, DW - 40, 760]; low = name.lower()
    if "ecg" in low:
        d.rectangle(box, fill=(255, 240, 240))
        for gx in range(box[0], box[2], 20): d.line([(gx, box[1]), (gx, box[3])], fill=(250, 205, 205))
        for gy in range(box[1], box[3], 20): d.line([(box[0], gy), (box[2], gy)], fill=(250, 205, 205))
        for row in range(3):
            base = box[1] + 100 + row * 170; pts = []
            for x in range(box[0], box[2], 4):
                ph = (x - box[0]) % 140
                yv = base - (70 if 60 <= ph < 64 else -20 if 64 <= ph < 68 else 12 * math.sin(ph / 10) if 90 < ph < 120 else 0)
                pts.append((x, yv))
            d.line(pts, fill=(20, 20, 20), width=2)
    elif any(k in low for k in ["prescription", "report", "consent", "preauth", "lft", "hba1c"]):
        d.rectangle(box, outline=(200, 205, 215), width=2)
        for i in range(12): d.line([(70, 260 + i * 40), (DW - 70 - (i * 37) % 300, 260 + i * 40)], fill=(190, 195, 205), width=6)
    elif "photo" in low:
        d.rectangle(box, fill=(196, 150, 130)); d.ellipse([340, 360, 660, 620], fill=(150, 60, 60) if "day0" in low else (205, 90, 90))
    else:
        d.rectangle(box, fill=(18, 18, 22))
        d.ellipse([300, 300, 700, 700], fill=(70, 70, 76)); d.ellipse([400, 400, 600, 600], fill=(120, 120, 126))
    y = 800
    d.text((40, y), "Findings / Notes", font=font(SANS, 26), fill=(30, 50, 100)); y += 46
    for line in textwrap.wrap(desc, width=62):
        d.text((40, y), line, font=font(SANS, 24), fill=(30, 30, 40)); y += 36
    d.text((40, DH - 70), "Demo document for design testing. Not a real medical record.", font=font(SANS, 18), fill=(140, 140, 150))
    img.convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(docs_dir, name), optimize=True); count += 1
print("wrote", count)
