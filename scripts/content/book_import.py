"""Import test versions from the printed book PDF and the answer PDFs (QR folder).

The book is the final, edited text of the versions; the answer PDFs hold the keys,
explanations and topics in the book's option order.

Usage:
  python3 book_import.py <book.pdf> <answers_dir> <out_versions_dir> <media_dir> [first_version]

answers_dir holds NN.pdf files ("NN нұсқа — жауаптар.pdf" renamed).
first_version: number of the first version in this book part (1 for part 1, 26 for part 2).
"""
import sys, os, re, json, hashlib, subprocess
import pdfplumber

sys.path.insert(0, os.path.dirname(__file__))
from parse import topic_from_text, TYPE_BY_POS, MAX_POINTS  # noqa: E402

RES = 200  # dpi for cropped images
OPT_SPLIT = re.compile(r'(?:^|\s)([A-F])\)\s?')
QSTART = re.compile(r'^(\d{1,2})\.\s+(.*)$')
LEFT_RE = re.compile(r'^([12])\.\s*(.*)$')
SKIP_RE = re.compile(r'^(Информатика · ҰБТ|UBTTEST INFORMATIKA|Аты-жөні|40 тапсырма ·|\d{1,2}\s*$|НҰСҚА$|'
                     r'1–25 тапсырмаларда|31–35 тапсырмаларда|36–40 тапсырмаларда|'
                     r'.*QR-кодты сканерлеп|\d{1,2}-нұсқаның жауаптары|'
                     r'нұсқаларымен сәйкестендіріңіз\.$|жауабын таңдаңыз\.$)')
HEADER_TOP = 38  # part 1 has a running header; part 2 has none (set in main)
CONTEXT_INTRO = re.compile(r'^26–30 тапсырмаларға ортақ')


def page_elements(page, media_dir):
    """text lines and images of one page in reading order (y, then x)"""
    els = []
    for l in page.extract_text_lines():
        t = l['text'].strip()
        if not t:
            continue
        if l['top'] < HEADER_TOP or l['bottom'] > page.height - 30:
            continue  # running header / footer
        if (l['x0'] > page.width - 50 or l['x0'] < 30) and re.fullmatch(r'\d{1,2}', t):
            continue  # side tab with the version number
        if l['x0'] < 30 and re.match(r'^\d{1,2}\s', t):
            t = re.sub(r'^\d{1,2}\s+', '', t)  # side tab merged into a text line
        els.append({'k': 'line', 'top': l['top'], 'x0': l['x0'], 't': t})
    for im in page.images:
        if im['bottom'] - im['top'] < 20 or im['x1'] - im['x0'] < 20:
            continue
        if im['top'] < HEADER_TOP:
            continue
        bbox = (max(im['x0'], 0), max(im['top'], 0), min(im['x1'], page.width), min(im['bottom'], page.height))
        crop = page.crop(bbox).to_image(resolution=RES)
        tmp = os.path.join(media_dir, '_tmp.png')
        crop.save(tmp)
        data = open(tmp, 'rb').read()
        name = hashlib.sha1(data).hexdigest()[:16] + '.png'
        os.replace(tmp, os.path.join(media_dir, name))
        els.append({'k': 'img', 'top': im['top'], 'x0': im['x0'], 'src': name})
    # images that are QR codes sit next to the answers notice: dropped later
    els.sort(key=lambda e: (round(e['top'], 0), e['x0']))
    return els


def split_options(text, q, max_letter):
    """splits a line into options, accepting only the next expected letter (A, B, C...)"""
    letters = 'ABCDEF'
    pos = 0
    while True:
        nxt = letters[len(q['opts'])] if len(q['opts']) < len(letters) else None
        m = None
        if nxt and nxt <= max_letter:
            rx = re.compile(r'(?:(?<=^)|(?<=\s))' + nxt + r'\)\s?')
            start = pos
            while True:
                m = rx.search(text, start)
                # 'B)' inside '(A ∨ B)' closes a bracket of the current option, it is not a new option
                cur_text = (q['opts'][-1][1] if q['opts'] else '') + text[pos:m.start()] if m else ''
                bare = re.sub(r'"[^"]*"|\'[^\']*\'', '', cur_text)  # brackets inside string literals do not count
                if m and q['opts'] and bare.count('(') > bare.count(')'):
                    start = m.end()
                    continue
                break
        chunk = text[pos:m.start() if m else len(text)].strip()
        if chunk:
            if q['opts']:
                q['opts'][-1][1] = (q['opts'][-1][1] + ' ' + chunk).strip()
            elif q.get('_mode_before') == 'stem':
                q['stem'].append(chunk)
        if not m:
            return
        q['opts'].append([nxt, '', []])
        pos = m.end()


def build_items(els):
    """turn the element stream of one version into 40 raw questions"""
    qs = {}
    context = []
    cur = None
    expected = 1
    mode = None
    in_context = False
    for e in els:
        if e['k'] == 'line':
            t = e['t']
            if CONTEXT_INTRO.match(t):
                in_context = True
                cur = None
                continue
            if SKIP_RE.match(t):
                continue
            m = QSTART.match(t)
            if m and int(m.group(1)) == expected and (cur is None or mode in ('opts', 'body', 'stem') or in_context):
                cur = expected
                expected += 1
                in_context = False
                qs[cur] = {'stem': [m.group(2)], 'blocks': [], 'opts': [], 'left': []}
                mode = 'stem'
                continue
            if in_context:
                context.append({'type': 'text', 'text': t})
                continue
            if cur is None:
                continue
            q = qs[cur]
            max_letter = 'F' if cur >= 36 else 'D'
            if (re.match(r'^A\)', t) and not q['opts']) or (mode == 'opts'):
                q['_mode_before'] = mode
                split_options(t, q, max_letter)
                mode = 'opts'
                continue
            lm = LEFT_RE.match(t)
            if 31 <= cur <= 35 and lm and mode != 'opts':
                q['left'].append([lm.group(1), lm.group(2), []])
                mode = 'left'
                continue
            if mode == 'left':
                q['left'][-1][1] = (q['left'][-1][1] + ' ' + t).strip()
            elif mode == 'stem':
                q['stem'].append(t)
                if 31 <= cur <= 35 and re.search(r'(^|\s)1\.$', t):
                    q['stem'][-1] = re.sub(r'\s*1\.$', '', t)
                    q['left'].append(['1', '', []])
                    mode = 'left'
            else:
                q['blocks'].append({'type': 'text', 'text': t})
        else:  # image
            if in_context:
                context.append({'type': 'image', 'src': e['src']})
                continue
            if cur is None:
                continue
            q = qs[cur]
            empty = [o for o in q['opts'] if not o[1] and not o[2]]
            if mode == 'opts' and empty:
                empty[0][2].append(e['src'])
            elif mode == 'left' and q['left']:
                q['left'][-1][2].append(e['src'])
            else:
                q['blocks'].append({'type': 'image', 'src': e['src']})
                if mode == 'stem':
                    mode = 'body'
    return qs, context


def split_left(q):
    """matching items: the conditions 1. and 2. are often printed inside the question text"""
    if len(q['left']) == 2:
        return
    stem = ' '.join(q['stem'])
    if len(q['left']) == 1 and q['left'][0][0] == '2' and re.search(r'\s1\.$', stem) and q['blocks'] and q['blocks'][-1]['type'] == 'image':
        img = q['blocks'].pop()['src']
        q['stem'] = [re.sub(r'\s*1\.$', '', stem)]
        q['left'].insert(0, ['1', '', [img]])
        return
    if len(q['left']) == 1 and not q['left'][0][2]:
        m = re.match(r'^(.*?)\s2\.\s+(.*)$', q['left'][0][1])
        if m:
            q['left'] = [['1', m.group(1).strip(), []], ['2', m.group(2).strip(), []]]
            return
    stem = ' '.join(q['stem'])
    m = re.match(r'^(.*?)\s1\.\s+(.*?)\s2\.\s*(.*)$', stem)
    if m:
        q['stem'] = [m.group(1)]
        q['left'] = [['1', m.group(2).strip(), []], ['2', m.group(3).strip(), []]] + q['left'][2:]
        return
    # condition 1 in the stem, condition 2 on its own line
    if len(q['left']) == 1:
        m = re.match(r'^(.*?)\s1\.\s+(.*)$', stem)
        if m and q['left'][0][0] == '2':
            q['stem'] = [m.group(1)]
            q['left'].insert(0, ['1', m.group(2).strip(), []])


def merge_text_blocks(blocks):
    out = []
    for b in blocks:
        if out and b['type'] == 'text' and out[-1]['type'] == 'text':
            out[-1] = {'type': 'text', 'text': out[-1]['text'] + ' ' + b['text']}
        else:
            out.append(b)
    return out


def parse_answers(pdf_path):
    t = subprocess.run(['pdftotext', '-layout', pdf_path, '-'], capture_output=True, text=True).stdout
    head, _, expl_part = t.partition('Түсіндірмелер')
    keys = {}
    for m in re.finditer(r'(?<![\d,])(\d{1,2})\s{2,}((?:\d–[A-F];\s*\d–[A-F])|(?:[A-F](?:,\s*[A-F])*))(?=\s|$)', head):
        q = int(m.group(1))
        if 1 <= q <= 40 and q not in keys:
            keys[q] = m.group(2)
    expl = {}
    block = []
    num = None
    for line in expl_part.split('\n'):
        if re.search(r'ЖАУАПТАРЫ\s*$', line) or re.match(r'^\s*№\s+Жауап', line) or re.fullmatch(r'\s*\d+\s*', line):
            continue
        m = re.match(r'^\s*(\d{1,2})\s{2,}(\S+(?:;\s*\S+)?(?:,\s*[A-F])*)\s*(.*)$', line)
        if m and num is None:
            num = int(m.group(1))
            rest = m.group(3).strip()
            if rest.startswith('Тақырып:'):
                # one-line explanation: the text was above the number, the topic is on the same line
                expl[num] = {'text': ' '.join(block).strip(), 'topic': rest[len('Тақырып:'):].strip().rstrip('.')}
                block, num = [], None
            elif rest:
                block.append(rest)
            continue
        s = line.strip()
        if not s:
            continue
        if s.startswith('Тақырып:'):
            if num is not None:
                expl[num] = {'text': ' '.join(block).strip(), 'topic': s[len('Тақырып:'):].strip().rstrip('.')}
            block, num = [], None
            continue
        block.append(s)
    return keys, expl


def to_key(qtype, raw):
    raw = raw.replace('–', '-').replace(' ', '')
    if qtype == 'matching':
        return {'correct': dict(p.split('-') for p in raw.split(';'))}
    if qtype == 'multiple':
        return {'correct': sorted(raw.split(','))}
    return {'correct': raw}


def version_pages(pdf, first_version):
    """version number -> list of page indexes, from the big 'NN НҰСҚА' title pages"""
    starts = []
    for i, p in enumerate(pdf.pages):
        txt = p.extract_text() or ''
        m = (re.search(r'^\s*(\d{2})\s*\n?\s*НҰСҚА', txt, re.M)
             or re.search(r'^\s*(\d{2})-нұсқа\s*$', txt, re.M))
        if m and 'Аты-жөні' in txt:
            starts.append((int(m.group(1)), i))
    ranges = {}
    for j, (n, i) in enumerate(starts):
        end = starts[j + 1][1] if j + 1 < len(starts) else len(pdf.pages)
        ranges[n] = list(range(i, end))
    return ranges


def main():
    book, ans_dir, out_dir, media_dir = sys.argv[1:5]
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs(media_dir, exist_ok=True)
    pdf = pdfplumber.open(book)
    global HEADER_TOP
    sample = ' '.join((p.extract_text() or '') for p in pdf.pages[3:8])
    HEADER_TOP = 38 if 'Информатика · ҰБТ' in sample else 20
    for n, pages in sorted(version_pages(pdf, 1).items()):
        els = []
        for pi in pages:
            page_els = page_elements(pdf.pages[pi], media_dir)
            # drop the QR code page tail: everything after the answers notice
            txt = ' '.join(e.get('t', '') for e in page_els)
            if 'QR-кодты сканерлеп' in txt:
                cut = next(k for k, e in enumerate(page_els) if 'жауаптары мен түсіндірмелері' in e.get('t', ''))
                page_els = page_els[:cut]
            els.extend(page_els)
        qs, context = build_items(els)
        keys, expl = parse_answers(os.path.join(ans_dir, f'{n:02d}.pdf'))
        problems = []
        items = []
        ctx_blocks = merge_text_blocks(context)
        for pos in range(1, 41):
            qtype = TYPE_BY_POS(pos)
            q = qs.get(pos)
            if not q:
                problems.append(f'Q{pos} missing')
                continue
            if qtype == 'matching':
                split_left(q)
            body = {'text': ' '.join(q['stem']).strip()}
            blocks = merge_text_blocks(q['blocks'])
            if blocks:
                body['blocks'] = blocks
            if qtype == 'context':
                body['context'] = {'title': 'Контекст', 'blocks': ctx_blocks}
            if qtype == 'matching':
                body['left'] = [{'id': l[0], 'text': l[1], **({'images': l[2]} if l[2] else {})} for l in q['left']]
            q.pop('_mode_before', None)
            options = [{'id': o[0], 'text': o[1], **({'images': o[2]} if o[2] else {})} for o in q['opts']]
            if pos not in keys:
                problems.append(f'Q{pos} no key')
                continue
            key = to_key(qtype, keys[pos])
            ids = [o['id'] for o in options]
            want = 6 if qtype == 'multiple' else 4
            if ids != list('ABCDEF'[:want]):
                problems.append(f'Q{pos} options {ids}')
            if qtype == 'matching' and [l['id'] for l in body['left']] != ['1', '2']:
                problems.append(f'Q{pos} left {[l["id"] for l in body["left"]]}')
            ex = expl.get(pos, {'text': '', 'topic': ''})
            topic = topic_from_text(ex['topic']) or topic_from_text(body['text']) or 'PYALG'
            items.append({'position': pos, 'type': qtype, 'body': body, 'options': options, 'answerKey': key,
                          'explanation': ex['text'], 'maxPoints': MAX_POINTS[qtype], 'topic': topic,
                          'topicName': ex['topic'], 'level': None})
        json.dump({'number': n, 'source': 'book', 'items': items},
                  open(os.path.join(out_dir, f'{n:02d}.json'), 'w'), ensure_ascii=False, indent=1)
        print(('OK ' if not problems and len(items) == 40 else 'BAD') + f' {n:02d}: {len(items)} items; ' + '; '.join(problems[:10]))


if __name__ == '__main__':
    main()
