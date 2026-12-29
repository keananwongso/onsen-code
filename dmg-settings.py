"""Finder layout for the Apple Silicon preview. Run via npm run dmg."""
from subprocess import run

files = ["dist/Onsen Code-darwin-arm64/Onsen Code.app"]
run(["/usr/bin/codesign", "--verify", "--deep", "--strict", files[0]], check=True)
symlinks = {"Applications": "/Applications"}
icon = "Onsen Code.icns"
window_rect = ((240, 180), (560, 300))
icon_size = 104
text_size = 14
icon_locations = {"Onsen Code.app": (138, 133), "Applications": (422, 133)}
background = "dist/install.png"
run([
    "magick", "-size", "560x300", "xc:#faf8f1",
    "-fill", "#246759", "-draw",
    "roundrectangle 239,130 313,136 3,3 polygon 296,112 319,133 296,154 290,148 306,133 290,118",
    "-gravity", "South", "-font", "/System/Library/Fonts/Helvetica.ttc",
    "-pointsize", "17", "-annotate", "+0+38",
    "Drag Onsen Code to Applications", background,
], check=True)
