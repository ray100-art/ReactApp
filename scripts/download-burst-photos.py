"""Download the curated real-photo candidates; reruns skip existing JPEGs."""
import concurrent.futures
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/images/products/burst'

def download(row):
    url = 'https://burst.shopifycdn.com/photos/' + row['slug'] + '.jpg?width=1200&format=pjpg&exif=0&iptc=0'
    target = OUT / (row['slug'] + '.jpg')
    try:
        if not target.exists():
            with urllib.request.urlopen(url, timeout=30) as response:
                data = response.read()
            if not data.startswith(b'\xff\xd8'):
                raise ValueError('Not a JPEG')
            target.write_bytes(data)
        return {**row, 'source': url, 'bytes': target.stat().st_size}
    except Exception as error:
        print(row['slug'], type(error).__name__, flush=True)
        return None

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    records = json.loads((ROOT / 'artifacts/burst-candidates.json').read_text())
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        downloaded = [r for r in pool.map(download, records) if r]
    (ROOT / 'artifacts/burst-downloaded.json').write_text(json.dumps(downloaded, indent=2))
    print('Downloaded:', len(downloaded), flush=True)
