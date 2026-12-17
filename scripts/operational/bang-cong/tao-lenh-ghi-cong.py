#!/usr/bin/env python3
"""Tạo lệnh ghi công bổ sung từ tab "Ghi công" của Demo ver3 (Owner 17/12/2026, xem README.md cùng thư mục).

Dùng: python3 -I tao-lenh-ghi-cong.py <file 'Ghi công'!A7:P2000> [--tu=2026-12-01] [--den=YYYY-MM-DD]
  - File là JSON Google Sheets get_values ({"values": [[...], ...]}), dòng đầu là dòng 7 (dữ liệu).
  - Chỉ lấy việc có ngày làm từ --tu (mặc định 01/12/2026) đến TRƯỚC --den (mặc định hôm nay giờ Việt Nam).
In ra SQL (stdout) gọi public.record_extra_work; báo cáo ngắn ra stderr.
"""
import json, sys, uuid, hashlib, datetime
from collections import OrderedDict
from decimal import Decimal
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path

spec = spec_from_file_location("cong", Path(__file__).with_name("tao-lenh-cong.py"))
cong = module_from_spec(spec); spec.loader.exec_module(cong)
num, cell, vi_date, EMPLOYEES, BRANCH, OWNER = cong.num, cong.cell, cong.vi_date, cong.EMPLOYEES, cong.BRANCH, cong.OWNER


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    opts = dict(a[2:].split("=", 1) for a in argv if a.startswith("--") and "=" in a)
    if len(args) != 1:
        sys.exit(__doc__)
    values = json.load(open(args[0], encoding="utf-8"))["values"]
    since = datetime.date.fromisoformat(opts.get("tu", "2026-12-01"))
    until = datetime.date.fromisoformat(opts["den"]) if "den" in opts else \
        (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).date()
    # A ngày làm, B mã việc, C nhân viên, D công việc/đơn giá, E SL toàn việc, F ĐVT, G đơn giá, H tỷ lệ, J công được hưởng, M kiểm tra.
    jobs, held, bad = OrderedDict(), [], set()
    for r in values:
        code, day = cell(r, 1), vi_date(cell(r, 0))
        if not code or day is None or day < since or day >= until:
            continue
        where = f"{code} ({cell(r, 0)} {cell(r, 2)})"
        name, amount, qty, pct, rate = cell(r, 2).upper(), num(cell(r, 9)), num(cell(r, 4)), num(cell(r, 7)), num(cell(r, 6))
        problem = None
        if cell(r, 12) != "Đủ dữ liệu":
            problem = cell(r, 12) or "chưa đủ dữ liệu"
        elif name not in EMPLOYEES:
            problem = f'"{cell(r, 2)}" không phải nhân viên'
        elif not amount or qty is None or rate is None or not cell(r, 5):
            problem = "thiếu SL / đơn giá / ĐVT / công được hưởng"
        if problem:
            held.append(f"{where}: {problem}"); bad.add(code); continue
        job = jobs.setdefault(code, {"code": code, "date": day.isoformat(), "type": cell(r, 3).split(" · ")[0].strip()[:200], "shares": []})
        if any(s["employee_id"] == EMPLOYEES[name] for s in job["shares"]):
            held.append(f"{where}: một người hai dòng trong cùng mã việc"); bad.add(code); continue
        job["shares"].append({"employee_id": EMPLOYEES[name], "uom": cell(r, 5),
                              "quantity": format((qty * (pct if pct is not None else Decimal(100)) / 100).normalize(), "f"),
                              "rate_vnd": int(rate), "amount_vnd": int(amount.to_integral_value())})
    entries = [j for c, j in jobs.items() if c not in bad]
    body = json.dumps(entries, ensure_ascii=False, separators=(",", ":"))
    op = uuid.UUID(hashlib.md5(f"ghi-cong:{body}".encode()).hexdigest())
    print("begin;")
    print(f"select set_config('request.jwt.claim.sub','{OWNER}',true), "
          f"set_config('request.jwt.claims','{{\"sub\":\"{OWNER}\",\"role\":\"authenticated\"}}',true), set_config('role','authenticated',true);")
    print(f"select public.record_extra_work('{BRANCH}', $gc${body}$gc$::jsonb, '{op}') as ket_qua;")
    print("commit;")
    sys.stderr.write(f"{len(entries)} việc ghi công bổ sung gửi đi\n")
    for line in held:
        sys.stderr.write(f"Giữ lại {line}\n")


if __name__ == "__main__":
    main(sys.argv[1:])
