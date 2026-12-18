# Customer Segmentation: Phạm vi MVP v1 và Domain model

Trạng thái: bản nháp để tác giả duyệt. Nguồn: file Execution Context của dự án.
Mọi mục ghi **[CẦN XÁC NHẬN]** chưa được Data hoặc Business chốt, không được coi là sự thật.

## 1. Phạm vi MVP v1

### Làm
- Một use case làm từ đầu đến cuối: **"Chưa PSDS bộ sản phẩm trong kỳ"** cho miền MY, loại trừ chương trình Kem Shop.
- Bộ dữ liệu factor P0 cho MY.
- Lưu cấu hình (Saved Configuration): mở lại, nhân bản, chạy lại.
- Backend kiểm tra và đánh giá cấu hình.
- Waterfall: số outlet còn lại và bị loại ở từng điều kiện.
- Lý do và bằng chứng cho từng outlet, với 3 trạng thái: Included, Cần xác minh, Excluded.
- Phiên bản segment (Segment Version) và so sánh phiên bản.
- Xuất file bàn giao cho quy trình PMC hiện tại.
- Theo dõi cơ bản đến những bước kết quả mà dữ liệu có sẵn.

### Làm nếu còn sức
Sales Band, Program History, đề xuất cấu hình chuẩn, chạy lại theo lịch.

### Không làm
- Thư viện template phủ mọi tổ hợp.
- Tự đổi tập khách của CTKM đang chạy (Dynamic Campaign Targeting).
- Sửa lõi PMC, DMS, SFA.
- VIP SHOP, CTTB, CTTL, Loyalty.
- Dự đoán bằng AI, gợi ý đơn hàng.
- Triển khai toàn bộ các miền.

### Quy tắc đã chốt từ tài liệu
- Không giả định dữ liệu real-time và không giả định 21 factor đã sẵn sàng. Coi đó là factor ứng viên.
- Không đưa số liệu chưa đối chiếu (33/36 CTKM, 11/14, 15% hay 28-30%) vào logic hay báo cáo.
- So sánh trước và sau chỉ mô tả, không gọi là uplift khi chưa có nhóm đối chứng.
- CTKM đang chạy không tự chuyển sang phiên bản mới.

## 2. Domain model

```
Factor ──< (được dùng bởi) Saved Configuration
Saved Configuration ──< Segment Run ──< Step Result (waterfall)
                                   └──< Outlet Evaluation
Segment Run ──0..1── Segment Version ──< Version Exception
                                   └──< Version Usage (CTKM)
```

| Thực thể | Vai trò | Ghi chú |
|---|---|---|
| **Factor** | Một yếu tố khách hàng dùng chung | Có định nghĩa, nguồn, grain, cách tính, tần suất làm mới, chính sách thiếu dữ liệu, owner, mức P0/P1/P2, trạng thái ứng viên hoặc đã xác nhận |
| **Saved Configuration** | Cấu hình người dùng lưu | Chế độ: Saved hoặc Standard. Có `cloned_from`. Định nghĩa lưu dạng JSON có `schema_version` |
| **Segment Run** | Một lần chạy cấu hình trên dữ liệu | Lưu **bản chụp** định nghĩa lúc chạy, `data_as_of`, `pipeline_run_id`, trạng thái chạy (PENDING, RUNNING, SUCCEEDED, FAILED) |
| **Step Result** | Một dòng của waterfall | `step_order`, điều kiện, số còn lại, số bị loại, số cần xác minh |
| **Outlet Evaluation** | Kết quả của một outlet trong một run | Trạng thái, điều kiện làm outlet không đạt hoặc chưa đủ dữ liệu, mã lý do, bằng chứng (JSON) |
| **Segment Version** | Một run đã được duyệt | Bất biến sau khi duyệt. Trạng thái DRAFT, APPROVED, ARCHIVED. Có người duyệt và thời điểm duyệt |
| **Version Exception** | Outlet được duyệt ngoại lệ | Có lý do và người duyệt |
| **Version Usage** | Phiên bản đang được CTKM nào dùng | Dùng để chặn archive khi còn CTKM dùng (khớp frame "23 · Archive bị chặn") |

So sánh phiên bản (giữ nguyên, thêm, bỏ, lý do thay đổi) **tính từ hai tập Outlet Evaluation**, không lưu thành bảng riêng.

### Quy tắc đánh giá (đề xuất, cần duyệt)
Mỗi điều kiện trả về một trong ba giá trị: ĐẠT, KHÔNG ĐẠT, CHƯA ĐỦ DỮ LIỆU.

- Có ít nhất một điều kiện KHÔNG ĐẠT: outlet là **Excluded**.
- Không có điều kiện KHÔNG ĐẠT nhưng có điều kiện CHƯA ĐỦ DỮ LIỆU: outlet là **Cần xác minh**.
- Tất cả điều kiện ĐẠT: outlet là **Included**.

Điều kiện "Chưa PSDS" chỉ ĐẠT khi trạng thái dữ liệu là `CONFIRMED_ZERO_SALES`. Nếu là `INSUFFICIENT_DATA` thì CHƯA ĐỦ DỮ LIỆU. Chỉ `HAS_SALES` mới KHÔNG ĐẠT. Tức là backend không đảo đơn giản tập "có PSDS".

### Định danh outlet
Dùng `customer_identity_id` là **số nguyên** làm khóa chính, tách khỏi mã khách hàng hiện tại. Lý do: mã khách hàng đổi theo thời gian, và số nguyên ổn định giúp sau này dùng bitmap nếu cần tối ưu. Chưa cần bitmap ở MVP.

## 3. Phụ thuộc cần Data hoặc Business xác nhận

| Mục | Ai xác nhận | Chặn cái gì |
|---|---|---|
| Định nghĩa PSDS hợp lệ | Data, HTTM | Điều kiện "Chưa PSDS" |
| Grain dữ liệu bán (outlet-SKU-ngày hay tháng) | Data | Schema dữ liệu factor |
| Cách phân biệt `HAS_SALES`, `CONFIRMED_ZERO_SALES`, `INSUFFICIENT_DATA` | Data | Quy tắc đánh giá ở trên |
| `data_as_of` và tần suất làm mới | Data | Hiển thị và chạy lại |
| Bảng mapping mã cũ và mới (ngày hiệu lực, trạng thái) | Data | Kế thừa lịch sử mua, lịch sử hưởng quyền lợi |
| Trạng thái "đang tham gia chương trình" | Business | Điều kiện loại trừ Kem Shop |
| Quản lý Product Set (SKU thường, KM, mới) | Business, Data | Phạm vi SKU |
| Quyền đọc dữ liệu MY cho pilot | Data | Chạy thật |
| Ngày bắt đầu và kết thúc dự án (16/12/2026 hay 16/11/2026) | Business | Kế hoạch |

## 4. Bước tiếp theo
1. Duyệt tài liệu này.
2. Viết hợp đồng API GraphQL v1 (metadata builder, validate, preview, lý do từng outlet, so sánh phiên bản).
3. Viết DDL PostgreSQL (Flyway) từ domain model.
4. Dựng khung Maven và chạy lát cắt đầu trên dữ liệu giả lập.
