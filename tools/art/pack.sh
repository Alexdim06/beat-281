#!/bin/sh
# Renders every picture and packs it for the game: sh tools/art/pack.sh <work dir>   (needs Blender, ffmpeg and cwebp; about 12 minutes)
# With SKIP=1 it only packs what is already rendered.
set -e
o=$1; here=$(dirname "$0"); out=$here/../../app/art; mkdir -p "$o" "$out"
if [ -z "$SKIP" ]; then
  blender -b -P "$here/scene.py" -- "$o" 3200; blender -b -P "$here/bots.py" -- "$o"
  blender -b -P "$here/props.py" -- gun "$o"; blender -b -P "$here/props.py" -- drone "$o"
fi
ff() { ffmpeg -v error -y "$@"; }
ff -i "$o/bot_aim.png" -i "$o/bot_lean.png" -i "$o/bot_hit.png" -i "$o/bot_mate.png" -filter_complex hstack=4 -frames:v 1 "$o/bots.png"
ff -i "$o/gun%02d.png" -vf "scale=760:545:flags=lanczos,tile=6x6:color=black@0" -frames:v 1 "$o/gun.png"
ff -i "$o/head%02d.png" -vf "tile=6x6:color=black@0" -frames:v 1 "$o/heads.png"
# frames are bank0-phase0, bank0-phase1, bank1-phase0 ...: columns are the bank, rows the rotor phase
ff -i "$o/drone%02d.png" -vf "scale=384:384:flags=lanczos,select='not(mod(n,2))',tile=9x1:color=black@0" -frames:v 1 "$o/d0.png"
ff -i "$o/drone%02d.png" -vf "scale=384:384:flags=lanczos,select='mod(n,2)',tile=9x1:color=black@0" -frames:v 1 "$o/d1.png"
ff -i "$o/d0.png" -i "$o/d1.png" -filter_complex vstack -frames:v 1 "$o/drone.png"
cwebp -quiet -q 80 -m 6 "$o/scene.png" -o "$out/scene.webp"
for n in bots gun drone; do cwebp -quiet -q 82 -alpha_q 90 -m 6 "$o/$n.png" -o "$out/$n.webp"; done
cwebp -quiet -q 84 -alpha_q 90 -m 6 "$o/body.png" -o "$out/hero.webp"; cwebp -quiet -q 80 -alpha_q 85 -m 6 "$o/heads.png" -o "$out/heads.webp"
ls -l "$out"
