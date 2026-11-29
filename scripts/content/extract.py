"""docx -> ordered block stream: paragraphs (text with \n for breaks, leading spaces kept), images, tables."""
import sys, hashlib, os, json, re
from docx import Document
from docx.oxml.ns import qn

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
V = '{urn:schemas-microsoft-com:vml}'

def para_content(p, part, media_out):
    """returns (text, images[], bold_all)"""
    text = []; imgs = []; bold_chars = 0; total = 0; fonts = set()
    for el in p.iter():
        tag = el.tag
        if tag == W + 't':
            t = el.text or ''
            text.append(t); total += len(t.strip())
            r = el.getparent()
            rpr = r.find(W + 'rPr') if r is not None else None
            if rpr is not None and rpr.find(W + 'b') is not None:
                b = rpr.find(W + 'b'); v = b.get(W + 'val')
                if v not in ('0', 'false'): bold_chars += len(t.strip())
        elif tag == W + 'rFonts':
            f = el.get(W + 'ascii') or el.get(W + 'hAnsi')
            if f: fonts.add(f)
        elif tag == W + 'tab':
            text.append('\t')
        elif tag in (W + 'br', W + 'cr'):
            if el.get(W + 'type') in (None, 'textWrapping'): text.append('\n')
        elif tag == A + 'blip' or tag == V + 'imagedata':
            rid = el.get(R + 'embed') or el.get(R + 'id')
            if rid and rid in part.rels:
                blob = part.rels[rid].target_part.blob
                ext = os.path.splitext(part.rels[rid].target_part.partname)[1].lower() or '.png'
                h = hashlib.sha1(blob).hexdigest()[:16]
                name = h + ext
                if media_out:
                    os.makedirs(media_out, exist_ok=True)
                    path = os.path.join(media_out, name)
                    if not os.path.exists(path): open(path, 'wb').write(blob)
                imgs.append(name)
                text.append('\u0000IMG:%s\u0000' % name)
    return ''.join(text), imgs, (total > 0 and bold_chars >= total * 0.9), fonts

def blocks(path, media_out=None):
    d = Document(path)
    part = d.part
    out = []
    for el in d.element.body.iterchildren():
        if el.tag == W + 'p':
            t, imgs, bold, fonts = para_content(el, part, media_out)
            # list numbering
            numpr = el.find(W + 'pPr/' + W + 'numPr')
            mono = any(re.search(r'consol|courier|mono|menlo|cascadia|lucida console', f, re.I) for f in fonts)
            out.append({'k': 'p', 't': t, 'bold': bold, 'num': numpr is not None, 'mono': mono})
        elif el.tag == W + 'tbl':
            rows = []
            for tr in el.iter(W + 'tr'):
                cells = []
                for tc in tr.findall(W + 'tc'):
                    parts = []
                    for p in tc.findall('.//' + W + 'p'):
                        t, imgs, _, _f = para_content(p, part, media_out)
                        parts.append(t)
                    cells.append('\n'.join(parts).strip('\n'))
                rows.append(cells)
            out.append({'k': 'tbl', 'rows': rows})
    return out

if __name__ == '__main__':
    for b in blocks(sys.argv[1]):
        if b['k'] == 'p':
            print(('B| ' if b['bold'] else ('M| ' if b['mono'] else 'P| ')) + ('#' if b['num'] else '') + b['t'].replace('\n', '⏎'))
        else:
            print('T| ' + json.dumps(b['rows'], ensure_ascii=False)[:400])
