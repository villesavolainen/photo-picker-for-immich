import os
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(HERE, 'work'), exist_ok=True)
os.chdir(os.path.join(HERE, 'work'))
W, H = 1600, 900
F = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
def font(w, s): return ImageFont.truetype(F % w, s)
BG = (17, 19, 22); MUTED = (150, 156, 166); ACCENT = (245, 166, 35)
logo = Image.open(os.path.join(HERE, '..', '..', '..', 'resources', 'icon.png')).convert('RGBA')
def centered(d, y, text, f, fill):
    w = d.textlength(text, font=f); d.text(((W - w) / 2, y), text, font=f, fill=fill)
def card(path, lines, logo_size, logo_y):
    img = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(img)
    l = logo.resize((logo_size, logo_size), Image.LANCZOS); img.paste(l, ((W - logo_size) // 2, logo_y), l)
    for y, text, f, fill in lines: centered(d, y, text, f, fill)
    img.save(path)
card('title.png', [
    (430, 'Photo Picker for Immich', font('Bold', 68), (240, 242, 245)),
    (530, 'Drag original photos from your Immich server', font('Regular', 34), MUTED),
    (578, 'into any desktop app, such as photobook software', font('Regular', 34), MUTED)], 200, 190)
card('end.png', [
    (360, 'Photo Picker for Immich', font('Bold', 56), (240, 242, 245)),
    (450, 'Windows app · English and Finnish · free for noncommercial use', font('Regular', 30), MUTED),
    (540, 'github.com/villesavolainen/photo-picker-for-immich', font('SemiBold', 34), ACCENT),
    (600, 'Download the installer from Releases', font('Regular', 28), MUTED)], 140, 170)
CAPS = {
 'browse': 'Browse your Immich library: timeline, albums, people and places',
 'collect': 'Add photos to the basket. The originals download in the background.',
 'mini': 'Switch to the mini basket. It stays on top of the app you are working in.',
 'drag': 'Drag photos straight into the other app. It gets the original files.',
 'dragall': 'Or drag them all at once. Used photos are marked.',
 'back': 'Double-click the mini basket to return to the full view.',
}
f = font('Medium', 30)
for k, text in CAPS.items():
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    tw = d.textlength(text, font=f); pw, ph = tw + 56, 64; x0 = (W - pw) / 2; y0 = H - 40 - ph
    d.rounded_rectangle([x0, y0, x0 + pw, y0 + ph], 14, fill=(14, 16, 19, 225))
    d.text(((W - tw) / 2, y0 + 14), text, font=f, fill=(245, 246, 248))
    img.save(f'cap_{k}.png')
print('ok')
