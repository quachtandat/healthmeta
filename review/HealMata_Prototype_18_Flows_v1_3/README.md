# HealMata — Prototype 18 flow · v1.0

Mở START_HERE.html để xem hướng dẫn, hoặc mở index.html để test ngay. Giữ nguyên cấu trúc folder khi sao chép cho team. Dùng Edge/Chrome trên máy tính; không cần cài Node, Python hoặc chạy server. Giữ nguyên các folder assets, css, js.

## Cách test

1. Chọn một trong 18 flow ở bên trái. “Đặt lại flow” nạp lại bộ fixture ban đầu và xóa trạng thái test trước đó của bản mẫu; “Đặt lại toàn bộ” đưa về Flow 01.
2. Bấm và nhập liệu trong điện thoại để test hành trình thật. Nội dung dài cuộn trong màn hình; thanh tab và home indicator ở dưới.
3. App nằm bên trái, sơ đồ flow nằm bên phải và hiển thị đồng thời. Bấm ô trên sơ đồ để mở màn/popup trong app; thao tác trong app làm sáng ô hiện tại, tự theo flow khi chuyển hành trình. Sơ đồ cuộn riêng và tự đưa vị trí hiện tại vào vùng nhìn. Đây là lối tắt review, không tự hoàn tất bước nghiệp vụ trước đó.
4. Vai người dùng, người thân, bác sĩ, Support, Privacy và ba vai Finance được đổi ở thanh ngoài. Các bước có đổi người trong sơ đồ bên phải cũng đổi đúng vai. Không có chọn vai quản trị trong luồng app của người dùng.
5. Dùng “Tình huống” để thử mất mạng, gửi xong mất phản hồi, dữ liệu đã thay đổi và quyền bị thu hồi. Nhánh mất quyền có ý nghĩa với dữ liệu được chia sẻ; chủ dữ liệu vẫn xem dữ liệu của mình.

## Bộ dữ liệu mẫu

- Chủ hồ sơ: Ngọc Mai. Người thân: Minh. Người nhận bàn giao mới: Lan.
- Email đăng nhập: mai@example.com hoặc minh@example.com; mật khẩu mẫu bất kỳ từ 6 ký tự. Mã xác minh/khôi phục: 123456.
- Dữ liệu test lấy mốc 27–28/10/2026, múi giờ Việt Nam UTC+7. Trạng thái lưu trong localStorage của trình duyệt; folder không mang theo tiến độ test từ máy người gửi.
- Flow 05: tạo lời mời → Minh nhận → Mai xác nhận. Flow 11: Minh nhận việc → gửi bàn giao → Lan nhận → Lan hoàn tất.
- Flow 16: chia sẻ packet → phiên gọi mô phỏng → bác sĩ xác nhận dịch vụ riêng → review/công bố tài liệu → Mai xem tài liệu.
- Flow 18: khớp nguồn → xác minh đích nhận → đề nghị → đổi vai phê duyệt → đổi vai thực hiện chi → tra kết quả. Flow này nạp sẵn khoản đủ điều kiện để test; đi từ Flow 16 cần Finance review eligibility riêng.
- Family Plus 59.000 đ, tư vấn 240.000 đ, phí mẫu 40.000 đ, net 200.000 đ, giữ chỗ 5 phút và cutoff đổi/hủy 2 giờ đều là fixture để review, chưa phải chính sách sản phẩm đã duyệt.

## Phạm vi bàn giao

Đủ 18 hành trình chính, gồm màn người dùng, người thân, bác sĩ và vận hành. Có form nhập, xem lại, xác nhận, kết quả, lịch sử, dữ liệu nguồn và các nhánh thử nghiệm. Các biến thể dùng chung mã HM-SCR được tính là màn/trạng thái, không phải từng layout độc lập.

Các màn là HTML/CSS/JavaScript tương tác, không dùng ảnh chụp nguyên màn làm nút bấm. Logo, mascot, nền mint và ảnh bác sĩ được lấy từ PSD của bạn; font Lato đóng gói cục bộ. Bố cục card trắng, gradient xanh và khoảng thoáng kế thừa Screen, nội dung ưu tiên bộ flow mới. Phạm vi AI hỏi đáp và báo cáo được bổ sung theo yêu cầu ngày 11/11/2026. Báo cáo dùng dữ liệu giả, điểm theo dõi minh họa và các nhóm nội dung từ thiết kế Premium Report.

Khung chuẩn: iPhone 16, 393 × 852 CSS px (tương đương canvas 1179 × 2556 px ở @3x), có vùng status/Dynamic Island, tab và home indicator. Ảnh gốc 1500 × 3248 là nguồn art, không dùng làm kích thước viewport.

Đây là prototype phục vụ review UI/flow. Auth xã hội, quyền iOS, thanh toán, job, đồng bộ, gọi video, xử lý riêng tư và chi trả được mô phỏng trong trình duyệt. Không có backend, kết nối đối tác, thu âm/camera thật hoặc giao dịch tiền thật. Tệp xuất JSON, báo cáo HTML và tài liệu HTML được tải thật bằng trình duyệt. File minh chứng chỉ ghi nhận tên file trong fixture.

Các quyết định còn mở trong DOCX như provider eligibility, authorization, retention, giá/thuế, cutoff, hợp đồng thanh toán và kênh phiên vẫn cần được team chốt trước triển khai. Kết quả QA ở đây xác nhận bản HTML và mock state, không phải bằng chứng app iOS/backend đã đạt điều kiện vận hành.

## Cấu trúc

- index.html: prototype với hai phần app bên trái / flow bên phải, đồng bộ hai chiều.
- START_HERE.html: hướng dẫn và lối vào 18 flow.
- FLOW_COVERAGE.md và qa/coverage.json: đối chiếu 18 flow với route, vai, popup.
- assets/: tài nguyên gốc đã tách và font cục bộ.
- js/: catalog/fixture, runtime thao tác, các nhóm màn, kiểm quyền và điều hướng.
- qa/screen-gallery.html: ảnh kiểm tra viewport; mở prototype để cuộn và tương tác.
- qa/QA_REPORT.md, results.json, ui-results.json: phương pháp và kết quả kiểm tra.
- qa/sources/: trích nội dung chữ từ 18 DOCX để đối chiếu; bản Word gốc vẫn là tài liệu nguồn về layout và quyết định.

Nguồn kích thước: https://developer.apple.com/design/human-interface-guidelines/layout

## Hai ngôn ngữ Việt / Anh

Nút quả địa cầu VI / EN nằm bên trong app, ở góc phải phía trên màn hình iPhone, xuất hiện trên mọi màn và khi mở popup. Bấm nút để chọn Tiếng Việt / English; màn hiện tại và sơ đồ đổi theo. Lựa chọn được giữ khi chuyển màn, reset flow và mở lại; nội dung đang nhập được giữ nguyên. Workbook `localization/HealMata_Translations_VI_EN.xlsx` có 1817 key và đúng ba cột Key / Vietnamese / English, khớp với JSON và bundle đang chạy. Xem `localization/README.md` để dùng key và cập nhật nội dung từ Excel.

## Cập nhật sửa lỗi 28/10/2026

Đã xử lý các mục F01–F20 từ vòng review mô phỏng, đồng thời nối biểu đồ theo ngày fixture và làm cho trạng thái xóa khớp dữ liệu mẫu. Xem [nhật ký thay đổi](FIX_LOG_2026-10-28.md) hoặc [ảnh và kết quả kiểm lại](qa/persona-fixes/index.html).

Bản nháp không chứa mật khẩu được giữ theo tài khoản/hồ sơ. Giờ và ngày trong các bài test dùng mốc giả lập 28/10/2026. Các dịch vụ bên ngoài tiếp tục được mô phỏng. Refresh trang để nạp bản code mới; có thể Đặt lại flow khi cần thử từ fixture ban đầu. Không tạo ZIP.

## Cải thiện vòng 2 · 28/10/2026

Đã xử lý R2-01–R2-14: kiểm số đo khi sửa, gom đủ lịch thuốc khi xuất/báo cáo, bàn giao hai chiều, phân công lại theo quyền, giữ draft bàn giao, receipt của từng lượt ghi, lỗi khôi phục tại trường, biểu đồ theo giờ, câu chữ nhắc/gọi, cỡ chữ, đổi hồ sơ và tiếp tục đồng bộ. Xem [nhật ký vòng 2](ROUND2_FIX_LOG_2026-10-28.md) và [ảnh/kết quả kiểm](qa/round2-fixes/index.html).

Trong app: bấm tên hồ sơ để đổi; Cá nhân → Cỡ chữ trong ứng dụng để chọn tới 200%. Lựa chọn ngôn ngữ/cỡ chữ lưu riêng và giữ khi reset flow. Khung app vẫn 393×852 CSS px; nội dung dài cuộn trong màn hoặc popup. Không tạo ZIP.

## AI hỏi đáp và báo cáo · 11/11/2026

- Flow 04 có 6 câu hỏi cơ bản với nút chọn đáp án, bỏ qua, quay lại và xem lại trước khi lưu. Chọn biểu hiện thì có thêm câu hỏi mức khó chịu. Bản nháp giữ theo tài khoản và hồ sơ.
- Flow 12 có dữ liệu hỏi đáp mẫu trải 180 ngày, mốc 28/10/2026, gồm ngày trống. Chọn 3, 7, 30, 60, 90 ngày rồi bấm Xem trước báo cáo mẫu để xem đầy đủ các phần. Tạo báo cáo AI → Kiểm tra tiến độ → mở bản báo cáo để thử snapshot và tải tệp.
- Các phần gồm tổng quan, điểm theo dõi mẫu, biểu đồ giấc ngủ/cảm nhận, biểu hiện, tín hiệu, yếu tố cùng xuất hiện, kế hoạch, bác sĩ, hướng theo dõi và bảng nguồn. Điểm số dùng công thức demo ghi trong báo cáo.
- Lưu lượt mới ở Flow 04 rồi tạo bản báo cáo mới để thấy dữ liệu cập nhật. Báo cáo đã lưu giữ nguyên nguồn và nội dung.
- Câu hỏi và phần diễn giải AI chạy bằng mô phỏng cục bộ. Backend handoff cùng cấp bổ sung model/API để tích hợp dịch vụ AI.
- Nội dung Việt–Anh có 1817 key, gồm 138 key mới. Khung iPhone 393 × 852 CSS px và sơ đồ hai chiều tiếp tục dùng chung.
- 16 nhóm kiểm tra logic dùng runtime và action/form/operation thật trong DOM stub, có điều hướng đủ 18 flow ở hai ngôn ngữ. Kết quả tại qa/ai-health/results.json. Bố cục trình duyệt chưa được kiểm lại trong lần cập nhật này.
