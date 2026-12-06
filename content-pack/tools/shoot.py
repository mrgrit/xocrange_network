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
   "size": [900, 480],                   # 장비 창 크기(CSS px, 기본 860×460)
   "apply": {"hosts": {"PC1": {"ip": "10.0.0.5/24", "gw": "10.0.0.1"}}, "config": {"R1": "..."}},
                                         # 정답 형식(labs/solutions)의 일부만 먼저 적용(PC 고정 주소 등)
   "sim": true,                          # 장비 창을 열기 전에 상단 「시뮬레이션」을 켬(target "sim"은 그 패널만)
   "sim_row": 4,                         # 줄을 친 뒤 시뮬레이션 이벤트 목록의 4번째 줄을 눌러 자세히 보기를 엶
   "form": ["10.0.0.5", "255.255.255.0", "10.0.0.1"]}
                                         # 「데스크톱」 탭의 IP 주소·마스크·게이트웨이 칸을 채우고 「적용」을 누름
  시뮬레이션 모드에서 더 쓰는 키(없으면 예전과 같이 동작):
   "pre": [{"device": "PC1", "lines": ["ping 10.20.10.10"]}]
                                         # 랩을 불러온 뒤(apply 다음) 장비 콘솔·PC 명령 프롬프트에 보이지 않게 넣을 줄. MAC·ARP 표를 채울 때
   "simWait": 1500                       # lines 뒤 자동 재생을 기다릴 시간(ms, 기본 800)
   "closeWindow": true                   # lines 뒤 장비 창을 닫음(캔버스와 이벤트 창이 보이게)
   "simFilter": ["ARP"]                  # 이 프로토콜만 남기고 필터 확인란을 끔
   "simSelect": 2                        # 이벤트 목록에서 이 순번 줄을 눌러 상세를 엶(재생 멈춤)
   "simCloseDetail": true                # simSelect 뒤 상세를 닫음(멈춘 단계의 줄 강조와 캔버스 표시만 남김)
   "fit": true                           # 찍기 전에 캔버스 오른쪽 아래 「전체 보기」(⤢)를 눌러 장비가 캔버스에 꽉 차게 함
   "target": "simdetail"                 # 이벤트 상세만(스크롤 없이 전체가 보이게 상세 칸의 높이 제한을 풀고 찍음)
  채점 대화 상자에서 더 쓰는 키(없으면 예전과 같이 동작):
   "modalScroll": "fail"                 # click 뒤 대화 상자 본문을 스크롤해 첫 실패(✗) 줄이 보이게 함(target "modal"과 함께)
  전화기 창에서 더 쓰는 키(없으면 예전과 같이 동작):
   "calls": [{"from": "Phone1", "number": "1002"}]
                                         # 장비 창을 열기 전에 그 전화기 창에서 번호를 걸어 둔 것과 같게 통화를 만듦(pre 다음)
   "dial": "1002"                        # 연 전화기 창의 번호 칸에 번호를 넣고 「통화」를 누름(결과 줄이 보이게)
   "preQuiet": true                      # pre 뒤에 망 전체를 다시 계산하지 않음(콘솔에 친 것과 같게. MAC 표를 지운 직후 상태를 찍을 때)
  서버 창 TFTP·FTP 탭에서 더 쓰는 키(없으면 예전과 같이 동작):
   "viewFile": "BS-R1-20261205.cfg"      # 파일 표에서 그 파일 줄의 「보기」를 눌러 내용을 펼치고, 내용 칸의 첫 줄이 탭 맨 위에 오게 스크롤함
   "viewLine": "interface GigabitEthernet0/2"   # viewFile 뒤 내용 칸 안을 스크롤해 이 글자가 든 줄이 칸 위쪽에 보이게 함
  장비 창 CLI 위쪽 단추에서 더 쓰는 키(없으면 예전과 같이 동작):
   "steps": [{"click": "전원 껐다 켜기"}, {"click": "Break"}, {"lines": ["confreg"]}]
                                         # hidden 다음, lines 앞에 차례로 실행. click은 CLI 위쪽 단추(「전원 껐다 켜기」·「Break」·「Mode 단추」)를 누름, lines는 줄을 침
뷰포트 1280×800, 배율 2(MANUSCRIPT-STYLE 5절).
"""
import argparse
import json
import pathlib
import re
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]   # content-pack/

LOAD_JS = """async ([lab, solution, apply]) => {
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
  if (apply) {
    const kit = await import('/tools/lab-kit.mjs');
    kit.applySolution(window.netsim.net, apply);
    window.netsim.load(window.netsim.export());
  }
  return true;
}"""


PRE_JS = """async ([steps, quiet]) => {
  const { openTerminal } = await import('/src/index.js');
  for (const st of steps) {
    const s = openTerminal(window.netsim.net, st.device);
    s.start?.();
    for (const ln of st.lines || []) s.input(ln);
  }
  if (!quiet) window.netsim.net.changed();
  return true;
}"""


CALLS_JS = """async (calls) => {
  const { placeCall } = await import('/src/index.js');
  for (const c of calls) placeCall(window.netsim.net, c.from, c.number);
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
    page.evaluate(LOAD_JS, [spec.get("lab"), spec.get("solution", False), spec.get("apply")])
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
    if spec.get("pre"):
        page.evaluate(PRE_JS, [spec["pre"], spec.get("preQuiet", False)])
        page.wait_for_timeout(300)
    if spec.get("calls"):
        page.evaluate(CALLS_JS, spec["calls"])
        page.wait_for_timeout(300)
    if spec.get("sim"):
        page.locator(".ns-sim-btn").first.click()
        page.wait_for_timeout(300)
    win = None
    if spec.get("device"):
        page.locator(f'.ns-node[data-dev="{spec["device"]}"]').dblclick()
        page.wait_for_timeout(400)
        w, h = spec.get("size", [860, 460])
        page.evaluate("""([w, h]) => { const all = [...document.querySelectorAll('.ns-win')]; const el = all[all.length - 1];
            el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.left = '16px'; el.style.top = '12px'; }""", [w, h])
        win = page.locator(".ns-win").last
        if spec.get("tab"):
            exact = win.locator(".ns-tabs button", has_text=re.compile(rf"^\s*{re.escape(spec['tab'])}\s*$"))   # 「FTP」가 「TFTP」 탭에 걸리지 않게 이름이 같은 탭을 먼저 찾는다
            tb = (exact if exact.count() else win.locator(".ns-tabs button", has_text=spec["tab"])).first
            if tb.is_visible():   # 창에 탭이 하나뿐이면(경량 AP 「설정」 등) 탭 줄이 숨어 있어 누를 필요가 없다
                tb.click()
                page.wait_for_timeout(300)
        if spec.get("form"):
            pane = win.locator(".ns-pane.ns-form:visible").first
            boxes = pane.locator("input:not([type])")
            for k, val in enumerate(spec["form"]):
                boxes.nth(k).fill(val)
            pane.locator("button.ns-primary").first.click()
            page.wait_for_timeout(300)
        if spec.get("dial"):
            num = win.locator(".ns-phone-num:visible").first
            num.fill(spec["dial"])
            win.locator(".ns-phone-call:visible").first.click()
            page.wait_for_timeout(300)
        if spec.get("viewFile"):
            pane = win.locator(".ns-pane:visible").first
            row = pane.locator("tr", has=page.locator("td", has_text=spec["viewFile"])).first
            row.locator("button", has_text="보기").first.click()
            page.wait_for_timeout(300)
            pane.locator(".ns-ops-pre").first.evaluate("""e => { let sc = e.parentElement;
                while (sc && sc.scrollHeight <= sc.clientHeight) sc = sc.parentElement;
                if (sc) sc.scrollTop += e.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8; }""")
            if spec.get("viewLine"):   # 내용 칸 안을 스크롤해 이 글자가 든 줄을 칸 맨 위 근처에 둠
                pane.locator(".ns-ops-pre").first.evaluate("""(e, t) => { const k = e.textContent.split(String.fromCharCode(10)).findIndex((l) => l.includes(t));
                    const lh = parseFloat(getComputedStyle(e).lineHeight) || 18; if (k > 2) e.scrollTop = (k - 2) * lh; }""", spec["viewLine"])
            page.wait_for_timeout(200)
        inp = win.locator(".ns-term-in:visible")
        if inp.count():
            inp.first.focus()
            if spec.get("hidden"):
                type_lines(page, spec["hidden"])
                page.keyboard.press("Control+l")
            for st in spec.get("steps", []):
                if st.get("click"):
                    win.locator(".ns-ops-bar button", has_text=st["click"]).first.click()
                    page.wait_for_timeout(300)
                    inp.first.focus()
                type_lines(page, st.get("lines", []))
            type_lines(page, spec.get("lines", []))
        page.wait_for_timeout(300)
    if spec.get("sim") and any(k in spec for k in ("simWait", "closeWindow", "simFilter", "simSelect")):
        page.wait_for_timeout(spec.get("simWait", 800))
        if spec.get("closeWindow") and win:
            win.locator(".ns-win-bar .ns-x").first.click()
            win = None
            page.wait_for_timeout(200)
        if spec.get("simFilter"):
            keep = set(spec["simFilter"])
            for lab in page.locator(".ns-sim-filter label").all():
                cb = lab.locator("input")
                if (lab.inner_text().strip() in keep) != cb.is_checked():
                    cb.click()
            page.wait_for_timeout(200)
        if spec.get("simSelect"):
            page.locator(f'.ns-sim-table tr[data-seq="{spec["simSelect"]}"]').first.click()
            page.wait_for_timeout(300)
            if spec.get("simCloseDetail"):
                page.locator(".ns-sim-detail .ns-x").first.click()
                page.wait_for_timeout(200)
    if spec.get("sim_row"):
        page.locator(".ns-sim-table tbody tr").nth(int(spec["sim_row"]) - 1).click()
        page.wait_for_timeout(400)
    if spec.get("fit"):
        page.locator(".ns-zoom button[title='전체 보기']").first.click()
        page.wait_for_timeout(300)
    if spec.get("click"):
        page.locator(".ns-top button", has_text=spec["click"]).first.click()
        page.wait_for_timeout(700)
        if spec.get("modalScroll") == "fail":
            page.evaluate("() => { const r = document.querySelector('.ns-modal-body .ns-grade-row.no'); if (r) r.scrollIntoView({block: 'center'}); }")
            page.wait_for_timeout(200)
    target = spec.get("target", "window" if win else "page")
    out.parent.mkdir(parents=True, exist_ok=True)
    if target == "window" and win:
        win.screenshot(path=str(out))
    elif target == "modal":
        page.locator(".ns-modal-box").first.screenshot(path=str(out))
    elif target == "notes":
        page.locator(".ns-notes").first.screenshot(path=str(out))
    elif target == "simdetail":
        page.evaluate("() => { const d = document.querySelector('.ns-sim-detail'); d.style.maxHeight = 'none'; }")
        page.wait_for_timeout(200)
        page.locator(".ns-sim-detail").first.screenshot(path=str(out))
    elif target == "sim":
        page.locator(".ns-sim").first.screenshot(path=str(out))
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
