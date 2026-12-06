"""원고 화면(screen-NN-MM.png)을 xOC NetSim에서 찍는다. 저자용 도구.

    python content-pack/tools/shoot.py na-switching 01            # 01장 지시 전부
    python content-pack/tools/shoot.py na-switching 01 --only 03  # screen-01-03만

필요한 것: 개발 서버(레포 루트에서 python -m http.server 8780 등)가 http://localhost:8780 에 떠 있어야 한다(--base로 바꿈).
지시 파일: <팩>/manuscript/shots/chNN.json — 화면마다 하나:
  {"id": "01-03",                       # → images/chNN/screen-01-03.png
   "lab": "na-01b-save-reload",         # 불러올 랩(null이면 빈 랩)
   "solution": false,                   # 정답을 먼저 적용(끝 상태 화면)
   "device": "HQ-A1",                   # 열 장비 창(없으면 캔버스만)
   "tab": "명령 프롬프트",               # 장비 창에서 고를 탭(PC 등)
   "hidden": ["enable", "..."],          # 창에 미리 치고 화면을 지울 줄(찍히지 않음)
   "lines": ["show startup-config"],     # 찍힐 줄(엔터 포함)
   "notes": false,                       # 과제 창을 열어 둘지
   "click": "채점",                      # 상단 단추를 눌러 대화 상자를 띄움(실습·채점)
   "target": "window",                  # window(장비 창) | page(전체) | modal(대화 상자) | notes | canvas
   "size": [900, 480]}                   # 장비 창 크기(CSS px, 기본 860×460)
뷰포트 1280×800, 배율 2(MANUSCRIPT-STYLE 5절).
"""
import argparse
import json
import pathlib
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]   # content-pack/

LOAD_JS = """async ([lab, solution]) => {
  try { localStorage.clear(); } catch {}
  if (!lab) { window.netsim.load({meta: {name: '새 랩'}}); return true; }
  const data = await (await fetch('/labs/' + lab + '.json')).json();
  window.netsim.load(data);
  if (solution) {
    const kit = await import('/tools/lab-kit.mjs');
    const sol = await (await fetch('/labs/solutions/' + lab + '.json')).json();
    kit.applySolution(window.netsim.net, sol);
    window.netsim.load(window.netsim.export());
  }
  return true;
}"""


def type_lines(page, lines, delay=0):
    for ln in lines:
        if ln:
            page.keyboard.type(ln, delay=delay)
        page.keyboard.press("Enter")
        page.wait_for_timeout(60)


def shoot(page, base, spec, out):
    page.goto(f"{base}/web/index.html", wait_until="load")
    page.wait_for_function("() => window.netsim && window.netsim.net", timeout=30000)
    page.evaluate(LOAD_JS, [spec.get("lab"), spec.get("solution", False)])
    page.wait_for_timeout(500)
    ai = page.locator(".ns-ai:not([hidden]) .ns-x")
    if ai.count():
        ai.first.click()
    notes_open = page.locator(".ns-notes:not(.closed)").count() > 0
    if notes_open and not spec.get("notes"):
        page.locator(".ns-notes .ns-x[aria-label='과제 접기']").first.click()
    if spec.get("notes") and not notes_open:
        page.locator(".ns-notes-tab").first.click()
    page.wait_for_timeout(400)
    win = None
    if spec.get("device"):
        page.locator(f'.ns-node[data-dev="{spec["device"]}"]').dblclick()
        page.wait_for_timeout(400)
        w, h = spec.get("size", [860, 460])
        page.evaluate("""([w, h]) => { const all = [...document.querySelectorAll('.ns-win')]; const el = all[all.length - 1];
            el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.left = '16px'; el.style.top = '12px'; }""", [w, h])
        win = page.locator(".ns-win").last
        if spec.get("tab"):
            win.locator(".ns-tabs button", has_text=spec["tab"]).first.click()
            page.wait_for_timeout(300)
        inp = win.locator(".ns-term-in:visible")
        if inp.count():
            inp.first.focus()
            if spec.get("hidden"):
                type_lines(page, spec["hidden"])
                page.keyboard.press("Control+l")
            type_lines(page, spec.get("lines", []))
        page.wait_for_timeout(300)
    if spec.get("click"):
        page.locator(".ns-top button", has_text=spec["click"]).first.click()
        page.wait_for_timeout(700)
    target = spec.get("target", "window" if win else "page")
    out.parent.mkdir(parents=True, exist_ok=True)
    if target == "window" and win:
        win.screenshot(path=str(out))
    elif target == "modal":
        page.locator(".ns-modal-box").first.screenshot(path=str(out))
    elif target == "notes":
        page.locator(".ns-notes").first.screenshot(path=str(out))
    elif target == "canvas":
        page.locator(".ns-stage").first.screenshot(path=str(out))
    else:
        page.screenshot(path=str(out))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pack")
    ap.add_argument("chapter")
    ap.add_argument("--only", default="")
    ap.add_argument("--base", default="http://localhost:8780")
    a = ap.parse_args()
    ch = f"{int(a.chapter):02d}"
    specs = json.loads((ROOT / a.pack / "manuscript" / "shots" / f"ch{ch}.json").read_text(encoding="utf-8"))
    only = {f"{ch}-{int(x):02d}" for x in a.only.split(",") if x.strip()}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", headless=True)
        for spec in specs:
            if only and spec["id"] not in only:
                continue
            ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2, locale="ko-KR")
            page = ctx.new_page()
            out = ROOT / a.pack / "manuscript" / "images" / f"ch{ch}" / f"screen-{spec['id']}.png"
            t0 = time.time()
            shoot(page, a.base, spec, out)
            print(f"{out.relative_to(ROOT)}  ({time.time() - t0:.1f}s)", flush=True)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    main()
