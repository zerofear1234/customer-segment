# Kỹ thuật xử lý dữ liệu để hệ thống không sập và kết quả đúng

Mục tiêu: gom các kỹ thuật cần có khi làm công cụ rule trên dữ liệu lớn, đặt trong cùng một chỗ để dùng khi thiết kế backend.

**Giới hạn của tài liệu:** đây là kiến thức chung, chưa thử trên hệ thống của team Data. Các chỗ phụ thuộc vào phiên bản hoặc cách cấu hình ClickHouse đều ghi **[CẦN XÁC NHẬN]**. Các con số ghi **[GIẢ ĐỊNH]** là giá trị khởi đầu, cần đo trên dữ liệu thật.

Liên quan: `docs/05` (bitmap), `docs/06` (từ khóa cần tìm hiểu), `docs/09` (module danh sách SKU).

## 1. Nguyên tắc chung

1. **Chỉ truy vấn khi cần.** Không truy vấn lúc đang gõ hay đang chọn. Hành động nặng chỉ chạy khi người dùng bấm nút.
2. **Chỉ lấy đúng thứ cần.** Chọn đúng cột, lọc theo khóa sắp xếp hoặc partition, giới hạn số dòng.
3. **Để dữ liệu ở lại ClickHouse.** Giao, hợp, trừ giữa các điều kiện làm trong ClickHouse. Backend chỉ nhận số lượng và một trang kết quả.
4. **Mọi truy vấn có giới hạn.** Thời gian, bộ nhớ, số dòng đọc, số lần chạy đồng thời.
5. **Kết quả phải tái lập được.** Lưu rule, phiên bản factor, `data_as_of` và mã truy vấn của mỗi lần chạy.
6. **ClickHouse là của team Data.** Team mình là khách. Không để lỗi của mình làm chậm người khác.

## 2. Vòng đời một lần dùng công cụ

| Bước | Việc | Truy vấn ClickHouse? |
|---|---|---|
| 1 | Hiển thị danh sách trường (factor) | Không. Lấy từ cấu hình danh mục factor |
| 2 | Người dùng bấm vào một trường để chọn giá trị | Có, chỉ cho trường đó (mục 3) |
| 3 | Dựng rule trên giao diện | Không |
| 4 | Kiểm tra rule ở server (mục 4) | Không, hoặc ước lượng nhẹ |
| 5 | Bấm "Xem kết quả" | Có, một truy vấn gộp (mục 5) |
| 6 | Xem danh sách khách theo trang | Có, lấy từng trang |
| 7 | Duyệt phiên bản | Không chạy lại. Lấy đúng kết quả đã xem (mục 8) |

## 3. Lấy danh sách giá trị cho ô chọn

| Loại trường | Ví dụ | Cách làm |
|---|---|---|
| Ít giá trị, ít thay đổi | Miền, loại KH, loại hình | Lấy một lần, lưu đệm có thời hạn, làm mới theo lịch |
| Nhiều giá trị | Mã khách, mã NPP, SKU, mã CTTB | Không liệt kê hết. Chỉ tìm theo từ gõ vào, giới hạn số dòng trả về, chờ người dùng ngừng gõ (debounce) |
| Có trong danh mục nhỏ | Ngành, nhóm, nhãn | Lấy từ bảng danh mục, không quét bảng doanh số |

Không dùng `SELECT DISTINCT` trên bảng giao dịch lớn để lấy danh sách giá trị. Nếu cần thì nhờ team Data cung cấp bảng danh mục nhỏ.

## 4. Kiểm tra rule trước khi chạy (ở server)

- **Chỉ nhận mã factor và giá trị.** Người dùng không bao giờ gửi tên cột hay toán tử tự do. Đối chiếu với danh sách cho phép.
- **Mọi giá trị đi vào SQL qua tham số.** Không ghép chuỗi. Với danh sách dài (SKU, mã khách) truyền dưới dạng mảng tham số hoặc bảng tạm.
- **Bắt buộc có giới hạn thời gian** cho mọi factor doanh số (kỳ, số tháng).
- **Giới hạn kích thước rule:** số điều kiện, số giá trị mỗi điều kiện, số SKU mỗi bộ. Khởi đầu: **[GIẢ ĐỊNH]** 1.000 SKU mỗi bộ, cần đo.
- **Ước lượng trước khi chạy** bằng `EXPLAIN ESTIMATE` (số dòng, số phần dữ liệu sẽ đọc). Từ chối nếu vượt ngưỡng **[CẦN XÁC NHẬN hàm có trên phiên bản của Data]**.
- Báo lỗi rõ ràng, nói người dùng sửa gì (ví dụ "thiếu kỳ thời gian cho điều kiện doanh số").

## 5. Cách viết truy vấn chạy rule

- **Một câu truy vấn cho cả rule.** Mỗi điều kiện là một bước, tất cả đọc cùng một thời điểm. Trả về: số lượng sau từng bước, số lượng ba trạng thái cuối, và một trang kết quả đầu.
- **Giao, hợp, trừ làm trong ClickHouse.** Có thể bằng `INTERSECT`, `EXCEPT`, hoặc bitmap (xem `docs/05`). Không kéo từng danh sách về Java để giao.
- **Chỉ lấy cột cần.** Không `SELECT *`.
- **Lọc theo khóa sắp xếp và partition trước.** Nhờ team Data cho biết khóa của ba bảng **[CẦN XÁC NHẬN]**.
- **Đo trước khi tối ưu.** Dùng `EXPLAIN`, số dòng và byte đã đọc, `system.query_log` **[CẦN XÁC NHẬN quyền đọc]**.
- **Tạm dùng SQL thông thường**, chỉ chuyển sang bitmap khi đo thấy chậm (đã nêu ở `docs/05`).
- **Kết quả danh sách khách:** phân trang theo khóa (keyset), không dùng `OFFSET` cho danh sách lớn. Xuất file thì ghi dần ra tệp, không nạp hết vào bộ nhớ.

## 6. Bảo vệ ClickHouse dùng chung

Nhờ team Data thiết lập cho tài khoản của team mình **[CẦN XÁC NHẬN cách họ cấu hình]**:

| Giới hạn | Ý nghĩa |
|---|---|
| Chỉ đọc | Không thể ghi hoặc xóa nhầm |
| Thời gian chạy tối đa | Truy vấn quá lâu bị ngắt |
| Bộ nhớ tối đa mỗi truy vấn | Không ăn hết bộ nhớ của máy chủ |
| Số dòng và số byte đọc tối đa | Chặn quét toàn bảng |
| Số luồng và số truy vấn đồng thời | Không chiếm hết tài nguyên |
| Hạn mức theo khoảng thời gian | Chống chạy liên tục |

Phía backend của mình:
- Mỗi người dùng một lần chạy tại một thời điểm. Có giới hạn tổng số lần chạy đồng thời.
- Bấm chạy lại thì hủy lần trước (ghi `query_id` để hủy được).
- Truy vấn nặng (ví dụ chạy nhiều rule) đặt ngoài giờ cao điểm và báo trước với team Data.

## 7. Chịu lỗi phía backend

| Kỹ thuật | Để làm gì |
|---|---|
| Timeout ở mọi tầng (kết nối, truy vấn, tác vụ) | Không để một truy vấn treo giữ tài nguyên |
| Pool kết nối có giới hạn | Không cạn kết nối |
| Luồng riêng cho các cuộc gọi ClickHouse (bulkhead) | Lỗi ClickHouse không kéo sập các chức năng khác |
| Ngắt tạm khi lỗi liên tục (circuit breaker) | Không dồn thêm tải vào hệ thống đang lỗi |
| Chỉ thử lại với thao tác đọc, có chờ tăng dần | Không nhân đôi hiệu ứng ghi |
| Chạy bất đồng bộ, có trạng thái và hủy | Truy vấn lâu không chặn giao diện |
| Khóa chống chạy hai lần (idempotency key) | Bấm hai lần không tạo hai lần chạy |
| Khóa lạc quan bằng `modified_at` | Hai người sửa cùng lúc không ghi đè nhau |

## 8. Kỹ thuật để kết quả đúng

| Chủ đề | Rủi ro | Cách làm |
|---|---|---|
| Độ mới và nhất quán | Bảng đang được làm mới giữa chừng, hoặc các bước đọc ở hai thời điểm khác nhau | Kiểm tra dữ liệu đã đủ kỳ trước khi chạy. Tính mọi bước trong một truy vấn. Ghi `data_as_of` |
| Duyệt đúng cái đã xem | Duyệt xong hệ thống chạy lại và ra kết quả khác | Phiên bản được duyệt lấy chính kết quả đã xem, không chạy lại |
| NULL và rỗng | `NOT IN` gặp NULL có thể cho kết quả khác kỳ vọng. SQL của Streamlit dùng `NOT IN` trên truy vấn con | Viết test về NULL. Cách ClickHouse xử lý NULL ở đây chưa kiểm chứng, cần thử trên dữ liệu thật |
| Thời gian | Lệch múi giờ, ranh giới tháng, kỳ chưa đủ dữ liệu | Quy ước kỳ rõ ràng. Test các ngày đầu và cuối tháng |
| Đổi mã khách hàng | Doanh số và lịch sử quyền lợi nằm ở mã cũ | Dùng mã định danh bền (`customer_identity_id`). Hỏi Data về bảng ánh xạ (câu 5 của `docs/04`) |
| Thiếu dữ liệu | "Không có doanh số" bị hiểu thành "chưa mua" | Ba trạng thái (xem `docs/05`, mục 4). Quy tắc "chưa đủ dữ liệu" nằm trong code, dễ đổi |
| Factor đổi định nghĩa | Kết quả cũ không còn nghĩa | Factor có phiên bản. Lần chạy lưu bản chụp rule và phiên bản factor |
| Bộ SKU | Mã sai hoặc đổi mã làm lệch kết quả | Xem `docs/09` |

## 9. Lưu kết quả

- **Lần xem trước:** lưu tạm, có thời hạn, như cách team Data làm (30 phút). Không lưu từng dòng khách.
- **Phiên bản được duyệt:** lưu đầy đủ, vì cần truy vết. Giữ theo thời hạn đã thỏa thuận.
- **Postgres:** partition bảng kết quả theo thời gian nếu lớn (repo `kanban` đã có cách làm). Dùng JSONB cho bằng chứng của từng lý do. Nạp hàng loạt bằng `COPY`.
- **Xóa mềm** và chặn xóa khi còn được tham chiếu.
- **Tệp xuất:** có thời hạn tồn tại, ghi nhật ký người xuất.

## 10. Bảo mật và truy cập

- Kiểm tra quyền ở server cho mọi truy vấn, theo vai trò và theo miền. Không dựa vào việc ẩn trên giao diện.
- Che các cột nhạy cảm (mã số thuế, thông tin liên hệ) theo quyền.
- Xuất danh sách khách là chỗ rò rỉ lớn nhất. Giới hạn số lần, ghi nhật ký, cân nhắc phê duyệt cho tệp lớn.
- Khi xuất Excel hoặc CSV, thêm dấu nháy cho ô bắt đầu bằng `=`, `+`, `-`, `@`.
- Khi có dữ liệu người tiêu dùng cuối, hỏi pháp chế (xem `docs/06`, nhóm H).

## 11. Hợp đồng dữ liệu với team Data

- Thỏa thuận bằng văn bản: tên bảng, cột, kiểu, ý nghĩa, tần suất làm mới, thời điểm báo khi thay đổi.
- Trước mỗi lần chạy (hoặc khi khởi động), kiểm tra các cột cần có. Thiếu thì dừng và báo rõ.
- Không dựa vào bảng chưa được thỏa thuận.
- Ghi danh sách bảng và cột mà hệ thống dùng, để Data biết khi đổi.

## 12. Quan sát

Mỗi lần chạy ghi lại: `query_id`, người dùng, mã băm của rule, phiên bản factor, `data_as_of`, thời gian chạy, số dòng đã đọc, kết quả (thành công, bị hủy, hết thời gian, lỗi). Có chuỗi này thì khi Data hỏi "ai làm chậm hệ thống" mình trả lời được, và đối chiếu được với nhật ký của họ.

## 13. Kiểm thử

- **Bộ dữ liệu giả** có khách thiếu dữ liệu, đổi mã, mới mở, NULL, ranh giới tháng, SKU ngừng bán.
- **Mỗi factor** có vài ca kiểm thử với đáp án biết trước. Ca nên có cả ba trạng thái.
- **Đối chiếu với Streamlit** cho 2-3 CTKM pilot, mỗi chênh lệch phải giải thích được.
- **Thử tải** với kích thước gần thực tế: nhiều người cùng chạy, danh sách lớn, truy vấn nặng.
- **Thử lỗi:** ClickHouse chậm, ngắt kết nối, trả lỗi, hết bộ nhớ. Backend phải trả lỗi gọn và không treo.

## 14. Thứ tự ưu tiên

| Mức | Kỹ thuật |
|---|---|
| Bắt buộc từ đầu | Chỉ lấy khi cần và đúng cột. Kiểm tra rule ở server, tham số hóa mọi giá trị. Giới hạn của tài khoản đọc. Timeout và không để lỗi lan. Ghi `data_as_of` và `query_id`. Duyệt đúng cái đã xem. Kiểm thử NULL, thời gian. Phân quyền ở server |
| Làm trong tháng 2-3 | Ước lượng trước khi chạy. Lưu đệm. Phân trang theo khóa và xuất dạng luồng. Kiểm tra hợp đồng dữ liệu. Thử tải. Che cột nhạy cảm |
| Sau MVP | Bitmap, view tính sẵn, ước lượng bằng thuật toán xấp xỉ, ngắt tạm phức tạp hơn, tối ưu chi phí |

## 15. Câu hỏi cho team Data về xử lý dữ liệu

1. Tài khoản đọc của team mình có thể đặt giới hạn thời gian, bộ nhớ, số dòng, số truy vấn đồng thời không? Giá trị bao nhiêu?
2. Khóa sắp xếp và partition của ba bảng là gì?
3. Mình có đọc được `system.query_log` hoặc nhờ họ xem giúp để đối chiếu không?
4. Phiên bản ClickHouse nào, có `EXPLAIN ESTIMATE` và các hàm bitmap không?
5. Dữ liệu được làm mới thế nào, làm sao biết một kỳ đã đủ (cột nào, bảng nào)?
6. Khi có thay đổi cột hoặc bảng thì báo cho team mình bằng cách nào và trước bao lâu?
7. Giờ nào hệ thống đông nhất (để tránh chạy truy vấn nặng)?
8. Cột NULL trong ba bảng: cột nào có thể NULL, và quy ước ý nghĩa của NULL là gì?
