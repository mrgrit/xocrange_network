"""원고(마크다운)를 부크크 B5 DOCX로 조판한다. 저자용 도구다(독자용 예제와 다르다).

    python content-pack/tools/build_docx.py na-switching            # 팩의 manuscript/ch*.md 전부
    python content-pack/tools/build_docx.py na-switching 01 02      # 고른 장만(부록은 A처럼 글자)

출력: <팩>/docx/chNN-*.docx(장마다 한 파일). 원고를 고치면 다시 만든다. DOCX를 직접 고치지 않는다.
서식(SKILL 7절, hack_ir REV03과 같음): bookk-B5.docx를 base로 쪽 크기 188×263mm·여백 상속, 본문 영역 127×192mm.
본문 부크크 명조 Light, 제목·강조 부크크 고딕 Light, 명령·코드 Consolas. 표는 검정 테두리, 머리행 옅은 회색·가운데·굵게.
입력 명령 블록은 연한 회색 바탕·왼쪽 구분선, 출력 블록은 얇은 테두리. 실제 화면 캡처에는 얇은 테두리.
그림 크기: 도식은 1550px = 판면 폭(127mm) 비율로 줄이고(도식 글자가 본문과 같은 10pt 안팎으로 도식끼리 같게), 화면은 1400px = 판면 폭.
화면은 images/chNN/crops.json의 영역만 보이게 Word 비파괴 자르기를 한다(원본 이미지는 그대로). 높이는 170mm를 넘지 않게 줄인다.
원고 상태 줄(> …)과 HTML 주석(촬영·도식 원본 메모)은 넣지 않는다.
"""
import re
import sys
from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]   # content-pack/
TEMPLATE = Path(__file__).resolve().parent / 'assets' / 'bookk-B5.docx'
BODY, HEAD, MONO = '부크크 명조 Light', '부크크 고딕 Light', 'Consolas'
WIDTH_MM, MAX_H_MM = 127.0, 170.0
BOOK = {'na-switching': '네트워크 기초', 'nb-routing': '네트워크 기초', 'nc-enterprise': '엔터프라이즈 네트워크',
        'nd-campus': '엔터프라이즈 네트워크', 'nf-ops': '네트워크 운영·장애·보안', 'ng-drills': '네트워크 운영·장애·보안',
        'nh-security': '네트워크 운영·장애·보안', 'ni-ai-agent': '네트워크 운영·장애·보안', 'ne-worldskills': '기능경기 IT네트워크시스템 풀이'}
INPUT_LANGS = {'powershell', 'bash', 'json', 'html', 'ios', 'cmd'}   # ios = 장비 콘솔 입력, cmd = PC 명령 프롬프트 입력


# ---------- 글자 ----------
def font(run, name=BODY, size=10.5, bold=False):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor(0, 0, 0)
    run.font.bold = bold
    rf = run._r.get_or_add_rPr().get_or_add_rFonts()
    for k in ('ascii', 'hAnsi', 'cs'):
        rf.set(qn('w:' + k), name)
    rf.set(qn('w:eastAsia'), BODY if name == MONO else name)
    return run


INLINE = re.compile(r'(\*\*.+?\*\*|`[^`]+`)')


def inline(p, text, name=BODY, size=10.5):
    """**강조**는 고딕, `코드`는 Consolas. 마크다운 링크는 원고에 없다."""
    for part in INLINE.split(text):
        if not part:
            continue
        if part.startswith('**') and part.endswith('**') and len(part) > 4:
            inline_bold(p, part[2:-2], size)
        elif part.startswith('`') and part.endswith('`') and len(part) > 1:
            font(p.add_run(part[1:-1]), MONO, size - 0.5)
        else:
            font(p.add_run(part), name, size)


def inline_bold(p, text, size):
    for part in re.split(r'(`[^`]+`)', text):
        if part.startswith('`') and part.endswith('`') and len(part) > 1:
            font(p.add_run(part[1:-1]), MONO, size - 0.5)
        elif part:
            font(p.add_run(part), HEAD, size)


def para(parent, text='', name=BODY, size=10.5, after=6, keep=False, align=None, indent=0.0, hanging=0.0, before=0):
    p = parent.add_paragraph()
    f = p.paragraph_format
    f.space_before, f.space_after, f.line_spacing = Pt(before), Pt(after), 1.35
    f.left_indent, f.first_line_indent, f.right_indent = Mm(indent), Mm(-hanging), Mm(0)
    f.keep_with_next, f.widow_control, f.keep_together = keep, True, False
    p.alignment = align if align is not None else WD_ALIGN_PARAGRAPH.JUSTIFY
    pr = p._p.get_or_add_pPr()
    snap = OxmlElement('w:snapToGrid')
    snap.set(qn('w:val'), '0')
    pr.append(snap)
    if text:
        inline(p, text, name, size)
    return p


def edges(pr, tag, spec):
    b = OxmlElement(tag)
    for side, (val, sz, color, space) in spec.items():
        e = OxmlElement('w:' + side)
        for k, v in (('val', val), ('sz', sz), ('color', color), ('space', space)):
            e.set(qn('w:' + k), v)
        b.append(e)
    pr.append(b)


def shade(pr, fill):
    s = OxmlElement('w:shd')
    for k, v in (('val', 'clear'), ('color', 'auto'), ('fill', fill)):
        s.set(qn('w:' + k), v)
    pr.append(s)


# ---------- 블록 ----------
def heading(doc, text, level):
    size = {1: 20, 2: 14, 3: 12, 4: 10.5}[level]
    before = {1: 0, 2: 18, 3: 14, 4: 10}[level]
    p = para(doc, '', HEAD, size, after={1: 16, 2: 8, 3: 6, 4: 4}[level], keep=True, align=WD_ALIGN_PARAGRAPH.LEFT, before=before)
    inline_bold(p, text, size)
    style = 'Title' if level == 1 else f'Heading {level - 1}'
    p.style = doc.styles[style]
    return p


def code(doc, lines, lang):
    p = para(doc, '', MONO, 9.5, after=8, align=WD_ALIGN_PARAGRAPH.LEFT)
    f = p.paragraph_format
    f.line_spacing = 1.15
    f.left_indent, f.right_indent = Mm(3), Mm(3)
    f.keep_together = len(lines) <= 12
    for n, line in enumerate(lines):
        if n:
            p.add_run().add_break(WD_BREAK.LINE)
        font(p.add_run(line if line else ' '), MONO, 9.5)
    pr = p._p.get_or_add_pPr()
    if lang in INPUT_LANGS:
        shade(pr, 'F2F2F2')
        edges(pr, 'w:pBdr', {s: ('single', '16' if s == 'left' else '4', '666666' if s == 'left' else 'C9C9C9', '6')
                             for s in ('top', 'left', 'bottom', 'right')})
    else:
        edges(pr, 'w:pBdr', {s: ('single', '4', '999999', '6') for s in ('top', 'left', 'bottom', 'right')})
    return p


def cell_text_len(t):
    return len(re.sub(r'\*\*|`', '', t))


def text_mm(text):
    """표 칸 9.5pt 기준 글자 폭(mm). 한글 약 3.4, 코드(Consolas 9pt) 약 1.75, 그 밖 약 2.0."""
    mm, mono = 0.0, False
    for ch in re.sub(r'\*\*', '', text):
        if ch == '`':
            mono = not mono
        elif ord(ch) >= 0x1100:
            mm += 3.4
        else:
            mm += 1.75 if mono else 2.0
    return mm


def table(doc, rows):
    head, body = rows[0], rows[1:]
    n = len(head)
    # 열 비중: 칸 글자 수(긴 칸은 줄어든 비중)
    weight = []
    for c in range(n):
        lens = [min(cell_text_len(r[c]) if c < len(r) else 0, 60) for r in rows]
        weight.append(max(4, sum(lens) / len(lens) * 0.6 + max(lens) * 0.4))
    total = sum(weight)
    # 칸마다 줄바꿈되지 않을 폭(soft): 8자 이하의 짧은 칸 전체와 가장 긴 낱말(30mm까지).
    # 낱말이 쪼개지지 않을 폭(hard): 하이픈 뒤에서는 줄을 바꿔도 되므로 하이픈으로 나눈 조각 기준
    soft, hard = [], []
    for c in range(n):
        s_need = h_need = 0.0
        for r in rows:
            if c >= len(r):
                continue
            if cell_text_len(r[c]) <= 8:
                s_need = max(s_need, text_mm(r[c]))
            for w in r[c].split():
                s_need = max(s_need, min(30.0, text_mm(w)))
                for piece in re.split(r'(?<=-)', w):
                    h_need = max(h_need, min(30.0, text_mm(piece)))
        soft.append(min(45.0, max(12.0, s_need + 3.5)))
        hard.append(min(soft[-1], max(12.0, h_need + 3.5)))
    if sum(hard) >= WIDTH_MM:
        widths = [m * WIDTH_MM / sum(hard) for m in hard]
    elif sum(soft) >= WIDTH_MM:
        # 다 못 넣으면 쪼개지지 않을 폭을 먼저 주고 남는 폭을 나눈다
        gap = [a - b for a, b in zip(soft, hard)]
        widths = [h + (WIDTH_MM - sum(hard)) * g / sum(gap) for h, g in zip(hard, gap)]
    else:
        # 남는 폭은 글자 양에 비례해 나눈다
        extra = [max(0.0, WIDTH_MM * w / total - m) for m, w in zip(soft, weight)]
        rest = WIDTH_MM - sum(soft)
        widths = [m + (rest * e / sum(extra) if sum(extra) else rest / n) for m, e in zip(soft, extra)]
    t = doc.add_table(rows=0, cols=n)
    t.autofit = False
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.style = doc.styles['Normal Table']
    pr = t._tbl.tblPr
    edges(pr, 'w:tblBorders', {s: ('single', '4', '000000', '0') for s in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV')})
    lay = OxmlElement('w:tblLayout')
    lay.set(qn('w:type'), 'fixed')
    pr.append(lay)
    for col, w in zip(t.columns, widths):
        col.width = Mm(w)
    for i, vals in enumerate(rows):
        row = t.add_row()
        trpr = row._tr.get_or_add_trPr()
        trpr.append(OxmlElement('w:cantSplit'))
        if i == 0:
            trpr.append(OxmlElement('w:tblHeader'))
        for c, (cell, w) in enumerate(zip(row.cells, widths)):
            txt = vals[c] if c < len(vals) else ''
            cell.width = Mm(w)
            tcpr = cell._tc.get_or_add_tcPr()
            mar = OxmlElement('w:tcMar')
            for k, v in (('top', 50), ('bottom', 50), ('left', 80), ('right', 80)):
                e = OxmlElement('w:' + k)
                e.set(qn('w:w'), str(v))
                e.set(qn('w:type'), 'dxa')
                mar.append(e)
            tcpr.append(mar)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            cell._tc.remove(cell.paragraphs[0]._p)
            p = para(cell, '', HEAD if i == 0 else BODY, 9.5, after=0,
                     align=WD_ALIGN_PARAGRAPH.CENTER if i == 0 else WD_ALIGN_PARAGRAPH.LEFT)
            p.paragraph_format.line_spacing = 1.2
            if i == 0:
                inline_bold(p, txt.replace('**', ''), 9.5)
                shade(tcpr, 'E7E7E7')
                for r in p.runs:
                    r.font.bold = True
            else:
                inline(p, txt, BODY, 9.5)
            # 머리행과 첫 자료행, 마지막 두 행을 함께 둔다
            p.paragraph_format.keep_with_next = i < 1 or (len(rows) > 3 and i == len(rows) - 2)
    para(doc, '', size=2, after=4).paragraph_format.line_spacing = 1


def load_crops(images_dir):
    """화면 자르기 표: images/chNN/crops.json {"screen-NN-MM.png": [왼, 위, 오른, 아래] (원본 픽셀)}.
    값이 영역의 목록 [[...], [...]]이면 한 화면을 여러 조각으로 나눠 위아래로 싣는다."""
    import json
    crops = {}
    for f in images_dir.glob('ch*/crops.json'):
        for name, box in json.loads(f.read_text(encoding='utf-8')).items():
            crops[(f.parent.name, name)] = box
    return crops


def picture(doc, path, kind, crops):
    """그림 한 장. 화면은 crops.json 영역으로 자른다. 영역이 여럿([[...], [...]])이면 같은 배율로 위아래로 이어 싣는다."""
    iw, ih = Image.open(path).size
    box = crops.get((path.parent.name, path.name)) if kind == '화면' else None
    boxes = (box if isinstance(box[0], list) else [box]) if box else [None]
    p = None
    for k, b in enumerate(boxes):
        p = picture_part(doc, path, kind, iw, ih, b, last=k == len(boxes) - 1)
    return p


def picture_part(doc, path, kind, iw, ih, box, last=True):
    if box:
        left, top, right, bottom = box
        assert 0 <= left < right <= iw and 0 <= top < bottom <= ih, (path, box)
    else:
        left, top, right, bottom = 0, 0, iw, ih
    w, h = right - left, bottom - top
    if kind == '도식':
        # 1550px = 판면 폭. 도식 글자(그림 44px)가 약 3.6mm(10pt)로 본문과 같은 크기가 된다(MANUSCRIPT-STYLE 5절의 34px 하한 안)
        width = min(WIDTH_MM, w * WIDTH_MM / 1550)
    else:
        # 화면(배율 2)은 1400px = 판면 폭. 콘솔 글자(그림 26px)가 약 6.7pt. 화면끼리 글자 크기가 같다
        width = min(WIDTH_MM, w * WIDTH_MM / 1400)
    if width * h / w > MAX_H_MM:
        width = MAX_H_MM * w / h
    p = para(doc, '', after=3 if last else 2, keep=True, align=WD_ALIGN_PARAGRAPH.CENTER)
    p.paragraph_format.line_spacing = 1
    shape = p.add_run().add_picture(str(path), width=Mm(width))
    if box:
        # Word의 비파괴 자르기. 원본 이미지는 그대로 둔다
        fill = shape._inline.graphic.graphicData.pic.blipFill
        rect = OxmlElement('a:srcRect')
        for k, v in (('l', left / iw), ('t', top / ih), ('r', (iw - right) / iw), ('b', (ih - bottom) / ih)):
            rect.set(k, str(round(v * 100000)))
        fill.insert(1, rect)
        shape.width = Mm(width)
        shape.height = int(shape.width * h / w)
    if kind == '화면':
        ln = OxmlElement('a:ln')
        ln.set('w', '6350')
        fill = OxmlElement('a:solidFill')
        clr = OxmlElement('a:srgbClr')
        clr.set('val', '666666')
        fill.append(clr)
        ln.append(fill)
        shape._inline.graphic.graphicData.pic.spPr.append(ln)
    return p


def caption(doc, text, above):
    m = re.match(r'\*\*((?:표|도식|화면) [\d-]+\.)\*\*\s*(.*)', text)
    p = para(doc, '', size=9, after=4 if above else 10, keep=above, align=WD_ALIGN_PARAGRAPH.LEFT)
    font(p.add_run(m.group(1) + ' '), HEAD, 9)
    inline(p, m.group(2), BODY, 9)
    return p


def reference(doc, text):
    m = re.match(r'- (.*?)(https?://\S+)\s*$', text)
    p = para(doc, '', size=9.5, after=4, align=WD_ALIGN_PARAGRAPH.LEFT, indent=6, hanging=6)
    inline(p, m.group(1), BODY, 9.5)
    url = m.group(2)
    link = OxmlElement('w:hyperlink')
    link.set(qn('r:id'), p.part.relate_to(url, RT.HYPERLINK, is_external=True))
    r = font(p.add_run(url), MONO, 9)
    p._p.remove(r._r)
    link.append(r._r)
    p._p.append(link)


# ---------- 원고 읽기 ----------
def build(md_path, out_path, book):
    lines = md_path.read_text(encoding='utf-8').replace('\r\n', '\n').split('\n')
    doc = Document(TEMPLATE)
    sect = deepcopy(doc.sections[0]._sectPr)
    for el in list(doc.element.body):
        doc.element.body.remove(el)
    doc.element.body.append(sect)
    for tag in ('w:type', 'w:docGrid'):
        e = sect.find(qn(tag))
        if e is not None:
            sect.remove(e)
    sec = doc.sections[0]
    for c in (sec.header, sec.footer, sec.first_page_header, sec.first_page_footer, sec.even_page_header, sec.even_page_footer):
        for e in list(c._element):
            c._element.remove(e)
    title = lines[0].lstrip('# ').strip()
    # 서식 파일은 홀짝 쪽 머리말이 따로다. 짝수 쪽은 책 이름(왼쪽), 홀수 쪽은 장 제목(오른쪽), 쪽 번호는 가운데
    para(sec.even_page_header, book, HEAD, 8, after=0, align=WD_ALIGN_PARAGRAPH.LEFT)
    para(sec.header, title, HEAD, 8, after=0, align=WD_ALIGN_PARAGRAPH.RIGHT)
    for footer in (sec.footer, sec.even_page_footer):
        fp = para(footer, '', HEAD, 9, after=0, align=WD_ALIGN_PARAGRAPH.CENTER)
        fld = OxmlElement('w:fldSimple')
        fld.set(qn('w:instr'), 'PAGE')
        fp._p.append(fld)
    for name in ('Title', 'Heading 1', 'Heading 2', 'Heading 3'):
        if name not in doc.styles:
            doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    doc.styles['Normal'].font.name = BODY

    i, refs, pending_img = 0, False, None
    crops = load_crops(md_path.parent / 'images')
    counts = {'표': 0, '도식': 0, '화면': 0, 'code': 0}
    while i < len(lines):
        ln = lines[i]
        s = ln.strip()
        if not s:
            i += 1
            continue
        if s.startswith('<!--'):
            while '-->' not in lines[i]:
                i += 1
            i += 1
            continue
        if s.startswith('>'):
            i += 1
            continue
        m = re.match(r'^(#{1,4}) (.*)', ln)
        if m:
            heading(doc, m.group(2).strip(), len(m.group(1)))
            refs = m.group(2).strip() == '참고 자료'
            i += 1
            continue
        if s.startswith('```'):
            lang = s[3:].strip()
            j = i + 1
            body = []
            while not lines[j].strip().startswith('```'):
                body.append(lines[j])
                j += 1
            p = code(doc, body, lang)
            counts['code'] += 1
            i = j + 1
            # 명령 블록 바로 뒤의 「- 목적:」 줄과 같은 쪽에 둔다
            k = i
            while k < len(lines) and not lines[k].strip():
                k += 1
            if k < len(lines) and lines[k].strip().startswith('- 목적'):
                p.paragraph_format.keep_with_next = True
            continue
        m = re.match(r'!\[(도식|화면) [\d-]+\]\((.+?)\)', s)
        if m:
            picture(doc, md_path.parent / m.group(2), m.group(1), crops)
            counts[m.group(1)] += 1
            i += 1
            continue
        if re.match(r'\*\*(표|도식|화면) [\d-]+\.\*\*', s):
            caption(doc, s, above=s.startswith('**표'))
            if s.startswith('**표'):
                counts['표'] += 1
            i += 1
            continue
        if s.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                cells = [c.strip() for c in lines[i].strip().strip('|').split('|')]
                if not all(re.fullmatch(r':?-{3,}:?', c) for c in cells):
                    rows.append(cells)
                i += 1
            table(doc, rows)
            continue
        if refs and s.startswith('- ') and re.search(r'https?://', s):
            reference(doc, s)
            i += 1
            continue
        m = re.match(r'^(- |\d+\. )(.*)', s)
        if m:
            mark = '• ' if m.group(1) == '- ' else m.group(1)
            nxt = lines[i + 1].strip() if i + 1 < len(lines) else ''
            more = bool(re.match(r'^(- |\d+\. )', nxt))
            # 목록 전체를 묶으면 쪽 아래가 비므로 첫 항목과 끝에서 둘째 항목만 다음 항목에 붙인다
            prv = lines[i - 1].strip() if i > 0 else ''
            nxt2 = lines[i + 2].strip() if i + 2 < len(lines) else ''
            first = not re.match(r'^(- |\d+\. )', prv)
            last2 = not re.match(r'^(- |\d+\. )', nxt2)
            para(doc, mark + m.group(2), after=3 if more else 8, indent=5, hanging=5,
                 keep=more and (first or last2) and len(m.group(2)) < 120,
                 align=WD_ALIGN_PARAGRAPH.LEFT)
            i += 1
            continue
        # 명령 머리줄(Cnn-mm · 실행 위치: …)
        if re.match(r'^C\d\d-\d\d · ', s):
            para(doc, s, HEAD, 9, after=3, keep=True, align=WD_ALIGN_PARAGRAPH.LEFT, before=4)
            i += 1
            continue
        # 문단(이어진 줄은 한 문단)
        text = s
        while i + 1 < len(lines) and lines[i + 1].strip() and not re.match(r'^(#|```|!\[|\||- |\d+\. |>|<!--|\*\*(표|도식|화면) )', lines[i + 1].strip()):
            i += 1
            text += ' ' + lines[i].strip()
        para(doc, text, keep=text.endswith(':') or text.endswith('다음과 같다.'))
        i += 1
    doc.core_properties.title = title
    doc.core_properties.subject = book
    doc.core_properties.language = 'ko-KR'
    doc.core_properties.author = ''
    doc.core_properties.comments = ''
    out_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(out_path)
    return counts


def main():
    pack = sys.argv[1] if len(sys.argv) > 1 else 'na-switching'
    wanted = set(sys.argv[2:])
    base = ROOT / pack
    mds = sorted((base / 'manuscript').glob('ch*.md')) + sorted((base / 'manuscript').glob('appendix-*.md'))
    for md in mds:
        key = md.name[2:4] if md.name.startswith('ch') else md.name[9].upper()   # 장 번호 또는 부록 글자(A)
        if wanted and key not in wanted:
            continue
        out = base / 'docx' / (md.stem + '.docx')
        c = build(md, out, BOOK.get(pack, pack))
        print(out.relative_to(ROOT), c)


if __name__ == '__main__':
    main()
