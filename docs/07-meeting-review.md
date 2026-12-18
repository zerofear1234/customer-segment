# Rà soát bản tóm tắt buổi trao đổi với team Data

Nguồn: bản tóm tắt do AI viết từ transcript. Mình đối chiếu với `html/` (sơ đồ của team Data) và các tài liệu trong `docs/`. Chỗ nào chưa chắc đều ghi rõ. Người nói trong buổi họp chưa được xác nhận nên mình không gán lời nào cho ai.

## 1. Chỗ AI hiểu nhầm hoặc chưa chắc

| # | Trong bản tóm tắt | Vấn đề | Mức chắc |
|---|---|---|---|
| 1 | "BMC" (nhiều chỗ) | Đúng là **PMC**. Sơ đồ HTML cũng lấy PMC làm ví dụ nơi nhận dữ liệu qua Kafka | Chắc |
| 2 | "Backend & Frontend: FastAPI (Python)" | FastAPI chỉ là phần API. Sơ đồ HTML ghi rõ trình duyệt (browser UI) là một lớp riêng. Framework của frontend chưa biết | Khá chắc |
| 3 | "Dùng Redis BitMap để lưu tập khách hàng" | Sơ đồ HTML cho thấy bitmap nằm trong **ClickHouse** (`segment_preview_cache`, `segment_key`, `segment_key_changes`). Redis chỉ giữ trạng thái PENDING của tác vụ. Có thể người nói nhắc Redis cho việc khác | Khá chắc là sai, cần xác nhận khi đọc repo |
| 4 | "Collection / Source ('Sục')" | "Sục" là chữ chép sai của "Source". Sơ đồ chỉ có Source | Khá chắc |
| 5 | "Workspace" khác với "Namespace" | Sơ đồ gọi khái niệm này là **Page** (một page cho mỗi team, ví dụ CRM, D2C, B2C). Chữ "workspace" chỉ xuất hiện một lần trong luật nhân bản. Ngoài ra D2C vừa là ví dụ page, vừa là ví dụ namespace theo kênh | Chưa chắc, cần hỏi lại |
| 6 | "Dạng graph/node liên kết user với segment" | Sơ đồ HTML không có đồ thị. Thành viên của segment là bitmap theo từng phiên bản. Chưa rõ người nói muốn nói gì | Chưa rõ |
| 7 | "Postgres tối ưu cho ghi nhiều" | Theo sơ đồ, Postgres giữ cấu hình, quyền và lịch sử tác vụ. Mô tả "ghi nhiều" hơi lệch | Ít quan trọng |
| 8 | "Segment lịch tự thêm, bớt khách khi trạng thái đổi" | Đúng hướng: lần chạy lại tạo phiên bản mới và bitmap thêm/bỏ. **Nhưng** sơ đồ ghi lần chạy lại theo lịch và "chạy ngay" **không gửi output**. Nếu người dùng kỳ vọng tự đẩy thay đổi sang PMC thì chưa khớp | Cần hỏi |
| 9 | "Team Data đã xây xong công cụ" | Trước đó bạn nói đang chờ họ deploy. Chưa rõ "xây xong" có nghĩa là đã chạy được trên môi trường nào | Cần hỏi |
| 10 | "Dự án 5 người trong 6 tháng" | Khớp với 2 tháng đã qua và 4 tháng còn lại. `docs/03` đang tính đến khoảng 12/04. Cần xác nhận lại ngày | Cần xác nhận |

## 2. Bản tóm tắt đã sửa

**Phạm vi.** Team Data đã có công cụ Customer Segmentation (thay Streamlit): người dùng định nghĩa rule, hệ thống tạo tập khách hàng rồi đẩy sang PMC. Nếu team mình làm lại phần này thì trùng lặp.

**Hướng gợi ý.**
- Hệ thống Segmentation chỉ dừng ở việc xác định tập khách và đẩy sang PMC.
- PMC và phía sau xử lý gửi thông báo cho nhân viên bán hàng, tạo campaign, gắn voucher, đo lường hiệu quả.
- Phần team mình có thể thêm: lớp **validation** giữa Segmentation và PMC, **tự tạo campaign** trên PMC từ rule của segment, **Customer 360** kết nối dữ liệu PMC với CRM để theo dõi hành trình, và mở rộng cho nhiều kênh (GT, MT, B2B, D2C, e-com).
- Cần chốt lại với anh Sơn.

**Kiến trúc của Data (theo bản tóm tắt, đã sửa).**
- Namespace theo kênh bán hàng. Page (có thể gọi là workspace) theo team. Source do DA chuẩn bị. Segment gồm tĩnh (chạy một lần) và theo lịch.
- API bằng FastAPI. Postgres cho cấu hình và quyền. ClickHouse cho tính toán và bitmap. Celery với RabbitMQ chạy nền. Kafka đẩy dữ liệu sang PMC. Bảng key mapping đổi mã khách từ chuỗi sang số nguyên.
- Nếu team mình tiếp quản, Data bàn giao toàn bộ repo. Yêu cầu: hiểu luồng (FastAPI, Celery, RabbitMQ, bitmap, truy vấn ClickHouse). Khi mở merge request, anh DA muốn người gửi hiểu code mình gửi, không chỉ dựa vào AI sinh ra. (Bản AI tóm tắt viết nặng hơn: "không chấp nhận dùng AI sinh code hàng loạt". Anh DA chỉ nói muốn người gửi hiểu code.)

**Dữ liệu.**
- Vị trí đặc biệt và thời gian mở outlet: có ở chuỗi cửa hàng Vinamilk, chưa đủ ở kênh B2B. Liên hệ chị Phương (DMS).
- SKU có sẵn. AOV, tăng trưởng, tần suất, lịch sử mua theo mặt hàng: liên hệ anh Duy (DA).
- Lịch sử tham gia CTKM đồng bộ ngược từ PMC về.
- Đổi mã khách hàng: DA xử lý ở tầng dữ liệu đầu vào (Source), dựa trên yêu cầu của nghiệp vụ.

## 3. Chỗ lệch với giả định trước đây của mình

| Giả định cũ | Bây giờ |
|---|---|
| Team mình build riêng và tự truy vấn ClickHouse | Bản tóm tắt gợi ý **không làm lại engine**, mà thêm giá trị phía trên hoặc tiếp quản repo |
| Backend là Java | Repo của Data viết bằng Python. Tiếp quản nghĩa là phải học Python (FastAPI, Celery) |
| Theo dõi chỉ tiêu là việc của team mình (mục ưu tiên bạn nêu) | Bản tóm tắt xếp đo lường hiệu quả về phía PMC, trong khi gợi ý Customer 360 và dashboard theo dõi cho team mình. Ranh giới chưa rõ |
| Danh sách theo nhân viên bán hàng làm ở team mình | Bản tóm tắt xếp gửi thông báo cho nhân viên về phía PMC |
| Vibe code frontend | Yêu cầu hiểu code áp dụng khi mở merge request. Vẫn có thể dùng AI để viết, nhưng người gửi phải giải thích được từng phần. Với repo riêng của team thì chưa thấy quy định nào |
| `docs/03` kế hoạch dựa trên engine tự làm | Cần viết lại sau khi chốt hướng |

Phần **validation** (ba trạng thái, lý do từng outlet, duyệt phiên bản) trong thiết kế của mình khớp với gợi ý "validation ở giữa luồng". Phần so sánh với Streamlit và xử lý đổi mã vẫn dùng được.

## 4. Ba hướng đi để cân nhắc (ý của mình, quyết định thuộc về team và anh Sơn)

| Hướng | Nội dung | Được | Mất |
|---|---|---|---|
| A. Tiếp quản repo của Data | Học Python, thêm tính năng vào chính nền tảng (giải thích kết quả, duyệt phiên bản) | Không trùng. Có sẵn engine, key mapping, Kafka | Bỏ Java. Mất thời gian học và review code. Bạn phụ thuộc lịch phát triển và deploy của Data |
| B. Dịch vụ validation riêng (Java) nằm giữa Segmentation và PMC | Nhận danh sách khách từ Segmentation, kiểm tra và giải thích (đổi mã, đã hưởng suất, thiếu dữ liệu), rồi chuyển sang PMC | Giữ Java. Chỉ làm phần Data chưa có. Không trùng | Phụ thuộc vào đầu ra của Data (Kafka hoặc ClickHouse). Cần PMC nhận được dữ liệu đã kiểm tra |
| C. Như B, thêm tự tạo campaign trên PMC | Từ rule của segment tạo campaign trên PMC | Giá trị lớn cho HTTM. Bạn đã làm việc trong repo promotion-center nên quen PMC | Rộng hơn. Cần PMC mở API hoặc cho phép sửa. Có thể vượt 4 tháng nếu làm cùng B |

**Ý kiến của mình:** B là phạm vi vừa sức nhất cho một backend trong 4 tháng, và nó tránh việc làm trùng. A chỉ hợp lý nếu anh Sơn muốn team mình sở hữu hẳn nền tảng. C để dành làm sau B nếu còn thời gian. Điều này chỉ là đề xuất. Mình chưa biết ràng buộc nội bộ.

## 5. Câu hỏi cần chốt với anh Sơn

1. Kết quả cuối cùng team mình phải giao là gì (nền tảng mới, lớp validation, hay tự tạo campaign)?
2. Team Data muốn bàn giao repo, hay chỉ muốn team mình dùng đầu ra của họ? Khi review merge request, mức hiểu code họ kỳ vọng là gì (giải thích được luồng, hay đọc được từng dòng)?
3. Ranh giới: đo lường hiệu quả và gửi thông báo cho nhân viên thuộc PMC hay team mình?
4. Công cụ của Data đã chạy được trên môi trường nào? Khi nào team mình có quyền đọc dữ liệu hoặc dùng thử?
5. Segment theo lịch có tự đẩy thay đổi sang PMC không (xem mục 1, dòng 8)?
6. Hình thức hỗ trợ từ Data: cố vấn, hay có người cùng làm?

## 6. Các câu hỏi trong `docs/04` đã có câu trả lời một phần

| Câu | Đã biết | Còn thiếu |
|---|---|---|
| 1 (ba bảng làm ra từ đâu) | DA làm bảng và đăng ký Source | Công cụ, tần suất, ghi đè hay thêm |
| 5 (đổi mã) | DA xử lý ở tầng Source theo yêu cầu nghiệp vụ | Yêu cầu hiện tại là gì, ai viết, mã cũ và mới có chung `incremental_key` không |
| 8 (dữ liệu mở rộng) | Lịch sử CTKM đồng bộ từ PMC. AOV, tăng trưởng, tần suất ở DA (anh Duy). Vị trí đặc biệt chỉ có ở chuỗi cửa hàng. Ánh xạ nhân viên và tuyến chưa được nhắc | Độ mới của dữ liệu đồng bộ từ PMC. Dữ liệu tuyến |
| 7 (quyền) | Chưa chốt | Phụ thuộc cuộc làm việc với anh Sơn |

## 7. Việc nên làm tiếp

- Chưa viết lại `docs/01` và `docs/03` cho đến khi chốt hướng. Chúng phụ thuộc trực tiếp vào lựa chọn A, B hay C.
- Cập nhật `docs/02` và `docs/04` cho đúng PMC và đúng cấu trúc Page/Workspace sau khi xác nhận.
- Hỏi chị Phương và anh Duy các trường dữ liệu theo danh sách factor.
