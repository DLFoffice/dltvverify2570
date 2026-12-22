"""
แปลงไฟล์ Excel จัดสรรสมุดใบงาน ภาคเรียนที่ 1/2570 -> seed/seed_data.xlsx (แผ่น Areas และ Schools)
ใช้งาน: python3 tools/build_seed.py <ไฟล์ excel ต้นฉบับ>
ขอบเขต: สพป. (แผ่น "01 รวม สพฐ." และ "01 สพฐ.แยกเขต")
"""
import sys
from collections import OrderedDict, Counter
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill

ROOT = Path(__file__).resolve().parent.parent
wb = openpyxl.load_workbook(Path(sys.argv[1]), read_only=True, data_only=True)
txt = lambda v: "" if v is None else " ".join(str(v).split())
num = lambda v: int(v or 0) if str(v or 0).strip().lstrip('-').isdigit() else 0


def phone(v):
    if v is None:
        return ""
    s = str(int(v)) if isinstance(v, (int, float)) else str(v)
    s = "".join(ch for ch in s if ch.isdigit())
    if s and not s.startswith("0"):
        s = "0" + s
    return s


areas = OrderedDict()
for r in wb["01 สพฐ.แยกเขต"].iter_rows(values_only=True):
    if isinstance(r[0], int) and r[2]:
        areas[txt(r[2])] = dict(area_id=str(r[1]), name=txt(r[2]), address=txt(r[3]), phone=phone(r[4]),
                                ref_count=num(r[5]), ref_s=[num(x) for x in r[6:12]])

schools = []
for r in list(wb["01 รวม สพฐ."].iter_rows(values_only=True))[2:]:
    if not isinstance(r[0], int) or not r[1]:
        continue
    a = areas[txt(r[9])]
    schools.append(dict(area_id=a["area_id"], code=str(r[1]), name=txt(r[2]),
                        house=txt(r[3]) if r[3] not in (0, "0") else "", moo=txt(r[4]) if r[4] not in (0, "0") else "",
                        tambon=txt(r[5]), amphoe=txt(r[6]), province=txt(r[7]), phone=phone(r[8]),
                        group=txt(r[26]), note=txt(r[27]), teachers=num(r[24]),
                        s=[num(r[10 + 2 * i]) for i in range(6)]))

codes = Counter(s["code"] for s in schools)
assert not [c for c, v in codes.items() if v > 1], "รหัสโรงเรียนซ้ำ"
by = {a["area_id"]: a for a in areas.values()}
for a in by.values():
    a.update(count=0, s=[0] * 6)
for s in schools:
    a = by[s["area_id"]]
    a["count"] += 1
    a["s"] = [x + y for x, y in zip(a["s"], s["s"])]

tot = sum(sum(a["s"]) for a in by.values())
print(f"เขต {len(by)} | โรงเรียน {len(schools)} | นักเรียน {tot:,} | เล่ม (x6) {tot * 6:,}")
diff = [(a["name"], a["ref_count"], a["count"], sum(a["ref_s"]), sum(a["s"])) for a in by.values()
        if a["ref_count"] != a["count"] or sum(a["ref_s"]) != sum(a["s"])]
print("เขตที่ยอดในแผ่น 01 สพฐ.แยกเขต ไม่ตรงกับรายชื่อโรงเรียน:", len(diff))
for d in diff:
    print("  ", d)

G = ["ป.1", "ป.2", "ป.3", "ป.4", "ป.5", "ป.6"]
out = openpyxl.Workbook()
hf, fill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor="2B3A8C")
wa = out.active
wa.title = "Areas"
wa.append(["area_id", "sort_order", "name", "address", "phone", "school_count"] + [f"นร.{g}" for g in G] + ["total_students", "receive_due_date"])
for i, a in enumerate(by.values(), 1):
    wa.append([a["area_id"], i, a["name"], a["address"], a["phone"], a["count"]] + a["s"] + [sum(a["s"]), ""])
ws = out.create_sheet("Schools")
ws.append(["area_id", "code", "name", "house", "moo", "tambon", "amphoe", "province", "phone", "group", "note", "teachers"] + [f"นร.{g}" for g in G] + ["total_students"])
for s in schools:
    ws.append([s["area_id"], s["code"], s["name"], s["house"], s["moo"], s["tambon"], s["amphoe"], s["province"], s["phone"],
               s["group"], s["note"], s["teachers"]] + s["s"] + [sum(s["s"])])
for sh in (wa, ws):
    for c in sh[1]:
        c.font, c.fill = hf, fill
    sh.freeze_panes = "A2"
    for row in sh.iter_rows(min_row=1):
        for c in row:
            if isinstance(c.value, str):
                c.number_format = "@"
    sh.column_dimensions["C"].width = 32
(ROOT / "seed").mkdir(exist_ok=True)
out.save(ROOT / "seed" / "seed_data.xlsx")
print("เขียน seed/seed_data.xlsx แล้ว")
