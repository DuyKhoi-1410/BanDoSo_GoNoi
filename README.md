# Bản đồ số Di sản Văn hóa Gò Nổi

Ứng dụng **Web GIS bản đồ số tương tác** trực quan hóa **21 di tích lịch sử – văn hóa vùng Gò Nổi** (thị xã Điện Bàn, tỉnh Quảng Nam). Dự án được xây dựng để phục vụ tra cứu, tham quan số, tìm đường và bảo tồn tư liệu thuyết minh di tích địa phương — hoạt động **miễn phí 100%, không cần API key**.

---

## Mục đích sử dụng

- **Tra cứu di tích trực quan trên bản đồ:** Xem nhanh vị trí 21 di tích phân nhóm rõ ràng (Đình làng & Tín ngưỡng, Lăng mộ Danh nhân, Đền thờ & Căn cứ CM, Chứng tích & Cơ sở CM), phân biệt di tích **Cấp quốc gia** và **Cấp tỉnh**.
- **Đọc hồ sơ & bài thuyết minh chi tiết:** Xem quyết định xếp hạng, diện tích bảo vệ, lịch sử hình thành, kiến trúc và toàn văn bài thuyết minh ngay trên thanh thông tin cạnh bản đồ hoặc mở cửa sổ đọc cỡ lớn.
- **Chỉ đường trực tiếp ngay trên bản đồ:** Tìm tuyến đường thực tế (xe máy/ô tô hoặc đi bộ) từ vị trí hiện tại, từ một điểm chấm bất kỳ trên bản đồ hoặc giữa hai di tích với nhau.
- **Hỗ trợ đội ngũ biên tập chuẩn hóa tọa độ GPS:** Tích hợp chế độ hiệu chỉnh tọa độ ẩn (`?edit=1`) giúp rà soát, kéo thả ghim trên ảnh vệ tinh và xuất file JSON tọa độ chuẩn.

---

## Tính năng nổi bật

- **Bản đồ thật 2D / 3D không cần API key:**
  - Chuyển đổi tức thì giữa **Bản đồ đường phố (OpenStreetMap)** và **Ảnh vệ tinh (ESRI World Imagery)**.
  - Hỗ trợ xoay bản đồ, bật/tắt góc nghiêng **3D / 2D**, phóng to/thu nhỏ mượt tại tâm, thước tỷ lệ thực, la bàn hướng Bắc và tọa độ con trỏ chuột theo thời gian thực.
- **Ghim giọt nước phân loại trực quan:** 4 màu và icon đặc trưng cho 4 nhóm công trình, gắn ngôi sao vàng cho di tích **Cấp quốc gia**.
- **Tìm kiếm địa điểm tiếng Việt không dấu (kiểu Google Maps):** Gõ không cần dấu (ví dụ `"hoang dieu"`, `"bao an"`, `"lo gach"`) để chọn gợi ý và bay thẳng (`flyTo`) tới vị trí di tích.
- **Chỉ đường thực tế ngay trong bản đồ (OSRM):** Vẽ đường đi trực tiếp trên bản đồ, hiển thị quãng đường, thời gian dự kiến và hướng dẫn rẽ từng chặng bằng tiếng Việt.
- **Lưu di tích yêu thích:** Thả tim lưu các điểm quan tâm vào trình duyệt (`localStorage`) và lọc nhanh danh sách đã lưu.
- **Tối ưu hiệu năng 60fps & Responsive:** Tương thích tốt trên cả máy tính và điện thoại.

---

## Công nghệ sử dụng

- **Frontend:** React 19, Vite, TypeScript
- **Giao diện & chuyển động:** Tailwind CSS v4, Framer Motion, Lucide React
- **Bản đồ & định tuyến:** MapLibre GL JS, OpenStreetMap, ESRI World Imagery, OSRM Routing API
- **Xử lý dữ liệu nguồn:** Python 3 (thư viện chuẩn `zipfile` + `xml.etree.ElementTree`)

---

## Cấu trúc thư mục chính

```text
├── raw-data/
│   ├── raw-data.xlsx              # Bảng tổng hợp 21 di tích (22 sheet)
│   └── generate_locations.py      # Script Python trích xuất Excel -> locationsFull.ts
├── src/
│   ├── components/
│   │   ├── Map/
│   │   │   ├── MapView.tsx                # Bản đồ MapLibre GL JS, marker & vẽ tuyến đường
│   │   │   ├── MapControls.tsx            # Cụm nút Vệ tinh, Zoom, 3D/2D, La bàn, Thước tỷ lệ
│   │   │   └── CoordinateEditorPanel.tsx  # Bảng hiệu chỉnh tọa độ ẩn (?edit=1)
│   │   ├── Panel/
│   │   │   ├── SearchFilterBar.tsx        # Thanh tìm kiếm gợi ý & lọc nhóm công trình
│   │   │   ├── LocationDrawer.tsx         # Bảng trượt đọc đầy đủ hồ sơ & thuyết minh
│   │   │   └── RoutePanel.tsx             # Bảng chỉ đường từng chặng trên bản đồ
│   │   └── Modal/
│   │       └── LocationDetailModal.tsx    # Cửa sổ đọc chi tiết cỡ lớn & thư viện ảnh
│   ├── data/
│   │   ├── categories.ts          # Cấu hình 4 nhóm công trình (màu, icon, nhãn)
│   │   ├── locationsFull.ts       # Dữ liệu chuẩn hóa đầy đủ 21 di tích
│   │   └── locations.ts           # Re-export dữ liệu di tích
│   ├── types/location.ts          # Kiểu dữ liệu TypeScript
│   ├── utils/
│   │   ├── text.ts                # Chuẩn hóa & tìm kiếm tiếng Việt không dấu
│   │   └── routing.ts             # Gọi OSRM & dịch chỉ dẫn đường đi tiếng Việt
│   └── App.tsx
```

---

## Hướng dẫn cài đặt và chạy dự án

### 1. Yêu cầu môi trường
- **Node.js** (v20 trở lên)
- **pnpm** (khuyến nghị) — có thể cài nhanh bằng `npm install -g pnpm`
- *(Tuỳ chọn)* **Python 3** nếu cần sinh lại dữ liệu từ file Excel

### 2. Clone mã nguồn và cài đặt thư viện
```bash
git clone https://github.com/DuyKhoi-1410/BanDoSo_GoNoi.git
cd BanDoSo_GoNoi
pnpm install
```

### 3. Chạy môi trường phát triển (Development)
```bash
pnpm run dev
```
Sau khi chạy, mở trình duyệt tại địa chỉ:
- **Giao diện người dùng:** `http://localhost:5173/`
- **Chế độ hiệu chỉnh tọa độ GPS (ẩn):** `http://localhost:5173/?edit=1`

### 4. Kiểm tra lỗi và đóng gói bản sản phẩm (Production)
```bash
# Kiểm tra lint
pnpm run lint

# Kiểm tra TypeScript và build thư mục dist/
pnpm run build

# Xem trước bản build production
pnpm run preview
```

---

## Hướng dẫn cập nhật dữ liệu & rà soát tọa độ

### Cập nhật dữ liệu từ file Excel
1. Thay hoặc cập nhật file `raw-data/raw-data.xlsx`.
2. Chạy lệnh sau để tự động cập nhật `src/data/locationsFull.ts`:
   ```bash
   python raw-data/generate_locations.py
   ```

### Hiệu chỉnh tọa độ GPS thực địa (`?edit=1`)
1. Truy cập `http://localhost:5173/?edit=1` (người xem thường vào `/` sẽ không thấy bảng này).
2. Bật chế độ **Vệ tinh**, chọn từng di tích trong danh sách bên trái rồi **kéo thả ghim** hoặc **click trực tiếp lên bản đồ** để đặt lại tọa độ chính xác.
3. Tiến độ được tự động lưu vào `localStorage` để không mất dữ liệu khi tải lại trang.
4. Bấm **Copy JSON tọa độ** hoặc **Tải file `coordinates-updated.json`** để cập nhật ngược vào mã nguồn.
