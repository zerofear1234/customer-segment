# Đánh giá: Streamlit cũ, nền tảng mới của anh Huy, và khoảng trống so với yêu cầu tương lai

Yêu cầu từ anh Sơn: đánh giá mức hiện tại của nền tảng anh Huy so với Streamlit trước đó, khoảng trống so với tương lai, và team mình có bị thiên lệch (bias) khi đánh giá không.

**Đây là bản nháp chưa kiểm chứng.** Bằng chứng hiện có chỉ là tài liệu Word và ảnh chụp Streamlit, sơ đồ HTML do team Data gửi, và ghi chú các buổi họp. Chưa ai trong team chạy thử nền tảng mới hay đọc code. Mỗi nhận định đều ghi mức bằng chứng. Việc review ngày 17/12 phải thay thế các dòng "chưa có bằng chứng".

Mức bằng chứng:
- **W**: tài liệu Word và ảnh chụp Streamlit.
- **H**: sơ đồ HTML của team Data (chỉ là mô tả, chưa kiểm chứng với code). Anh Huy xác nhận ngày 10/12 rằng file zip này chỉ là tài liệu luồng, không phải source.
- **N**: ghi chú buổi họp hoặc bản tóm tắt AI (chưa xác nhận người nói).
- **D**: đã thấy trong demo của anh Huy (bạn bổ sung chi tiết).
- **?**: chưa có bằng chứng.

## 1. Tiêu chí đánh giá (chốt trước khi xem, lấy từ nghiệp vụ)

Tiêu chí lấy từ nhu cầu nghiệp vụ, không lấy từ danh sách tính năng của nền tảng nào:
1. Bốn KPI của dự án (giảm cấu hình thủ công, tăng số CTKM dùng segmentation, giảm chi phí truyền thông, dashboard theo phân khúc).
2. Bảng nhóm user (16 đơn vị) và các cách lọc họ cần.
3. 1-2 CTKM pilot sẽ được HTTM chốt (dự kiến 18/12).

## 2. Streamlit cũ so với nền tảng mới

"Không thấy" nghĩa là tài liệu hiện có không nhắc đến, chưa chứng minh là không có.

| Năng lực | Streamlit cũ | Nền tảng mới | Bằng chứng |
|---|---|---|---|
| Tạo rule | Một trang với ba khối (thông tin cơ bản, doanh số, CTTB), có thêm rule và nhóm, rule đầu luôn bắt đầu bằng NOT | Điều kiện nhóm AND, OR, NOT trên các field của Source (KEY, DIMENSION, MEASURE). Điều kiện có MEASURE dùng GROUP BY và HAVING | W, H |
| Thêm factor mới | Sửa trang và truy vấn | BU gửi yêu cầu, DA dựng model, đăng ký thành Source | H, N |
| Xem trước | "Xem kết quả" sinh SQL và chạy ngay | Bitmap xem trước hết hạn sau 30 phút, trả số khách và danh sách key theo trang | W, H |
| Lưu, mở lại, nhân bản | Không thấy | Lịch sử các lần chạy. Nhân bản từ lịch sử và đặt tên mới. Nội dung segment không sửa sau khi tạo | H |
| Phiên bản và so sánh | Không thấy | Mỗi lần build thành một phiên bản, có bitmap khách được thêm và bị bỏ so với phiên bản trước | H |
| Chạy theo lịch (segment động) | Không thấy | Cron chọn lúc tạo. Mỗi lần chạy lại đánh giá lại cùng rule trên dữ liệu mới, tạo phiên bản mới và ghi khách được thêm, bị bỏ. Sơ đồ mâu thuẫn về việc lần chạy lại có đẩy thay đổi sang PMC không (xem `docs/04`, mục 6) | H |
| Đầu ra | Có nút "Link to Dashboard", chưa rõ nội dung | Kafka với mẫu message. Mỗi output là một tác vụ riêng | W, H |
| Phân quyền | Không thấy | Page theo từng team, cấp quyền theo người dùng | H |
| Vận hành | Không biết | Trạng thái tác vụ, hủy, timeout 3600 giây, khóa lạc quan, xóa mềm | H |
| Tốc độ và quy mô | SQL chạy trên ClickHouse | Bitmap tính trong ClickHouse, không kéo danh sách khách về Python | W, H |
| Giải thích kết quả (lý do từng outlet, waterfall) | Không thấy | Không thấy | W, H |
| Phân biệt "chưa mua thật" với "thiếu dữ liệu" | Không thấy. NOT chỉ loại trừ tập | Không thấy. NOT là phép trừ tập | W, H |
| Duyệt phiên bản | Không thấy | Không thấy | W, H |
| Đo hiệu quả sau CTKM | Chỉ thấy nút "Link to Dashboard" | Không thấy. Đo lường được xếp về phía PMC | W, H, N |

## 3. Khoảng trống so với yêu cầu tương lai (đọc sơ bộ)

| Yêu cầu | Nền tảng mới | Đánh giá | Bằng chứng |
|---|---|---|---|
| KPI 1: giảm cấu hình thủ công qua việc thêm factor linh hoạt | Thêm factor đi qua DA dựng model và đăng ký Source | Nút thắt có thể nằm ở thời gian chờ DA. Cần đo từ lúc có yêu cầu đến khi factor dùng được | H |
| KPI 2: tăng số CTKM dùng segmentation | Chưa thấy số liệu | Cần mốc ban đầu bằng danh sách CTKM duy nhất | ? |
| KPI 3: giảm chi phí truyền thông | Gửi thông báo nằm ở PMC. Nền tảng chỉ đẩy danh sách qua Kafka | Cần đường nối vào kênh gửi và số liệu chi phí hiện tại | N |
| KPI 4: dashboard theo phân khúc | Không thấy | Chưa có | H |
| Phân tầng (lớn, trung bình, nhỏ, nhóm sụt giảm) | Không thấy kiểu nhóm loại trừ nhau | Chưa rõ có biểu diễn được không | ? |
| Factor tăng trưởng, tần suất, AOV, số ngành hàng đã mua | Phụ thuộc bảng nguồn do DA dựng | Chưa biết bảng có đủ hạt dữ liệu không | N |
| Kiểm tra trước khi đẩy sang PMC (đổi mã, đã hưởng suất, thiếu dữ liệu) | Đổi mã do DA xử lý ở tầng nguồn. Các phần khác không thấy | Có khoảng trống | N, H |
| Nhiều kênh (GT, MT, D2C...) | Namespace theo kênh | Có cơ chế, chưa kiểm chứng | N |
| Loyalty, cá nhân hóa | Ngoài phạm vi cả hai | Chưa bàn | N |

Đọc sơ bộ (chưa kết luận): theo sơ đồ, nền tảng mới vượt Streamlit ở lưu và nhân bản, phiên bản, lịch chạy, đầu ra và phân quyền. Khoảng trống lớn so với yêu cầu mới nằm ở giải thích kết quả, xử lý dữ liệu thiếu và theo dõi hiệu quả. Cần chạy thử để xác nhận.

## 4. Team mình có thiên lệch không, và cách giảm

Có khả năng, và nên nói thẳng với anh Sơn. Mình thấy các nguồn thiên lệch sau:

| Nguồn thiên lệch | Hướng lệch | Cách giảm |
|---|---|---|
| Team đã đề xuất tiếp quản trước khi đánh giá | Dễ đánh giá nền tảng tốt hơn thực tế | Ghi rõ đề xuất tiếp quản là giả thuyết, đánh giá theo tiêu chí đã chốt ở mục 1 |
| Thông tin chủ yếu đến từ người xây (demo, sơ đồ) | Dễ quá tin mô tả | Gắn mức bằng chứng cho từng nhận định. Chạy thử thay vì chỉ xem demo |
| Các tài liệu thiết kế trước đó của team (`docs/01` đến `docs/03`) viết theo hướng tự làm | Dễ đánh giá thấp nền tảng hiện có | Công khai điều này với anh Sơn. Đưa cả phương án tự làm riêng vào so sánh, kèm chi phí |
| Một người trong team vừa đánh giá vừa là người sẽ làm | Lợi ích gắn với kết luận | Có người ngoài team (anh Sơn hoặc người anh chọn) xem lại. Nhờ anh Huy sửa phần sai sự kiện trong mô tả hệ thống của anh |
| Tiêu chí viết sau khi biết hệ thống có gì | Tiêu chí tự khớp với sản phẩm | Chốt tiêu chí từ KPI và nhu cầu HTTM trước. Ghi ngày chốt |

Hai điểm cần có để đánh giá công bằng: chạy cùng một bộ test (CTKM pilot) trên cả Streamlit và nền tảng mới, và ghi kết quả bằng số liệu thay vì nhận xét.

## 5. Việc cần làm để thay các dòng "chưa có bằng chứng"

Làm trong buổi review ngày 17/12:
1. Chạy cùng một rule (ví dụ chưa PSDS một bộ SKU) trên Streamlit và nền tảng mới, so sánh kết quả và thời gian. Lấy mẫu 20-30 khách để kiểm tra.
2. Thử nhân bản, so sánh phiên bản, đặt lịch, gửi output.
3. Ghi lại các lỗi hiện có (tracker ghi "lỗi hiện có, front end dùng lại được").
4. Xác nhận các chỗ ghi "chưa rõ" trong `docs/04`: build theo lịch có gửi output không, bitmap nằm ở ClickHouse hay Redis.
5. Đo thời gian từ yêu cầu thêm factor đến khi dùng được (hỏi anh Duy).
6. Xác nhận phạm vi bàn giao: chỉ front end hay cả repo.
7. Bổ sung những gì bạn đã thấy trong demo vào cột D.

## 6. Việc để anh Sơn quyết

1. Tiêu chí ở mục 1 đã đúng ý anh chưa.
2. Ai xem lại đánh giá ngoài team.
3. Có đưa phương án tự làm riêng vào so sánh không.
