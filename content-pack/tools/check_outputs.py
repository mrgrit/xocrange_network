"""원고의 명령 블록(C<장>-NN)을 뽑아 run_lab.mjs로 실행하고, 원고에 적힌 출력 줄이 실제 출력에 있는지 확인한다. 저자용 도구.

    python content-pack/tools/check_outputs.py na-switching 01 --script examples/ch01/na-01a.txt

스크립트 파일(run_lab 형식)을 따로 쓰고, 그 안의 "# C1-NN" 주석으로 구간을 나눈다.
원고 쪽 기대 출력은 명령 블록 바로 뒤의 언어 표시 없는 코드 블록이다. "..." 줄과 해시·키 같은 가변 값 줄은 건너뛴다.
--events: 명령 블록에 딸리지 않은 언어 없는 코드 블록(시뮬레이션 이벤트 상세 등)도, 줄마다 스크립트 전체 출력 어딘가에 있는지 본다.
"""
import argparse, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
REPO = ROOT.parent


def expected(md, ch, loose=None):
    out, cur, lang, buf, inblk, after = {}, None, None, [], False, False
    for ln in md.splitlines():
        m = re.match(rf"\*\*C{int(ch)}-(\d\d)\.\*\*", ln)
        if m:
            cur, after = f"C{int(ch)}-{m.group(1)}", False
            continue
        if ln.startswith("```"):
            if not inblk:
                inblk, lang, buf = True, ln[3:].strip(), []
            else:
                inblk = False
                if lang in ("ios", "cmd"):
                    after = True
                elif lang == "" and cur and after:
                    out.setdefault(cur, []).extend(buf)
                    after = False
                elif lang == "" and loose is not None:
                    loose.extend(buf)
            continue
        if inblk:
            buf.append(ln)
    return out


def segments(text):
    seg, cur = {}, None
    for ln in text.splitlines():
        m = re.match(r"=== SEG (C\d+-\d\d)", ln)
        if m:
            cur = m.group(1)
            continue
        if cur:
            seg.setdefault(cur, []).append(ln)
    return seg


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pack"); ap.add_argument("chapter"); ap.add_argument("--script", action="append", required=True); ap.add_argument("--keep", action="store_true", help="실제 출력을 <스크립트>.out.txt로 남김"); ap.add_argument("--events", action="store_true", help="명령 블록에 딸리지 않은 출력 블록도 전체 출력과 대조")
    a = ap.parse_args()
    ch = f"{int(a.chapter):02d}"
    md = next((ROOT / a.pack / "manuscript").glob(f"ch{ch}-*.md")).read_text(encoding="utf-8")
    loose = [] if a.events else None
    exp = expected(md, ch, loose)
    bad = 0
    whole = []
    for sc in a.script:
        p = ROOT / a.pack / sc
        lab = p.read_text(encoding="utf-8").splitlines()[0].lstrip("# ").split()[0]
        # "# C1-NN" 주석을 run_lab이 무시하므로, 구간 표시는 @echo 대신 별도 실행으로 만든다
        lines, tmp = [], p.with_suffix(".run")
        for ln in p.read_text(encoding="utf-8").splitlines()[1:]:
            m = re.match(r"# (C\d+-\d\d)", ln)
            lines.append(f"@@SEG {m.group(1)}" if m else ln)
        tmp.write_text("\n".join(lines) + "\n", encoding="utf-8")
        r = subprocess.run(["node", str(ROOT / "tools" / "run_lab.mjs"), lab, str(tmp)], capture_output=True, text=True, encoding="utf-8")
        tmp.unlink()
        if r.returncode:
            print(r.stderr); sys.exit(1)
        whole.append("\n".join(x.rstrip() for x in r.stdout.splitlines()))
        seg = segments(r.stdout)
        for cid, actual in seg.items():
            act = "\n".join(x.rstrip() for x in actual)
            for e in exp.get(cid, []):
                e = e.rstrip()
                if not e.strip() or e.strip() == "..." or re.search(r"\$1\$|[0-9A-F]{12,}|\.\.\.$", e):
                    continue
                if e not in act:
                    bad += 1
                    print(f"{cid}: 원고 줄이 실제 출력에 없음: {e!r}")
        if a.keep:
            (p.parent / (p.stem + ".out.txt")).write_text(r.stdout, encoding="utf-8")
    if loose:
        allout = "\n".join(whole)
        for e in loose:
            e = e.rstrip()
            if not e.strip() or e.strip() == "..." or re.search(r"\.\.\.$", e):
                continue
            if e not in allout:
                bad += 1
                print(f"(출력 블록): 원고 줄이 실제 출력에 없음: {e!r}")
    print("불일치", bad)


if __name__ == "__main__":
    main()
