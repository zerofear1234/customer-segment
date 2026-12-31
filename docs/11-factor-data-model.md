# Data model cho bộ factor GT

Mục tiêu: mỗi factor của HTTM ánh xạ được vào một cột trong ClickHouse để nền tảng lọc được. Đây là **đề xuất để Data xem**, chưa kiểm tra với bảng nguồn thật.

Điểm kiểm chứng trong mã nền tảng (`vnm-user-segment`):
- Nền tảng chỉ lọc trên cột có sẵn trong bảng. Toán tử: `= != > >= < <= in, not in, between`. Measure: SUM, COUNT, AVG, MIN, MAX kèm HAVING.
- Không có mốc thời gian tương đối, không so hai kỳ, không COUNT DISTINCT, không biểu đạt "khách không có doanh số".
- Vì vậy phần tính (liên tục, tăng trưởng, số tháng có đơn, bậc thời gian) phải nằm sẵn thành cột trong mart.

## 1. Nguyên tắc

1. **Một dòng một khách** cho thông tin cửa hàng. **Một dòng một khách × một tháng** cho doanh số và CTTB. Tất cả cùng khóa `customer_code`, khớp bảng key mapping hiện có.
2. **Tháng nào cũng có dòng cho mọi khách đang hoạt động, kể cả doanh số 0.** Nhờ vậy "chưa PSDS 2 tháng" là điều kiện `psds_flag = 0` trong hai tháng, không cần NOT.
3. **Cột `month_offset`** (0 = tháng hiện tại đang chốt, 1 = tháng trước…) để segment theo lịch tự trượt mà không phải sửa điều kiện. Nên Data tính lại mỗi lần chốt tháng.
4. Các bậc (dưới 3 tháng, 3–6 tháng…) tính sẵn thành cột chữ để chọn trực tiếp. Mốc chờ HTTM validate nên để trong bảng cấu hình, không viết cứng.

## 2. Các bảng

### `dim_outlet` — thông tin cửa hàng (1 dòng/khách, cập nhật hằng ngày)
| Cột | Kiểu | Factor |
|---|---|---|
| customer_code | String | Khóa |
| region | LowCardinality(String) | Miền: MD, MH1, MH2, MR, MT, MY |
| npp_code | String | Mã NPP |
| customer_type | LowCardinality(String) | Loại KH: AL, CA, GS, H, HO, KA, KH |
| customer_format | String | Loại hình KH (biến con của loại KH, VD KA-100) |
| location_type | LowCardinality(String) | Urban / Rural |
| open_date | Date | Ngày mở cửa hàng |
| open_age_bucket | LowCardinality(String) | Dưới 3 tháng, 3–6 tháng, 6 tháng–dưới 1 năm, >1 năm, >3 năm |
| has_pg | UInt8 | PG |
| has_cashier | UInt8 | Cashier |

### `dim_outlet_equipment` — thiết bị (1 dòng/khách/thiết bị)
| Cột | Kiểu | Factor |
|---|---|---|
| customer_code | String | Khóa |
| owner | LowCardinality(String) | Tủ VNM / Tủ KH |
| equipment_type | LowCardinality(String) | Tủ mát, Tủ đông, Tủ hỗn hợp, Ụ, Kệ |
| doors | UInt8 | Tủ 1 cánh, 2 cánh |
| capacity_l | UInt32 | Dung tích (lít) |
| capacity_bucket | LowCardinality(String) | >= 600l / < 600l |

Một khách có nhiều thiết bị nên lọc "có ít nhất một tủ loại X" cần Data xác nhận cách nối hoặc làm bảng cờ theo khách (`has_cooler_vnm`, `has_freezer`, …).

### `dim_product` — danh mục sản phẩm
| Cột | Kiểu | Factor |
|---|---|---|
| sku_code | String | SKU |
| cat | LowCardinality(String) | Cat: A, B, C, D, E, G |
| sub_cat | LowCardinality(String) | Sub-cat |
| brand | LowCardinality(String) | Brand |

Dùng làm chọn cascade: chọn sub-cat thì chỉ liệt kê brand thuộc sub-cat đó. Nên ra thêm bảng map `cat → sub_cat → brand → sku`.

### `fact_sales_month` — doanh số khách × tháng × SKU
| Cột | Kiểu | Ghi chú |
|---|---|---|
| customer_code | String | |
| month | String (YYYY-MM) | |
| month_offset | UInt8 | 0 = tháng chốt gần nhất |
| sku_code, cat, sub_cat, brand | String | Lặp lại để khỏi nối |
| revenue | Float64 | Doanh số, đã loại đơn trả và đơn hủy |
| qty | Float64 | |

### `mart_outlet_month` — tổng hợp khách × tháng (bảng quan trọng nhất)
| Cột | Kiểu | Factor |
|---|---|---|
| customer_code, month, month_offset | | Khóa |
| revenue | Float64 | Doanh số mua vào |
| psds_flag | UInt8 | 1 nếu có doanh số. **Có dòng cả khi bằng 0** |
| psds_streak_months | UInt16 | Số tháng PSDS liên tục tính đến tháng này |
| psds_streak_bucket | LowCardinality(String) | Dưới 1 tháng, 1–3, 3–6, >6 |
| orders | UInt32 | Số hóa đơn gốc (đã loại đơn âm, đơn hủy) |
| aov | Float64 | Doanh số / số đơn (Drop size) |
| sku_count | UInt32 | Số SKU đã mua |
| cat_count | UInt32 | Số ngành hàng đã mua |
| sku_per_order | Float64 | Item per purchase |
| growth_lm, growth_l3m, growth_ly | Float64 | % tăng trưởng so với tháng trước, 3 tháng trước, cùng kỳ năm trước |
| orders_bucket | LowCardinality(String) | 1, 2–3, từ 4 |
| months_with_order_l3m | UInt8 | Số tháng có đơn trong 3 tháng gần nhất (0–3) |

### `fact_cttb_month` — tham gia CTTB khách × tháng
| Cột | Kiểu | Factor |
|---|---|---|
| customer_code, month, month_offset | | Khóa |
| cttb_program | LowCardinality(String) | Greenfarm, Kemshop, SBPS, Vipshop, VNMS, VShop, Kệ Vinamilk, Kệ sữa nước, Kệ sữa bột, Kệ KH |
| joined | UInt8 | Có tham gia |
| achieved | UInt8 | Đạt / chưa đạt |
| achieve_level | UInt8 | 50, 70, 90 (nếu chưa đạt) |

## 3. Ánh xạ factor sang bảng

| Factor HTTM | Bảng.cột | Cần Data làm gì |
|---|---|---|
| Miền, NPP, Loại KH, Loại hình, Loại vị trí | dim_outlet | Có sẵn hoặc lấy từ địa chỉ (Urban/Rural cần phân loại) |
| Tham gia CTTB, mức đạt | fact_cttb_month | **Xác nhận có lưu kết quả chấm CTTB và mức đạt theo tháng không** |
| Thời gian mở cửa hàng | dim_outlet.open_age_bucket | Mốc chờ HTTM validate |
| Số tháng PSDS liên tục | mart_outlet_month.psds_streak_* | Tính trong mart, mốc chờ HTTM validate |
| Thiết bị, PG, Cashier | dim_outlet_equipment, dim_outlet | Cần nguồn dữ liệu thiết bị |
| Cat, Sub-cat, Brand, SKU | dim_product, fact_sales_month | Kiểm lại danh sách brand với ClickHouse (list brand trùng chữ hoa/thường: "Icy"/"ICY", "Ông Thọ"/"Ông thọ") |
| Doanh số bình quân tháng, Không PSDS | mart_outlet_month.revenue, psds_flag | Cần dòng 0 cho tháng không phát sinh |
| Doanh số theo từng SKU (SCU 4tr, SN 10tr) | fact_sales_month | Có sẵn, dùng measure có lọc riêng |
| AOV / Drop size | mart_outlet_month.aov | Tính sẵn |
| Tăng trưởng LM, L3M, LY | mart_outlet_month.growth_* | Tính sẵn, nền tảng chưa so hai kỳ được |
| Repeat purchase | orders_bucket, months_with_order_l3m | **Hỏi: KH lấy hàng trực tiếp tại NPP có hóa đơn không** |
| Item per purchase | sku_per_order, sku_count, cat_count | Tính sẵn (nền tảng chưa có COUNT DISTINCT) |
| Lịch sử CTKM, suất đã hưởng | Không đưa vào | Thuộc PMC |
| Lịch sử đổi mã KH | Không đưa vào | Thuộc DMS, dashboard theo dõi |

## 4. Case mẫu: KH chưa PSDS 2 tháng, miền X

Điều kiện trên mart:
- `dim_outlet.region = X`
- `mart_outlet_month.psds_flag = 0` với `month_offset` thuộc {1, 2}, theo cả hai tháng

Nền tảng hiện chưa cho đặt "cả hai tháng đều bằng 0". Cách làm gọn nhất: thêm một cột `no_psds_months` (số tháng liên tiếp không PSDS tính đến tháng chốt) ở `mart_outlet_month`, rồi lọc `no_psds_months >= 2`. Suất tối đa 2/tháng thuộc PMC.

## 5. Câu hỏi cần chốt trước khi dựng

1. Nguồn dữ liệu gốc từng nhóm là gì (DMS, SAP, hệ thống khác) và ai sở hữu?
2. Cập nhật hằng ngày hay chốt theo tháng? Tháng chốt tính khi nào?
3. Kết quả chấm CTTB và mức đạt có lưu theo tháng không?
4. Khách lấy hàng trực tiếp tại NPP có hóa đơn không?
5. Mốc "thời gian mở cửa hàng" và "số tháng PSDS liên tục" do HTTM xác nhận.
6. Một khách có nhiều thiết bị: lọc theo bảng riêng hay cờ theo khách?
7. Nền tảng có thêm được `month_offset` hay mốc tương đối, và nhóm loại trừ không? Nếu không, mart phải có sẵn các cột tính như `no_psds_months`.
