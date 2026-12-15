"""Refresh versioned shared assets after edits. Run before pushing to Pages."""
from pathlib import Path
from hashlib import sha256
import re
root = Path(__file__).resolve().parent.parent
version = {n: sha256((root/n).read_bytes()).hexdigest()[:12] for n in ('font.css','shop.css','poster.css','storefront.css','catalog.js','shop.js')}
for page in [*root.rglob('index.html'),root/'404.html']:
    s = page.read_text()
    for name, digest in version.items():
        s = re.sub(r'((?:href|src)="/'+re.escape(name)+r')(?:\?v=\w+)?(")',r'\1?v='+digest+r'\2',s)
    page.write_text(s)
