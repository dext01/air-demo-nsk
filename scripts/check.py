"""Validate links, metadata, SKU coverage, images and static quotes before publishing."""
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree
from bs4 import BeautifulSoup
import json

root = Path(__file__).resolve().parent.parent
domain = 'https://rovno22.ru'
pages = {('/' + str(f.relative_to(root)))[:-10]: BeautifulSoup(f.read_text(), 'html.parser')
         for f in root.rglob('index.html')}
catalog = json.loads((root/'catalog.js').read_text().partition('=')[2].rstrip(';\n'))
models = {m['id']: m for m in catalog}
assert len(models) == len(catalog)
sitemap = {x.text for x in ElementTree.parse(root/'sitemap.xml').iter() if x.tag.endswith('loc')}
assert sitemap == {domain+path for path,doc in pages.items() if not doc.select_one('meta[name=robots][content*=noindex]')}
for selector in ['title','meta[name=description]']:
    assert len({str(doc.select_one(selector)) for doc in pages.values()}) == len(pages)
for path,doc in pages.items():
    assert len(doc.select('h1')) == 1 and doc.select_one('[rel=canonical]')['href'] == domain+path, path
    assert doc.select_one('script[src^="/catalog.js"]') and doc.select_one('script[src^="/shop.js"]')
    for img in doc.select('img'):
        assert all(img.has_attr(attr) for attr in ('width','height','alt')), path
    for a in doc.select('[href], [src], [action]'):
        href = a.get('href',a.get('src',a.get('action')))
        dest = urlsplit(urljoin(domain+path,href))
        if dest.scheme in ['mailto','tel','sms','data']: continue
        assert dest.netloc == 'rovno22.ru', (path,href)
        assert dest.path in pages or (root/dest.path.lstrip('/')).is_file(),(path,href)
        if dest.fragment: assert pages[dest.path].find(id=dest.fragment), (path,href)
    for script in doc.select('script[type="application/ld+json"]'): json.loads(script.string)
for i,m in models.items():
    doc = pages[f'/product/{i}/']
    assert len(doc.select('[data-view]')) == 3
    assert m['noise'] and len(m['prices']) == 4 and all(len(row)==12 for row in m['prices'])
    assert int(''.join(c for c in doc.select_one('#sum').text if c.isdigit())) == m['price'] + m['prices'][0][2]
    assert not m['sku'].startswith('AS') or (m['out'] and m['out'] in doc.get_text())
    obj = next(x for x in [json.loads(s.string) for s in doc.select('script[type="application/ld+json"]')] if x['@type']=='Product')
    assert obj['offers']['price']==m['price'] and obj['sku']==m['sku']
for path,group in [('/catalog/',models),('/category/quiet/',[i for i,m in models.items() if m['noise']<=23])]:
    assert set(group)=={int(x['data-p']) for x in pages[path].select('.card')},path
print(f'OK · {len(pages)} pages · {len(sitemap)} canonical sitemap URLs · {len(models)} models')
