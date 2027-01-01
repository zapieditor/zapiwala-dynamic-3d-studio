#!/usr/bin/env python3
"""
Zapiwala Dynamic 3D Studio — Viral 2-Option Thumbnail Generator (MIT)
Generates 2 high-CTR viral Shorts/YouTube thumbnails directly from the rendered 3D MP4
(zero external API, zero quota, works on PC, Mac & Mobile!):
  - Option 1: Classic Stacked White + Huge Yellow Outlined Question (66M-view style)
  - Option 2: Bold White + Huge Yellow Hook + Crisp Rounded White Dilemma Pill (23M-view style)
"""
import argparse
import os
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont


def load_bold_font(size):
    candidates = [
        "/System/Library/Fonts/Supplemental/Impact.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for fp in candidates:
        if os.path.exists(fp):
            try:
                if fp.endswith(".ttc"):
                    return ImageFont.truetype(fp, int(size), index=1)
                return ImageFont.truetype(fp, int(size))
            except Exception:
                pass
    return ImageFont.load_default()


def extract_frame(video_path, ts, out_png):
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", str(ts), "-i", str(video_path), "-frames:v", "1", str(out_png)],
        check=True,
    )
    return Image.open(out_png).convert("RGB")


def enhance_plate(img, strong_top_scrim=True):
    # Subtle contrast & saturation pop + rich top dark gradient scrim so top hook text pops 100% cleanly
    img = ImageEnhance.Contrast(img).enhance(1.16)
    img = ImageEnhance.Color(img).enhance(1.14)
    img = ImageEnhance.Sharpness(img).enhance(1.15)
    w, h = img.size
    scrim = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    scrim_h = int(h * (0.38 if strong_top_scrim else 0.30))
    max_a = 238 if strong_top_scrim else 175
    for y in range(scrim_h):
        t = y / float(scrim_h)
        alpha = int(max_a * (1.0 if t < 0.42 else max(0.0, 1.0 - ((t - 0.42) / 0.58) ** 1.25)))
        sd.line([(0, y), (w, y)], fill=(8, 12, 24, alpha))
    return Image.alpha_composite(img.convert("RGBA"), scrim).convert("RGB")


def fit_font(draw, text, max_w, start_size, min_size=28):
    sz = int(start_size)
    while sz >= min_size:
        f = load_bold_font(sz)
        bb = draw.textbbox((0, 0), text, font=f)
        if (bb[2] - bb[0]) <= max_w:
            return f, bb[3] - bb[1]
        sz -= 4
    f = load_bold_font(min_size)
    bb = draw.textbbox((0, 0), text, font=f)
    return f, bb[3] - bb[1]


def draw_heavy_text(img, xy, text, font, fill, stroke_w):
    # Soft drop shadow + crisp thick black outline
    w, h = img.size
    sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.text((xy[0], xy[1] + max(4, stroke_w)), text, font=font, fill=(0, 0, 0, 210), stroke_width=stroke_w, stroke_fill=(0, 0, 0, 210), anchor="mm")
    sh = sh.filter(ImageFilter.GaussianBlur(radius=max(3, stroke_w // 2)))
    out = Image.alpha_composite(img.convert("RGBA"), sh)
    d = ImageDraw.Draw(out)
    d.text(xy, text, font=font, fill=fill, stroke_width=stroke_w, stroke_fill=(10, 14, 24), anchor="mm")
    return out.convert("RGB")


def build_thumb_1(plate, top_line, big_yellow, channel_name=""):
    """Option 1: Classic Bold White Setup + Huge Yellow Punch Question (66M-view style)."""
    img = enhance_plate(plate)
    w, h = img.size
    d = ImageDraw.Draw(img)
    is_vert = h > w

    f1, h1 = fit_font(d, top_line.upper(), int(w * 0.90), int(w * (0.088 if is_vert else 0.068)))
    f2, h2 = fit_font(d, big_yellow.upper(), int(w * 0.92), int(w * (0.145 if is_vert else 0.110)))

    y1 = int(h * (0.095 if is_vert else 0.16))
    y2 = y1 + int(h1 * 0.65 + h2 * 0.62)

    img = draw_heavy_text(img, (w // 2, y1), top_line.upper(), f1, (255, 255, 255), max(4, int(w * 0.011)))
    img = draw_heavy_text(img, (w // 2, y2), big_yellow.upper(), f2, (253, 224, 71), max(6, int(w * 0.015)))

    if channel_name:
        d = ImageDraw.Draw(img)
        fc = load_bold_font(max(20, int(w * 0.032)))
        tag = channel_name.upper()
        bb = d.textbbox((0, 0), tag, font=fc)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        px, py = int(w * 0.05), int(h * 0.89)
        d.rounded_rectangle([px, py, px + tw + 34, py + th + 20], radius=12, fill=(250, 204, 21), outline=(15, 23, 42), width=4)
        d.text((px + 17, py + 8), tag, font=fc, fill=(15, 23, 42))
    return img


def build_thumb_2(plate, top_line, big_yellow, pill_sub, channel_name=""):
    """Option 2: Stacked White + Huge Yellow Hook + Crisp Rounded White Dilemma Pill (23M-view style)."""
    img = enhance_plate(plate)
    w, h = img.size
    d = ImageDraw.Draw(img)
    is_vert = h > w

    f1, h1 = fit_font(d, top_line.upper(), int(w * 0.88), int(w * (0.095 if is_vert else 0.072)))
    f2, h2 = fit_font(d, big_yellow.upper(), int(w * 0.92), int(w * (0.155 if is_vert else 0.115)))
    fp, hp = fit_font(d, pill_sub.upper(), int(w * 0.80), int(w * (0.048 if is_vert else 0.038)))

    y1 = int(h * (0.088 if is_vert else 0.14))
    y2 = y1 + int(h1 * 0.62 + h2 * 0.60)
    yp = y2 + int(h2 * 0.65 + hp * 0.85)

    img = draw_heavy_text(img, (w // 2, y1), top_line.upper(), f1, (255, 255, 255), max(4, int(w * 0.011)))
    img = draw_heavy_text(img, (w // 2, y2), big_yellow.upper(), f2, (253, 224, 71), max(6, int(w * 0.015)))

    d = ImageDraw.Draw(img)
    bb = d.textbbox((0, 0), pill_sub.upper(), font=fp)
    pw, ph = (bb[2] - bb[0]) + 44, (bb[3] - bb[1]) + 24
    x0 = (w - pw) // 2
    y0 = yp - ph // 2
    d.rounded_rectangle([x0, y0, x0 + pw, y0 + ph], radius=ph // 2, fill=(255, 255, 255), outline=(15, 23, 42), width=max(3, int(w * 0.005)))
    d.text((w // 2, yp), pill_sub.upper(), font=fp, fill=(15, 23, 42), anchor="mm")

    if channel_name:
        fc = load_bold_font(max(20, int(w * 0.030)))
        tag = channel_name.upper()
        bb2 = d.textbbox((0, 0), tag, font=fc)
        tw, th = bb2[2] - bb2[0], bb2[3] - bb2[1]
        px, py = w - tw - 34 - int(w * 0.05), int(h * 0.89)
        d.rounded_rectangle([px, py, px + tw + 34, py + th + 20], radius=12, fill=(15, 23, 42), outline=(250, 204, 21), width=4)
        d.text((px + 17, py + 8), tag, font=fc, fill=(250, 204, 21))
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", default="", help="Rendered 3D MP4 path (used if --img1/--img2 not given)")
    ap.add_argument("--img1", default="", help="Optional clean pre-HUD PNG/JPG frame for Option 1")
    ap.add_argument("--img2", default="", help="Optional clean pre-HUD PNG/JPG frame for Option 2")
    ap.add_argument("--out-dir", required=True, help="Output folder for thumbnails")
    ap.add_argument("--t1", type=float, default=1.8, help="Timestamp (sec) for Option 1 plate")
    ap.add_argument("--t2", type=float, default=20.6, help="Timestamp (sec) for Option 2 plate")
    ap.add_argument("--top1", default="BRAKE NAHI LAG RAHA!", help="Option 1 white top line")
    ap.add_argument("--big1", default="HANDBRAKE KHEENCHOGE?", help="Option 1 huge yellow hook")
    ap.add_argument("--top2", default="GHAT ROAD PAR", help="Option 2 white top line")
    ap.add_argument("--big2", default="ROKOGE KAISE?", help="Option 2 huge yellow hook")
    ap.add_argument("--pill2", default="YA HANDBRAKE KHEENCHOGE?", help="Option 2 white dilemma pill")
    ap.add_argument("--channel", default="", help="Optional channel name badge")
    args = ap.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    p1 = Image.open(args.img1).convert("RGB") if args.img1 else extract_frame(args.video, args.t1, out_dir / "_raw1.png")
    p2 = Image.open(args.img2).convert("RGB") if args.img2 else extract_frame(args.video, args.t2, out_dir / "_raw2.png")

    th1 = build_thumb_1(p1, args.top1, args.big1, args.channel)
    th2 = build_thumb_2(p2, args.top2, args.big2, args.pill2, args.channel)

    f1 = out_dir / "thumbnail_option_1.jpg"
    f2 = out_dir / "thumbnail_option_2.jpg"
    th1.save(f1, quality=95)
    th2.save(f2, quality=95)

    # Side-by-side preview sheet so user can visually pick Option 1 vs Option 2!
    w, h = th1.size
    pw, ph = 540, int(540 * h / w)
    sheet = Image.new("RGB", (pw * 2 + 24, ph + 68), (12, 16, 28))
    sheet.paste(th1.resize((pw, ph), Image.LANCZOS), (0, 68))
    sheet.paste(th2.resize((pw, ph), Image.LANCZOS), (pw + 24, 68))
    sd = ImageDraw.Draw(sheet)
    fl = load_bold_font(28)
    sd.text((pw // 2, 34), "OPTION 1 — CLASSIC BOLD HOOK", font=fl, fill=(250, 204, 21), anchor="mm")
    sd.text((pw + 24 + pw // 2, 34), "OPTION 2 — DILEMMA PILL HOOK", font=fl, fill=(250, 204, 21), anchor="mm")
    preview = out_dir / "thumbnails_2x_preview.jpg"
    sheet.save(preview, quality=94)

    (out_dir / "_raw1.png").unlink(missing_ok=True)
    (out_dir / "_raw2.png").unlink(missing_ok=True)
    print(f"OK: Generated 2 viral thumbnails -> {f1}, {f2} (preview: {preview})")


if __name__ == "__main__":
    main()
