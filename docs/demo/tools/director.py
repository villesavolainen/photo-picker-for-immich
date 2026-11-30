import time, sys, json, subprocess
import os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.chdir(os.path.join(HERE, 'work'))
from ctl import *
marks = []
keep_mini_on_top()
rec = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'x11grab', '-framerate', '30', '-draw_mouse', '1',
                        '-video_size', '1600x900', '-i', ':99', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16',
                        '-pix_fmt', 'yuv420p', 'raw.mp4'], stdin=subprocess.PIPE)
time.sleep(1.0)
T0 = time.time()
def mark(key): marks.append((round(time.time() - T0, 2), key)); print(marks[-1], flush=True)
def wait(s): time.sleep(s)
try:
    move(760, 470, 0.1)
    mark('browse'); wait(1.2)
    move(700, 520, 0.8); scroll(8, 0.07); wait(0.8); scroll(-8, 0.05); wait(0.5)
    click(*center("text=Albums"), 0.8); wait(1.4)
    click(*center(".card"), 0.8); wait(1.6)
    mark('collect')
    click(*center("text=Select day (7)"), 0.9); wait(0.9)
    click(*center("text=Add to basket"), 0.9); wait(4.2)
    mark('mini')
    move(*center("text=Mini basket"), 1.0); wait(0.6); click(*POS, 0.1); wait(2.4)
    mark('drag')
    drag(center('.mtile', 'mini', 0), (570, 380), 1.5); wait(1.2)
    drag(center('.mtile', 'mini', 1), (936, 340), 1.3); wait(1.4)
    mark('dragall')
    drag(center('.mini-all', 'mini'), (1000, 470), 1.5); wait(2.6)
    mark('back')
    x, y, w, h = rect('.mtile', 'mini', 2)
    dblclick(int(x + w / 2), int(y + h + 4), 1.0); wait(2.6)
    mark('end')
finally:
    rec.stdin.write(b'q'); rec.stdin.flush(); rec.wait()
    json.dump(marks, open('marks.json', 'w'))
