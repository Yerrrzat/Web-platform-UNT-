"""Parse ҰБТ informatics test versions (.docx) into the platform's JSON item format.

Usage: python3 parse.py <docx_dir> <out_dir> <media_dir>
Writes <out_dir>/NN.json per version and prints a validation report.
"""
import sys, os, re, json, glob
sys.path.insert(0, os.path.dirname(__file__))
from extract import blocks

IMG_RE = re.compile(r'\x00IMG:([^\x00]+)\x00')
QNUM_RE = re.compile(r'^\s*\*{0,2}(\d{1,2})\s*[.)]\s*(.*)$', re.S)
LETTER_OPT_RE = re.compile(r'^\s*([A-F])\s*\)\s*(.*)$', re.S)
NUM_OPT_RE = re.compile(r'^\s*([1-4])\s*[).]\s*(.*)$', re.S)
KEY_HEAD_RE = re.compile(r'^\s*(Жауаптар\s+кілті|Жауап\s+кілті|Жауаптар\b|Жауаптардың)', re.I)
HEADING_RE = re.compile(r'(бөлім|тапсырмалар|контекст|сәйкест|бірнеше дұрыс|бір дұрыс жауап)', re.I)
INSTR_RE = re.compile(r'^\s*(Әр тапсырма|A және B тармақ|Әрқайсысына|Құрылымы:|40 тапсырма|Аты-жөні)', re.I)

TYPE_BY_POS = lambda n: 'single' if n <= 25 else 'context' if n <= 30 else 'matching' if n <= 35 else 'multiple'
MAX_POINTS = {'single': 1, 'context': 1, 'matching': 2, 'multiple': 2}

# ---------------------------------------------------------------- topics
TOPICS = {
    'HW': 'Компьютер құрылғылары',
    'NET': 'Желілер және деректерді тасымалдау',
    'INFO': 'Ақпаратты өлшеу және кодтау',
    'NUM': 'Санау жүйелері',
    'LOG': 'Логика негіздері',
    'PYLOOP': 'Python: тармақталу және циклдер',
    'PYALG': 'Python: жолдар, тізімдер, функциялар, алгоритмдер',
    'OS': 'Операциялық жүйе және программалық қамтамасыз ету',
    'DB': 'Деректер қоры',
    'SQL': 'SQL сұраныстары',
    'AI': 'Жасанды интеллект, 3D және IT-стартап',
    'EXCEL': 'Электрондық кестелер (Excel)',
    'WEB': 'Web: HTML, CSS, JavaScript',
}
YCODE = {'01': 'HW', '02': 'NET', '03': 'INFO', '04': 'NUM', '05': 'LOG', '06': 'PYLOOP', '07': 'PYALG',
         '08': 'OS', '09': 'DB', '10': 'SQL', '11': 'AI', '12': 'EXCEL', '13': 'WEB'}
KEYWORDS = [  # first match wins
    ('WEB', r'\bweb\b|html|css|javascript'),
    ('AI', r'it өнім|маркетинг|алға жылжыт|бизнес|инвестор|стартап|startup'),
    ('OS', r'гипервизор|vmware|виртуал|инструменталдық|қолданбалы программа'),
    ('INFO', r'инфографика'),
    ('SQL', r'sql|select|сұраныс'),
    ('EXCEL', r'excel|ұяшық|формула|диаграмма|сілтеме|ЕСЛИ|СУММ|электрондық кесте'),
    ('WEB', r'html|css|javascript|js\b|веб|web|тег|селектор|форма|браузер|сайт'),
    ('DB', r'деректер қор|дқбж|кілт|өріс|кесте.*байланыс|реляци|access'),
    ('NUM', r'санау жүйе|екілік|сегіздік|оналтылық|цифр'),
    ('LOG', r'логика|ақиқат|өрнек'),
    ('INFO', r'кодтау|ақпарат көлем|ақпарат мөлшер|алфавит|өлшем бірлі|кескін|растр|бит|байт|дыбыс'),
    ('NET', r'желі|интернет|домен|ip|тасымалдау|өткізу|пошта|протокол|топология|сымсыз'),
    ('AI', r'жасанды|машиналық|нейрон|startup|стартап|3d|шынайылық|панорама|модельдеу'),
    ('OS', r'операциялық|файлдық жүйе|драйвер|программалық қамтамасыз|утилит|архив|қауіпсіздік|вирус|шифр'),
    ('HW', r'процессор|жад|құрылғы|жинақтауыш|аппараттық|сопроцессор|монитор|принтер|кэш'),
    ('PYLOOP', r'while|for\b|цикл|range|шарт|тармақ'),
    ('PYALG', r'python|жол|тізім|функция|рекурс|граф|сұрыптау|алгоритм|файл|сөздік|контекст|трассировка|түзету'),
]

def topic_from_text(t):
    s = (t or '').lower()
    for code, rx in KEYWORDS:
        if re.search(rx, s, re.I):
            return code
    return None

# ---------------------------------------------------------------- helpers
def clean(t):
    t = t.replace(' ', ' ')
    return t.strip()

def strip_md(t):
    return re.sub(r'^\*+|\*+$', '', t.strip())

def split_lines(p):
    """Split a paragraph into option-ish lines: newlines and tab-separated option runs."""
    out = []
    for line in p.split('\n'):
        parts = re.split(r'(?:\t+|(?<=\x00)|\s{3,})(?=\s*(?:[A-F]\s*\)|[1-4]\s*[).]\s))', line)
        for part in parts:
            if part.strip():
                out.append(part.strip('\t '))
    return out

def text_with_images(t):
    """returns (text_without_markers, [images])"""
    imgs = IMG_RE.findall(t)
    return clean(IMG_RE.sub('', t)), imgs

def looks_like_code(p):
    if p.get('mono'):
        return True
    t = p['t']
    if '\n' in t and re.search(r'(^|\n)\s*(def |for |while |if |print\(|return |import |[a-z_]\w*\s*=|<\w+|SELECT|FROM|UPDATE|let |var |document\.|\d\d\s{2})', t):
        return True
    return False

# ---------------------------------------------------------------- question section
def segment(bl):
    """split blocks into (question blocks, key blocks)"""
    for i, b in enumerate(bl):
        if b['k'] == 'p' and KEY_HEAD_RE.match(b['t']) and len(b['t']) < 60:
            return bl[:i], bl[i + 1:]
    return bl, []

def group_questions(qb):
    """returns dict n -> list of blocks (first block holds the stem), and context blocks"""
    qs = {}
    cur = None
    expected = 1
    context = []
    in_context_header = False
    seen_d = {}
    for b in qb:
        if b['k'] == 'p':
            t = b['t']
            m = QNUM_RE.match(t)
            first = split_lines(t)[0] if t.strip() else ''
            if cur is not None and cur <= 25 and expected <= 25 and LETTER_OPT_RE.match(first) and LETTER_OPT_RE.match(first).group(1) == 'A' and seen_d.get(cur):
                # options restart without a question number: the stem is missing
                n = expected; expected += 1
                tail = []
                while qs[cur] and qs[cur][-1]['k'] != 'stem' and not any(LETTER_OPT_RE.match(x) for x in split_lines(qs[cur][-1].get('t', '')) if qs[cur][-1]['k'] == 'p'):
                    tail.insert(0, qs[cur].pop())
                qs[n] = [{'k': 'stem', 't': ''}] + tail
                cur = n
            if cur is not None and t.strip() and any((LETTER_OPT_RE.match(x) or [None, None])[1] == 'D' for x in split_lines(t)):
                seen_d[cur] = True
            if m and int(m.group(1)) == expected and expected <= 40:
                n = expected
                expected += 1
                cur = n
                qs[n] = [{'k': 'stem', 't': m.group(2)}]
                in_context_header = False
                continue
            plain = clean(IMG_RE.sub('', t))
            # section headings
            if plain and len(plain) < 90 and HEADING_RE.search(plain) and (b['bold'] or plain[0].isdigit() or 'бөлім' in plain.lower()) and not LETTER_OPT_RE.match(plain):
                if re.search(r'контекст', plain, re.I) and expected == 26:
                    in_context_header = True
                    cur = None
                    # a "Контекст: title" heading keeps its title
                    title = re.sub(r'^.*?контекст[^:.]*[:.]\s*', '', plain, flags=re.I)
                    if title and title != plain:
                        context.append({'k': 'title', 't': title})
                    continue
                if expected in (26, 31, 36, 41) or cur is None:
                    cur = None
                    continue
            if INSTR_RE.match(plain) and cur is None:
                continue
            if expected == 26 and (in_context_header or cur is None) and not (cur and cur < 25):
                # everything between the context heading and Q26 is context
                if cur is None or in_context_header:
                    if plain.lower().startswith('контекст') and not in_context_header:
                        in_context_header = True
                        rest = re.sub(r'^контекст[.:]?\s*', '', plain, flags=re.I)
                        if rest:
                            context.append({'k': 'p', 't': rest, 'bold': b['bold'], 'mono': b['mono']})
                        continue
                    if in_context_header:
                        context.append(b)
                        continue
            if cur is not None:
                qs[cur].append(b)
            elif expected == 26 and not in_context_header and qs.get(25):
                # after Q25 options but no explicit heading yet
                context.append(b)
        else:  # table
            if expected == 26 and (in_context_header or cur is None):
                context.append(b)
            elif cur is not None:
                qs[cur].append(b)
    return qs, context

def to_blocks(items):
    """generic block list -> body blocks"""
    out = []
    for b in items:
        if b['k'] == 'title':
            continue
        if b['k'] == 'tbl':
            rows = [[clean(IMG_RE.sub('', c)) for c in r] for r in b['rows']]
            imgs = [m for r in b['rows'] for c in r for m in IMG_RE.findall(c)]
            if len(rows) == 1 and len(rows[0]) == 1:
                # single-cell table = code box
                out.append({'type': 'code', 'code': b['rows'][0][0].strip('\n')})
            elif rows and any(any(c for c in r) for r in rows):
                out.append({'type': 'table', 'headers': rows[0], 'rows': rows[1:]})
            for im in imgs:
                out.append({'type': 'image', 'src': im})
            continue
        t = b['t']
        txt, imgs = text_with_images(t)
        if looks_like_code(b) and txt:
            out.append({'type': 'code', 'code': IMG_RE.sub('', t).strip('\n')})
        elif txt:
            out.append({'type': 'text', 'text': strip_md(txt)})
        for im in imgs:
            out.append({'type': 'image', 'src': im})
    return out

def merge_code(bl):
    out = []
    for b in bl:
        if out and b['type'] == 'code' and out[-1]['type'] == 'code':
            out[-1] = {'type': 'code', 'code': out[-1]['code'] + '\n' + b['code']}
        else:
            out.append(b)
    return out

def parse_question(n, blist):
    """split a question's blocks into stem, body blocks, options / left items"""
    qtype = TYPE_BY_POS(n)
    stem_raw = blist[0]['t']
    stem, stem_imgs = text_with_images(stem_raw)
    body_src = []
    letters, numbers = [], []  # (id, text, imgs)
    mode = 'body'
    pending_label = None  # Aslan: bold "A" paragraph followed by code
    for b in blist[1:]:
        if b['k'] == 'tbl':
            rows = b['rows']
            # matching left items as table rows ["A", "..."]
            lab = [r for r in rows if len(r) == 2 and re.fullmatch(r'\s*[AB]\s*', r[0]) and r[1].strip()]
            if qtype == 'matching' and len(lab) == 2 and (len(lab) == len(rows) or any(len(r[1]) > 15 or '\n' in r[1] for r in lab)):
                for r in lab:
                    lid = r[0].strip()
                    tx, im = text_with_images(r[1])
                    is_code = '\n' in r[1] or bool(re.search(r'[=<>(){};]|SELECT', r[1]))
                    (letters if lid.isalpha() else numbers).append((lid, IMG_RE.sub('', r[1]).strip('\n'), im, is_code))
                rest = [r for r in rows if r not in lab]
                # split remaining rows into sub-tables at title rows like ["students", ""]
                cur_rows = []
                for r in rest:
                    if len(r) >= 2 and r[0].strip() and not any(c.strip() for c in r[1:]):
                        if cur_rows:
                            body_src.append({'k': 'tbl', 'rows': cur_rows}); cur_rows = []
                        body_src.append({'k': 'p', 't': r[0], 'bold': True, 'mono': False, 'num': False})
                    else:
                        cur_rows.append(r)
                if cur_rows:
                    body_src.append({'k': 'tbl', 'rows': cur_rows})
                continue
            body_src.append(b)
            continue
        t = b['t']
        if not t.strip():
            continue
        plain = clean(IMG_RE.sub('', t))
        if qtype == 'matching' and re.fullmatch(r'[AB]', plain) and b['bold']:
            pending_label = plain
            continue
        if pending_label:
            entry = (pending_label, IMG_RE.sub('', t).strip('\n'), IMG_RE.findall(t), looks_like_code(b))
            (letters if pending_label.isalpha() else numbers).append(entry)
            pending_label = None
            continue
        if re.fullmatch(r'\*{0,2}[12]\.\*{0,2}', plain) and qtype == 'matching':
            pending_label = plain.strip('*.')
            continue
        lines = split_lines(t) if not looks_like_code(b) or LETTER_OPT_RE.match(t) else [t]
        consumed = False
        for line in lines:
            lm = LETTER_OPT_RE.match(line)
            nm = NUM_OPT_RE.match(line)
            if lm and not looks_like_code({'t': line, 'mono': False}):
                tx, im = text_with_images(lm.group(2))
                letters.append((lm.group(1), tx, im, bool(b.get('mono')) and qtype == 'matching' and ('\n' in tx or len(tx) > 25)))
                consumed = True
                mode = 'opts'
            elif nm and (qtype == 'matching'):
                tx, im = text_with_images(nm.group(2))
                numbers.append((nm.group(1), tx, im, False))
                consumed = True
            elif mode == 'opts' and letters and not lm:
                # continuation of previous option text
                lid, tx, im, code = letters[-1]
                t2, im2 = text_with_images(line)
                letters[-1] = (lid, (tx + ' ' + t2).strip(), im + im2, code)
                consumed = True
        if not consumed:
            body_src.append(b)
    body = {'text': strip_md(stem)}
    blocks_ = merge_code([{'type': 'image', 'src': im} for im in stem_imgs] + to_blocks(body_src))
    if blocks_:
        body['blocks'] = blocks_
    def opt(o):
        d = {'id': o[0], 'text': o[1]}
        if o[2]:
            d['images'] = o[2]
        return d
    if qtype == 'matching':
        if len(numbers) >= 3 and 1 <= len(letters) <= 3:
            left, right = letters, numbers
        else:
            left, right = numbers, letters
        body['left'] = []
        for l in left:
            item = {'id': l[0], 'text': '' if l[3] else l[1]}
            if l[3]:
                item['code'] = IMG_RE.sub('', l[1]).strip('\n')
            if l[2]:
                item['images'] = l[2]
            body['left'].append(item)
        options = [opt(o) for o in right]
    else:
        options = [opt(o) for o in letters]
    return qtype, body, options

# ---------------------------------------------------------------- keys
def parse_key_value(qtype, raw):
    raw = clean(raw).replace('–', '-').replace('—', '-')
    if qtype == 'matching':
        pairs = re.findall(r'([A-D12])\s*-\s*([A-D1-4])', raw)
        if len(pairs) >= 2:
            return {'correct': {a: b for a, b in pairs[:2]}}
        return None
    if qtype == 'multiple':
        head = re.split(r'[(]', raw)[0].strip()
        if re.fullmatch(r'[A-F]{2,6}', head):
            letters = list(head)
        else:
            letters = re.findall(r'\b([A-F])\b', head)
        return {'correct': sorted(set(letters))} if letters else None
    m = re.match(r'^\s*([A-D])\b', raw)
    return {'correct': m.group(1)} if m else None

def parse_keys(kb, types):
    keys = {}
    # 1) detailed paragraphs "N. KEY | X деңгейі | Topic" followed by explanation
    i = 0
    while i < len(kb):
        b = kb[i]
        if b['k'] == 'p':
            m = re.match(r'^\s*(\d{1,2})\.\s*(.+?)\s*\|\s*(\w)\s*деңгейі\s*\|\s*(.+)$', clean(b['t']))
            if m:
                n = int(m.group(1))
                expl = []
                j = i + 1
                while j < len(kb) and kb[j]['k'] == 'p' and not re.match(r'^\s*\d{1,2}\.\s*.+\|', kb[j]['t']):
                    tx = clean(kb[j]['t'])
                    if tx and not re.match(r'^(Оқулықтағы негізі|Пайдаланылған)', tx):
                        expl.append(tx)
                    if re.match(r'^(Пайдаланылған|Қиындық)', tx):
                        break
                    j += 1
                k = parse_key_value(types.get(n, 'single'), m.group(2))
                if k:
                    keys[n] = {'key': k, 'level': m.group(3), 'topic': m.group(4).strip(), 'expl': ' '.join(expl)}
                i = j
                continue
        i += 1
    # 2) tables: [№, answer(+expl), level, topic/expl] or wide summary tables
    for b in kb:
        if b['k'] != 'tbl':
            continue
        rows = b['rows']
        hdr = [clean(c).lower() for c in rows[0]] if rows else []
        for r in rows:
            cells = [clean(c) for c in r]
            if len(cells) >= 2 and len(cells) <= 5 and re.fullmatch(r'\d{1,2}', cells[0] or ''):
                n = int(cells[0])
                if n in keys:
                    continue
                ans = cells[1]
                k = parse_key_value(types.get(n, 'single'), ans)
                if not k:
                    continue
                expl = ''
                m = re.search(r'\((.*)\)\s*$', ans, re.S)
                if m:
                    expl = m.group(1)
                level = cells[2] if len(cells) > 2 else ''
                topic = ''
                if len(cells) > 3:
                    if re.match(r'^\d\d\s*[—–-]', cells[3]):
                        topic = cells[3]
                    elif not expl:
                        expl = cells[3]
                keys[n] = {'key': k, 'level': level, 'topic': topic, 'expl': expl}
            elif len(cells) >= 6:
                # summary grid: № | ans | № | ans ...
                for c in range(0, len(cells) - 1, 2):
                    if re.fullmatch(r'\d{1,2}', cells[c] or ''):
                        n = int(cells[c])
                        if n not in keys:
                            k = parse_key_value(types.get(n, 'single'), cells[c + 1])
                            if k:
                                keys[n] = {'key': k, 'level': '', 'topic': '', 'expl': ''}
    return keys

# ---------------------------------------------------------------- main
OVERRIDES_PATH = os.path.join(os.path.dirname(__file__), 'overrides.json')

def apply_overrides(num, items):
    """Manual fixes for problems in the source files, e.g. a missing question text."""
    if not os.path.exists(OVERRIDES_PATH):
        return
    fixes = json.load(open(OVERRIDES_PATH, encoding='utf-8')).get(str(num), {})
    for it in items:
        fix = fixes.get(str(it['position']))
        if fix and 'text' in fix:
            it['body']['text'] = fix['text']

def parse_file(path, media_dir):
    bl = blocks(path, media_dir)
    qb, kb = segment(bl)
    qs, ctx = group_questions(qb)
    items = []
    problems = []
    types = {n: TYPE_BY_POS(n) for n in range(1, 41)}
    keys = parse_keys(kb, types)
    ctx_title = next((c['t'] for c in ctx if c['k'] == 'title'), None)
    ctx_blocks = merge_code(to_blocks(ctx))
    if ctx_blocks and ctx_blocks[0]['type'] == 'text' and re.match(r'^\s*Контекст\s*[.:]', ctx_blocks[0]['text']):
        ctx_blocks[0] = {'type': 'text', 'text': re.sub(r'^\s*Контекст\s*[.:]\s*', '', ctx_blocks[0]['text'])}
        ctx_title = ctx_title or 'Контекст'
    # first bold text block often is the context title
    if not ctx_title and ctx_blocks and ctx_blocks[0]['type'] == 'text' and len(ctx_blocks[0]['text']) < 80:
        ctx_title = ctx_blocks.pop(0)['text']
    for n in range(1, 41):
        if n not in qs:
            problems.append(f'Q{n}: not found')
            continue
        qtype, body, options = parse_question(n, qs[n])
        if qtype == 'context':
            body['context'] = {'title': ctx_title or 'Контекст', 'blocks': ctx_blocks}
        k = keys.get(n)
        if not k:
            problems.append(f'Q{n}: no key')
            continue
        ids = [o['id'] for o in options]
        exp_n = {'single': 4, 'context': 4, 'matching': 4, 'multiple': 6}[qtype]
        if len(options) != exp_n:
            problems.append(f'Q{n}: {len(options)} options ({ids})')
        kv = k['key']['correct']
        if qtype == 'matching':
            lids = [l['id'] for l in body.get('left', [])]
            if len(lids) != 2:
                problems.append(f'Q{n}: left={lids}')
            if set(kv.keys()) != set(lids) or not set(kv.values()) <= set(ids):
                problems.append(f'Q{n}: key {kv} vs left {lids} opts {ids}')
        elif qtype == 'multiple':
            if not set(kv) <= set(ids):
                problems.append(f'Q{n}: key {kv} not in {ids}')
        else:
            if kv not in ids:
                problems.append(f'Q{n}: key {kv} not in {ids}')
        if not body['text'] and not body.get('blocks'):
            problems.append(f'Q{n}: empty stem')
        topic = None
        tm = re.match(r'^(\d\d)\s*[—–-]', k['topic'] or '')
        if tm:
            topic = YCODE.get(tm.group(1))
        if not topic:
            topic = topic_from_text(k['topic']) or topic_from_text(body['text'] + ' ' + json.dumps(body.get('blocks', []), ensure_ascii=False)) or 'PYALG'
        level = (k['level'] or '').strip()[:1].upper()
        items.append({
            'position': n, 'type': qtype, 'body': body, 'options': options,
            'answerKey': k['key'], 'explanation': k['expl'], 'maxPoints': MAX_POINTS[qtype],
            'topic': topic, 'level': level if level in ('A', 'B', 'C') else None,
        })
    return items, problems

if __name__ == '__main__':
    src, out, media = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    total_bad = 0
    for f in sorted(glob.glob(os.path.join(src, '*.docx'))):
        num = int(os.path.basename(f)[:2])
        items, problems = parse_file(f, media)
        apply_overrides(num, items)
        json.dump({'number': num, 'items': items}, open(os.path.join(out, f'{num:02d}.json'), 'w'), ensure_ascii=False, indent=1)
        status = 'OK ' if not problems and len(items) == 40 else 'BAD'
        if problems:
            total_bad += 1
        print(f'{status} {num:02d}: {len(items)} items; ' + '; '.join(problems[:8]) + (' …' if len(problems) > 8 else ''))
    print('files with problems:', total_bad)
