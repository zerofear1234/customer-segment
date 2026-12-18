# Từ khóa cần tìm hiểu để làm việc với dữ liệu segment lớn

Danh sách này gom từ khóa anh Data gợi ý (bitmap, Kafka, lưu trữ theo cột trong ClickHouse) và các từ khóa mình bổ sung. Mình nghĩ rộng ra có chủ ý: tối ưu truy vấn chỉ là một phần, nhiều rủi ro lớn của dự án nằm ở mô hình dữ liệu, thời gian, danh tính khách hàng và vận hành.

Cách đọc:
- **Nguồn** là "Data" nếu anh Data gợi ý, "mình" nếu mình thêm.
- **Ưu tiên**: P0 là liên quan trực tiếp đến MVP 4 tháng, P1 là nên biết trong tháng 2-3, P2 là sau MVP.
- Nội dung ở đây là kiến thức chung, chưa kiểm chứng trên hệ thống thật của team Data. Chỗ nào cần kiểm chứng đều ghi trong cột "Làm gì để hiểu".

## A. Lưu trữ và truy vấn trong ClickHouse

| Từ khóa | Nguồn | Vì sao liên quan | Làm gì để hiểu | Ưu tiên |
|---|---|---|---|---|
| Lưu trữ theo cột (columnar) | Data | Mỗi cột lưu riêng nên truy vấn chỉ đọc cột cần. Giải thích vì sao chọn ít cột thì nhanh | Chạy cùng một truy vấn với `SELECT *` và với vài cột, so sánh số dòng và byte đã đọc | P0 |
| MergeTree, khóa sắp xếp (`ORDER BY`), chỉ mục thưa, granule | mình | Truy vấn nhanh hay chậm phụ thuộc có lọc đúng theo khóa sắp xếp không. Ví dụ lọc theo tháng và miền | Hỏi Data khóa sắp xếp và partition của ba bảng. Dùng `EXPLAIN` xem truy vấn có quét hết bảng không | P0 |
| Partition | mình | Giúp bỏ qua cả phần dữ liệu không cần (ví dụ tháng khác). Sai cách chia thì không có lợi | Hỏi Data bảng chia partition theo gì | P0 |
| Công cụ xem hiệu năng: `EXPLAIN`, `system.query_log`, số dòng và byte đã đọc | mình | Cách duy nhất biết truy vấn chậm vì đâu. Đo trước khi tối ưu | Chạy thử rule "chưa PSDS" cho một miền, ghi thời gian, số dòng, bộ nhớ | P0 |
| Giới hạn tài nguyên: bộ nhớ, số luồng, timeout, hủy truy vấn (`query_id`, `KILL QUERY`) | mình | Truy vấn nặng có thể ảnh hưởng người dùng khác của Data. Backend phải hủy được truy vấn bị treo | Hỏi Data hạn mức của tài khoản đọc. Ghi `query_id` cho mỗi lần chạy | P0 |
| Bitmap (Roaring), `groupBitmapState`, giao, hợp, trừ | Data | Tính nhanh số lượng và phép giao, hợp, trừ giữa các nhóm | Xem `docs/05-bitmap-notes.md`. Thử đo bitmap so với `IN` thường trên dữ liệu thật | P0 |
| `JOIN` và cách ClickHouse xử lý | mình | Nối bảng lớn dễ tốn bộ nhớ. Nhiều rule cần nối doanh số với danh mục | Thử viết rule bằng `IN` và bằng `JOIN`, so thời gian và bộ nhớ | P1 |
| Kiểu dữ liệu `LowCardinality`, mã hóa nén cột (`LZ4`, `ZSTD`, `Delta`) | mình | Giảm dung lượng và tăng tốc với cột ít giá trị (miền, loại KH). Là việc của team Data, nhưng cần hiểu khi đọc cấu trúc bảng | Xem `SHOW CREATE TABLE` của ba bảng | P2 |
| View vật hóa (materialized view), projection, bảng gộp sẵn (`AggregatingMergeTree`) | mình | Cách làm sẵn kết quả để truy vấn lặp lại nhanh. Nền tảng của Data đang dùng trạng thái gộp (`-State`) | Chỉ tìm hiểu. Mình không có quyền ghi nên khó dùng | P2 |
| Dictionary (`dictGet`) | mình | Tra cứu nhanh bảng nhỏ như key mapping thay vì `JOIN` | Hỏi Data có dùng không | P2 |
| Hàm xấp xỉ (`uniq`, `uniqHLL12`, HyperLogLog) | mình | Đếm số khách khác nhau rất nhanh khi chấp nhận sai số nhỏ. Không dùng cho danh sách chính thức | Biết để dùng cho màn xem trước khi dữ liệu rất lớn | P2 |

## B. Cấu trúc dữ liệu cho tập hợp

| Từ khóa | Nguồn | Vì sao liên quan | Làm gì để hiểu | Ưu tiên |
|---|---|---|---|---|
| Thư viện RoaringBitmap cho Java (`org.roaringbitmap`) | mình | Nếu các nhóm đã kéo về backend, có thể tính giao, hợp, trừ ngay trong Java mà không cần ClickHouse | Đọc tài liệu thư viện, thử với vài trăm nghìn số | P1 |
| Bloom filter | mình | Kiểm tra nhanh "chắc chắn không có" với bộ nhớ nhỏ, có thể sai nhẹ theo hướng "có thể có" | Chỉ cần biết khái niệm | P2 |
| Bit-sliced index (BSI) | mình | Cho phép điều kiện kiểu "doanh số trên X" ngay trên bitmap. Nâng cao, ít người dùng | Chỉ cần biết khái niệm, chỉ cân nhắc nếu bitmap trở thành lõi | P2 |
| Sketch (theta sketch) | mình | Ước lượng số lượng khi giao, hợp nhiều tập rất lớn | Chỉ cần biết khái niệm | P2 |

## C. Mô hình dữ liệu, thời gian và danh tính

Đây là nhóm mình thấy ít được nhắc nhất nhưng rủi ro cao nhất cho dự án.

| Từ khóa | Nguồn | Vì sao liên quan | Làm gì để hiểu | Ưu tiên |
|---|---|---|---|---|
| Hạt dữ liệu (grain): khách × SKU × tháng, hay theo ngày, hay theo đơn | mình | Quyết định tính được những factor nào (AOV, số đơn, tần suất cần dữ liệu mức đơn) | Câu 9 và 11 trong danh sách bổ sung hỏi Data | P0 |
| Ảnh chụp theo kỳ (periodic snapshot) | mình | Cho phép chạy lại đúng kết quả của tháng trước. Nếu bảng chỉ lưu trạng thái hiện tại thì mỗi lần chạy lại cho kết quả khác | Hỏi Data bảng có lưu lịch sử không | P0 |
| Thuộc tính đổi theo thời gian (SCD, slowly changing dimension) | mình | Loại KH, NPP, tuyến, thiết bị đều đổi. Nếu không lưu lịch sử thì không giải thích được vì sao tháng trước có và tháng này không | Câu 12 trong danh sách bổ sung | P0 |
| Hai trục thời gian (bitemporal): thời điểm có hiệu lực và thời điểm dữ liệu được ghi nhận | mình | Phân biệt "sự việc xảy ra khi nào" với "hệ thống biết khi nào". Liên quan trực tiếp `data_as_of` | Đọc khái niệm, rồi quyết định có lưu `data_as_of` trên mỗi lần chạy | P0 |
| Đúng thời điểm (point-in-time correctness) | mình | Khi so trước và sau CTKM, không được dùng dữ liệu xảy ra sau thời điểm đó | Ghi vào quy tắc thiết kế rule | P0 |
| Gộp danh tính (entity resolution, identity resolution) | mình | Đổi mã khách hàng: nhiều mã cùng một điểm bán. Cần một mã nội bộ bền (`customer_identity_id`) | Câu 5 trong `docs/04`. Xem bảng key mapping có làm việc này không | P0 |
| Mã thay thế (surrogate key) | mình | Mã số nguyên bền vững không đổi dù mã nghiệp vụ đổi. Cũng là điều kiện để dùng bitmap | Quyết định cách gán mã ở mục thiết kế | P0 |
| Bảng rộng so với chuẩn hóa, kho đặc trưng (feature store) | mình | Nhiều factor tính lại nhiều lần. Có chỗ lưu sẵn thì chạy nhanh, nhưng phải có người quản lý định nghĩa | Chỉ tìm hiểu | P2 |
| Lớp ngữ nghĩa (semantic layer, metrics layer) | mình | Danh mục factor chính là một lớp ngữ nghĩa: mỗi factor có một định nghĩa duy nhất cho mọi phòng ban | Dùng làm tham chiếu khi thiết kế danh mục factor | P1 |

## D. Kafka và luồng sự kiện

| Từ khóa | Nguồn | Vì sao liên quan | Làm gì để hiểu | Ưu tiên |
|---|---|---|---|---|
| Topic, partition, consumer group, offset | Data | Nền tảng của Kafka. Cần hiểu nếu sau này gửi danh sách khách cho hệ thống khác | Đọc phần giới thiệu, chưa cần cài | P1 |
| Giới hạn kích thước message | mình | Sơ đồ của Data cho thấy output lỗi khi message vượt giới hạn. Gửi danh sách khách lớn qua một message sẽ chạm giới hạn | Hỏi Data giới hạn cấu hình, và cách họ chia nhỏ | P1 |
| Giao nhận (at-least-once, exactly-once), xử lý lặp (idempotent consumer) | mình | Nếu thông báo "sắp đạt" gửi lặp thì nhân viên nhận nhiều lần | Ghi vào thiết kế thông báo sau MVP | P2 |
| Outbox pattern, CDC (change data capture) | mình | Cách gửi sự kiện đáng tin cậy từ cơ sở dữ liệu mà không mất tin | Chỉ tìm hiểu, chưa cần trong 4 tháng | P2 |
| Schema registry, Avro | mình | Quản lý định dạng message khi nhiều hệ thống đọc | Chỉ tìm hiểu | P2 |

## E. Backend Java ở quy mô lớn

| Từ khóa | Nguồn | Vì sao liên quan | Làm gì để hiểu | Ưu tiên |
|---|---|---|---|---|
| Chạy bất đồng bộ, hàng đợi công việc | mình | Rule trên dữ liệu lớn chạy lâu. API trả mã công việc, người dùng xem trạng thái | Theo kiểu `run` và `task` trong `docs/04` | P0 |
| Client ClickHouse cho Java (`clickhouse-java`, JDBC hoặc HTTP) | mình | Cách backend gọi ClickHouse, truyền `query_id`, giới hạn, hủy truy vấn | Thử một kết nối chỉ-đọc ngay khi có quyền | P0 |
| Pool kết nối (HikariCP), timeout | mình | Tránh một truy vấn treo làm cạn kết nối | Cấu hình khi dựng khung dự án | P0 |
| Postgres: partition theo thời gian, nạp hàng loạt (`COPY`), chỉ mục | mình | Bảng kết quả từng outlet có thể lên hàng triệu dòng mỗi lần chạy. Repo `kanban` đã có partition theo tháng làm tham khảo | Đọc phần partition trong README của `kanban` | P0 |
| JSONB trong Postgres | mình | Lưu bằng chứng của từng lý do dạng linh hoạt | Quyết định ở thiết kế schema | P0 |
| Phân trang bằng khóa (keyset) so với `OFFSET`, xuất dòng theo luồng | mình | Danh sách hàng triệu khách không nên phân trang bằng `OFFSET` và không nên nạp hết vào bộ nhớ | Thiết kế API danh sách khách và xuất file theo luồng | P1 |
| Bộ nhớ đệm kết quả (Redis), khóa theo `data_as_of` | mình | Cùng một rule cùng một kỳ dữ liệu thì dùng lại kết quả | Cân nhắc sau khi đo | P1 |
| Khóa lạc quan, tính idempotent của công việc | mình | Chống chạy hai lần và ghi đè nhau. Team Data cũng dùng `modified_at` | Dùng lại cách này | P1 |

## F. Chất lượng dữ liệu và vận hành

| Từ khóa | Nguồn | Vì sao liên quan | Làm gì để hiểu | Ưu tiên |
|---|---|---|---|---|
| Hợp đồng dữ liệu (data contract) | mình | Văn bản thỏa thuận giữa team Data và team mình: cột, ý nghĩa, độ mới, ai báo khi thay đổi | Dùng làm đầu ra của buổi họp với Data | P0 |
| Kiểm tra chất lượng: độ mới, đủ dòng, bất thường về số lượng | mình | Là nguồn của trạng thái "Cần xác minh" và cảnh báo `data_as_of` | Viết vài kiểm tra đơn giản trước mỗi lần chạy | P0 |
| Đối chiếu (reconciliation) | mình | Tuần 11 đối chiếu với Streamlit: mỗi chênh lệch phải giải thích được | Thiết kế báo cáo đối chiếu từ sớm | P0 |
| Nhật ký chỉ thêm, không sửa (audit log) | mình | Internal audit cần truy vết ai làm gì, khi nào | Quyết định ở thiết kế schema | P0 |
| Khả năng tái lập: định nghĩa factor có phiên bản, lưu bản chụp rule tại lúc chạy | mình | Cho phép nói đúng "lần chạy này dùng rule nào, dữ liệu đến ngày nào" | Ghi vào mô hình Run | P0 |
| Dòng chảy dữ liệu (lineage), quan sát hệ thống (metrics, log) | mình | Biết số liệu đến từ đâu, và hệ thống chậm vì đâu | Đo thời gian, số dòng cho từng lần chạy | P1 |

## G. Phân tích mở rộng (sau MVP)

| Từ khóa | Nguồn | Vì sao liên quan | Ưu tiên |
|---|---|---|---|
| RFM (gần đây, tần suất, giá trị), phân tích theo nhóm theo thời gian (cohort) | mình | Cách chuẩn để phân tầng điểm bán (use case #5) | P2 |
| Phân cụm (k-means và các cách khác) | mình | Use case #8, #9 (chân dung, cụm điểm bán). Là bài toán phân tích, không phải luật lọc | P2 |
| Nhóm đối chứng, so sánh khác biệt kép (difference-in-differences), ghép cặp điểm bán tương đương | mình | Đo hiệu quả CTKM (#11, #15) đúng cách. Execution Context cũng yêu cầu không gọi là "uplift" nếu thiếu nhóm đối chứng | P2 |
| Chu kỳ mua, dự đoán rời bỏ | mình | Use case #7, #14 | P2 |

## H. Bảo mật và tuân thủ

| Từ khóa | Nguồn | Vì sao liên quan | Làm gì để hiểu | Ưu tiên |
|---|---|---|---|---|
| Phân quyền theo vai trò và theo miền (RBAC, row-level security) | mình | HTTM Miền không nên thấy điểm bán miền khác | Quyết định ở thiết kế, không để sau | P0 |
| Che dữ liệu nhạy cảm (masking) | mình | Mã số thuế và thông tin cửa hàng có thể là thông tin cá nhân | Hỏi pháp chế và Data | P1 |
| Quy định bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP) | mình | Mình nhớ đây là nghị định về bảo vệ dữ liệu cá nhân, nhưng chưa kiểm tra lại văn bản | Hỏi pháp chế để chắc, nhất là khi sau này có dữ liệu B2C | P1 |
| Thời hạn lưu dữ liệu (retention) | mình | Kết quả từng outlet mỗi lần chạy không thể giữ mãi | Đề xuất thời hạn khi chốt schema | P1 |

## I. Giao diện cho dữ liệu lớn

| Từ khóa | Nguồn | Vì sao liên quan | Ưu tiên |
|---|---|---|---|
| Bảng cuộn ảo (virtualized table), lọc và sắp xếp phía server | mình | Danh sách hàng triệu dòng không thể vẽ hết ra màn hình | P1 |
| Biểu đồ phễu hoặc Sankey cho waterfall | mình | Cách thể hiện "còn lại và bị loại ở từng bước" | P1 |
| Trạng thái đang tải, hủy, thử lại cho công việc chạy lâu | mình | Người dùng cần biết rule đang chạy và có thể hủy | P1 |

## Các thí nghiệm nhỏ để hiểu (làm khi có quyền đọc)

1. Chạy rule "chưa PSDS" một miền, ghi thời gian, số dòng và bộ nhớ từ `system.query_log`.
2. Chạy cùng rule bằng `NOT IN` và bằng bitmap, so sánh thời gian và bộ nhớ.
3. Lấy một nhóm khách thật, đo kích thước bitmap, so với bảng danh sách (`docs/05`, mục 2).
4. Chạy lại rule của tháng trước ở hai thời điểm khác nhau, xem kết quả có đổi không (kiểm tra ảnh chụp theo kỳ).
5. Tìm 20 cửa hàng có đổi mã, xem doanh số cũ và mới nằm ở đâu (kiểm tra gộp danh tính).
6. Thử gửi một danh sách lớn vào Kafka ở môi trường thử, xem chạm giới hạn kích thước ở đâu.

## Gợi ý thứ tự học

1. Tháng 1: các mục P0 ở nhóm C (thời gian, danh tính), A (đo hiệu năng), F (hợp đồng dữ liệu, kiểm tra chất lượng).
2. Tháng 2-3: nhóm B (RoaringBitmap Java), D (Kafka cơ bản), E (xuất theo luồng, đệm kết quả).
3. Sau MVP: nhóm G và các mục P2.

Nếu bạn chỉ có thể nhớ ba từ khóa: **grain**, **snapshot theo kỳ**, **gộp danh tính**. Ba mục này quyết định kết quả có đúng và giải thích được hay không, trước cả chuyện nhanh hay chậm.
