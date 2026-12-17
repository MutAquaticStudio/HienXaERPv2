#!/usr/bin/env python3
"""Tạo lệnh ghi công theo bảng công Demo ver3 (Owner 17/12/2026, xem README.md cùng thư mục).

Dùng: python3 -I tao-lenh-cong.py <file Demo ver3 A8:AL> <file sổ gốc A8:R> <tab> [--den=YYYY-MM-DD]
  - Hai file là JSON Google Sheets get_values ({"values": [[...], ...]}).
  - Chỉ lấy dòng có ngày TRƯỚC --den (mặc định hôm nay giờ Việt Nam).
In ra SQL (stdout) gọi public.record_sales_book_work một lần cho cả tab; báo cáo ngắn ra stderr.
"""
import json, sys, uuid, hashlib, datetime
from collections import defaultdict
from decimal import Decimal, InvalidOperation

BRANCH = "1f048f09-d968-4266-8d4d-863ceecdce34"          # chi nhánh HX
OWNER = "1a5a03c5-df68-4c95-af31-4f254c87216a"           # tài khoản chủ doanh nghiệp chạy lệnh
EMPLOYEES = {                                            # tên trên bảng công → nhân viên
    "ĐẠI": "dd0c845b-3fdb-4422-afc0-31d30eb1b448", "TRƯỜNG": "a2c71c39-857b-4176-9121-dde67f3f1481",
    "NHẬT": "89e7912b-2e8f-4682-b856-dd18b46ef013", "ĐỐI": "1c497d13-22e3-4fcb-be52-018200b62a68",
    "HẢI": "8bf44a68-980f-4bb0-b8c4-8907bc45f7e2",
}
NO_PAY = "Không tính công"
SEPARATE = "Ghi riêng tại Ghi công"


def num(text):
    s = (text or "").strip().replace("%", "").replace(" ", "").replace(".", "").replace(",", ".")
    if s in ("", "-"):
        return None
    try:
        return Decimal(s)
    except InvalidOperation:
        return None


def cell(row, i):
    return row[i].strip() if i < len(row) and row[i] is not None else ""


def vi_date(text):
    try:
        d, m, y = text.strip().split("/")
        return datetime.date(int(y), int(m), int(d))
    except ValueError:
        return None


def key(row):
    return (cell(row, 1), cell(row, 3).lower(), cell(row, 5).lower(), num(cell(row, 8)), cell(row, 15).lower())


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    opts = dict(a[2:].split("=", 1) for a in argv if a.startswith("--") and "=" in a)
    if len(args) != 3:
        sys.exit(__doc__)
    v3 = json.load(open(args[0], encoding="utf-8"))["values"]
    src = json.load(open(args[1], encoding="utf-8"))["values"]
    tab = args[2]
    until = datetime.date.fromisoformat(opts["den"]) if "den" in opts else \
        (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).date()

    # Demo ver3 có lúc lệch số TT với sổ gốc: ghép theo nội dung (ngày, khách, hàng, số lượng, người giao), trùng thì theo thứ tự.
    free = defaultdict(list)
    for r in src:
        if cell(r, 0).isdigit() and cell(r, 1):
            free[key(r)].append(int(cell(r, 0)))
    entries, held, unmatched, later = [], [], [], 0
    totals = defaultdict(Decimal)
    for r in v3:
        if not cell(r, 1) or not cell(r, 5):
            continue
        k = key(r)
        if not free[k]:
            unmatched.append(f"{cell(r, 0)} {cell(r, 1)} {cell(r, 3)} {cell(r, 5)}")
            continue
        tt = free[k].pop(0)
        day = vi_date(cell(r, 21)) or vi_date(cell(r, 1))
        if day is None or day >= until:
            later += 1
            continue
        status, wtype = cell(r, 37), cell(r, 23)
        where = f"TT {tt} ({cell(r, 1)} {cell(r, 3)} · {cell(r, 5)})"
        if status == NO_PAY or wtype == NO_PAY:
            entries.append({"row": tt, "date": day.isoformat(), "type": NO_PAY, "shares": []})
            continue
        if wtype.startswith(SEPARATE):  # cả việc chuyển sang tab Ghi công: dòng sổ không trả công, công nằm ở Ghi công
            entries.append({"row": tt, "date": day.isoformat(), "type": SEPARATE, "shares": []})
            continue
        if status != "Đủ dữ liệu":
            held.append(f"{where}: {status or 'chưa có công'}")
            continue
        qty, rate, uom = num(cell(r, 24)), num(cell(r, 32)), cell(r, 31)
        shares, problem = [], None
        for name_i, pct_i, amt_i in ((25, 26, 34), (27, 28, 35), (29, 30, 36)):
            name, amount = cell(r, name_i).upper(), num(cell(r, amt_i))
            if not name or not amount:
                continue
            if name not in EMPLOYEES:
                problem = f'người hưởng "{cell(r, name_i)}" không phải nhân viên'
                break
            pct = num(cell(r, pct_i)) or Decimal(100)
            if qty is None or rate is None or not uom:
                problem = "thiếu số lượng / đơn giá / ĐVT công"
                break
            shares.append({"employee_id": EMPLOYEES[name], "uom": uom, "quantity": format((qty * pct / 100).normalize(), "f"),
                           "rate_vnd": int(rate), "amount_vnd": int(amount.to_integral_value())})
            totals[name] += amount
        if problem:
            held.append(f"{where}: {problem}")
            continue
        label = wtype.split(" · ")[0].strip() or wtype
        entries.append({"row": tt, "date": day.isoformat(), "type": label[:200], "shares": shares})

    # Gọn để gửi qua execute_sql: loại công, ĐVT, người hưởng thành số thứ tự; SQL tự dựng lại đúng mảng `entries`.
    types, uoms, emps = [], [], sorted(set(EMPLOYEES.values()))
    def ix(items, value):
        if value not in items:
            items.append(value)
        return items.index(value)
    rows = [[e["row"], e["date"], ix(types, e["type"]),
             [[emps.index(x["employee_id"]), ix(uoms, x["uom"]), x["quantity"], x["rate_vnd"], x["amount_vnd"]] for x in e["shares"]]]
            for e in entries]
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    op = uuid.UUID(hashlib.md5(f"bang-cong:{tab}:{dump(rows)}:{dump(types)}:{dump(uoms)}".encode()).hexdigest())
    print("begin;")
    print(f"select set_config('request.jwt.claim.sub','{OWNER}',true), "
          f"set_config('request.jwt.claims','{{\"sub\":\"{OWNER}\",\"role\":\"authenticated\"}}',true), set_config('role','authenticated',true);")
    print(f"with k as (select $t${dump(types)}$t$::jsonb as t, $u${dump(uoms)}$u$::jsonb as u, '{dump(emps)}'::jsonb as e),\n"
          f"r as (select x from jsonb_array_elements($r${dump(rows)}$r$::jsonb) x)\n"
          f"select public.record_sales_book_work('{BRANCH}', '{tab}', (select coalesce(jsonb_agg(jsonb_build_object('row', x->0, 'date', x->1, "
          f"'type', k.t->((x->>2)::int), 'shares', (select coalesce(jsonb_agg(jsonb_build_object('employee_id', k.e->((s->>0)::int), "
          f"'uom', k.u->((s->>1)::int), 'quantity', s->2, 'rate_vnd', s->3, 'amount_vnd', s->4)), '[]'::jsonb) from jsonb_array_elements(x->3) s))), "
          f"'[]'::jsonb) from r, k), '{op}') as ket_qua;")
    print("commit;")
    sys.stderr.write(f"{len(entries)} dòng gửi đi ({sum(1 for e in entries if not e['shares'])} không tính công), {later} dòng để sau\n")
    for name, amount in sorted(totals.items()):
        sys.stderr.write(f"  {name}: {int(amount):,} đ\n".replace(",", "."))
    for line in held:
        sys.stderr.write(f"Giữ lại {line}\n")
    for line in unmatched:
        sys.stderr.write(f"Không ghép được với sổ gốc: dòng Demo ver3 {line}\n")


if __name__ == "__main__":
    main(sys.argv[1:])
