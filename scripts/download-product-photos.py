"""Download a bounded selection of Unsplash photographs for the demo catalogue.

Uses the original photographic assets (2015–2021), not generated images.
Run from anywhere: python scripts/download-product-photos.py
Only writes new-photo assets; does not overwrite existing catalogue photographs.
"""
import concurrent.futures
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/images/products/collection'
MANIFEST = ROOT / 'src/data/photo-collection.json'

def download(record):
    photo_id = record['photo']
    asset = record['asset']
    if not photo_id.startswith('photo') or not photo_id[5:].isdigit():
        raise ValueError('Invalid photo filename')
    url = f'https://images.unsplash.com/photo-{asset}?fit=max&w=1200&h=1200&q=85&fm=jpg'
    target = OUT / f'{photo_id}.jpg'
    try:
        if not target.exists():
            with urllib.request.urlopen(url, timeout=35) as response:
                content = response.read()
                if response.headers.get_content_type() != 'image/jpeg' or not content.startswith(b'\xff\xd8'):
                    raise ValueError('Not a JPEG photograph')
            target.write_bytes(content)
        return {'id': photo_id, 'asset': asset, 'source': url, 'bytes': target.stat().st_size}
    except Exception as error:
        print(f'{photo_id}: download failed ({type(error).__name__})', flush=True)
        return None

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    records = json.loads(MANIFEST.read_text(encoding='utf-8'))
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        downloaded = [r for r in pool.map(download, records) if r]
    (OUT / 'sources.json').write_text(json.dumps(downloaded, indent=2) + '\n', encoding='utf-8')
    print(f'Downloaded {len(downloaded)} photographs; {sum(r["bytes"] for r in downloaded) / 1048576:.1f} MB')

    if len(downloaded) != len(records):
        raise SystemExit('Some photographs could not be downloaded. Re-run to retry.')
