# Ghi chú kỹ thuật: bitmap và "phần bù"

Mục đích: hiểu bitmap đủ để nói chuyện với anh Data và quyết định dự án mình có cần dùng không.
Nguồn: tài liệu ClickHouse, đặc tả Roaring bitmap (liên kết ở cuối). Những chỗ ghi **[ý của mình]** là suy luận, chưa kiểm chứng với Data.

## 1. Bitmap là gì

Mỗi khách hàng có một mã số nguyên (ví dụ 1, 2, 3...). Một nhóm khách hàng được lưu thành một dãy bit: bit thứ n bằng 1 nghĩa là khách số n thuộc nhóm. Thay vì lưu danh sách mã chữ, ta lưu một tập số nguyên.

Hai việc làm bitmap hợp với bài toán phân nhóm:
- Giao, hợp, trừ giữa hai nhóm là phép tính trên bit, nhanh.
- Đếm số khách trong nhóm không cần kéo danh sách ra ngoài.

Điều kiện: khách phải có **mã số nguyên ổn định**. Mã khách hiện tại (`customer_code`, dạng chuỗi) phải được đổi sang số. Bên Data làm việc này bằng bảng key mapping (`origin_key` thành `incremental_key`).

## 2. Cách lưu và nén (ba kiểu container)

ClickHouse dùng định dạng Roaring bitmap. Số nguyên được tách thành hai phần: 16 bit cao chọn "ngăn chứa" (container), 16 bit thấp là vị trí trong ngăn. Mỗi ngăn chứa tối đa 65.536 số và tự chọn một trong ba kiểu lưu:

| Kiểu | Khi nào dùng | Cách lưu | Gần với từ của anh Data |
|---|---|---|---|
| Array | Ngăn thưa, tối đa 4096 số | Danh sách số, mỗi số 2 byte | sparse |
| Bitset | Ngăn đặc, trên 4096 số | Đủ 65.536 bit, tức 8 KB | dense |
| Run | Các số liền nhau thành dãy | Lưu đầu dãy và độ dài | compressed (nén theo dãy) |

Ngưỡng 4096 có lý do: 4096 số × 2 byte = 8 KB, đúng bằng kích thước của ngăn bitset. Vượt ngưỡng thì dùng bitset cho gọn. **[ý của mình]** Từ "dense, sparse, compressed" anh Data nói khớp với ba kiểu trên, nhưng bạn nên hỏi lại để chắc anh ấy muốn nói đúng ý này.

Hệ quả cho dự án mình:
- Mã số **liền nhau** thì nén tốt hơn mã số rải rác. Cách gán mã số khi tạo bảng key mapping ảnh hưởng đến dung lượng.
- ClickHouse hỗ trợ số nguyên 8, 16, 32, 64 bit cho bitmap. Bên Data dùng `UInt64`.

## 3. Các phép tính hay dùng trong ClickHouse

| Việc | Hàm | Ghi chú |
|---|---|---|
| Tạo bitmap khi gom nhóm | `groupBitmapState(cột)` | Cho ra chính bitmap. Dùng `groupBitmap` thì chỉ trả về số lượng |
| Tạo bitmap từ mảng | `bitmapBuild([...])` | Dùng khi thử |
| Giao (AND) | `bitmapAnd(a, b)` | Khách thuộc cả hai nhóm |
| Hợp (OR) | `bitmapOr(a, b)` | Thuộc ít nhất một nhóm |
| Trừ (AND NOT) | `bitmapAndnot(a, b)` | Thuộc a nhưng không thuộc b |
| Đếm | `bitmapCardinality(a)`, `bitmapAndCardinality(a, b)`, `bitmapAndnotCardinality(a, b)` | Đếm thẳng, không cần dựng bitmap kết quả |
| Kiểm tra một khách | `bitmapContains(a, id)` | Dùng để trả lời "khách này có trong nhóm không" |
| Ra danh sách | `bitmapToArray(a)` | Chỉ gọi ở bước cuối |

Tên hàm lấy từ tài liệu ClickHouse. Hãy chạy thử trên đúng phiên bản team Data đang dùng, vì mình chỉ biết phiên bản qua tài liệu công khai.

Trong HTML của team Data, điều kiện được ghép như sau: nhóm AND giao nhau, nhóm OR hợp nhau, nhóm NOT bị **trừ**. Streamlit hiện tại cũng viết điều kiện kiểu loại trừ bằng `NOT IN`.

## 4. "Phần bù" và vì sao cần kiểm soát

**Phần bù** của nhóm A là tất cả khách không thuộc A. Muốn có nó phải biết "tất cả" là ai, gọi là tập nền U:

> không thuộc A = U trừ A

Với "chưa PSDS": A là nhóm đã có doanh số. Nếu cứ lấy U trừ A thì cả khách **chưa có đủ dữ liệu** (cửa hàng mới, thiếu doanh số, đổi mã chưa gộp) cũng rơi vào kết quả và bị coi là "chưa mua". Đây là rủi ro nói trong Execution Context.

Cách kiểm soát **[ý của mình, cần Data xác nhận quy tắc]**: thay vì một bitmap, mỗi điều kiện tạo ra ba bitmap không giao nhau và gộp lại thành U:

| Bitmap của điều kiện | Ý nghĩa với "chưa PSDS" |
|---|---|
| Đạt (P) | Đủ dữ liệu và không có doanh số |
| Không đạt (F) | Có doanh số |
| Chưa đủ dữ liệu (N) | Không đủ căn cứ để kết luận |

Cách tính, với `HAS` là nhóm có doanh số và `INSUFF` là nhóm chưa đủ dữ liệu:
- `F = HAS`
- `N = INSUFF`
- `P = U trừ INSUFF trừ HAS` (viết bằng `bitmapAndnot` hai lần)

Ghép nhiều điều kiện:
- **Included** = giao của tất cả các P.
- **Excluded** = hợp của tất cả các F.
- **Cần xác minh** = U trừ Included trừ Excluded.

Included và Excluded không bao giờ trùng nhau vì ba bitmap của mỗi điều kiện không giao nhau.

### Ví dụ nhỏ

10 khách, U = {1..10}. Điều kiện 1 là "chưa PSDS", điều kiện 2 là "không tham gia Kem Shop".

| | Đạt | Không đạt | Chưa đủ dữ liệu |
|---|---|---|---|
| Điều kiện 1 | {1, 4, 6, 7} | {2, 3, 5, 8} | {9, 10} |
| Điều kiện 2 | {1, 2, 3, 5, 6, 7, 8, 10} | {4, 9} | {} |

- Included = {1, 4, 6, 7} giao {1, 2, 3, 5, 6, 7, 8, 10} = **{1, 6, 7}**
- Excluded = {2, 3, 5, 8} hợp {4, 9} = **{2, 3, 4, 5, 8, 9}**
- Cần xác minh = U trừ hai nhóm trên = **{10}**

Khách 9 chưa đủ dữ liệu ở điều kiện 1 nhưng đang tham gia Kem Shop nên bị loại hẳn. Đúng quy tắc: có một điều kiện không đạt thì Excluded.

### Waterfall

Gọi R_k là nhóm còn lại sau điều kiện k: R_0 = U, R_k = R_(k-1) giao P_k. Tại bước k:
- Còn lại = `bitmapCardinality(R_k)`
- Bị loại vì không đạt = `bitmapAndCardinality(R_(k-1), F_k)`
- Chưa chắc = `bitmapAndCardinality(R_(k-1), N_k)`

Với ví dụ: sau bước 1 còn 4 (loại 4, chưa chắc 2), sau bước 2 còn 3 (loại 1). Lưu ý khách 9 được tính là "chưa chắc" ở bước 1 nhưng kết quả cuối là Excluded. Vì vậy số theo từng bước phụ thuộc vào thứ tự điều kiện, còn ba nhóm cuối cùng thì không. Màn hình nên hiện riêng ba con số cuối và ghi chú waterfall là "tại bước này".

## 5. Dự án mình có cần dùng bitmap không

**[ý của mình]**
- Chưa có quyền ghi vào ClickHouse. Nhưng bitmap tính được ngay trong một câu `SELECT` chỉ-đọc bằng `groupBitmapState` và các hàm ở mục 3. Không cần tạo bảng.
- Phép giao, hợp, trừ giữa các nhóm cũng viết được bằng SQL thường (`IN`, `NOT IN`, `INTERSECT`, `EXCEPT`) trên `customer_code`. Chạy bằng bitmap hay SQL thường là chuyện tốc độ, không ảnh hưởng quy tắc ba trạng thái.
- Bitmap cần mã số nguyên. Nếu key mapping đọc được thì dùng. Nếu không, đừng tự băm mã khách thành số vì có thể trùng.
- Lý do từng outlet cần dòng dữ liệu theo từng khách, bitmap chỉ giúp tính số lượng và kiểm tra thuộc nhóm nào. Kết quả của lần chạy đã duyệt vẫn phải lưu thành dòng trong Postgres.

Đề xuất cho 4 tháng: viết bằng SQL thường trước, giữ phép tính nằm sau một lớp riêng. Chỉ chuyển sang bitmap khi đo thấy truy vấn chậm (câu hỏi 6 trong `docs/04`).

## 6. Câu hỏi nên hỏi anh Data về bitmap

1. Mã số nguyên được gán thế nào (tuần tự hay băm)? Mã có đổi khi bảng key mapping được tạo lại không?
2. Khi một cửa hàng đổi mã thì mã số có giữ nguyên không?
3. Phiên bản ClickHouse đang dùng là gì, và có hàm bitmap nào bị tắt không?
4. Họ dùng kiểu nào trong ba kiểu lưu ở mục 2, hay chỉ nói chung về nén?

## 7. Chưa tìm hiểu

Hai từ khóa còn lại anh Data gợi ý: **Kafka** và **lưu trữ theo cột trong ClickHouse**. Danh sách đầy đủ, kèm các từ khóa mình bổ sung và thứ tự ưu tiên, nằm ở `docs/06-research-keywords.md`. Dự án mình chưa cần Kafka trong 4 tháng nếu chỉ xuất file.

## Nguồn

- ClickHouse, các hàm bitmap: https://clickhouse.com/docs/reference/functions/regular-functions/bitmap-functions
- Đặc tả Roaring bitmap, ba kiểu container: https://github.com/RoaringBitmap/RoaringFormatSpec/blob/master/README.md
- Ngưỡng 4096 của array container trong thư viện Roaring (Go): https://github.com/RoaringBitmap/roaring/blob/master/util.go
- Bài giải thích Roaring bitmap trong ClickHouse: https://oneuptime.com/blog/post/2026-03-31-clickhouse-roaring-bitmaps/view
