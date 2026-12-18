# Customer Segmentation - bản mô phỏng React

Bản dựng bấm được, dữ liệu giả, theo nhận diện Vinamilk (font VNM, màu template).

## Chạy
```
npm install
npm run dev      # http://localhost:5173
npm run build    # kiểm tra kiểu và đóng gói vào dist/
```

## Công nghệ
Vite, React 19, TypeScript, Ant Design 6 (theme Vinamilk, vi_VN), @xyflow/react (sơ đồ), Recharts (biểu đồ), zustand (trạng thái), react-router (HashRouter).

## Cấu trúc
- `src/data.ts`: kiểu dữ liệu, dữ liệu mẫu, hàm ước lượng số key, kiểm tra template output.
- `src/store.ts`: trạng thái dùng chung.
- `src/components/`: `ui.tsx` (thành phần chung), `Flows.tsx` (sơ đồ điều kiện, sơ đồ chạy, sơ đồ chung).
- `src/pages/`: Catalog, SegmentDetail, Wizard, History, Sku, Admin (quản trị), V3 (5 hướng mở rộng).

## Dữ liệu lớn
- 2,46 triệu điểm bán toàn quốc, 240 segment, khoảng 5.900 lần chạy, danh sách điểm bán sinh theo công thức (không giữ trong bộ nhớ).
- Danh sách điểm bán dùng cuộn ảo tự viết (`components/VirtualRows.tsx`), có co tỉ lệ cuộn khi vượt giới hạn chiều cao của trình duyệt.
- Lịch sử chạy và ma trận kênh dùng `Table virtual` của antd.
- Tìm theo tên trên hàng triệu dòng cần máy chủ phân trang ở bản thật, bản này chỉ hỗ trợ đi tới mã.

## Đối chiếu với promotion-center
- Mỗi segment có mã riêng (`SEG-GT-000001`). PMC định danh segment bằng `segmentCode`.
- Output PMC dùng đúng cấu trúc `UpdateSegmentAndSegmentValueRequest` (segmentCode, tntInstId, createdBy, values, removalValues).
- Danh sách lớn tách thành nhiều tin (số key mỗi tin) để không vượt 1 MB của Kafka và không làm nặng truy vấn IN phía PMC.
- Ước tính số suất theo `AllocationV2ModeEnum` và đơn vị COUNT/AMOUNT của PMC.

## Quy ước
- Nhãn "Đề xuất" (viền vàng nét đứt) đánh dấu phần team thêm so với nền tảng của team Data.
- Đối soát trước khi gửi output là tùy chọn, mặc định tắt.
- Số liệu và tên trong các màn V3 là minh họa, chưa lấy từ hệ thống.
- Luồng và quy tắc theo các file HTML của anh Huy (`../html`).
