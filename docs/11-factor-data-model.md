# Data model cho bộ factor GT: so với 3 bảng đang có

Đã rà lại. Rule builder hiện tại (Streamlit và nền tảng của team Data) đã đọc 3 bảng ClickHouse, nên **không dựng bảng mới từ đầu**. Việc cần làm là so từng factor của HTTM với các bảng này, rồi chỉ bổ sung phần thiếu.

Lưu ý quan trọng: **mình chưa có sơ đồ cột thật của 3 bảng.** Cột bên dưới lấy từ danh sách field của Streamlit (bạn gửi) và từ tài liệu đã có. Cần Data cho `DESCRIBE` từng bảng để xác nhận (câu hỏi 7 trong `04-data-team-platform-notes.md`).

## 1. Ba bảng đang dùng

| Bảng | Dữ liệu (theo field Streamlit) |
|---|---|
| `gold_user_segmentation.g_user_segmentation_mart_vnm_outlet` | Miền, NPP, Loại KH, Tỉnh/TP, Quận/huyện, Phường/xã, Loại vị trí, Ngày tạo, MST, Tủ đông, Tủ mát, Tủ hỗn hợp, Mã KH, Loại hình KH |
| `gold_user_segmentation.g_user_segmentation_mart_vnm_outlet_converted_sales` | Tháng, Ngành, Nhóm, Nhãn, SKU, Tổng doanh số (theo mã KH) |
| `dm_pa_tracking.dms__bc_cmkh_transformed` | Tháng CTTB, Mã CTTB (và `original_customer_code`, chưa rõ nghĩa) |

Ngoài ra trong repo nền tảng có bảng `segment_data.g_pmc_d2c_segmentation_all` (file `s.json`), chưa rõ nội dung.

## 2. Factor của HTTM so với 3 bảng

Ký hiệu: **Có** = có vẻ đã có cột; **Gần** = có cột gần nghĩa, cần xác nhận; **Thiếu** = cần bổ sung.

### Định danh cửa hàng
| Factor | Tình trạng | Bảng hiện có | Ghi chú |
|---|---|---|---|
| Miền (MD, MH1, MH2, MR, MT, MY) | Có | outlet | Kiểm tra giá trị: Streamlit đang dùng MY, MB, MN, MT |
| Mã NPP | Có | outlet | HTTM ghi "giống Streamlit" |
| Loại KH (AL, CA, GS, H, HO, KA, KH) | Có | outlet | |
| Loại hình KH (biến con của Loại KH) | Có | outlet | Cần quan hệ cha con để làm chọn cascade |
| Loại vị trí Urban / Rural | Gần | outlet (Loại vị trí) | Streamlit có "Loại vị trí" nhưng chưa rõ giá trị. HTTM muốn phân loại từ địa chỉ |
| Tham gia CTTB | Có | cttb | Tháng và mã CTTB |
| Mức đạt CTTB 50/70/90 | Thiếu | | Hỏi Data bảng cttb có lưu kết quả chấm và mức đạt theo tháng không |

### Cấu hình cửa hàng
| Factor | Tình trạng | Ghi chú |
|---|---|---|
| Thời gian mở cửa hàng | Gần | outlet có `Ngày tạo`. Cần hỏi: ngày tạo mã KH có bằng ngày mở cửa hàng không. Bậc (dưới 3 tháng… trên 3 năm) tính từ ngày này |
| Số tháng PSDS liên tục | Thiếu | Tính từ converted_sales, chưa có sẵn cột |
| Thiết bị: Tủ đông, Tủ mát, Tủ hỗn hợp | Có | outlet có 3 cột này. Chưa rõ là cờ hay số lượng |
| Thiết bị: Tủ VNM hay Tủ KH, số cánh, dung tích, Ụ, Kệ | Thiếu | Cần nguồn thiết bị chi tiết |
| PG, Cashier | Thiếu | Cần nguồn |

### Cấu hình sản phẩm
| Factor | Tình trạng | Ghi chú |
|---|---|---|
| Cat (A, B, C, D, E, G) | Gần | Streamlit có `Ngành`. Cần xác nhận Ngành = Cat không |
| Sub-cat | Gần | Streamlit có `Nhóm`. Cần xác nhận Nhóm = Sub-cat không |
| Brand | Có | Streamlit có `Nhãn`. Danh sách brand HTTM gửi có trùng chữ hoa/thường ("Icy"/"ICY", "Ông Thọ"/"Ông thọ"), cần Data chuẩn hóa |
| SKU | Có | converted_sales |
| Chọn cascade Cat → Sub-cat → Brand → SKU | Thiếu | Cần bảng map (có thể lấy `DISTINCT` từ converted_sales) |

### Cấu hình doanh số
| Factor | Tình trạng | Ghi chú |
|---|---|---|
| Doanh số bình quân tháng | Có | converted_sales: dùng SUM theo tháng chia số tháng |
| Doanh số theo từng SKU (SCU 4tr, SN 10tr) | Có | Có cả SKU, tháng, doanh số |
| Không PSDS (chưa phát sinh doanh số) | Gần | Bảng doanh số có thể chỉ có dòng khi có doanh số. Cần hỏi (câu 4): tháng không có dòng nghĩa là không mua hay chưa có dữ liệu |
| AOV / Drop size | Thiếu | Cần số đơn. Bảng hiện chỉ thấy "Tổng doanh số" |
| Tăng trưởng LM, L3M, LY | Thiếu | Tính được từ doanh số theo tháng nhưng nền tảng chưa so hai kỳ, nên cần cột tính sẵn |
| Repeat purchase (số đơn/tháng, số tháng có đơn) | Thiếu | Cần dữ liệu đơn. Hỏi KH lấy hàng trực tiếp tại NPP có hóa đơn không |
| Item per purchase (SKU/đơn, số ngành, số SKU đã mua) | Thiếu | Số ngành, số SKU tính được từ converted_sales nhưng nền tảng chưa có COUNT DISTINCT, cần cột tính sẵn |

### Ngoài phạm vi
- Lịch sử CTKM, suất đã hưởng: thuộc PMC.
- Lịch sử đổi mã KH: thuộc DMS, dashboard theo dõi.

## 3. Tóm lại cần bổ sung

Không cần dựng lại 3 bảng. Chỉ cần thêm, theo thứ tự ưu tiên:

1. **Bảng tổng hợp khách × tháng** (mart mới, tính từ converted_sales). Đây là bảng duy nhất thật sự mới, gồm các cột:
   - `customer_code`, `month`, `month_offset` (0 = tháng chốt gần nhất)
   - `revenue`, `psds_flag` (có dòng cả khi bằng 0), `no_psds_months`, `psds_streak_months`
   - `sku_count`, `cat_count`
   - `growth_lm`, `growth_l3m`, `growth_ly`
   - Thêm `orders`, `aov`, `months_with_order_l3m` nếu có nguồn đơn
   - Mục đích: bật được "chưa PSDS 2 tháng", "liên tục", "tăng trưởng", "số SKU đã mua", mà không phải sửa nền tảng.
2. **Cột bổ sung cho bảng outlet:** bậc thời gian mở cửa hàng, Urban/Rural, cờ thiết bị chi tiết (Tủ VNM/KH, cánh, dung tích, Ụ, Kệ), PG, Cashier. Cột nào chưa có nguồn thì để trạng thái chờ.
3. **Bảng cttb:** thêm mức đạt (50/70/90) nếu có dữ liệu chấm.
4. **Bảng map sản phẩm** Cat → Sub-cat → Brand → SKU (có thể `SELECT DISTINCT` từ converted_sales).

## 4. Case mẫu: KH chưa PSDS 2 tháng, miền X

Với mart ở mục 3.1: `outlet.region = X` AND `mart.no_psds_months >= 2` (ở tháng chốt gần nhất). Hai điều kiện, không cần NOT. Suất tối đa 2/tháng thuộc PMC.

## 5. Câu hỏi cần Data trả lời (cập nhật)

1. `DESCRIBE` ba bảng, để đối chiếu cột thật với bảng ở mục 2.
2. Bảng converted_sales chỉ có dòng khi có doanh số, hay có cả dòng 0? Đã loại đơn trả, đơn hủy chưa?
3. Cột `Ngành`, `Nhóm` trong converted_sales tương ứng Cat, Sub-cat không?
4. `Ngày tạo` trong outlet có phải ngày mở cửa hàng không?
5. Bảng cttb có lưu kết quả chấm và mức đạt theo tháng không? `original_customer_code` là gì?
6. Có nguồn nào cho số đơn, thiết bị chi tiết, PG, Cashier không?
7. Tần suất cập nhật của ba bảng, và cách biết một tháng đã đủ dữ liệu.
8. Nền tảng có thêm được mốc tháng tương đối hoặc nhóm loại trừ không? Nếu có thì mart có thể gọn hơn.
