"""
Đọc file raw-data/raw-data.xlsx (22 sheet) bằng thư viện chuẩn Python (zipfile + xml.etree)
và sinh file TypeScript src/data/locationsFull.ts gồm trọn bộ 21 di tích vùng Gò Nổi.
"""

from __future__ import annotations

import json
import math
import re
import sys
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

NS = {
    'main': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    'pkg': 'http://schemas.openxmlformats.org/package/2006/relationships',
}

CATEGORY_MAP = {
    'Đình làng & Tín ngưỡng': 'dinh-lang-tin-nguong',
    'Chứng tích & Cơ sở CM': 'chung-tich-co-so-cm',
    'Lăng mộ Danh nhân': 'lang-mo-danh-nhan',
    'Đền thờ & Căn cứ CM': 'den-tho-can-cu-cm',
}

VALID_AREAS = {'Điện Trung', 'Điện Quang', 'Điện Phong'}
VALID_TYPES = {'Lịch sử văn hóa', 'Lịch sử', 'Lịch sử cách mạng'}
VALID_RANKS = {'Cấp quốc gia', 'Cấp tỉnh'}

# Bổ sung diện tích quy mô khuôn viên ghi trong ghi chú / tư liệu chi tiết khi cột hồ sơ để trống
FALLBACK_AREA_SIZE_BY_STT = {
    4: '2.000 m²',
    7: '> 15.000 m²',
    18: '4.000 m²',
}

# Tọa độ ước lượng phân bố hợp lý theo 3 xã vùng Gò Nổi (Điện Quang Tây, Điện Trung Giữa, Điện Phong Đông)
# Đảm bảo giãn cách tối thiểu >= 0.0028 độ giữa mọi cặp điểm để không chồng đè marker
ESTIMATED_COORDS_BY_STT: dict[int, tuple[float, float]] = {
    # Điện Quang (8 di tích): lat 15.838–15.855, lng 108.175–108.202
    4: (15.8495, 108.1885),   # Đình làng Bến Đền (Phi Phú)
    6: (15.8442, 108.1820),   # Mộ cụ Phạm Tuấn
    8: (15.8520, 108.1790),   # Chợ Chương Dương
    13: (15.8468, 108.1948),  # Nhà ông Trần Ba
    14: (15.8402, 108.1965),  # Nhà ông Hà Quảng
    18: (15.8515, 108.1972),  # Đình làng Bảo An
    19: (15.8425, 108.1895),  # Lăng mộ chí sĩ Hoàng Diệu (Xuân Đài)
    21: (15.8392, 108.1782),  # Mộ cụ Lê Đình Dương (Na Kham)

    # Điện Trung (9 di tích): lat 15.833–15.848, lng 108.202–108.221
    1: (15.8462, 108.2065),   # Đình Bàn Lãnh
    3: (15.8395, 108.2102),   # Căn cứ lõm cách mạng vùng Gò Nổi
    5: (15.8425, 108.2145),   # Mộ cụ Phạm Phú Thứ (Đông Bàn)
    7: (15.8365, 108.2048),   # Miếu Thành Hoàng
    9: (15.8468, 108.2135),   # Văn Từ Phủ
    10: (15.8342, 108.2118),  # Lò Gạch
    11: (15.8380, 108.2175),  # Kho Muối
    16: (15.8435, 108.2032),  # Đình Lãnh Đông
    20: (15.8452, 108.2188),  # Đình làng Đông Bàn

    # Điện Phong (4 di tích): lat 15.826–15.842, lng 108.221–108.245
    2: (15.8345, 108.2285),   # Đền thờ Liệt sĩ Tiểu đoàn 76 – Hải Đà
    12: (15.8398, 108.2255),  # Vườn Biện Hòa
    15: (15.8295, 108.2345),  # Nhà bà Trần Thị Tố
    17: (15.8368, 108.2392),  # Đình làng Cẩm Lậu
}

# Từ khóa ngắn gọn sát với từng di tích (3–5 tags)
TAGS_BY_STT: dict[int, list[str]] = {
    1: ['Đình Bàn Lãnh', 'Đình làng', 'Việt Minh', 'Điện Trung'],
    2: ['Tiểu đoàn 76', 'Hải Đà', 'Đền thờ liệt sĩ', 'Điện Phong'],
    3: ['Căn cứ lõm', 'Cách mạng', 'Gò Nổi', 'Điện Trung'],
    4: ['Đình Bến Đền', 'Đình Phi Phú', 'Đình làng', 'Điện Quang'],
    5: ['Phạm Phú Thứ', 'Danh nhân', 'Cấp quốc gia', 'Đông Bàn', 'Điện Trung'],
    6: ['Phạm Tuấn', 'Danh nhân', 'Lăng mộ', 'Điện Quang'],
    7: ['Miếu Thành Hoàng', 'Tín ngưỡng', 'Gò Nổi', 'Điện Trung'],
    8: ['Chợ Chương Dương', 'Chứng tích CM', 'Điện Quang'],
    9: ['Văn Từ Phủ', 'Truyền thống hiếu học', 'Tín ngưỡng', 'Điện Trung'],
    10: ['Lò Gạch', 'Chứng tích CM', 'Kháng chiến', 'Điện Trung'],
    11: ['Kho Muối', 'Chứng tích CM', 'Hậu cần', 'Điện Trung'],
    12: ['Vườn Biện Hòa', 'Chứng tích CM', 'Tưởng niệm', 'Điện Phong'],
    13: ['Nhà ông Trần Ba', 'Cơ sở cách mạng', 'Điện Quang'],
    14: ['Nhà ông Hà Quảng', 'Cơ sở cách mạng', 'Điện Quang'],
    15: ['Nhà bà Trần Thị Tố', 'Cơ sở cách mạng', 'Điện Phong'],
    16: ['Đình Lãnh Đông', 'Đình làng', 'Tín ngưỡng', 'Điện Trung'],
    17: ['Đình làng Cẩm Lậu', 'Đình làng', 'Cẩm Lậu', 'Điện Phong'],
    18: ['Đình làng Bảo An', 'Đình làng', 'Bảo An', 'Điện Quang'],
    19: ['Hoàng Diệu', 'Danh nhân', 'Cấp quốc gia', 'Xuân Đài', 'Điện Quang'],
    20: ['Đình làng Đông Bàn', 'Đình làng', 'Giếng Bốn Trụ', 'Điện Trung'],
    21: ['Lê Đình Dương', 'Danh nhân', 'Duy Tân', 'Na Kham', 'Điện Quang'],
}

JUNK_PATTERNS = (
    'Quay lại Trang Tổng quan',
    'Quay về Trang Tổng quan',
    '◀ Trước:',
    '◀ (Đầu danh mục)',
    '(Đầu danh mục)',
    'Tiếp:',
    '(Cuối danh mục)',
    'Xem hồ sơ',
)


def col_to_idx(col_str: str) -> int:
    idx = 0
    for ch in col_str:
        idx = idx * 26 + (ord(ch.upper()) - ord('A') + 1)
    return idx - 1


def parse_cell_ref(ref: str) -> tuple[int | None, int | None]:
    m = re.match(r'^([A-Z]+)(\d+)$', ref)
    if not m:
        return None, None
    return col_to_idx(m.group(1)), int(m.group(2))


def slugify(text: str) -> str:
    s = text.replace('đ', 'd').replace('Đ', 'D')
    s = unicodedata.normalize('NFD', s)
    s = ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn')
    s = s.lower()
    s = re.sub(r'[^a-z0-9]+', '-', s)
    return s.strip('-')


def clean_str(val: str | None) -> str:
    if not val:
        return ''
    # Chuẩn hóa dòng trắng thừa nhưng giữ nguyên xuống dòng có chủ ý
    lines = [line.strip() for line in val.replace('\r\n', '\n').replace('\r', '\n').split('\n')]
    return '\n'.join(line for line in lines if line).strip()


def is_junk_text(text: str) -> bool:
    t = text.strip()
    if not t:
        return True
    for pat in JUNK_PATTERNS:
        if pat in t:
            return True
    if t.startswith('⬅') or t.startswith('◀') or t.endswith('▶'):
        return True
    return False


def format_area_size(raw_val: str | None, stt: int) -> str | None:
    if raw_val:
        s = raw_val.strip()
        if s and s not in ('—', '-', 'Chưa ghi', 'Chưa ghi trong hồ sơ'):
            # Nếu là số thuần từ Excel (ví dụ "1250.0" hoặc "1532")
            try:
                num = float(s)
                if num > 0:
                    int_num = int(round(num))
                    formatted = f'{int_num:,}'.replace(',', '.')
                    return f'{formatted} m²'
            except ValueError:
                if 'm²' in s or 'm2' in s:
                    return s.replace('m2', 'm²')
    return FALLBACK_AREA_SIZE_BY_STT.get(stt)


def read_xlsx(path: Path) -> tuple[list[str], dict[str, dict[int, dict[int, str]]]]:
    with zipfile.ZipFile(path, 'r') as zf:
        shared_strings: list[str] = []
        if 'xl/sharedStrings.xml' in zf.namelist():
            root = ET.fromstring(zf.read('xl/sharedStrings.xml'))
            for si in root.findall('main:si', NS):
                parts = [t.text for t in si.findall('.//main:t', NS) if t.text]
                shared_strings.append(''.join(parts))

        rels_root = ET.fromstring(zf.read('xl/_rels/workbook.xml.rels'))
        rel_map = {
            rel.attrib['Id']: rel.attrib['Target']
            for rel in rels_root.findall('pkg:Relationship', NS)
        }

        wb_root = ET.fromstring(zf.read('xl/workbook.xml'))
        sheets: list[tuple[str, str]] = []
        for s in wb_root.findall('.//main:sheets/main:sheet', NS):
            name = s.attrib['name']
            rid = s.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']
            target = rel_map[rid].lstrip('/')
            if not target.startswith('xl/'):
                target = 'xl/' + target
            sheets.append((name, target))

        workbook_rows: dict[str, dict[int, dict[int, str]]] = {}
        for name, target in sheets:
            ws_root = ET.fromstring(zf.read(target))
            rows: dict[int, dict[int, str]] = {}
            for row_el in ws_root.findall('.//main:sheetData/main:row', NS):
                r_idx = int(row_el.attrib['r'])
                row_vals: dict[int, str] = {}
                seen_in_row: set[str] = set()
                for c_el in row_el.findall('main:c', NS):
                    ref = c_el.attrib.get('r', '')
                    col_idx, _ = parse_cell_ref(ref)
                    if col_idx is None:
                        continue
                    cell_type = c_el.attrib.get('t')
                    val = ''
                    if cell_type == 's':
                        v = c_el.find('main:v', NS)
                        if v is not None and v.text is not None:
                            val = shared_strings[int(v.text)]
                    elif cell_type == 'inlineStr':
                        parts = [te.text for te in c_el.findall('.//main:t', NS) if te.text]
                        val = ''.join(parts)
                    else:
                        v = c_el.find('main:v', NS)
                        val = v.text if (v is not None and v.text is not None) else ''

                    cleaned = clean_str(val)
                    # Bỏ ô trống và ô lặp lại do merge cell
                    if cleaned and cleaned not in seen_in_row:
                        row_vals[col_idx] = cleaned
                        seen_in_row.add(cleaned)
                if row_vals:
                    rows[r_idx] = row_vals
            workbook_rows[name] = rows

    return [s[0] for s in sheets], workbook_rows


def parse_detail_sections(rows: dict[int, dict[int, str]]) -> list[dict[str, str]]:
    sections: list[dict[str, str]] = []

    # Tìm vị trí các phần I, II, III
    row_i = None
    row_ii = None
    row_iii = None
    for r in sorted(rows.keys()):
        first = next(iter(rows[r].values())).strip()
        if first.startswith('I.') and 'THÔNG TIN HÀNH CHÍNH' in first.upper():
            row_i = r
        elif first.startswith('II.') and 'TÓM TẮT ĐIỂM NHẤN' in first.upper():
            row_ii = r
        elif first.startswith('III.') and 'TƯ LIỆU THUYẾT MINH' in first.upper():
            row_iii = r

    # 1. Phần I: trích xuất Niên đại/Nhân vật, Trùng tu/Lễ hội, và Địa chỉ hành chính mới (nếu có)
    if row_i is not None and row_ii is not None:
        info_lines: list[str] = []
        for r in range(row_i + 1, row_ii):
            row = rows.get(r)
            if not row:
                continue
            k1 = row.get(0, '').strip()
            v1 = row.get(2, '').strip()
            k2 = row.get(3, '').strip()
            v2 = row.get(4, '').strip()

            if k1 == 'Niên đại / Nhân vật gắn liền' and v1 and not v1.startswith('Chưa '):
                info_lines.append(f'• {k1}: {v1}')
            if k2 == 'Trùng tu / Lễ hội tiêu biểu' and v2 and not v2.startswith('Chưa '):
                info_lines.append(f'• {k2}: {v2}')
            if k2 == 'Địa chỉ hành chính mới' and v2 and not v2.startswith('Chưa cập nhật'):
                info_lines.append(f'• {k2}: {v2}')

        if info_lines:
            sections.append(
                {
                    'heading': 'Thông tin lịch sử & đặc điểm nổi bật',
                    'content': '\n'.join(info_lines),
                }
            )

    # 2. Phần II: các điểm nhấn lịch sử, kiến trúc & giá trị tiêu biểu
    if row_ii is not None and row_iii is not None:
        highlight_lines: list[str] = []
        for r in range(row_ii + 1, row_iii):
            row = rows.get(r)
            if not row:
                continue
            col0 = row.get(0, '').strip()
            col1 = row.get(1, '').strip()
            col2 = row.get(2, '').strip()
            if col0 == 'Mục' or not col1:
                continue
            if is_junk_text(col0) or is_junk_text(col1):
                continue
            if col2:
                highlight_lines.append(f'• {col1}: {col2}')
            else:
                highlight_lines.append(f'• {col1}')

        if highlight_lines:
            sections.append(
                {
                    'heading': 'Điểm nhấn lịch sử, kiến trúc & giá trị tiêu biểu',
                    'content': '\n'.join(highlight_lines),
                }
            )

    # 3. Phần III: toàn bộ bài thuyết minh chi tiết (tách theo đề mục ▪ nếu có)
    if row_iii is not None:
        raw_lines: list[str] = []
        for r in sorted(k for k in rows.keys() if k > row_iii):
            row = rows[r]
            # Lấy giá trị đầu tiên không rỗng trong dòng
            vals = [v.strip() for v in row.values() if v.strip()]
            if not vals:
                continue
            line = ' '.join(vals)
            if is_junk_text(line):
                continue
            raw_lines.append(line)

        has_subheadings = any(line.startswith('▪') for line in raw_lines)
        if not has_subheadings:
            if raw_lines:
                sections.append(
                    {
                        'heading': 'Tư liệu thuyết minh chi tiết',
                        'content': '\n\n'.join(raw_lines),
                    }
                )
        else:
            current_heading: str | None = None
            current_paras: list[str] = []

            def flush_current():
                nonlocal current_heading, current_paras
                if current_paras:
                    heading = current_heading or 'Tư liệu thuyết minh chi tiết'
                    sections.append(
                        {
                            'heading': heading,
                            'content': '\n\n'.join(current_paras),
                        }
                    )
                current_heading = None
                current_paras = []

            for line in raw_lines:
                if line.startswith('▪'):
                    flush_current()
                    cleaned_heading = line.lstrip('▪').strip()
                    # Loại bỏ tiền tố La Mã thừa ở đầu heading nếu cần giữ gọn gàng nhưng vẫn giữ nguyên chữ gốc
                    current_heading = cleaned_heading
                else:
                    current_paras.append(line)

            flush_current()

    return sections


def verify_coordinate_spacing(coords_map: dict[int, tuple[float, float]], min_dist: float = 0.0025):
    stts = sorted(coords_map.keys())
    min_found = 999.0
    closest_pair = None
    for i in range(len(stts)):
        for j in range(i + 1, len(stts)):
            a, b = stts[i], stts[j]
            d = math.hypot(
                coords_map[a][0] - coords_map[b][0],
                coords_map[a][1] - coords_map[b][1],
            )
            if d < min_found:
                min_found = d
                closest_pair = (a, b)
            if d < min_dist:
                raise ValueError(
                    f'Tọa độ STT {a} và STT {b} quá gần nhau: {d:.5f} < {min_dist}'
                )
    print(f'Khoảng cách nhỏ nhất giữa 21 điểm: {min_found:.5f} độ (cặp STT {closest_pair})')


def main():
    project_root = Path(__file__).resolve().parent.parent
    xlsx_path = project_root / 'raw-data' / 'raw-data.xlsx'
    out_path = project_root / 'src' / 'data' / 'locationsFull.ts'

    verify_coordinate_spacing(ESTIMATED_COORDS_BY_STT, min_dist=0.0025)

    sheet_names, wb_rows = read_xlsx(xlsx_path)
    assert len(sheet_names) == 22, f'Expected 22 sheets, got {len(sheet_names)}'

    overview = wb_rows[sheet_names[0]]
    locations: list[dict] = []

    for row_idx in range(17, 38):
        row = overview.get(row_idx)
        if not row:
            raise ValueError(f'Thiếu dòng {row_idx} trong sheet Tổng quan')

        stt = int(float(row[0]))
        name = row[1].strip()
        raw_cat = row[2].strip()
        heritage_type = row[3].strip()
        rank = row[4].strip()
        raw_decision_num = row.get(5, '').strip()
        raw_decision_date = row.get(6, '').strip()
        raw_area = row.get(7, '').strip()
        address = row.get(8, '').strip()
        raw_size = row.get(9, '').strip()
        summary = row.get(10, '').strip()

        area = re.sub(r'^Xã\s+', '', raw_area).strip()
        assert area in VALID_AREAS, f'Invalid area at STT {stt}: {area!r}'
        assert raw_cat in CATEGORY_MAP, f'Invalid category at STT {stt}: {raw_cat!r}'
        assert heritage_type in VALID_TYPES, f'Invalid heritageType at STT {stt}: {heritage_type!r}'
        assert rank in VALID_RANKS, f'Invalid rank at STT {stt}: {rank!r}'

        category = CATEGORY_MAP[raw_cat]

        decision_number = (
            raw_decision_num
            if raw_decision_num and raw_decision_num not in ('—', '-', 'Chưa ghi số QĐ')
            else None
        )
        decision_date = (
            raw_decision_date
            if raw_decision_date and raw_decision_date not in ('—', '-')
            else None
        )
        area_size = format_area_size(raw_size, stt)

        # Tìm sheet chi tiết tương ứng (sheet_names[stt] ứng với "01." .. "21.")
        detail_sheet_name = sheet_names[stt]
        assert detail_sheet_name.startswith(f'{stt:02d}.'), (
            f'Sheet mismatch: expected {stt:02d}., got {detail_sheet_name}'
        )
        sections = parse_detail_sections(wb_rows[detail_sheet_name])
        assert len(sections) >= 2, f'Too few sections for STT {stt}: {len(sections)}'

        lat, lng = ESTIMATED_COORDS_BY_STT[stt]

        item: dict = {
            'id': slugify(name),
            'stt': stt,
            'name': name,
            'area': area,
            'category': category,
            'heritageType': heritage_type,
            'rank': rank,
        }
        if decision_number:
            item['decisionNumber'] = decision_number
        if decision_date:
            item['decisionDate'] = decision_date
        if area_size:
            item['areaSize'] = area_size

        item['address'] = address
        item['coordinates'] = {'lat': lat, 'lng': lng}
        item['needsCoordinateVerify'] = True
        item['summary'] = summary
        item['sections'] = sections
        item['images'] = []
        item['tags'] = TAGS_BY_STT[stt]

        locations.append(item)

    assert len(locations) == 21, f'Expected 21 items, got {len(locations)}'
    ids = [loc['id'] for loc in locations]
    assert len(set(ids)) == 21, 'Duplicate IDs detected!'

    ts_header = (
        "import type { LocationItem } from '../types/location'\n\n"
        '/**\n'
        ' * Dữ liệu tổng hợp đầy đủ 21 di tích lịch sử - văn hóa vùng Gò Nổi (Điện Trung, Điện Quang, Điện Phong)\n'
        ' * được trích xuất tự động từ raw-data/raw-data.xlsx (22 sheet).\n'
        ' */\n'
        'export const locationsFull: LocationItem[] = '
    )

    ts_body = json.dumps(locations, ensure_ascii=False, indent=2)
    out_path.write_text(f'{ts_header}{ts_body}\n', encoding='utf-8')

    print(f'Đã sinh thành công {out_path} với {len(locations)} di tích:\n')
    for loc in locations:
        print(
            f"  #{loc['stt']:02d} | {loc['name']} | {loc['area']} | {loc['category']} | "
            f"{loc['rank']} | size={loc.get('areaSize', '—')} | sections={len(loc['sections'])}"
        )


if __name__ == '__main__':
    main()
