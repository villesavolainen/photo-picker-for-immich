import json, time, urllib.request, subprocess, os, math
from Xlib import X, display
from Xlib.ext import xtest
D = display.Display(':99')
def call(**kw):
    r = urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:9999', data=json.dumps(kw).encode(), headers={'X-Demo': '1'}), timeout=20)
    j = json.loads(r.read())
    if not j['ok']: raise RuntimeError(j['err'])
    return j.get('out')
def js(code, win='main'): return call(win=win, code=code)
def bounds(win='main'): return call(win=win, op='bounds')
def rect(sel, win='main', index=0):
    b = bounds(win)
    if sel.startswith('text='):
        q = json.dumps(sel[5:])
        finder = f"[...document.querySelectorAll('button,a,[role=button],.nav-item,label')].filter(b=>b.offsetParent&&b.textContent.trim().startsWith({q}))[{index}]"
    else:
        finder = f"[...document.querySelectorAll({json.dumps(sel)})][{index}]"
    r = js(f"(()=>{{const e={finder}; if(!e) return null; e.scrollIntoView({{block:'nearest'}}); const r=e.getBoundingClientRect(); return [r.x,r.y,r.width,r.height]}})()", win)
    if r is None: raise RuntimeError('no element ' + sel)
    return (b['x'] + r[0], b['y'] + r[1], r[2], r[3])
def center(sel, win='main', index=0, fx=0.5, fy=0.5):
    x, y, w, h = rect(sel, win, index); return (int(x + w * fx), int(y + h * fy))
POS = [800, 450]
def move(x, y, dur=0.6):
    sx, sy = POS; n = max(2, int(dur * 60))
    for i in range(1, n + 1):
        t = i / n; e = t * t * (3 - 2 * t)
        xtest.fake_input(D, X.MotionNotify, x=int(sx + (x - sx) * e), y=int(sy + (y - sy) * e)); D.sync(); time.sleep(dur / n)
    POS[:] = [x, y]
def down(): xtest.fake_input(D, X.ButtonPress, 1); D.sync()
def up(): xtest.fake_input(D, X.ButtonRelease, 1); D.sync()
def click(x, y, dur=0.6): move(x, y, dur); time.sleep(0.15); down(); time.sleep(0.08); up()
def dblclick(x, y, dur=0.6): move(x, y, dur); time.sleep(0.15); down(); up(); time.sleep(0.08); down(); up()
def drag(a, b, dur=1.4):
    move(*a, 0.5); time.sleep(0.2); down(); time.sleep(0.15)
    # Small steps first so the drag starts, then the long move, then a short pause before dropping.
    for i in range(1, 8):
        xtest.fake_input(D, X.MotionNotify, x=a[0] + i * 3, y=a[1] + i * 2); D.sync(); time.sleep(0.03)
    POS[:] = [a[0] + 21, a[1] + 14]
    move(*b, dur); 
    for i in range(6): xtest.fake_input(D, X.MotionNotify, x=b[0] + (i % 2), y=b[1]); D.sync(); time.sleep(0.05)
    time.sleep(0.3); up()
def scroll(n, delay=0.05):
    btn = 5 if n > 0 else 4
    for _ in range(abs(n)): xtest.fake_input(D, X.ButtonPress, btn); xtest.fake_input(D, X.ButtonRelease, btn); D.sync(); time.sleep(delay)

import threading
def keep_mini_on_top():
    """No window manager: raise the mini basket's X window above the other apps, like always-on-top."""
    d2 = display.Display(':99'); root = d2.screen().root
    def loop():
        while True:
            try:
                b = bounds('mini')
                if b and b['visible']:
                    for w in root.query_tree().children:
                        g = w.get_geometry(); a = w.get_attributes()
                        if a.map_state == 2 and g.width == b['width'] and g.x == b['x'] and g.height > 100:
                            w.configure(stack_mode=X.Above); d2.sync()
            except Exception:
                pass
            time.sleep(0.1)
    threading.Thread(target=loop, daemon=True).start()
