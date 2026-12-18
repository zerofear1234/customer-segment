# Thiết kế module nhập danh sách SKU (Bộ sản phẩm)

Bản nháp thiết kế. Chỗ nào chưa biết ghi **[CẦN XÁC NHẬN]**, chỗ nào là giả định của mình ghi **[GIẢ ĐỊNH]**. Các con số giới hạn là giá trị khởi đầu, chưa đo.

## 1. Vì sao cần module này

- Bảng factor ghi rõ: SKU "cho nhập file excel hoặc copy cách dấu phẩy, copy từng dòng". Bảng chức năng của tracker có "tải file SKU".
- Nhiều rule dùng một nhóm SKU làm đầu vào: "chưa mua SKU mục tiêu trong N tháng", "doanh số theo bộ SKU", ví dụ Kem Delight 12 SKU.
- Execution Context nhắc Product Set (bộ sản phẩm) có phiên bản, gồm SKU thường, khuyến mãi, ra mắt lại và mới. Chọn sai SKU thì kết quả "chưa PSDS" sai, nên đây là điểm rủi ro cao dù trông đơn giản.

## 2. Ý tưởng chính

Người dùng không dán SKU thẳng vào rule. Họ tạo một **Bộ sản phẩm** (Product Set): có tên, người tạo, nhiều phiên bản. Rule tham chiếu đến một **phiên bản cụ thể**. Nhờ vậy:
- Dùng lại cho nhiều rule và nhiều CTKM, nhân bản được.
- Phiên bản đã dùng không đổi, nên chạy lại cho cùng kết quả (cần cho audit).
- Biết rule nào dùng bộ nào, và so sánh được hai phiên bản của một bộ (thêm, bỏ SKU).

## 3. Luồng người dùng

1. **Nhập.** Ba cách: dán văn bản, tải file (xlsx hoặc csv), chọn theo ngành, nhóm, nhãn. MVP làm hai cách đầu. Cách thứ ba để sau.
2. **Kiểm tra.** Hệ thống phân tích danh sách, chưa lưu gì. Hiện tóm tắt theo loại (mục 5) và bảng chi tiết có lọc. Người dùng sửa, bỏ, hoặc chấp nhận gợi ý.
3. **Lưu.** Đặt tên, mô tả, ghi chú, thời gian áp dụng nếu có. Tạo phiên bản 1.
4. **Dùng.** Chọn bộ này trong trình tạo rule. Chỉnh sửa tạo phiên bản mới. Rule cũ không tự đổi sang phiên bản mới, người dùng phải chọn cập nhật.

## 4. Đọc và chuẩn hóa dữ liệu nhập

| Bước | Quy tắc |
|---|---|
| Tách | Tách theo dòng mới, dấu phẩy, chấm phẩy, tab. Khoảng trắng chỉ coi là dấu tách nếu mã SKU không chứa khoảng trắng **[CẦN XÁC NHẬN]** |
| Làm sạch | Cắt khoảng trắng đầu cuối, bỏ ký tự vô hình (BOM, khoảng trắng không ngắt, ký tự rộng bằng 0), bỏ dấu nháy, chuẩn hóa chữ toàn rộng về thường (NFKC) |
| Chuẩn hóa | Viết hoa nếu mã không phân biệt hoa thường **[CẦN XÁC NHẬN]**. Bỏ dòng trống |
| Trùng | Gộp các mã trùng, báo số lượng bị gộp |
| Dòng có cả mã và tên | Lấy phần đầu khớp mẫu mã, cảnh báo phần còn lại bị bỏ. Chỉ làm được nếu biết mẫu mã SKU **[CẦN XÁC NHẬN]** |

Với file Excel và CSV:
- Đọc mọi ô dưới dạng **văn bản**. Excel hay làm mất số 0 đầu mã, đổi mã dài thành dạng khoa học (ví dụ 1.23E+11) hoặc thêm ".0". Nếu phát hiện các dấu hiệu này thì cảnh báo cụ thể.
- Nhận diện dòng tiêu đề (cột tên "SKU", "Mã SKU"...). Nhiều cột hoặc nhiều sheet thì cho người dùng chọn cột và sheet. Không đoán.
- CSV chấp nhận UTF-8 có hoặc không có BOM. Các mã hóa khác thì báo lỗi rõ ràng.

## 5. Phân loại sau khi kiểm tra

Mỗi mã nhập được xếp vào một loại, dựa trên bảng danh mục sản phẩm:

| Loại | Ý nghĩa | Xử lý |
|---|---|---|
| Hợp lệ | Có trong danh mục, đang bán | Giữ |
| Ngừng bán | Có trong danh mục nhưng hết hiệu lực | Cảnh báo, người dùng chọn giữ hay bỏ (ví dụ vẫn cần để xét CTKM kỳ cũ) |
| Đổi mã | Có bảng ánh xạ mã cũ sang mã mới | Gợi ý thay bằng mã mới, ghi lại mã gốc |
| Không tìm thấy | Không có trong danh mục | Báo lỗi, gợi ý tối đa vài mã gần giống |
| Sai định dạng | Không khớp mẫu mã | Báo lỗi |
| Trùng | Đã gặp ở dòng trước | Gộp, chỉ báo |

Quy tắc lưu:
- Không cho lưu nếu không có SKU hợp lệ nào.
- Còn mã lỗi thì người dùng phải bỏ chúng một cách rõ ràng, hoặc xác nhận "bỏ qua". Lựa chọn này được ghi lại.
- Cảnh báo khi một bộ trộn nhiều ngành hàng khác nhau, hoặc khi tỷ lệ mã lỗi vượt ngưỡng (mặc định 20%, **[GIẢ ĐỊNH]**).

Có thêm một kiểm tra tùy chọn, **chỉ chạy khi người dùng bấm**: "Kiểm tra có doanh số trong kỳ". Nếu không SKU nào có doanh số thì rất có thể mã sai. Kiểm tra này truy vấn ClickHouse nên không chạy tự động.

## 6. Mô hình dữ liệu (Postgres)

| Bảng | Cột chính |
|---|---|
| `product_set` | `id`, `name`, `description`, `owner_team`, `visibility` (cá nhân, team, toàn tổ chức), `status`, `current_version_id`, `created_by`, `created_at`, `modified_at` |
| `product_set_version` | `id`, `product_set_id`, `version_no`, `source_type` (PASTE, UPLOAD, HIERARCHY), `item_count`, `input_hash`, `note`, `effective_from`, `effective_to`, `created_by`, `created_at` |
| `product_set_item` | `version_id`, `sku_code`, `sku_name_snapshot`, `status_at_save`, `resolved_from_code` (mã gốc nếu có đổi mã) |
| `product_set_import` | `id`, `created_by`, `source_type`, `raw_ref` (văn bản gốc hoặc mã băm file), `counts_json`, `issues_json`, `created_at`, thời hạn lưu |

Nguyên tắc:
- Phiên bản không sửa sau khi tạo. Chỉnh sửa là tạo phiên bản mới.
- Xóa mềm. Không xóa bộ đang được rule hoặc lần chạy tham chiếu.
- Số lượng SKU mỗi phiên bản nhỏ (hàng chục đến hàng nghìn) nên Postgres đủ dùng.
- `modified_at` làm khóa lạc quan khi nhiều người sửa cùng lúc, giống cách team Data đã làm.

## 7. Cách dùng bộ sản phẩm trong truy vấn

- Backend lấy danh sách SKU từ Postgres rồi gửi sang ClickHouse **dưới dạng tham số** (mảng hoặc bảng tạm), không ghép chuỗi vào câu SQL.
- Đặt giới hạn số SKU mỗi bộ. Giá trị khởi đầu 1.000, **[GIẢ ĐỊNH]**, cần đo với dữ liệu thật và hỏi team Data về giới hạn của tài khoản đọc.
- Lưu `product_set_version_id` vào bản chụp của lần chạy. Nhờ đó lần chạy tái lập được.

## 8. Cơ chế xử lý và bảo vệ

| Mối nguy | Cơ chế |
|---|---|
| Dán văn bản quá lớn | Giới hạn số ký tự và số dòng (khởi đầu 100.000 ký tự, **[GIẢ ĐỊNH]**). Từ chối sớm với thông báo rõ |
| File độc hại hoặc quá lớn | Chỉ nhận .xlsx và .csv. Từ chối .xlsm, file có mật khẩu. Kiểm tra loại file ở server. Đặt giới hạn dung lượng và số dòng. Đọc dạng luồng thay vì nạp cả file vào bộ nhớ. Cấu hình bộ đọc XML tắt các tính năng nguy hiểm |
| Công thức Excel trong file xuất | Khi xuất báo cáo lỗi, ô bắt đầu bằng `=`, `+`, `-`, `@` phải được thêm dấu nháy đầu để không chạy thành công thức |
| Chèn mã vào giao diện hoặc SQL | Hiển thị nội dung đã thoát ký tự. Mọi giá trị đi vào SQL qua tham số |
| Kiểm tra từng SKU gây truy vấn nhiều lần | Đọc danh mục sản phẩm một lần, lưu đệm trong bộ nhớ có thời hạn, kiểm tra theo lô. Không truy vấn ClickHouse cho từng SKU |
| Gửi hai lần, hai người cùng sửa | Mã băm của dữ liệu nhập để nhận biết bản trùng. Khóa lạc quan bằng `modified_at` |
| Người dùng sửa bộ đang được dùng | Phiên bản bất biến. Rule giữ nguyên phiên bản cũ. Hiện danh sách rule và lần chạy đang dùng bộ này |
| SKU ngừng bán sau khi rule đã tạo | Khi chạy, cảnh báo nếu bộ có SKU ngừng bán |
| Quyền | Chỉ chủ sở hữu hoặc người có quyền trong team được sửa. Bộ ở mức "chuẩn" do người được phân quyền duyệt. Kiểm tra quyền ở server |
| Truy vết | Ghi ai tạo, nhập từ đâu, mã băm, thời điểm. Xem được sự khác nhau giữa hai phiên bản |
| Phát hiện lỗi sớm | Ghi số lần nhập, tỷ lệ lỗi, thời gian xử lý để theo dõi |

## 9. Trường hợp đặc biệt cần có test

- Số 0 đầu mã bị mất khi mở bằng Excel.
- Mã dạng khoa học hoặc có đuôi ".0".
- Nhiều sheet, nhiều cột, ô gộp, dòng ẩn.
- Dòng tiêu đề lẫn trong dữ liệu.
- Dòng có cả mã và tên sản phẩm.
- Ký tự toàn rộng, ký tự vô hình, chữ hoa chữ thường lẫn lộn.
- Trùng mã, cả khi khác hoa thường.
- Danh sách rỗng, một mã, đúng bằng giới hạn, vượt giới hạn.
- SKU ngừng bán, SKU đổi mã, SKU không có trong danh mục.
- File lớn, file hỏng, file có mật khẩu, file đổi đuôi.

## 10. Phác thảo API (GraphQL)

Tên và dạng cuối cùng chốt sau khi có API contract chung.

- `parseProductSetInput(source: PASTE | UPLOAD, text | file)`: phân tích, **không lưu**, trả về `importId`, các số đếm theo loại và danh sách mã có loại.
- `saveProductSet(importId, name, description, visibility, decisions)`: tạo bộ và phiên bản 1. `decisions` ghi quyết định của người dùng với từng mã (bỏ, giữ, thay bằng mã mới).
- `createProductSetVersion(productSetId, importId, note)`: tạo phiên bản mới.
- Truy vấn: `productSets`, `productSet(id)`, `productSetVersionItems(versionId)` (phân trang), `compareProductSetVersions(a, b)`, `productSetUsage(id)`.

Frontend tách chuỗi để phản hồi nhanh. Backend là nơi quyết định cuối cùng vì phải đối chiếu danh mục và kiểm soát an toàn.

## 11. Câu hỏi cần Data và HTTM xác nhận

1. Bảng danh mục sản phẩm nằm ở đâu (cột mã SKU, tên, ngành, nhóm, nhãn, trạng thái, ngày hiệu lực)? Streamlit đã có các trường Ngành, Nhóm, Nhãn, SKU nên có thể đã tồn tại.
2. Mã SKU có định dạng gì (độ dài, chữ hay số, có phân biệt hoa thường)? Mã trong bảng danh mục và mã trong bảng doanh số có là một không?
3. Có bảng ánh xạ SKU đổi mã (ra mắt lại, quy cách mới) không? Quan hệ giữa SKU thường và SKU khuyến mãi là gì?
4. Hiện nay ai duy trì Bộ sản phẩm cho CTKM, và lưu ở đâu (file Excel, Streamlit, PMC)?
5. Một CTKM thực tế thường có bao nhiêu SKU, nhiều nhất là bao nhiêu? (để đặt giới hạn).
6. Có quy định nào về việc ai được tạo hoặc duyệt bộ sản phẩm "chuẩn"?
7. Tiêu chí HTTM dùng để coi một SKU đang thuộc bộ hay không có liên quan đến kỳ (ví dụ SKU chỉ tính trong một tháng cụ thể)?

## 12. Phạm vi gợi ý cho MVP

- **Làm:** dán văn bản, tải xlsx và csv, bước kiểm tra với các loại ở mục 5, lưu thành bộ có phiên bản, dùng trong rule, nhân bản, xuất báo cáo lỗi.
- **Để sau:** chọn theo ngành, nhóm, nhãn; bộ chuẩn có duyệt; kiểm tra có doanh số trong kỳ; so sánh trực quan hai phiên bản; gợi ý mã gần giống.
