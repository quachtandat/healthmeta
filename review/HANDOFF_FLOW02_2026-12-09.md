# Bàn giao Flow 02 — 09/12/2026

## Repository và trạng thái
- Repository: `quachtandat/healthmeta`
- Branch: `main`
- HEAD đã xác minh: `ba4e1cf7e76cbf620d99ea598b8b61b11de9754e`
- Lấy code mới: `git pull origin main`
- Flow 02 CHƯA được đánh dấu hoàn tất.

## Nguồn chuẩn đã đối chiếu
- Ảnh QA prototype:
  - `review/HealMata_Prototype_18_Flows_v1_3/qa/s10.png`
  - `review/HealMata_Prototype_18_Flows_v1_3/qa/s11.png`
  - `review/HealMata_Prototype_18_Flows_v1_3/qa/s11-review.png`
  - `review/HealMata_Prototype_18_Flows_v1_3/qa/s28.png`
  - `review/HealMata_Prototype_18_Flows_v1_3/qa/s20.png`
- Luồng/copy: `js/screens-core.js`, `js/runtime.js`, `js/main.js`
- Style chuẩn: `css/app.css`, `css/refinements.css`, `css/round2.css`
- Lưu ý quan trọng: refinements.css và round2.css override style gốc. Text scale mặc định trong round2.js là 1. Không được chỉ dùng app.css gốc.

## Các file đã sửa
- `src/app/(app)/medications.tsx`
  - Khôi phục LanguagePicker trên header; icon trợ giúp mở `/help`; căn lại header theo bố cục prototype.
  - Định dạng ngày MM/DD/YYYY và giờ 12-hour AM/PM cho trường nhập; lưu nội bộ vẫn ISO date / HH:mm.
  - Sửa thứ trong tuần thành nhãn ngắn CN, T2–T7.
  - Nút được phân biệt theo prototype: primary, gradient, secondary, ghost; cập nhật màu/kích thước từ refinements.css.
  - Trang chi tiết: tên thuốc đứng trước trạng thái; hai nút xem lần dùng/lịch sử nằm ngoài card chi tiết như ảnh s28.
  - Bố cục field, summary, text size, badge và modal stop đã được chỉnh theo refinement.
- `src/app/(app)/help.tsx`
  - Trang Trợ giúp theo HM-SCR-20, dùng đúng nội dung 3 mục và note từ prototype; có LanguagePicker và AppProfileStrip.
- `src/components/AppProfileStrip.tsx`
  - Chevron giảm về 16px như prototype.
- Trước phiên này, `src/app/(app)/home.tsx` đã được chỉnh để hiển thị 168 ở thẻ đầu “Theo dõi của bạn” và dựng lịch hôm nay từ lịch đã lưu.

## Các thông số prototype cần giữ
- Refinement palette:
  - brand/button primary: `#087B68`
  - ghost: `#096957`
  - secondary background/text: `#EDF5EF` / `#285E4C`
  - gradient: `#BEE99D → #60D0D3`, text `#254F3C`
  - danger: `#B34232`
  - heading: `#29483E`, muted: `#526D63`
- Refinement typography:
  - card heading 18px; row title 16px; row detail 14px
  - field label 14px; input 16px
  - button 16px, min-height 48px; ghost min-height 40px
  - summary 14px; weekday label 13px
- Shared layout: header 66px, horizontal inset 19px, content top padding 8px, card padding 18px/radius 23px, bottom tab 68px.
- Các nhãn form: “Xem lại lịch”, “Xác nhận lưu lịch”, “Quay lại chỉnh sửa”, “Sửa lịch”, “Dừng lịch trong app”, “Xem lần dùng hôm nay”, “Lịch sử ghi nhận”.

## Việc còn phải làm
1. Người dùng cần pull và chạy app trên thiết bị; hiện chưa có môi trường Expo local nên chưa xác minh screenshot/interaction thực tế.
2. So sánh ảnh app với QA s10/s11/s11-review/s28/s20; nếu lệch thì sửa theo đúng CSS và ảnh prototype, không tự chọn màu/copy.
3. Kiểm tra thực tế LanguagePicker có nằm đúng cạnh icon trợ giúp ở chiều rộng Android đang dùng.
4. Kiểm tra field ngày/giờ. Hiện app hiển thị định dạng giống prototype và chuyển đổi dữ liệu, nhưng chưa dùng native date/time picker như input HTML của prototype.
5. Kiểm tra icon glyph trong Help screen; các icon help/file/shield đang dựng bằng View, chưa phải SVG path gốc.
6. Tiếp tục audit luồng quay lại, xác nhận dừng, lỗi và quyền theo tài liệu Flow 02.

## Ranh giới không được tự quyết
- HM-F02-T01, T02, T03 trong tài liệu Flow 02 là đề xuất chưa duyệt. Không tự thêm chính sách hiệu lực, offline, khôi phục lịch hoặc nhắc thuốc.
- Frontend only: không thay API/backend/database.
- Không dựng iPhone frame hoặc home indicator giả; giữ bottom navigation và vùng an toàn hệ điều hành.
- Không đánh dấu Flow 02 hoàn tất khi chưa kiểm thử trên thiết bị và đối chiếu đủ các nhánh.
