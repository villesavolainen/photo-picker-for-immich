# Demo video

`demo.mp4` (full quality) and `demo.gif` (shown in the README) are recorded from the real app running against the mock Immich server (`test/mock-server.ts`). The photos are generated illustrations, and the photobook editor is a small example app made for the video (`tools/target/`), so the drag into it is a real file drop between two programs.

## Recording it again

Linux with Xvfb, ffmpeg (with x11grab), Python 3 with Pillow and python-xlib, and the Inter font.

```bash
npm run build                         # in the repository root
cd docs/demo/tools
python3 gen_photos.py                 # demo photos into work/photos
python3 cards.py                      # title card, end card and captions
./up.sh                               # virtual display :99, mock server, example app, Photo Picker
python3 director.py                   # plays the story and records work/raw.mp4
python3 render.py                     # ../demo.mp4 and ../demo.gif
```

`director.py` finds buttons by their text, so update it if the UI changes. There is no window manager under Xvfb, so `picker.cjs` turns minimizing into hiding and `ctl.py` keeps the mini basket on top. `work/` is not committed.
