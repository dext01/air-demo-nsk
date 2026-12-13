"""Run after editing font.css, shop.css or poster.css, before deploying Pages."""
from pathlib import Path
import re
from hashlib import sha256
root = Path(__file__).resolve().parent.parent
sources = ['font.css','shop.css','poster.css']
css = '\n'.join((root/name).read_text() for name in sources)
def asset(match):
    path = match[1].strip("'\" ")
    if path.startswith(('/', 'data:', 'https:', '#')):
        return match[0]
    assert (root/path).is_file(), path
    return 'url("/air-demo-nsk/'+path+'")'
css = re.sub(r'url\(([^)]+)\)',asset,css)
assert '</style' not in css.lower() and len(css)>28000
styles = '<style id="air-base">\n'+css+'\n</style>'
old = ''.join('<link rel="stylesheet" href="/air-demo-nsk/'+name+'">' for name in sources)
version = sha256((root/'shop.js').read_bytes()).hexdigest()[:10]
for page in root.rglob('index.html'):
    s = page.read_text()
    if old in s:
        s = s.replace(old, styles)
    else:
        s = re.sub('<style id="air-base">.*?</style>',lambda _:styles,s,flags=re.S)
    assert s.count(styles)==1 and 'rel="stylesheet"' not in s,page
    s = re.sub(r'src="/air-demo-nsk/shop.js(?:\?v=[a-f0-9]+)?"','src="/air-demo-nsk/shop.js?v='+version+'"',s)
    page.write_text(s)
