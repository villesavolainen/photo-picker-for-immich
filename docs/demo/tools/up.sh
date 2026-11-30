#!/bin/bash
# Starts the virtual display, the mock Immich, the example photobook app and Photo Picker.
pkill -x electron; pkill -x Xvfb; pkill -f "mock-server[.]ts"; sleep 1
HERE=$(cd "$(dirname "$0")" && pwd)
APP=$(cd "$HERE/../../.." && pwd)
mkdir -p "$HERE/work"
Xvfb :99 -screen 0 1600x900x24 -nolisten tcp >/dev/null 2>&1 &
sleep 1
(cd $APP && MOCK_PHOTOS=$HERE/work/photos MOCK_SLOW=2200 node --experimental-strip-types test/mock-server.ts >$HERE/work/mock.log 2>&1 &)
sleep 1.5
DISPLAY=:99 $APP/node_modules/.bin/electron --no-sandbox --disable-gpu $HERE/target/main.cjs >$HERE/work/target.log 2>&1 &
sleep 2
DISPLAY=:99 APP=$APP $APP/node_modules/.bin/electron --no-sandbox --disable-gpu $HERE/picker.cjs >$HERE/work/picker.log 2>&1 &
sleep 6
