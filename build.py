#!/usr/bin/env python3
"""Build wrapped.meowlabs.id index.html from generator.html.

Fills __DEMO_DAILY__ from bento.html (routerDaily) and
/*__AI_WRAPPED_ENGINE__*/ from ai-wrapped/engine/ai-wrapped-engine.js
(V0.7: mesin dicabut dari generator.html, di-inline saat build supaya
situs live tetap satu file index.html). Writes the built file to
deploy-test/index.html (for local E2E/screenshots) and deploy-gen/index.html
(for deploy to VPS). Also syncs vendored web assets (fonts, js, wasm, images)
from the project root into deploy-test/.

GAGAL KERAS bila engine.js hilang atau placeholder tidak ada, supaya tidak
ada deploy halaman tanpa mesin.
"""
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))

src = open(os.path.join(ROOT, "generator.html")).read()
b = open(os.path.join(ROOT, "bento.html")).read()
daily = re.search(r"var routerDaily=(\{.*?\});", b, re.S).group(1)
gen = src.replace("__DEMO_DAILY__", daily)
assert "__DEMO_DAILY__" not in gen, "placeholder __DEMO_DAILY__ not filled"

ENGINE_PATH = os.path.join(ROOT, "engine", "ai-wrapped-engine.js")
if not os.path.isfile(ENGINE_PATH):
    sys.exit("BUILD GAGAL: engine.js hilang: " + ENGINE_PATH)
engine = open(ENGINE_PATH).read()
if "/*__AI_WRAPPED_ENGINE__*/" not in gen:
    sys.exit("BUILD GAGAL: placeholder /*__AI_WRAPPED_ENGINE__*/ tidak ada di generator.html")
if gen.count("/*__AI_WRAPPED_ENGINE__*/") != 1:
    sys.exit("BUILD GAGAL: placeholder /*__AI_WRAPPED_ENGINE__*/ muncul bukan 1x")
if "__AI_WRAPPED_ENGINE__" in engine:
    sys.exit("BUILD GAGAL: engine.js mengandung placeholder")
gen = gen.replace("/*__AI_WRAPPED_ENGINE__*/", engine)
assert "__AI_WRAPPED_ENGINE__" not in gen, "placeholder __AI_WRAPPED_ENGINE__ not filled"

for d in ("deploy-test", "deploy-gen"):
    os.makedirs(os.path.join(ROOT, d), exist_ok=True)
    open(os.path.join(ROOT, d, "index.html"), "w").write(gen)

for f in os.listdir(ROOT):
    if f.endswith((".woff2", ".js", ".wasm", ".png", ".jpg")) and f != "launch-card.png":
        shutil.copy(os.path.join(ROOT, f), os.path.join(ROOT, "deploy-test", f))
# Some vendored assets only live in deploy-gen/ (not the project root);
# sync those too so a fresh deploy-test/ is complete.
for f in os.listdir(os.path.join(ROOT, "deploy-gen")):
    if f.endswith((".woff2", ".js", ".wasm", ".png", ".jpg")):
        dst = os.path.join(ROOT, "deploy-test", f)
        if not os.path.exists(dst):
            shutil.copy(os.path.join(ROOT, "deploy-gen", f), dst)

print("built", len(gen))
