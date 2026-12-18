# Kế hoạch theo tuần (bản nháp)

Bản nháp để bạn sửa. Mọi con số ngày là ước lượng ban đầu, chưa đo. Chỉnh lại ở tuần 3 và 4 sau khi biết tốc độ làm thật.

## Giả định

- Dự án bắt đầu 16/12/2026. Báo cáo dự kiến khoảng 12/04/2027 (**[CẦN XÁC NHẬN]**, chưa chốt). Tuần 1 bắt đầu thứ Hai 14/12. Vì báo cáo rơi vào đầu tuần 18, công việc thật dừng hết tuần 17 (thứ Sáu 9/4).
- Backend là một người. Mỗi tuần tính 4 ngày làm việc thật, 1 ngày dành cho họp và hỗ trợ. Trừ tuần 1 (bắt đầu thứ Tư), Tết và lễ, còn khoảng 15 tuần làm việc, tức khoảng 60 ngày.
- Tết Nguyên đán 2027 mùng 1 rơi vào 6/02/2027. Tuần 9 coi như nghỉ. **[CẦN KIỂM TRA]** lịch nghỉ của công ty, và Giỗ Tổ Hùng Vương (khoảng giữa tháng 4, sát ngày báo cáo).
- Dữ liệu lấy từ các bảng ClickHouse của team Data theo kiểu chỉ-đọc. Team mình không xây pipeline dữ liệu.
- Danh sách team chưa có người làm Frontend. Bạn tự làm frontend bằng công cụ AI (vibe code). Cột "FE" là ước lượng ban đầu. Đo lại ở tuần 6-7, vì code do AI sinh ra vẫn phải đọc, sửa và kiểm thử.

## Vai trò đề xuất (cần xác nhận)

| Người | Vai trò đề xuất |
|---|---|
| Backend (bạn) | Engine đánh giá rule, API, lưu trữ, lớp đọc dữ liệu, lead kỹ thuật |
| Internal audit | Yêu cầu truy vết và nhật ký, kiểm tra quy trình duyệt, lấy mẫu đối chiếu |
| Marketing | Mô tả rule bằng ngôn ngữ nghiệp vụ, chọn CTKM thật, kiểm thử màn builder |
| 2 bạn cửa hàng (làm cả B2C và GT) | Kiểm tra mẫu outlet (20-30 điểm có đúng lý do không), cung cấp tình huống thực tế, xử lý nhóm "Cần xác minh". Là người nêu use case B2C |

## Kế hoạch từng tuần

BE = ngày công backend. FE = ngày công màn hình, nếu bạn tự làm.

| Tuần | Từ ngày | Mục tiêu | BE | FE | Nhóm nghiệp vụ | Sản phẩm bàn giao |
|---|---|---|---|---|---|---|
| 1 | 14/12 | Căn chỉnh | 2 | | Marketing và cửa hàng liệt kê 5-8 rule thật từ CTKM đã chạy. Audit liệt kê yêu cầu truy vết | Câu trả lời từ Data, xin quyền dữ liệu, xác nhận người làm FE |
| 2 | 21/12 | Chốt mô hình | 3 | | Duyệt từ điển factor bằng ngôn ngữ nghiệp vụ | `docs/01` bản mới, danh mục factor v0, schema Postgres, dữ liệu mẫu |
| 3 | 28/12 | Engine lõi | 3 | | | Đánh giá điều kiện ba trạng thái (thuộc tính cơ bản, doanh số theo bộ SKU và kỳ), chạy được rule #1 trên dữ liệu mẫu |
| 4 | 4/1 | Giải thích kết quả | 3 | | Audit xem thử mẫu "lý do và bằng chứng" | Waterfall, lý do từng outlet, API contract v1 |
| 5 | 11/1 | **Cổng dữ liệu** | 3 | | | Lớp đọc ClickHouse hoặc bản trích, chạy không đồng bộ |
| 6 | 18/1 | Lưu và clone | 3 | 1 | | Saved Configuration, mở lại, clone, chạy lại |
| 7 | 25/1 | Phiên bản | 3 | 2 | Audit kiểm tra quy trình duyệt | Version, duyệt, so sánh hai version |
| 8 | 1/2 | Bản demo nội bộ | 2 | 1 | | Xuất file cho PMC, demo end-to-end trên API |
| 9 | 8/2 | Nghỉ Tết | | | | |
| 10 | 15/2 | Màn hình và factor mới | 3 | 3 | Marketing thử builder | Màn builder, thêm factor tăng trưởng và so sánh kỳ (use case #5, #2) |
| 11 | 22/2 | **Đối chiếu với Streamlit** | 3 | 3 | Cửa hàng và marketing kiểm tra 20-30 outlet mỗi CTKM | Báo cáo đối chiếu 2-3 CTKM MY, mỗi chênh lệch có giải thích |
| 12 | 1/3 | Xử lý chênh lệch | 3 | 3 | Audit kiểm tra nhật ký | Sửa theo đối chiếu, quy trình "Cần xác minh" và ngoại lệ |
| 13 | 8/3 | Theo dõi v1 | 3 | 2 | | Chỉ số tệp: kích thước, vào ra giữa các version. Chỉ số dùng hệ thống |
| 14 | 15/3 | Theo dõi nối dữ liệu | 3 | 2 | | Nối dữ liệu đơn hàng và thưởng nếu có. Nếu chưa có thì giữ ở mức chỉ số tệp |
| 15 | 22/3 | UAT vòng 1 | 2 | 2 | Marketing, cửa hàng, audit cùng kiểm thử | Danh sách lỗi và việc sửa |
| 16 | 29/3 | Làm chắc | 3 | | | Đo tốc độ truy vấn, giới hạn kỳ, log, tài liệu vận hành |
| 17 | 5/4 | UAT vòng 2, đóng băng, soạn báo cáo | 3 | | | Hạn chót làm việc là 9/4. Số liệu cho báo cáo |
| 18 | 12/4 | Báo cáo | 0 | | | Trình bày báo cáo. Không còn tuần đệm |

Tổng ước lượng: khoảng 45 ngày backend và khoảng 16 ngày FE, tổng 61 ngày so với năng lực khoảng 60 ngày (báo cáo 12/4 làm mất tuần 18). Bạn tự làm FE nên gần như không còn đệm. Công cụ AI có thể giảm ngày FE, nhưng chỉ tính khi đã đo ở tuần 6-7. Nếu không đo được thì cắt phạm vi theo các cổng bên dưới thay vì kéo dài.

Việc tối ưu bằng bitmap chỉ làm ở tuần 16 nếu đo thấy truy vấn chậm.

## Các cổng kiểm soát

| Cổng | Điều kiện | Nếu không đạt |
|---|---|---|
| Hết tuần 5 (15/1) | Có quyền đọc dữ liệu thật hoặc bản trích | Tiếp tục với dữ liệu mẫu, báo PM là tuần 11 có nguy cơ trượt |
| Hết tuần 8 (5/2) | Demo end-to-end chạy được | Cắt: phân quyền theo miền, use case #2 |
| Hết tuần 11 (26/2) | Chênh lệch so với Streamlit đều giải thích được | Dành tuần 12 và 13 cho việc này, dời phần theo dõi sang mức tối thiểu |

## Cách theo dõi tiến độ và effort

Họp 30 phút mỗi thứ Sáu. Mỗi tuần cập nhật một bảng với các cột: việc, người làm, ước lượng (ngày), thực tế (ngày), trạng thái, ghi chú.

- **Độ chính xác ước lượng** = tổng ngày thực tế chia tổng ngày ước lượng. Nếu lệch trên 30% ở tuần 3-4 thì chỉnh lại toàn bộ kế hoạch.
- **Biểu đồ burn-up:** tổng ngày đã xong cộng dồn so với đường kế hoạch.
- **Tồn đọng:** số việc bị chặn và đang chờ ai.

## Chỉ số cho báo cáo tháng 4

Thu thập từ sớm, không để đến tuần cuối.

- Thời gian thiết lập một segment trước và sau. Đo mốc "trước" ở tuần 3 (Streamlit hiện tại), mục tiêu giảm 30-50% nhưng chỉ ghi là mục tiêu cho tới khi có mốc thật.
- Số segment đã tạo, số lần clone hoặc chạy lại.
- Phần trăm outlet mẫu được giải thích đúng lý do.
- Số chênh lệch so với Streamlit và số đã giải thích.
- Số CTKM đã có báo cáo tệp.
- Không ảnh hưởng luồng PMC, DMS, SFA hiện tại.
- So sánh trước và sau chỉ ghi là mô tả. Không gọi là "uplift" khi chưa có nhóm đối chứng.
- Không dùng các con số chưa đối chiếu (33 hay 36 CTKM, 11 hay 14 lặp lại, 15% hay 28-30%) cho tới khi có danh sách CTKM duy nhất.

## Ngoài phạm vi

Phân cụm và chân dung điểm bán (#8, #9), dự báo (#4), quá chu kỳ đặt hàng (#7) và B2C (#14) khi chưa có dữ liệu đơn hàng theo ngày, push thông báo thật vào SFA, thay đổi lõi PMC, DMS, SFA, engine Loyalty.
