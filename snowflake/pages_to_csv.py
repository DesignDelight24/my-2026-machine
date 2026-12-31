# Reads the public class pages (signed out) and writes two tables for Snowflake: classes.csv and words.csv.
# Only what a visitor can read goes in: number, title, date, address, and how often each word stands on the page.
# python -X utf8 pages_to_csv.py            pages are kept in ./pages so a second run does not load the site again
import csv, collections, concurrent.futures as cf, hashlib, html, json, pathlib, re, sys, time, urllib.request
HERE = pathlib.Path(__file__).resolve().parent
PAGES = HERE / 'pages'
PAGES.mkdir(exist_ok=True)
CLASSES = json.loads((HERE.parent / 'src' / 'classes.json').read_text(encoding='utf8'))


def load(url):
    base = url.split('#')[0]
    f = PAGES / (hashlib.sha1(base.encode()).hexdigest()[:16] + '.html')
    if not f.exists():
        for k in range(4):
            try:
                r = urllib.request.Request(base, headers={'User-Agent': 'Mozilla/5.0 (year page text count)'})
                f.write_bytes(urllib.request.urlopen(r, timeout=40).read())
                break
            except Exception as e:
                if k == 3:
                    return base, None, str(e)[:100]
                time.sleep(4 * (k + 1))
    return base, f.read_text(encoding='utf8', errors='replace'), ''


def text(h):
    m = re.search(r'<main\b.*?</main>', h, re.S | re.I)
    h = m.group(0) if m else h
    h = re.sub(r'<(script|style|noscript|svg|template|nav|footer|header)\b.*?</\1>', ' ', h, flags=re.S | re.I)
    return html.unescape(re.sub(r'<[^>]+>', ' ', h))


pages, bad = {}, []
with cf.ThreadPoolExecutor(4) as ex:
    for base, h, why in ex.map(load, sorted({c[3] for c in CLASSES}, key=lambda u: u.split('#')[0])):
        if h is None:
            bad.append((base, why))
        else:
            pages[base] = text(h)
WORD = re.compile(r"[a-z][a-z0-9]*(?:[.'’-][a-z0-9]+)*")
owners = collections.Counter(c[3].split('#')[0] for c in CLASSES)
with open(HERE / 'classes.csv', 'w', newline='', encoding='utf8') as f:
    w = csv.writer(f)
    w.writerow(['CLASS_NO', 'TITLE', 'PUBLISHED', 'URL', 'SHARED_PAGE'])
    for n, t, d, u in CLASSES:
        w.writerow([n, t, d, u, owners[u.split('#')[0]] > 1])
rows = total = 0
with open(HERE / 'words.csv', 'w', newline='', encoding='utf8') as f:
    w = csv.writer(f)
    w.writerow(['CLASS_NO', 'WORD', 'TIMES'])
    for n, t, d, u in CLASSES:
        base = u.split('#')[0]
        if owners[base] > 1 or base not in pages:
            continue  # one page that holds several classes says nothing about any one of them
        for word, k in sorted(collections.Counter(x.replace('’', "'") for x in WORD.findall(pages[base].lower())).items()):
            if 2 <= len(word) <= 30:
                w.writerow([n, word, k])
                rows += 1
                total += k
sizes = sorted((len(v.split()), k) for k, v in pages.items())
print('addresses', len(pages), 'failed', bad, '| shared', [(k, v) for k, v in owners.items() if v > 1])
print('word rows', rows, 'words', total, '| smallest', sizes[:4], '| largest', sizes[-2:])
sys.exit(1 if bad else 0)
