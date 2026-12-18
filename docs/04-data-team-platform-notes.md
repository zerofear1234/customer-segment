# Ghi chú: nền tảng segment của team Data

Nguồn: 10 file trong thư mục `html/` (sơ đồ do team Data gửi). Mình chỉ đọc sơ đồ, chưa đọc code. Chỗ nào không chắc có ghi **[chưa rõ]**.
Một số file có ghi chú "CẬP NHẬT HIỆN TẠI" về lịch chạy và chia sẻ segment. Các ghi chú này thay cho phần cũ cùng chủ đề trong sơ đồ.

## 1. Tổng quan

- Stack: FastAPI, PostgreSQL (cấu hình và lịch sử), ClickHouse (dữ liệu và bitmap), Celery với RabbitMQ (chạy nền), Redis, Airflow (chạy theo lịch), Kafka (đầu ra).
- Ý tưởng: mỗi khách hàng có một mã số nguyên. Mỗi điều kiện cho ra một bitmap các mã số. Kết hợp điều kiện bằng giao, hợp, trừ bitmap. Kết quả lưu lại thành các phiên bản và gửi qua Kafka.
- Mô hình này không dùng cho đầu ra "lý do từng outlet" hay "ba trạng thái". Đây là chỗ team mình khác.

## 2. Bốn vai trò trong luồng nghiệp vụ

| Vai trò | Việc |
|---|---|
| Admin | Tạo page cho từng team (CRM, D2C, B2C), cấp quyền người dùng, tạo output |
| BU | Gửi yêu cầu và kịch bản cần phân nhóm cho DA |
| DA | Dựng model trên dữ liệu ClickHouse, đăng ký bảng và các cột làm nguồn (Source) |
| Người dùng | Tạo segment trên page mình được cấp quyền |

Các bước 1-7 là thiết lập nền tảng cho từng team. Bước 8-9 (tạo segment, gửi dữ liệu) lặp lại cho mỗi segment.

## 3. Thực thể

PostgreSQL:

| Thực thể | Ý chính |
|---|---|
| Namespace | Mã chữ hoa, duy nhất trong tenant, không đổi sau khi tạo. Có namespace DEFAULT không xóa được |
| Connection | Loại CLICKHOUSE hoặc KAFKA, không đổi loại. Mật khẩu được mã hóa. Kết nối ClickHouse bắt buộc có bảng key mapping |
| Source | Một bảng ClickHouse trên một connection. Các cột (Field) có vai trò KEY, DIMENSION hoặc MEASURE |
| Output | Chỉ Kafka. Thuộc tenant, không thuộc namespace. Có topic, khóa Kafka, mẫu message |
| Page | Một không gian làm việc cho từng team (ví dụ trong sơ đồ: CRM, D2C, B2C), không phải một màn hình. Gắn với một namespace và một connection, cố định sau khi tạo. Có nguồn, output, người được dùng. Trạng thái DRAFT, ACTIVE, INACTIVE |
| Segment | Thuộc một page. Có `is_schedule`, `key_type`, `key_count`, trạng thái |
| Task | Mỗi lần build là một dòng BUILD. Mỗi output là một dòng OUTPUT |
| Schedule | Tối đa một lịch chưa INACTIVE cho mỗi segment |
| PageTemplate | Mẫu điền sẵn cho trình tạo segment, không phải ràng buộc |

ClickHouse:

| Bảng | Nội dung |
|---|---|
| Key mapping (có sẵn, app không tạo) | `tenant`, `namespace`, `key_name`, `origin_key`, `incremental_key`. Đổi mã khách hàng thành số nguyên |
| `segment_preview_cache` | Bitmap kết quả xem trước, tự hết hạn sau 30 phút |
| `segment_key` | Bitmap cuối của từng phiên bản, chia partition theo tháng |
| `segment_key_changes` | Bitmap khách được thêm và bị bỏ so với phiên bản trước, hết hạn sau 90 ngày |

## 4. Thiết lập của Admin (theo thứ tự)

1. Namespace.
2. Connection ClickHouse (kiểm tra bảng key mapping, tạo 3 bảng segment nếu thiếu, đồng bộ các key vào namespace) và connection Kafka (thử kết nối khi lưu).
3. Source (bảng và các cột) và Output.
4. Page, tạo ở trạng thái DRAFT.
5. Kích hoạt page (cần ít nhất một source).
6. Cấp quyền người dùng.

Kiểm tra khi tạo page: namespace phải ACTIVE (không thì 404), connection phải truy vấn được, source, output và người dùng phải tồn tại và ACTIVE (không thì 400), tên page trùng trong namespace trả 409.

## 5. Output và Kafka

- Khóa Kafka có hai chế độ: không cho phép (server dùng id của segment làm khóa) hoặc ép buộc (`{{ segment_key }}`, gửi đúng chuỗi chữ `segment_key`).
- Mẫu message là JSON object, dài 1-5000 ký tự, dùng `{{ tên }}` với đúng một dấu cách mỗi bên và phải là toàn bộ giá trị.
- Biến có sẵn: `segment_name`, `tenant_id`, `namespace`, `key_list`, `in_key_list`, `out_key_list` (danh sách mã gốc), `key_bitmap`, `in_key_bitmap`, `out_key_bitmap` (bitmap mã hóa base64, chưa đổi về mã gốc).
- Message vượt giới hạn kích thước của Kafka thì output đó lỗi, build vẫn thành công.

## 6. Luồng tạo một segment

1. **Xem trước** (đồng bộ). API kiểm tra page và nguồn, chạy truy vấn trên ClickHouse, lưu bitmap vào bảng xem trước, trả `preview_id` và `final_key_count`. Có API lấy danh sách key theo trang.
2. **Tạo** (đồng bộ). Ghi dòng segment vào Postgres, đặt trạng thái PENDING trong Redis, đưa tác vụ vào RabbitMQ, trả về 202. Nếu đưa vào hàng đợi lỗi: segment tĩnh thành FAILED và trả 503, segment theo lịch giữ nguyên ACTIVE.
3. **Build** (worker). Chạy trong một tiến trình con, timeout mặc định 3600 giây. Sao chép bitmap xem trước thành phiên bản mới trong `segment_key` bằng `INSERT ... SELECT` ngay trong ClickHouse (khóa không bao giờ kéo về Python), ghi bảng thay đổi, ghi `key_count`. Nếu bản xem trước đã hết hạn thì chạy lại.
4. **Output** (worker, mỗi output một tác vụ riêng). Đọc danh sách key, đổi về mã gốc, dựng message từ mẫu, gửi Kafka. Một output lỗi không làm hỏng build hay các output khác.

Theo `technical-flow.html` và `segment-run-schedule.html`, build chạy lại theo lịch hoặc "chạy ngay" (is_refresh=True) **không gửi output**, chỉ build tạo mới mới gửi (hàm `_submit_output_tasks`). Nhưng `business-flow.html` lại ghi "Required outputs run after every build" và "Only the output list of a scheduled segment can change later". Hai chỗ này **mâu thuẫn nhau trong chính sơ đồ**. **[chưa rõ]** thực tế lần chạy lại theo lịch có đẩy khách thêm hoặc bỏ sang PMC không. Mã DAG của Airflow không nằm trong các repo đã kiểm tra, nên cách cron kích hoạt chỉ suy ra từ các endpoint.

## 7. Cách dựng truy vấn

Chi tiết về bitmap, cách lưu, phép tính và "phần bù" nằm ở `docs/05-bitmap-notes.md`.

1. Bổ sung tên database và bảng từ `source_id`.
2. Một CTE `km_base` nối với bảng key mapping theo tenant, namespace, loại khóa.
3. Mỗi nhóm điều kiện cho ra bitmap: lọc theo WHERE (hoặc GROUP BY và HAVING nếu có MEASURE), ánh xạ sang mã số, rồi gom bằng `groupBitmapState`.
4. Các nhóm AND giao nhau, nhóm OR hợp nhau, nhóm NOT bị trừ.
5. Bọc kết quả trong `INSERT INTO` bảng xem trước, rồi đọc lại để đếm.

## 8. Lịch chạy

- Chọn khi tạo segment (`is_schedule` và `cron`). Không đổi được sau đó.
- Trạng thái lịch: ACTIVE (chạy), STOPPED (tạm dừng), INACTIVE (xóa mềm).
- Người dùng thường chỉ thấy lịch của mình. Cập nhật dùng khóa lạc quan theo `modified_at`.
- Tạo segment mới từ lịch cần page đang ACTIVE.

## 9. Quy tắc nghiệp vụ đáng chú ý

- Nội dung segment không sửa được sau khi tạo. Muốn sửa phải nhân bản từ lịch sử rồi đặt tên mới.
- Bản xem trước bắt buộc trước khi tạo, hết hạn sau 30 phút.
- Chỉ segment tĩnh (không theo lịch) dùng lại được, và chỉ trên cùng page, namespace, loại khóa.
- Tên segment chỉ gồm chữ, số, `_` và `-`.
- Xóa là xóa mềm. Bị chặn khi còn thứ khác đang dùng (ví dụ source đang được page dùng, page có segment tĩnh ACTIVE hoặc lịch chưa INACTIVE).
- Sửa và xóa dùng `modified_at` để chống ghi đè, xung đột trả 409.
- Quản trị viên thấy mọi lần chạy. Người dùng thường chỉ thấy của mình.

## 10. Điều đáng học cho dự án mình

- Tách bản xem trước (hết hạn nhanh) khỏi phiên bản đã lưu.
- Nội dung không sửa sau khi tạo, muốn đổi thì nhân bản.
- So sánh hai phiên bản bằng phép lấy hiệu hai tập (thêm và bỏ).
- Tách trạng thái build khỏi trạng thái từng output.
- Khóa lạc quan bằng `modified_at`, xóa mềm, chặn xóa khi còn dùng.
- Chạy nặng trong ClickHouse thay vì kéo dữ liệu về ứng dụng.

## 11. Chỗ team mình cần khác

| Hệ thống của Data | Dự án mình cần |
|---|---|
| Điều kiện là cột kỹ thuật và toán tử | Điều kiện là yếu tố nghiệp vụ (factor) có định nghĩa và người sở hữu |
| NOT là trừ tập | Ba trạng thái: Included, Cần xác minh, Excluded |
| Chỉ có số khách cuối cùng | Số khách còn lại sau từng điều kiện |
| Không có lý do từng khách | Lý do và bằng chứng cho từng outlet |
| Version tự tạo khi build | Version có bước duyệt, ngoại lệ và nhật ký |
| Đầu ra chỉ Kafka | Xuất file cho PMC, sau này thêm đích khác |
| Không thấy `data_as_of` | Mỗi lần chạy ghi ngày dữ liệu |

## 12. Câu hỏi cho buổi họp với Data

Team mình tự truy vấn các bảng ClickHouse, không dùng và không đụng sản phẩm của team Data. Vì vậy các câu dưới đây chỉ hỏi về dữ liệu nguồn và về việc cấp quyền. Ghi trả lời, tên người trả lời và ngày vào cột cuối ngay trong buổi họp.

Ba bảng đang dùng trong Streamlit (từ ảnh SQL):
- `gold_user_segmentation.g_user_segmentation_mart_vnm_outlet`
- `gold_user_segmentation.g_user_segmentation_mart_vnm_outlet_converted_sales`
- `dm_pa_tracking.dms__bc_cmkh_transformed`

| # | Câu hỏi | Vì sao hỏi (ảnh hưởng đến việc gì) | Trả lời, người, ngày |
|---|---|---|---|
| 1 | Ba bảng mart do DA làm đi qua những bước nào từ nguồn đến bảng? Chạy bao lâu một lần, ghi đè hay thêm mới? | Quyết định `data_as_of` và khi nào chặn chạy rule | |
| 2 | Làm sao biết một tháng đã đủ dữ liệu? Có cột nào ghi ngày cập nhật cuối không? | Quyết định quy tắc "Cần xác minh" | |
| 3 | Bảng doanh số đã lọc gì (đơn hủy, trả hàng, hàng khuyến mãi)? "Doanh số lớn hơn 0" có đúng nghĩa là đã mua không? | Định nghĩa PSDS. Sai chỗ này thì kết quả "chưa PSDS" sai | |
| 4 | Cửa hàng không có dòng doanh số trong một tháng thì nghĩa là không mua hay chưa có dữ liệu? Cửa hàng mới mở xử lý thế nào? | Phân biệt "chưa mua thật" với "thiếu dữ liệu". Nếu bảng không phân biệt được, mình phải dùng quy tắc thay thế, thêm khoảng 2-3 ngày | |
| 5 | Bảng key mapping: nếu một cửa hàng đổi mã thì mã cũ và mã mới có chung một `incremental_key` không? Doanh số cũ đã gộp vào mã mới chưa? `original_customer_code` nghĩa là gì? | Quyết định đổi mã đã giải sẵn hay team mình tự xử lý (thêm khoảng 4-5 ngày) | |
| 6 | Số outlet ở MY và toàn quốc. Một truy vấn "chưa mua 12 SKU trong một tháng" cho cả miền chạy bao lâu? Phải lọc theo cột nào để khỏi quét cả bảng? | Quyết định có cần tối ưu bằng bitmap hay không | |
| 7 | Cấp quyền chỉ-đọc cho team mình bằng cách nào, trên môi trường nào (dev hay production), mất bao lâu? Có tài liệu mô tả cột không? Có hạn mức tài nguyên cho tài khoản đọc không? | Cần để báo anh PM và để biết lịch đối chiếu với Streamlit (tuần 11) có giữ được không | |
| 8 | Có bảng nào cho đơn hàng theo ngày, thiết bị (tủ), ánh xạ điểm bán với nhân viên bán hàng, người tiêu dùng cuối (B2C), thưởng hay quyền lợi đã trao không? | Chỉ để biết đường mở rộng. Không có cũng không chặn MVP | |

Nếu anh Data chỉ trả lời được một phần, ưu tiên theo thứ tự: câu 7, rồi 4 và 5 (hai chỗ khó nhất), rồi 3.

Nên chuẩn bị sẵn một câu trả lời nếu anh Data hỏi lại "cần cập nhật bao lâu một lần?": MVP chạy theo yêu cầu và ghi lại `data_as_of`, chưa cần chạy theo lịch.

## 13. Sau buổi họp: nhắn anh PM xin quyền

Làm theo thứ tự:
1. Điền cột trả lời ở mục 12.
2. Nhắn anh PM, chỉ nói ba ý và dẫn kết quả từ buổi họp:
   - Team mình cần quyền **chỉ-đọc** vào các bảng đã chốt (liệt kê tên bảng sau khi họp), không ghi, không đụng sản phẩm của team Data. Nếu có môi trường dev hoặc staging thì ưu tiên.
   - Cần có quyền trước **giữa tháng 1** để kịp đối chiếu với Streamlit ở tuần 11. Nếu trễ thì báo cáo tháng 4 bị ảnh hưởng.
   - Cần một **đầu mối bên Data** (tên người) để hỏi về cột và định nghĩa trong vài tháng.
3. Nếu quyền chưa có ngay, hỏi thêm: có bản trích mẫu (CSV hoặc Parquet) của miền MY được không? Bản này đủ để mình bắt đầu viết engine.
4. Ghi ngày anh PM hẹn và đưa vào cổng kiểm soát ở `docs/03` (hết tuần 5).

## 14. Còn chưa rõ sau khi đọc sơ đồ

- Các page thật đang chạy trên nền tảng của Data có những page nào. Sơ đồ chỉ nêu ví dụ CRM, D2C, B2C. Không ảnh hưởng đến team mình.
- Build chạy lại theo lịch hoặc "chạy ngay" không gửi output (xem mục 6). Chủ ý hay thiếu sót. Không ảnh hưởng đến team mình nếu không dùng nền tảng này.
