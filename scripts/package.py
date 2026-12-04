"""Build a Chrome Web Store archive with only the extension's runtime files."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "manifest.json").read_text())
files = [
    "manifest.json", "background.js", "settings.js", "ui.css", "ui.js",
    manifest["action"]["default_popup"], manifest["options_page"],
    *manifest["icons"].values(),
]
files.extend(path.relative_to(root) for path in root.glob("_locales/*/messages.json"))
archive = root / "dist" / f"eazy-tab-control-{manifest['version']}.zip"
archive.parent.mkdir(exist_ok=True)
with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
    for name in sorted(map(str, files)):
        bundle.write(root / name, name)
print(archive)
