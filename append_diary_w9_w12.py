from copy import deepcopy
from docx import Document
from docx.oxml import OxmlElement

PATH = r"D:\TTTN\GVHD\TUAN 6\BM01b So nhat ky TTTN.docx"

# Each item is a date and four concise journal entries. The scope follows the
# weekly work described by the student without adding implementation claims.
data = [
    (9, "Hai", "09/11/2026", [
        ("Tiếp tục xây dựng các màn hình trong prototype HealMata.", "Hoàn thiện thêm một phần giao diện theo thiết kế.", "Theo dõi tiến độ theo từng màn hình."),
        ("Rà soát bố cục và các thành phần trên màn hình.", "Ghi nhận các điểm cần chỉnh sửa.", "Kiểm tra tổng thể giúp giữ giao diện nhất quán."),
        ("Cập nhật các phần giao diện theo nội dung đã rà soát.", "Cải thiện phần hiển thị của prototype.", "Kiểm tra lại sau mỗi lần điều chỉnh."),
        ("Tổng hợp tiến độ các màn hình đang thực hiện.", "Xác định phần việc tiếp tục trong ngày sau.", "Chia nhỏ đầu việc giúp theo sát tiến độ."),
    ]),
    (9, "Ba", "10/11/2026", [
        ("Tiếp tục hoàn thiện các màn hình thuộc prototype.", "Cập nhật thêm các phần giao diện theo thiết kế.", "Bám theo luồng sử dụng khi hoàn thiện màn hình."),
        ("Điều chỉnh các thành phần và nội dung hiển thị.", "Giao diện được cập nhật theo yêu cầu.", "Giữ cách trình bày đồng nhất giữa các màn hình."),
        ("Kiểm tra các thao tác cơ bản trên prototype.", "Ghi nhận điểm cần tiếp tục hoàn thiện.", "Thử trực tiếp giúp nhận ra vấn đề dễ bỏ sót."),
        ("Rà soát lại các thay đổi trong ngày.", "Hoàn tất các phần việc theo kế hoạch.", "Ghi chú phần còn lại để tiếp tục thuận lợi."),
    ]),
    (9, "Tư", "11/11/2026", [
        ("Phát triển tiếp các màn hình trong prototype HealMata.", "Hoàn thiện thêm các màn hình theo phạm vi được giao.", "Ưu tiên các màn hình theo luồng chính."),
        ("Cập nhật các thành phần giao diện liên quan.", "Các thành phần được điều chỉnh nhất quán hơn.", "Tái sử dụng cách trình bày phù hợp giữa các màn hình."),
        ("Kiểm tra hiển thị trên các trạng thái màn hình.", "Phát hiện và ghi nhận nội dung cần chỉnh sửa.", "Kiểm tra nhiều trạng thái giúp giao diện đầy đủ hơn."),
        ("Chỉnh sửa các điểm đã ghi nhận.", "Cải thiện prototype sau khi kiểm tra.", "Đối chiếu lại với yêu cầu sau khi chỉnh sửa."),
    ]),
    (9, "Năm", "12/11/2026", [
        ("Tiếp tục triển khai các màn hình còn lại trong prototype.", "Cập nhật tiến độ các màn hình đang thực hiện.", "Theo dõi phần hoàn thành và phần còn lại rõ ràng."),
        ("Rà soát nội dung và bố cục các màn hình.", "Ghi nhận các điều chỉnh cần thiết.", "Kiểm tra theo cùng tiêu chí để giữ tính nhất quán."),
        ("Hoàn thiện một số phần giao diện theo kết quả rà soát.", "Các điểm cần điều chỉnh được cập nhật.", "Sửa từng phần giúp dễ kiểm tra lại."),
        ("Tổng hợp tiến độ prototype trong ngày.", "Xác định các nội dung cần tiếp tục.", "Cập nhật kế hoạch giúp chủ động công việc."),
    ]),
    (9, "Sáu", "13/11/2026", [
        ("Hoàn thiện các phần giao diện theo kế hoạch tuần.", "Hoàn tất thêm các màn hình trong prototype.", "Đối chiếu tiến độ với phạm vi công việc tuần."),
        ("Kiểm tra luồng chuyển giữa các màn hình.", "Ghi nhận các điểm cần hoàn thiện trong luồng.", "Đánh giá trải nghiệm theo trình tự sử dụng."),
        ("Sửa các lỗi hiển thị phát hiện khi kiểm tra.", "Cải thiện giao diện và luồng prototype.", "Kiểm tra lại sau khi sửa để xác nhận kết quả."),
        ("Tổng kết công việc tuần 9.", "Cập nhật phần đã làm và kế hoạch tuần tiếp theo.", "Tổng kết giúp chuyển sang công việc tích hợp rõ ràng."),
    ]),
    (10, "Hai", "16/11/2026", [
        ("Trao đổi với team BE về các API cần tích hợp cho prototype.", "Ghi nhận các nội dung cần phối hợp giữa FE và BE.", "Thống nhất yêu cầu trước khi kết nối dữ liệu."),
        ("Rà soát các màn hình và dữ liệu cần sử dụng.", "Xác định các phần giao diện liên quan đến API.", "Đối chiếu giao diện với dữ liệu dự kiến nhận được."),
        ("Bắt đầu tích hợp API với team BE theo phạm vi thống nhất.", "Thực hiện các bước kết nối ban đầu.", "Phối hợp thường xuyên giúp xử lý khác biệt kịp thời."),
        ("Ghi nhận tiến độ và nội dung cần xác nhận thêm.", "Có danh sách phần việc tiếp tục trong ngày sau.", "Ghi rõ vấn đề giúp trao đổi hiệu quả."),
    ]),
    (10, "Ba", "17/11/2026", [
        ("Tiếp tục phối hợp team BE để tích hợp API.", "Cập nhật phần kết nối theo thông tin trao đổi.", "Kiểm tra dữ liệu theo đúng nội dung đã thống nhất."),
        ("Đối chiếu dữ liệu API với nội dung trên màn hình.", "Ghi nhận các phần cần điều chỉnh ở giao diện.", "Xác nhận cấu trúc dữ liệu trước khi hiển thị."),
        ("Cập nhật cách hiển thị dữ liệu trên prototype.", "Các màn hình liên quan được điều chỉnh phù hợp.", "Kiểm tra trường hợp dữ liệu chưa đầy đủ."),
        ("Trao đổi các điểm còn vướng với team BE.", "Làm rõ nội dung cần tiếp tục xử lý.", "Chia sẻ thông tin sớm giúp tránh hiểu sai yêu cầu."),
    ]),
    (10, "Tư", "18/11/2026", [
        ("Kiểm tra luồng gọi API trong các màn hình liên quan.", "Rà soát kết quả kết nối ở mức sử dụng prototype.", "Kiểm tra theo từng bước thao tác của người dùng."),
        ("Phối hợp team BE xử lý các điểm chưa khớp dữ liệu.", "Ghi nhận và cập nhật các nội dung đã thống nhất.", "Trao đổi bằng tình huống cụ thể giúp dễ đối chiếu."),
        ("Điều chỉnh giao diện theo dữ liệu nhận được.", "Cập nhật các trạng thái hiển thị liên quan.", "Xem xét cả trường hợp có và chưa có dữ liệu."),
        ("Tổng hợp kết quả tích hợp trong ngày.", "Xác định các phần cần kiểm tra tiếp.", "Theo dõi từng phần giúp đánh giá tiến độ rõ hơn."),
    ]),
    (10, "Năm", "19/11/2026", [
        ("Tiếp tục tích hợp các API với team BE.", "Hoàn thiện thêm các phần kết nối theo kế hoạch.", "Ưu tiên luồng chính trước khi rà soát chi tiết."),
        ("Kiểm tra dữ liệu hiển thị trên các màn hình prototype.", "Ghi nhận kết quả và các điểm cần cập nhật.", "Đối chiếu phản hồi API với nội dung giao diện."),
        ("Cập nhật xử lý giao diện theo kết quả kiểm tra.", "Cải thiện trải nghiệm ở các màn hình liên quan.", "Kiểm tra lại luồng sau khi cập nhật."),
        ("Trao đổi tiến độ và các nội dung còn lại với team BE.", "Thống nhất các bước tiếp theo.", "Cập nhật tiến độ thường xuyên giúp phối hợp nhịp nhàng."),
    ]),
    (10, "Sáu", "20/11/2026", [
        ("Rà soát các luồng API đã phối hợp tích hợp.", "Tổng hợp phần đã kết nối và phần cần tiếp tục.", "Đánh giá theo từng luồng sử dụng thực tế."),
        ("Kiểm tra các trạng thái dữ liệu trên prototype.", "Ghi nhận các trường hợp cần điều chỉnh.", "Kiểm tra dữ liệu khác nhau giúp giao diện ổn định hơn."),
        ("Cập nhật các điểm còn thiếu sau khi trao đổi với BE.", "Hoàn thiện thêm các phần tích hợp trong phạm vi tuần.", "Xác nhận lại yêu cầu trước khi thay đổi."),
        ("Tổng kết công việc tích hợp API tuần 10.", "Cập nhật tiến độ và nội dung cần theo dõi.", "Ghi nhận rõ kết quả giúp tiếp tục công việc thuận lợi."),
    ]),
    (11, "Hai", "23/11/2026", [
        ("Tiếp tục hoàn thiện các màn hình trong prototype HealMata.", "Cập nhật các phần giao diện theo kế hoạch.", "Phân bổ thời gian theo mức độ hoàn thiện từng màn hình."),
        ("Rà soát các màn hình sau giai đoạn tích hợp API.", "Ghi nhận các điểm giao diện cần điều chỉnh.", "Kiểm tra dữ liệu cùng bố cục hiển thị."),
        ("Cập nhật nội dung và trạng thái hiển thị trên màn hình.", "Cải thiện tính đầy đủ của prototype.", "Đảm bảo trạng thái giao diện dễ hiểu."),
        ("Tổng hợp các đầu việc cần tiếp tục trong tuần.", "Xác định thứ tự hoàn thiện các màn hình.", "Lập thứ tự ưu tiên giúp duy trì tiến độ."),
    ]),
    (11, "Ba", "24/11/2026", [
        ("Phát triển tiếp các màn hình còn cần hoàn thiện.", "Hoàn tất thêm một phần giao diện prototype.", "Bám sát thiết kế và nội dung đã thống nhất."),
        ("Điều chỉnh bố cục và thành phần giao diện.", "Cập nhật các điểm cần cải thiện.", "Rà soát tính nhất quán giữa các màn hình."),
        ("Kiểm tra thao tác và điều hướng trong prototype.", "Ghi nhận các vấn đề phát hiện khi sử dụng.", "Thử theo luồng giúp đánh giá trải nghiệm tổng thể."),
        ("Chỉnh sửa một số điểm sau khi kiểm tra.", "Prototype được cập nhật theo kết quả rà soát.", "Kiểm tra lại để tránh phát sinh lỗi mới."),
    ]),
    (11, "Tư", "25/11/2026", [
        ("Tiếp tục xây dựng các màn hình trong prototype.", "Cập nhật tiến độ các phần giao diện được giao.", "Theo dõi từng màn hình để không bỏ sót nội dung."),
        ("Hoàn thiện các thành phần hiển thị liên quan.", "Các thành phần được cập nhật đồng bộ hơn.", "Dùng chung cách trình bày giúp giao diện nhất quán."),
        ("Rà soát nội dung và trạng thái của các màn hình.", "Ghi nhận phần cần điều chỉnh thêm.", "Đối chiếu yêu cầu giúp kiểm tra đầy đủ hơn."),
        ("Cập nhật các điểm đã rà soát.", "Hoàn thiện thêm prototype trong ngày.", "Chia nhỏ thay đổi giúp dễ xác nhận."),
    ]),
    (11, "Năm", "26/11/2026", [
        ("Hoàn thiện tiếp các màn hình thuộc prototype.", "Cập nhật thêm các màn hình theo kế hoạch.", "Tập trung hoàn thành luồng sử dụng chính."),
        ("Kiểm tra hiển thị trên các kích thước và trạng thái phù hợp.", "Phát hiện các điểm cần chỉnh sửa.", "Quan sát nhiều trạng thái giúp giao diện đầy đủ."),
        ("Điều chỉnh các lỗi hiển thị được ghi nhận.", "Cải thiện bố cục các màn hình.", "Kiểm tra lại cả khu vực liên quan sau khi sửa."),
        ("Tổng hợp tiến độ và các phần còn lại.", "Xác định việc ưu tiên cho ngày tiếp theo.", "Ghi lại phần tồn đọng giúp theo dõi tốt hơn."),
    ]),
    (11, "Sáu", "27/11/2026", [
        ("Rà soát và hoàn thiện các màn hình trong tuần.", "Hoàn thành thêm các phần giao diện prototype.", "Đối chiếu kết quả với kế hoạch tuần."),
        ("Kiểm tra luồng sử dụng giữa các màn hình.", "Ghi nhận các điểm cần cải thiện.", "Kiểm tra liền mạch giúp phát hiện vấn đề điều hướng."),
        ("Cập nhật các điều chỉnh cuối tuần.", "Prototype được hoàn thiện thêm sau khi rà soát.", "Xác nhận lại từng thay đổi sau khi cập nhật."),
        ("Tổng kết công việc tuần 11.", "Cập nhật tiến độ và phần việc của tuần kế tiếp.", "Tổng hợp định kỳ giúp kiểm soát phạm vi."),
    ]),
    (12, "Hai", "30/11/2026", [
        ("Tiếp tục hoàn thiện các màn hình trong prototype HealMata.", "Cập nhật các màn hình theo kế hoạch tuần.", "Ưu tiên các phần còn thiếu trong luồng chính."),
        ("Rà soát bố cục và nội dung hiển thị.", "Ghi nhận các điểm cần hoàn thiện.", "Kiểm tra tính thống nhất trên toàn prototype."),
        ("Điều chỉnh giao diện theo nội dung đã rà soát.", "Cải thiện các phần hiển thị liên quan.", "Chia nhỏ thay đổi giúp hạn chế ảnh hưởng ngoài ý muốn."),
        ("Tổng hợp tiến độ các màn hình.", "Lập danh sách phần tiếp tục thực hiện.", "Theo dõi tiến độ giúp chủ động hoàn thành."),
    ]),
    (12, "Ba", "01/12/2026", [
        ("Phát triển tiếp các màn hình còn lại trong prototype.", "Hoàn thành thêm các phần giao diện theo yêu cầu.", "Bám theo phạm vi và thiết kế đã thống nhất."),
        ("Cập nhật các thành phần giao diện liên quan.", "Các thành phần được điều chỉnh đồng nhất hơn.", "Rà soát cách trình bày giữa các màn hình."),
        ("Kiểm tra thao tác cơ bản và nội dung hiển thị.", "Ghi nhận kết quả kiểm tra prototype.", "Thử nghiệm theo luồng giúp đánh giá thực tế."),
        ("Sửa các điểm được phát hiện khi rà soát.", "Prototype được cập nhật trong ngày.", "Kiểm tra lại sau khi chỉnh sửa."),
    ]),
    (12, "Tư", "02/12/2026", [
        ("Tiếp tục hoàn thiện giao diện các màn hình prototype.", "Cập nhật tiến độ các màn hình được giao.", "Theo dõi phần hoàn thành và phần cần bổ sung."),
        ("Rà soát các trạng thái và nội dung trên màn hình.", "Xác định các điểm cần điều chỉnh thêm.", "Kiểm tra cả trường hợp thông tin chưa đầy đủ."),
        ("Cập nhật bố cục và thành phần theo kết quả rà soát.", "Hoàn thiện thêm các màn hình liên quan.", "Đối chiếu lại với yêu cầu sau khi cập nhật."),
        ("Tổng hợp công việc và chuẩn bị rà soát prototype.", "Xác định nội dung cần kiểm tra tiếp.", "Chuẩn bị danh sách kiểm tra giúp rà soát có hệ thống."),
    ]),
    (12, "Năm", "03/12/2026", [
        ("Hoàn thiện các màn hình prototype theo kế hoạch.", "Cập nhật các phần giao diện còn lại.", "Kiểm tra đồng bộ giữa các màn hình."),
        ("Rà soát điều hướng và thao tác trong prototype.", "Ghi nhận các điểm cần chỉnh sửa cuối.", "Kiểm tra theo hành trình sử dụng của người dùng."),
        ("Điều chỉnh các nội dung phát hiện khi rà soát.", "Cải thiện độ hoàn chỉnh của prototype.", "Xác nhận các điểm đã sửa bằng cách thử lại."),
        ("Tổng hợp tình trạng hoàn thiện các màn hình.", "Chuẩn bị các nội dung kiểm tra tiếp theo.", "Cập nhật trạng thái giúp phối hợp công việc rõ ràng."),
    ]),
    (12, "Sáu", "04/12/2026", [
        ("Rà soát tổng thể các màn hình đã thực hiện trong prototype.", "Tổng hợp tình trạng hoàn thiện các màn hình.", "Đánh giá theo từng luồng để hạn chế bỏ sót."),
        ("Kiểm tra lại hiển thị và thao tác cơ bản.", "Ghi nhận kết quả kiểm tra và nội dung còn lại.", "Thử trên toàn luồng giúp đánh giá tính liền mạch."),
        ("Cập nhật các điều chỉnh cuối trong phạm vi công việc.", "Hoàn thiện thêm prototype theo kết quả rà soát.", "Ưu tiên các chỉnh sửa ảnh hưởng trực tiếp đến trải nghiệm."),
        ("Tổng kết công việc tuần 12.", "Cập nhật các màn hình đã hoàn thiện và tiến độ chung.", "Ghi nhận kết quả rõ ràng giúp tiếp tục công việc."),
    ]),
]

doc = Document(PATH)
existing = [table.cell(0, 0).text for table in doc.tables]
if any("Tuần: 9" in text for text in existing):
    raise RuntimeError("Week 9 or later entries already exist; stopping to avoid duplicate rows.")
template = doc.tables[-1]._tbl
body = doc._element.body

for week, weekday, date, entries in data:
    page_break = OxmlElement("w:p")
    run = OxmlElement("w:r")
    br = OxmlElement("w:br")
    br.set("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}type", "page")
    run.append(br)
    page_break.append(run)
    body.append(page_break)
    body.append(deepcopy(template))
    table = doc.tables[-1]
    heading = f"Tuần: {week}\nThứ:  {weekday}                     Ngày: {date}"
    for cell in table.rows[0].cells:
        cell.text = heading
    for cell, label in zip(table.rows[1].cells, ["Thời gian", "Công việc được giao", "Kết quả thực hiện", "Kinh nghiệm"]):
        cell.text = label
    times = ["08:00 - 10:00", "10:00 - 12:00", "13:00 - 15:00", "15:00 - 17:30"]
    for row, time, entry in zip(table.rows[2:], times, entries):
        row.cells[0].text = time
        for cell, value in zip(row.cells[1:], entry):
            cell.text = value

doc.save(PATH)
print(f"Appended {len(data)} daily tables")
