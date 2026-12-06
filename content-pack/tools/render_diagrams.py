"""도식 원본(<팩>/diagrams/chNN/diagram-NN-MM.mmd)을 그림(<팩>/manuscript/images/chNN/diagram-NN-MM.png)으로 렌더한다.

저자용 도구다. 독자용 예제(examples/)와 다르다. 클라우드 과정 render.py와 같은 설정이다.
필요한 것: Python 3, Playwright(Chromium), Mermaid 10.x의 mermaid.min.js(저장소에 넣지 않는다).

    python content-pack/tools/render_diagrams.py na-switching                       # 팩 전부
    python content-pack/tools/render_diagrams.py na-switching --only 01-02,01-03    # 고른 도식만
    (--mermaid <경로>: 기본값은 MERMAID 환경 변수 또는 아래 DEFAULT_MERMAID)

그림 규칙(MANUSCRIPT-STYLE 5절): 글자 크기 22px로(시퀀스 도식은 최상위 fontSize가 있어야 22px이 먹는다) 그리고 배율 2로 찍어 그림 픽셀 기준 글자 44px. 흰 배경, 여백 24px.
시퀀스 도식의 메시지 글자에는 흰 테두리를 둘러 글자를 지나는 수명선을 가린다.
"""
import argparse
import pathlib
import re

from playwright.sync_api import sync_playwright

import os
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]   # content-pack/
DEFAULT_MERMAID = os.environ.get('MERMAID', str(pathlib.Path.home() / 'Documents/Claude/dc_course/repos/xocrange_livefire/range-control/ui/public/vendor/mermaid.min.js'))

PAGE = '''<!doctype html><html><head><meta charset="utf-8">
<style>body{margin:0;background:#fff} #box{display:inline-block;padding:24px;background:#fff}
#box svg .messageText, #box svg .labelText, #box svg .loopText{paint-order:stroke;stroke:#fff !important;stroke-width:10px !important;stroke-linejoin:round}</style>
</head><body><div id="box"></div></body></html>'''

CONFIG = {
    'startOnLoad': False, 'theme': 'base', 'securityLevel': 'strict', 'fontSize': 22,
    'fontFamily': '"Noto Sans KR", "Malgun Gothic", sans-serif',
    'themeVariables': {'fontSize': '22px', 'fontFamily': '"Noto Sans KR", "Malgun Gothic", sans-serif',
                       'primaryColor': '#eef4fb', 'primaryBorderColor': '#2f6db5', 'primaryTextColor': '#16191f',
                       'lineColor': '#3a4552', 'secondaryColor': '#fff4e5', 'tertiaryColor': '#f2f3f3',
                       'clusterBkg': '#f7f8f9', 'clusterBorder': '#8d99a8', 'edgeLabelBackground': '#ffffff'},
    'flowchart': {'htmlLabels': True, 'curve': 'basis', 'padding': 16, 'nodeSpacing': 50, 'rankSpacing': 60,
                  'subGraphTitleMargin': {'top': 4, 'bottom': 16}},
    'sequence': {'actorFontSize': 22, 'messageFontSize': 22, 'noteFontSize': 22},
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('pack', help='팩 폴더 이름(예: na-switching)')
    parser.add_argument('--mermaid', default=DEFAULT_MERMAID, help='mermaid.min.js (10.x)')
    parser.add_argument('--only', default='', help='NN-MM 쉼표 목록')
    args = parser.parse_args()
    global PACK, SOURCE, OUT
    PACK = ROOT / args.pack
    SOURCE, OUT = PACK / 'diagrams', PACK / 'manuscript' / 'images'
    wanted = {x.strip() for x in args.only.split(',') if x.strip()}
    sources = sorted(SOURCE.glob('ch*/diagram-*.mmd'))
    if wanted:
        sources = [s for s in sources if re.search(r'diagram-(\d+-\d+)\.mmd$', s.name).group(1) in wanted]
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(device_scale_factor=2, viewport={'width': 1800, 'height': 1200})
        page.set_content(PAGE)
        page.add_script_tag(path=args.mermaid)
        page.evaluate('config => mermaid.initialize(config)', CONFIG)
        for src in sources:
            text = src.read_text(encoding='utf-8')
            name = src.stem
            svg = page.evaluate('async ([id, text]) => (await mermaid.render(id, text)).svg', [name.replace('-', '_'), text])
            # Mermaid가 붙이는 max-width·width 100%를 지우고 viewBox 크기로 펼친다(그래야 글자 22px이 그대로 남는다)
            size = page.evaluate('''svg => {
                const box = document.getElementById("box"); box.innerHTML = svg;
                const el = box.querySelector("svg"); const vb = el.viewBox.baseVal;
                el.removeAttribute("width"); el.style.maxWidth = "none";
                el.style.width = vb.width + "px"; el.style.height = vb.height + "px";
                return [vb.width, vb.height]; }''', svg)
            page.set_viewport_size({'width': int(size[0]) + 100, 'height': int(size[1]) + 100})
            page.wait_for_timeout(100)
            target = OUT / src.parent.name / f'{name}.png'
            target.parent.mkdir(parents=True, exist_ok=True)
            page.locator('#box').screenshot(path=str(target), scale='device')
            print(target.relative_to(PACK))
        browser.close()


if __name__ == '__main__':
    main()
