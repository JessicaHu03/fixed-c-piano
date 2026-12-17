"""Install the browser scanner locally. Run once when setting up a fresh checkout."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import subprocess

ROOT = Path(__file__).resolve().parents[1] / "public/runtime"
PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.7/full/"
ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/"
MODELS = "https://dsalex1.github.io/sheetscan/"


def save(item):
    base, folder, name, digest = item
    dest = ROOT / folder / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and (not digest or hashlib.sha256(dest.read_bytes()).hexdigest() == digest):
        return dest
    temp = dest.with_suffix(dest.suffix + ".part")
    subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "2",
                    base + name, "-o", str(temp)], check=True)
    if digest and hashlib.sha256(temp.read_bytes()).hexdigest() != digest:
        raise RuntimeError(f"Unexpected checksum for {name}")
    temp.replace(dest)
    return dest


lock = save((PYODIDE, "pyodide", "pyodide-lock.json", None))
packages = json.loads(lock.read_text())["packages"]
files = [(PYODIDE, "pyodide", name, None) for name in
         ("pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip")]
for name in ("numpy", "opencv-python", "pillow", "typing-extensions"):
    package = packages[name]
    files.append((PYODIDE, "pyodide", package["file_name"], package["sha256"]))
files += [(ORT, "ort", name, None) for name in
          ("ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm")]
files += [(MODELS, "sheetscan", name, None) for name in
          ("homr.zip", "models/segnet.onnx", "models/encoder.onnx", "models/decoder.onnx")]
with ThreadPoolExecutor(max_workers=5) as pool:
    for path in pool.map(save, files):
        print(path.relative_to(ROOT), flush=True)
