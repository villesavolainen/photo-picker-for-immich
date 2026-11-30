# Joins the title card, the recording (with captions) and the end card into ../demo.mp4 and ../demo.gif.
import json, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(os.path.join(HERE, 'work'))
marks = json.load(open('marks.json'))
end = [t for t, k in marks if k == 'end'][0] + 0.6
enc = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30']
def run(args, out):
    tmp = out.replace('.mp4', '.tmp.mp4')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y'] + args + enc + [tmp], check=True)
    os.rename(tmp, out)
run(['-framerate', '30', '-i', 'title.png', '-vf', 'format=yuv420p,loop=-1:1,trim=duration=3.6,fade=in:st=0:d=0.3,fade=out:st=3.2:d=0.4'], 's1.mp4')
inputs, chain, filt = ['-i', 'raw.mp4'], '[0:v]', []
caps = [m for m in marks if m[1] != 'end']
for i, (t, k) in enumerate(caps):
    nxt = marks[marks.index([t, k]) + 1][0]
    inputs += ['-i', f'cap_{k}.png']
    filt.append(f"{chain}[{i + 1}:v]overlay=0:0:enable='between(t,{t + 0.2},{nxt - 0.15})'[v{i}]")
    chain = f'[v{i}]'
filt.append(f"{chain}trim=duration={end},setpts=PTS-STARTPTS,fade=in:st=0:d=0.4,fade=out:st={end - 0.4}:d=0.4,format=yuv420p[out]")
run(inputs + ['-filter_complex', ';'.join(filt), '-map', '[out]'], 's2.mp4')
run(['-framerate', '30', '-i', 'end.png', '-vf', 'format=yuv420p,loop=-1:1,trim=duration=4.5,fade=in:st=0:d=0.4'], 's3.mp4')
open('list.txt', 'w').write("file 's1.mp4'\nfile 's2.mp4'\nfile 's3.mp4'\n")
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', '-movflags', '+faststart', 'demo.tmp.mp4'], check=True)
os.replace('demo.tmp.mp4', os.path.join(HERE, '..', 'demo.mp4'))
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(HERE, '..', 'demo.mp4'), '-vf',
                'fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
                os.path.join(HERE, '..', 'demo.gif')], check=True)
