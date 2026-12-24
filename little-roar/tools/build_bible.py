#!/usr/bin/env python3
"""Builds assets/bible/{en,es}/<book>.json and index.json, and tests them.

  python3 tools/build_bible.py --en DIR --es DIR   build from unzipped USFM folders, then check
  python3 tools/build_bible.py --fetch             download the two zips from eBible.org, build, then check
  python3 tools/build_bible.py --check             check what is in assets/bible (completeness, verses, guide)

Sources (both public domain, stated in the copr.htm inside each zip):
  English: World English Bible Updated, 66 books  https://ebible.org/Scriptures/engwebp_usfm.zip
  Spanish: Reina-Valera 1909                      https://ebible.org/Scriptures/spaRV1909_usfm.zip

File format: {"id":"psa","n":"Psalms","c":[[heading, verse1, verse2, ...], ...]}
Inside a verse:  ^ new paragraph   | poetry line   > indented poetry line   _ blank line
                 {..} words of Jesus   @..@ speaker label. A verse the translation leaves out is "".
The words are never changed; only footnotes, cross-references and study tags are left out.
"""
import argparse, glob, io, json, os, re, sys, tempfile, urllib.request, zipfile
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'bible')
URLS = {'en': 'https://ebible.org/Scriptures/engwebp_usfm.zip', 'es': 'https://ebible.org/Scriptures/spaRV1909_usfm.zip'}
BOOKS = """GEN 50 Genesis|Génesis;EXO 40 Exodus|Éxodo;LEV 27 Leviticus|Levítico;NUM 36 Numbers|Números;DEU 34 Deuteronomy|Deuteronomio
JOS 24 Joshua|Josué;JDG 21 Judges|Jueces;RUT 4 Ruth|Rut;1SA 31 1 Samuel|1 Samuel;2SA 24 2 Samuel|2 Samuel;1KI 22 1 Kings|1 Reyes
2KI 25 2 Kings|2 Reyes;1CH 29 1 Chronicles|1 Crónicas;2CH 36 2 Chronicles|2 Crónicas;EZR 10 Ezra|Esdras;NEH 13 Nehemiah|Nehemías
EST 10 Esther|Ester;JOB 42 Job|Job;PSA 150 Psalms|Salmos;PRO 31 Proverbs|Proverbios;ECC 12 Ecclesiastes|Eclesiastés
SNG 8 Song of Songs|Cantares;ISA 66 Isaiah|Isaías;JER 52 Jeremiah|Jeremías;LAM 5 Lamentations|Lamentaciones;EZK 48 Ezekiel|Ezequiel
DAN 12 Daniel|Daniel;HOS 14 Hosea|Oseas;JOL 3 Joel|Joel;AMO 9 Amos|Amós;OBA 1 Obadiah|Abdías;JON 4 Jonah|Jonás;MIC 7 Micah|Miqueas
NAM 3 Nahum|Nahúm;HAB 3 Habakkuk|Habacuc;ZEP 3 Zephaniah|Sofonías;HAG 2 Haggai|Hageo;ZEC 14 Zechariah|Zacarías;MAL 4 Malachi|Malaquías
MAT 28 Matthew|Mateo;MRK 16 Mark|Marcos;LUK 24 Luke|Lucas;JHN 21 John|Juan;ACT 28 Acts|Hechos;ROM 16 Romans|Romanos
1CO 16 1 Corinthians|1 Corintios;2CO 13 2 Corinthians|2 Corintios;GAL 6 Galatians|Gálatas;EPH 6 Ephesians|Efesios
PHP 4 Philippians|Filipenses;COL 4 Colossians|Colosenses;1TH 5 1 Thessalonians|1 Tesalonicenses;2TH 3 2 Thessalonians|2 Tesalonicenses
1TI 6 1 Timothy|1 Timoteo;2TI 4 2 Timothy|2 Timoteo;TIT 3 Titus|Tito;PHM 1 Philemon|Filemón;HEB 13 Hebrews|Hebreos;JAS 5 James|Santiago
1PE 5 1 Peter|1 Pedro;2PE 3 2 Peter|2 Pedro;1JN 5 1 John|1 Juan;2JN 1 2 John|2 Juan;3JN 1 3 John|3 Juan;JUD 1 Jude|Judas;REV 22 Revelation|Apocalipsis"""
BOOKS = [(m[0], int(m[1]), *m[2].split('|')) for m in (b.split(' ', 2) for b in re.split(r'[;\n]', BOOKS))]


def parse(path):
    s = open(path, encoding='utf-8-sig').read()
    s = re.sub(r'\\f .*?\\f\*|\\x .*?\\x\*|\\\+?(?:rq|fig) .*?\\\+?(?:rq|fig)\*', '', s, flags=re.S)
    s = re.sub(r'\\\+?w (.*?)(?:\|[^\\]*)?\\\+?w\*', r'\1', s, flags=re.S)
    s = s.replace('\\wj*', '}').replace('\\wj ', '{')
    s = re.sub(r'\\\+?(?:add|qs|bk|k|nd|wh|tl|it|bd|sc)(?:\*| )', '', s)
    chapters, cur, pre, head = [], None, '', False
    for m in re.finditer(r'\\([a-z]+)(\d*) ?([^\\]*)', s):
        tag, num, txt = m[1], m[2], re.sub(r'\s+', ' ', m[3])
        if tag == 'c':
            chapters.append(['']); cur, pre = chapters[-1], ''
            continue
        if cur is None: continue
        if tag == 'v':
            n, txt = re.match(r'(\d+) ?(.*)', txt, re.S).groups()
            while len(cur) < int(n): cur.append('')
            assert len(cur) == int(n), (path, len(chapters), n)
            cur.append(pre + txt); pre = ''
            continue
        if tag in ('cl', 'ms', 's', 'is', 'ip', 'cp', 'mt'): continue
        if tag == 'd': cur[0] = (cur[0] + ' ' + txt.strip()).strip(); continue
        mark = {'p': '^', 'm': '^', 'pi': '^', 'mi': '^', 'nb': '', 'li': '^', 'b': '_', 'q': '|' if num in ('', '1') else '>', 'sp': '@'}[tag]
        if tag == 'sp': pre += '@' + txt.strip() + '@'; continue
        if txt.strip():                                   # text that goes on inside the same verse
            cur[-1] += pre + mark + txt.lstrip(); pre = ''
        else: pre += mark
    for c in chapters:
        for i, v in enumerate(c):
            v = re.sub(r'\s+', ' ', v)
            v = re.sub(r' \}(?=\s*(?:$|[\^|>_]))', '}', v)
            v = re.sub(r' ?([\^|>_]) ?', r'\1', v).replace(' @', '@')
            c[i] = re.sub(r'\s+([,.;:?!”’)])', r'\1', v).replace('{ ', ' {').strip()
    return chapters


def build(lang, src):
    out = os.path.join(ROOT, lang); os.makedirs(out, exist_ok=True)
    for code, n, en, es in BOOKS:
        f, = glob.glob(os.path.join(src, f'*-{code}*.usfm'))
        d = {'id': code.lower(), 'n': en if lang == 'en' else es, 'c': parse(f)}
        json.dump(d, open(os.path.join(out, code.lower() + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    idx = [{'id': c.lower(), 'en': en, 'es': es, 'c': n} for c, n, en, es in BOOKS]
    json.dump(idx, open(os.path.join(ROOT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def plain(v): return re.sub(r'\s+', ' ', re.sub(r'[\^|>_]', ' ', re.sub(r'@.*?@|[{}]', '', v))).strip()


def load(lang): return {c.lower(): json.load(open(os.path.join(ROOT, lang, c.lower() + '.json'), encoding='utf-8')) for c, *_ in BOOKS}


SPOT = {'en': [('gen', 1, 1, 'In the beginning, God created the heavens and the earth.'), ('psa', 23, 1, 'The LORD is my shepherd; I shall lack nothing.'),
               ('jhn', 3, 16, 'For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life.'),
               ('jhn', 11, 35, 'Jesus wept.'), ('rev', 22, 21, 'The grace of the Lord Jesus Christ be with all the saints. Amen.')],
        'es': [('gen', 1, 1, 'EN el principio crió Dios los cielos y la tierra.'), ('psa', 23, 1, 'Salmo de David. JEHOVÁ es mi pastor; nada me faltará.'),
               ('jhn', 3, 16, 'Porque de tal manera amó Dios al mundo, que ha dado á su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.'),
               ('jhn', 11, 35, 'Y lloró Jesús.'), ('rev', 22, 21, 'La gracia de nuestro Señor Jesucristo sea con todos vosotros. Amén.')]}


def check():
    bad = []
    def ok(c, msg):
        if not c: bad.append(msg)
    idx = json.load(open(os.path.join(ROOT, 'index.json'), encoding='utf-8'))
    ok(len(idx) == 66 and sum(b['c'] for b in idx) == 1189, 'index is not 66 books / 1189 chapters')
    B = {}
    for lang in ('en', 'es'):
        B[lang] = b = load(lang)
        chapters = verses = 0; empty = []
        for code, n, *_ in BOOKS:
            c = b[code.lower()]['c']; ok(len(c) == n, f'{lang} {code}: {len(c)} chapters, expected {n}'); chapters += len(c)
            for i, ch in enumerate(c):
                ok(len(ch) > 1, f'{lang} {code} {i+1} has no verses')
                for v, t in enumerate(ch[1:], 1):
                    verses += 1
                    if not plain(t): empty.append(f'{code} {i+1}:{v}')
                    ok('\\' not in t and 'strong=' not in t and t.count('{') == t.count('}'), f'{lang} {code} {i+1}:{v} leftover markup: {t[:80]}')
        for bk, c, v, want in SPOT[lang]:
            got = plain(b[bk]['c'][c-1][v]); ok(got == want, f'{lang} {bk} {c}:{v}\n   got  {got}\n   want {want}')
        ok(chapters == 1189, f'{lang}: {chapters} chapters'); ok(verses >= 31086, f'{lang}: only {verses} verses')
        print(f'{lang}: {len(b)} books, {chapters} chapters, {verses} verses, left out by the translation: {empty or "none"}')
    diff = [f'{c} {i+1}: {len(x)-1}/{len(y)-1}' for c, *_ in BOOKS for i, (x, y) in enumerate(zip(B['en'][c.lower()]['c'], B['es'][c.lower()]['c'])) if len(x) != len(y)]
    print('chapters where the two languages number verses differently:', diff or 'none')
    g = os.path.join(ROOT, 'guide.json')
    if os.path.exists(g): guide_check(json.load(open(g, encoding='utf-8')), B, ok)
    print('\n'.join(bad) if bad else 'ALL CHECKS PASSED'); return not bad


def passage(B, ref):
    """'luk 2:1-20' -> list of verse texts (raises if any verse does not exist)"""
    m = re.fullmatch(r'(\w+) (\d+):(\d+)(?:-(\d+))?', ref); bk, c, a, z = m[1], int(m[2]), int(m[3]), int(m[4] or m[3])
    assert 1 <= a <= z
    ch = B[bk]['c'][c-1]; assert c >= 1 and z < len(ch), ref
    return [plain(ch[v]) for v in range(a, z + 1)]


def guide_check(G, B, ok):
    """Every reference must exist in both Bibles and contain the words that prove it is the right passage."""
    n = 0
    items = [(s['id'], s['ref'], s['has']) for s in G['path']] + [(f"feel {f['id']}", p['ref'], p['has']) for f in G['feel'] for p in f['refs']] + [(p['id'], p['ref'], p['has']) for p in G['pray'] if 'ref' in p]
    for name, ref, has in items:
        for lang in ('en', 'es'):
            try: t = ' '.join(passage(B[lang], ref))
            except Exception as e: ok(False, f'{name}: {ref} does not resolve in {lang} ({e!r})'); continue
            w = has[0 if lang == 'en' else 1]; ok(len(w) > 5 and w in t, f'{name}: {ref} [{lang}] does not contain "{w}"\n   {t[:160]}'); n += 1
    ids = [s['id'] for s in G['path']]; ok(len(set(ids)) == len(ids), 'duplicate stop ids'); order = [b[0].lower() for b in BOOKS]
    for s in G['path']:
        for k in ('t', 'intro', 'ask'): ok(len(s[k]) == 2 and all(s[k]), f"{s['id']}: missing {k}")
        for x in s['intro']: ok(len(re.findall(r'[.!?](?=\s|$)', x)) == 2, f"{s['id']}: intro is not two sentences: {x}")
        for x in s['ask']: ok(x.count('?') == 1, f"{s['id']}: needs one question: {x}")
    print(f"guide: {len(ids)} pathway stops, {len(G['feel'])} feelings, {len(G['pray'])} prayers; {n} reference checks run")


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--en'); p.add_argument('--es'); p.add_argument('--fetch', action='store_true'); p.add_argument('--check', action='store_true')
    a = p.parse_args()
    if a.fetch:
        for lang, url in URLS.items():
            with tempfile.TemporaryDirectory() as t:
                zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(url).read())).extractall(t); build(lang, t)
    if a.en: build('en', a.en)
    if a.es: build('es', a.es)
    sys.exit(0 if check() else 1)
