# Hiện trạng và khoảng trống

Nguồn: file Word "Streamlit (1)" (chữ và 7 ảnh chụp màn hình), 10 trang HTML mô tả nền tảng segment hiện tại, file Execution Context.
Mình chưa đọc code của cả Streamlit lẫn nền tảng segment. Những mục ghi **[CẦN KIỂM TRA]** cần xác nhận trong code hoặc với Data.

## 1. Streamlit hiện tại

Một trang "Cấu hình phân nhóm khách hàng": tên segment, mô tả, ba khối cấu hình, nút "Xem kết quả" và nút "Tạo Segment" (nút này bị khóa cho đến khi xem kết quả). Có nút "Link to Dashboard".

| Khối | Field | Toán tử |
|---|---|---|
| Thông tin cơ bản | Miền, Mã NPP, Loại KH, Tỉnh/thành phố, Quận/huyện, Phường/xã, Loại vị trí, Ngày tạo, MST, Tủ đông, Tủ mát, Tủ hỗn hợp, Mã KH, Loại hình KH | `==`, `!=`, Any in, Not in, Is null, Is not null |
| Doanh số, danh mục sản phẩm | Tháng, Ngành, Nhóm, Nhãn, SKU | giống trên |
| Doanh số, mức doanh số | Tổng doanh số | `==`, `<`, `>`, `>=`, `<=`, between |
| CTTB | Tháng CTTB, mã CTTB phải tham gia, mã CTTB không được tham gia | AND hoặc OR giữa tháng và mã CTTB |

- Mỗi khối có Add rule và Add group. Rule đầu tiên của mỗi khối luôn bắt đầu bằng NOT. Từ rule thứ hai mới hiện AND, OR.
- "Xem kết quả" sinh SQL và chạy ngay. Ảnh chụp cho thấy SQL dạng CTE: `outlet_from_basic_info`, `outlet_from_sales_condition`, `outlet_from_display_program_condition`.
- Dữ liệu đọc từ ClickHouse: `gold_user_segmentation.g_user_segmentation_mart_vnm_outlet`, `..._outlet_converted_sales`, `dm_pa_tracking.dms__bc_cmkh_transformed`. Khóa khách hàng là `customer_code` (String). Bảng CTTB có cột `original_customer_code` **[CẦN KIỂM TRA: cột này có phải mã gốc trước khi đổi mã không]**.

## 2. Nền tảng segment do team Data đang phát triển (theo sơ đồ HTML)

Đây là sản phẩm của team Data, chưa deploy và team mình chưa có quyền truy cập. Team mình build riêng. Phần này chỉ để tham chiếu cách họ thiết kế.

- FastAPI, PostgreSQL (metadata), ClickHouse (dữ liệu và bitmap), Celery + RabbitMQ, Airflow (cron), Kafka (đầu ra).
- Luồng: Preview, Create, Build, Output. Kết quả là bitmap số nguyên (qua bảng key mapping `origin_key` sang `incremental_key`), có version và bảng thêm/bỏ giữa hai version.
- Điều kiện là nhóm AND/OR/NOT trên field của Source. NOT là phép trừ tập.

## 3. Khoảng trống so với Customer Segmentation Capability

| Cần | Hiện tại |
|---|---|
| Chọn "Chưa PSDS" trực tiếp | Người dùng tự dựng tập "có doanh số" rồi đảo bằng NOT. Đúng như phần 5 của Execution Context |
| Phân biệt chưa mua thật và thiếu dữ liệu | Không có. NOT chỉ trừ tập |
| Included, Cần xác minh, Excluded | Chỉ có một tập kết quả |
| Waterfall theo từng điều kiện | Chỉ có tổng số khách ở cuối |
| Lý do từng outlet | Không có |
| Duyệt phiên bản | Build tự sinh version, không có bước duyệt |
| Factor dùng chung, ngôn ngữ nghiệp vụ | HTTM chọn field kỹ thuật và toán tử |
| `data_as_of`, kế thừa lịch sử khi đổi mã | Không thấy |
| Theo dõi kết quả sau CTKM | Không thấy |

## 4. Điều đã biết nhờ tài liệu này

- Dữ liệu cho segment đã nằm trong ClickHouse. Hướng bitmap trong ClickHouse (mà anh Data gợi ý) có sẵn nền tảng để dùng.
- Cách tính ba trạng thái bằng bitmap (đề xuất của mình, chưa kiểm chứng): mỗi điều kiện cho ba bitmap (đạt, không đạt, chưa đủ dữ liệu). Included là giao các bitmap đạt, Excluded là hợp các bitmap không đạt, Cần xác minh là phần còn lại. Waterfall là kích thước bitmap sau mỗi bước.

## 5. Câu hỏi còn mở

1. ~~Mở rộng nền tảng của team Data hay làm riêng?~~ Đã chốt: team mình build riêng. Còn mở: dữ liệu thật chỉ có sau khi team Data deploy, nên trong lúc chờ phải phát triển bằng dữ liệu mẫu.
2. `original_customer_code` và key mapping có sẵn lịch sử đổi mã chưa, hay chỉ là mã hiện tại?
3. Trong `g_user_segmentation_mart_vnm_outlet_converted_sales` có phân biệt được "không có doanh số" với "chưa có dữ liệu kỳ đó" không?
4. Repo của Streamlit và của nền tảng segment nằm ở đâu để đọc code?
