import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useLanguage } from '../../i18n/LanguageProvider';

type Field = { key: string; label: string; placeholder?: string; kind?: 'text'|'long'|'choice'|'toggle'; options?: string[]; initial?: string };
type Step = { title: string; subtitle: string; role?: string; fields?: Field[]; note?: string; action?: string };
type Flow = { id: number; title: string; summary: string; role: string; steps: Step[] };

const flows: Flow[] = [
{ id:3,title:'Ghi nhận và hiệu chỉnh thuốc',summary:'Ghi nhận từng lần dùng thuốc, xem lịch sử và hiệu chỉnh bằng một phiên bản mới.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Chi tiết lần dùng',subtitle:'Kiểm tra đúng thuốc và đúng thời điểm trước khi ghi nhận.',fields:[{key:'medicine',label:'Thuốc',initial:'Amlodipine 5mg'},{key:'doseTime',label:'Giờ dự kiến',initial:'08:00'},{key:'doseStatus',label:'Trạng thái',kind:'choice',options:['Chưa xác nhận','Đã uống','Đã bỏ qua']}],note:'Chưa xác nhận không đồng nghĩa với chưa uống. Đây là trạng thái chờ người dùng ghi nhận.'},
{title:'Xem lại ghi nhận',subtitle:'Xác nhận nội dung bạn vừa khai báo.',fields:[{key:'doseNote',label:'Ghi chú (không bắt buộc)',kind:'long',placeholder:'Ví dụ: đã uống sau bữa sáng'}],action:'Xác nhận lần dùng'},
{title:'Lịch sử ghi nhận',subtitle:'Các lần dùng gần đây của hồ sơ.',note:'08:00 · Amlodipine 5mg · Đã uống\n20:00 · Vitamin D · Đã bỏ qua\nHôm qua · Amlodipine 5mg · Đã uống'},
{title:'Hiệu chỉnh lần dùng',subtitle:'Nếu ghi nhận trước đó chưa chính xác, hãy nhập thông tin thay thế.',fields:[{key:'correctedStatus',label:'Trạng thái chính xác',kind:'choice',options:['Đã uống','Đã bỏ qua','Chưa xác nhận']},{key:'reason',label:'Lý do hiệu chỉnh',kind:'long',placeholder:'Nhập lý do để lưu dấu vết thay đổi'}]},
{title:'Xem lại hiệu chỉnh',subtitle:'Thông tin cũ được giữ trong lịch sử; hiệu chỉnh tạo bản ghi phiên bản mới.',action:'Lưu hiệu chỉnh'}
]},
{ id:4,title:'Ghi nhận sức khỏe',summary:'Ghi nhận cảm nhận, số đo và xem biểu đồ sức khỏe.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Lịch sử sức khỏe',subtitle:'Tổng hợp các lần ghi nhận theo thời gian.',note:'Huyết áp · 118/76 mmHg · 07:30\nNhịp tim · 72 bpm · 07:35\nCảm nhận · Bình thường · Hôm nay'},
{title:'Chọn loại ghi nhận',subtitle:'Chọn dữ liệu bạn muốn bổ sung.',fields:[{key:'healthType',label:'Loại ghi nhận',kind:'choice',options:['Cảm nhận hôm nay','Huyết áp','Nhịp tim','Cân nặng','Nhiệt độ','Đường huyết']}]},
{title:'Trả lời câu hỏi',subtitle:'Một vài câu hỏi ngắn giúp lưu lại cảm nhận hôm nay.',fields:[{key:'feeling',label:'Hôm nay bạn cảm thấy thế nào?',kind:'choice',options:['Rất khỏe khoắn','Tốt','Bình thường','Hơi mệt','Kiệt sức']},{key:'sleep',label:'Bạn ngủ bao nhiêu giờ?',kind:'choice',options:['4 giờ','5 giờ','6 giờ','7 giờ','8 giờ','9 giờ']}]},
{title:'Nhập số đo',subtitle:'Nhập giá trị và thời điểm đo. Bạn có thể ghi nhận nhiều lần trong ngày.',fields:[{key:'metricValue',label:'Giá trị',placeholder:'Ví dụ: 118/76'},{key:'metricTime',label:'Thời điểm',initial:'09:30'},{key:'metricSource',label:'Nguồn dữ liệu',kind:'choice',options:['Tự nhập','Người thân nhập hộ','Thiết bị kết nối']}]},
{title:'Xem lại dữ liệu',subtitle:'Kiểm tra dữ liệu trước khi lưu vào hồ sơ.',action:'Lưu ghi nhận'},
{title:'Chi tiết và nguồn',subtitle:'Mỗi dữ liệu đều hiển thị thời điểm, nguồn và người tạo.',note:'Nguồn: Tự nhập · Người ghi: Ngọc Mai · Phiên bản 1'},
{title:'Hiệu chỉnh số đo',subtitle:'Nhập giá trị chính xác và lý do thay đổi.',fields:[{key:'newMetricValue',label:'Giá trị mới'},{key:'editReason',label:'Lý do hiệu chỉnh',kind:'long'}],action:'Lưu phiên bản mới'},
{title:'Biểu đồ cơ bản',subtitle:'Theo dõi xu hướng theo ngày. Khoảng trống là dữ liệu chưa được ghi nhận, không phải giá trị 0.',note:'Huyết áp · Nhịp tim · Cân nặng\nDữ liệu biểu đồ đang dùng fixture minh họa.'}
]},
{ id:5,title:'Mời và kết nối người thân',summary:'Tạo lời mời, người thân phản hồi và chủ hồ sơ xác nhận đúng người.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Kết nối gia đình',subtitle:'Chia sẻ chăm sóc với người bạn tin tưởng.',fields:[{key:'inviteName',label:'Tên người thân',initial:'Minh'},{key:'inviteEmail',label:'Email người thân',initial:'minh@example.com'}]},
{title:'Chọn quyền chia sẻ',subtitle:'Chỉ cấp những quyền cần thiết cho việc chăm sóc.',fields:[{key:'scopeSchedule',label:'Xem lịch thuốc',kind:'toggle',initial:'true'},{key:'scopeMedicine',label:'Xem lần dùng thuốc',kind:'toggle',initial:'true'},{key:'scopeHealth',label:'Xem dữ liệu sức khỏe',kind:'toggle',initial:'true'},{key:'scopeWrite',label:'Nhập dữ liệu hộ',kind:'toggle',initial:'false'}]},
{title:'Xem lại lời mời',subtitle:'Kiểm tra người nhận và phạm vi trước khi gửi.',action:'Tạo lời mời'},
{title:'Lời mời của bạn',subtitle:'Chia sẻ mã mời để người thân mở lời mời trên thiết bị của họ.',role:'Ngọc Mai · Chủ hồ sơ',note:'Mã mời HM-INVITE-028 · Đang chờ phản hồi'},
{title:'Lời mời kết nối',subtitle:'Người nhận kiểm tra thông tin chủ hồ sơ và phản hồi lời mời.',role:'Minh · Người thân',fields:[{key:'inviteDecision',label:'Phản hồi',kind:'choice',options:['Chấp nhận lời mời','Từ chối lời mời']}],action:'Gửi phản hồi'},
{title:'Xác nhận người nhận',subtitle:'Chủ hồ sơ xác nhận đúng người trước khi kích hoạt quyền.',role:'Ngọc Mai · Chủ hồ sơ',action:'Xác nhận và kích hoạt kết nối'}
]},
{ id:6,title:'Xem và nhập hộ trong quyền',summary:'Người thân chọn hồ sơ được chia sẻ và thao tác trong phạm vi quyền.',role:'Minh · Người thân',steps:[
{title:'Chọn hồ sơ',subtitle:'Chọn hồ sơ mà bạn được mời chăm sóc.',role:'Minh · Người thân',note:'Ngọc Mai · Chủ hồ sơ · Kết nối đang hiệu lực'},
{title:'Hôm nay của người thân',subtitle:'Thông tin hiển thị theo quyền chủ hồ sơ đã cấp.',role:'Minh · Người thân',note:'Lịch thuốc hôm nay · 08:00 Amlodipine 5mg\nGhi nhận sức khỏe gần nhất · Huyết áp 118/76'},
{title:'Ghi nhận thuốc hộ',subtitle:'Kiểm tra quyền ghi nhận thuốc trước khi xác nhận.',role:'Minh · Người thân',fields:[{key:'proxyDose',label:'Kết quả lần dùng',kind:'choice',options:['Đã uống','Đã bỏ qua','Chưa xác nhận']}],action:'Lưu ghi nhận hộ'},
{title:'Nhập số đo hộ',subtitle:'Ghi rõ nguồn là người thân nhập hộ.',role:'Minh · Người thân',fields:[{key:'proxyMetric',label:'Loại số đo',kind:'choice',options:['Huyết áp','Nhịp tim','Cân nặng']},{key:'proxyValue',label:'Giá trị'},{key:'proxyTime',label:'Thời điểm',initial:'09:30'}],action:'Lưu số đo hộ'},
{title:'Xem phạm vi được cấp',subtitle:'Quyền có thể bị chủ hồ sơ thay đổi hoặc thu hồi bất cứ lúc nào.',role:'Minh · Người thân',note:'Xem lịch thuốc · Xem lần dùng · Xem sức khỏe · Nhập hộ'}
]},
{ id:7,title:'Thu hồi quyền và rời kết nối',summary:'Giảm quyền, ngừng chia sẻ hoặc để người nhận rời kết nối.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Quyền hiện tại',subtitle:'Kiểm tra người đang được cấp quyền và phạm vi hiện hành.',note:'Minh · Đang kết nối\nXem lịch thuốc · Xem lần dùng · Xem sức khỏe · Nhập hộ'},
{title:'Chọn giảm quyền',subtitle:'Bỏ các quyền không còn cần thiết.',fields:[{key:'revokeScope',label:'Quyền muốn tắt',kind:'choice',options:['Ngừng nhập hộ','Ngừng xem sức khỏe','Ngừng xem lần dùng','Ngừng xem lịch thuốc']} ]},
{title:'Xem lại giảm quyền',subtitle:'Quyền mới chỉ có hiệu lực sau khi xác nhận.',action:'Xác nhận giảm quyền'},
{title:'Ngừng chia sẻ',subtitle:'Người nhận sẽ không thể tiếp tục truy cập dữ liệu được chia sẻ.',action:'Thu hồi quyền chia sẻ'},
{title:'Người nhận rời kết nối',subtitle:'Người thân có thể chủ động rời khỏi kết nối.',role:'Minh · Người thân',action:'Rời kết nối'},
{title:'Góc nhìn sau mất quyền',subtitle:'Dữ liệu gốc vẫn thuộc chủ hồ sơ; người nhận không còn quyền xem.',role:'Minh · Người thân',note:'Quyền truy cập đã kết thúc. Dữ liệu cục bộ chưa đồng bộ có thể cần xử lý riêng.'}
]},
{ id:8,title:'Nhắc thuốc',summary:'Cài đặt lời nhắc và kiểm tra trạng thái quyền thông báo.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Cài đặt lời nhắc',subtitle:'Chọn cách ứng dụng nhắc bạn đến giờ dùng thuốc.',fields:[{key:'reminderEnabled',label:'Bật lời nhắc thuốc',kind:'toggle',initial:'true'},{key:'reminderTime',label:'Thời điểm nhắc',initial:'08:00'},{key:'reminderChannel',label:'Kênh nhắc',kind:'choice',options:['Thông báo trên thiết bị','Thông báo và âm thanh']} ]},
{title:'Giải thích quyền',subtitle:'Ứng dụng cần quyền thông báo của thiết bị để gửi lời nhắc.',note:'Cho phép thông báo trong Cài đặt iOS/Android để nhận nhắc đúng giờ.',action:'Tiếp tục'},
{title:'Thiết bị nhận nhắc',subtitle:'Danh sách thiết bị và quyền nhận thông báo.',note:'iPhone của tôi · Quyền thông báo: Được cho phép'},
{title:'Trạng thái lịch nhắc',subtitle:'Phân biệt tùy chọn trong app, quyền hệ điều hành và lịch đã đặt.',note:'Tùy chọn: Bật · Quyền thiết bị: Được cho phép · Lịch nhắc: Đã lên lịch'},
{title:'Mở đúng lần dùng',subtitle:'Chạm thông báo sẽ mở đúng lần dùng thuốc cần ghi nhận.',action:'Mở lần dùng thuốc'}
]},
{ id:9,title:'Offline, đồng bộ và đổi tài khoản',summary:'Theo dõi thao tác chờ, đồng bộ và xử lý xung đột an toàn.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Danh sách thao tác chờ',subtitle:'Các thao tác offline được gắn với tài khoản tạo ra chúng.',note:'Không có thao tác đang chờ · Hàng đợi chỉ hiển thị dữ liệu tài khoản hiện tại'},
{title:'Ghi nhận khi offline',subtitle:'Thử lưu một lần dùng khi thiết bị không có mạng.',fields:[{key:'offlineDose',label:'Lần dùng thuốc',initial:'Amlodipine 5mg · 08:00'},{key:'offlineResult',label:'Kết quả',kind:'choice',options:['Đã uống','Đã bỏ qua']}],action:'Lưu trên thiết bị'},
{title:'Đồng bộ và kiểm kết quả',subtitle:'Khi có mạng, ứng dụng gửi thao tác chờ và kiểm tra kết quả server.',note:'Mỗi thao tác có operation ID riêng. Nếu phản hồi không rõ, tra cứu cùng operation thay vì gửi lặp.',action:'Đồng bộ dữ liệu'},
{title:'Cần xem lại dữ liệu',subtitle:'Xung đột cần người dùng chọn cách xử lý; không tự ghi đè dữ liệu mới hơn.',fields:[{key:'conflictChoice',label:'Cách xử lý',kind:'choice',options:['Giữ dữ liệu trên máy','Dùng dữ liệu mới nhất từ máy chủ']}],action:'Xác nhận lựa chọn'},
{title:'Đăng xuất còn dữ liệu',subtitle:'Kiểm tra hàng đợi trước khi đăng xuất để tránh mất thao tác chưa đồng bộ.',action:'Đăng xuất an toàn'},
{title:'Đăng nhập tài khoản khác',subtitle:'Dữ liệu local của tài khoản trước không được hiển thị cho tài khoản mới.',fields:[{key:'otherAccount',label:'Email tài khoản',initial:'minh@example.com'}],action:'Tiếp tục đăng nhập'}
]},
{ id:10,title:'Xuất dữ liệu và xóa tài khoản',summary:'Yêu cầu xuất dữ liệu gốc hoặc gửi yêu cầu xóa tài khoản.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Dữ liệu và tài khoản',subtitle:'Quản lý bản sao dữ liệu và quyền riêng tư của bạn.',note:'Xuất dữ liệu gốc khác với báo cáo phân tích sức khỏe.'},
{title:'Chọn phạm vi xuất',subtitle:'Chọn dữ liệu muốn nhận trong tệp xuất.',fields:[{key:'exportProfile',label:'Hồ sơ và thông tin tài khoản',kind:'toggle',initial:'true'},{key:'exportMedicine',label:'Lịch thuốc và lần dùng',kind:'toggle',initial:'true'},{key:'exportHealth',label:'Dữ liệu sức khỏe',kind:'toggle',initial:'true'},{key:'exportFamily',label:'Lịch sử kết nối gia đình',kind:'toggle',initial:'false'}]},
{title:'Xác nhận xuất',subtitle:'Tạo yêu cầu xuất dữ liệu theo phạm vi đã chọn.',action:'Gửi yêu cầu xuất'},
{title:'Tệp dữ liệu của bạn',subtitle:'Theo dõi tiến độ và tải tệp khi sẵn sàng.',note:'Yêu cầu EX-2026-028 · Đang chuẩn bị · Dữ liệu mẫu minh họa',action:'Tạo tệp mẫu'},
{title:'Tác động xóa tài khoản',subtitle:'Đọc kỹ dữ liệu bị ảnh hưởng trước khi gửi yêu cầu.',note:'Yêu cầu xóa sẽ ảnh hưởng quyền đăng nhập và dữ liệu gắn với tài khoản. Một số dữ liệu có thể cần được lưu theo nghĩa vụ pháp lý.'},
{title:'Xác nhận xóa',subtitle:'Xác nhận bạn hiểu tác động và muốn gửi yêu cầu.',fields:[{key:'deleteConfirm',label:'Nhập XOA để xác nhận',placeholder:'XOA'}],action:'Gửi yêu cầu xóa'},
{title:'Theo dõi yêu cầu xóa',subtitle:'Tiếp nhận yêu cầu không đồng nghĩa quá trình xóa đã hoàn tất.',note:'Mã yêu cầu DEL-2026-028 · Đã tiếp nhận · Đang xử lý'},
{title:'Xử lý yêu cầu riêng tư',subtitle:'Vai trò vận hành kiểm tra phạm vi và tiến độ xử lý yêu cầu.',role:'Privacy · Vận hành',note:'Yêu cầu đã được tiếp nhận. Dữ liệu mẫu không thực hiện xóa thật.'}
]},
{ id:11,title:'Việc chăm sóc và bàn giao',summary:'Tạo việc, nhận việc, bàn giao cho người mới và theo dõi lịch sử.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Việc chăm sóc',subtitle:'Theo dõi các công việc phối hợp trong gia đình.',note:'Gọi hỏi thăm mẹ · Minh · Chờ nhận\nKiểm tra lịch thuốc · Lan · Chưa phân công'},
{title:'Tạo việc chăm sóc',subtitle:'Mô tả rõ nội dung và người được mời thực hiện.',fields:[{key:'taskTitle',label:'Tên việc',initial:'Gọi hỏi thăm mẹ'},{key:'taskDetail',label:'Mô tả',kind:'long',initial:'Trao đổi về những việc cần hỗ trợ hôm nay'},{key:'taskAssignee',label:'Mời người thân',kind:'choice',options:['Minh','Lan']},{key:'taskDue',label:'Hạn hoàn thành',initial:'Hôm nay · 17:00'}],action:'Tạo và gửi lời mời'},
{title:'Lời mời nhận việc',subtitle:'Người được mời có thể chấp nhận hoặc từ chối.',role:'Minh · Người thân',fields:[{key:'taskDecision',label:'Phản hồi',kind:'choice',options:['Chấp nhận','Từ chối']}],action:'Gửi phản hồi'},
{title:'Chi tiết việc chăm sóc',subtitle:'Xem mô tả, người phụ trách và trạng thái hiện tại.',role:'Minh · Người thân',note:'Gọi hỏi thăm mẹ · Đã nhận · Hạn hôm nay 17:00'},
{title:'Bàn giao việc',subtitle:'Gửi yêu cầu bàn giao; người mới cần phản hồi trước khi nhận việc.',role:'Minh · Người thân',fields:[{key:'handoffRecipient',label:'Người nhận mới',kind:'choice',options:['Lan']},{key:'handoffNote',label:'Nội dung bàn giao',kind:'long'}],action:'Gửi yêu cầu bàn giao'},
{title:'Phản hồi bàn giao',subtitle:'Người nhận mới xác nhận trước khi trách nhiệm được chuyển giao.',role:'Lan · Người nhận mới',fields:[{key:'handoffDecision',label:'Phản hồi',kind:'choice',options:['Chấp nhận bàn giao','Từ chối bàn giao']}],action:'Xác nhận phản hồi'},
{title:'Hoàn tất việc chăm sóc',subtitle:'Chỉ người đang được phân công mới có thể hoàn tất việc.',role:'Lan · Người nhận mới',action:'Đánh dấu hoàn tất'},
{title:'Bảng chăm sóc gia đình',subtitle:'Tổng quan công việc theo người phụ trách và trạng thái.',note:'Đã nhận: 1 · Đang chờ: 1 · Hoàn tất: 2'},
{title:'Lịch sử phối hợp',subtitle:'Timeline lưu lại các lần nhận việc, bàn giao và hoàn tất.',note:'Mai tạo việc → Minh nhận → Minh gửi bàn giao → Lan nhận → Lan hoàn tất'},
{title:'Nhắc phối hợp',subtitle:'Gửi lời nhắc cho người đang phụ trách công việc.',fields:[{key:'taskReminder',label:'Nội dung nhắc',kind:'long'}],action:'Gửi lời nhắc'}
]},
{ id:12,title:'Phân tích và tạo báo cáo',summary:'Chọn khoảng thời gian, tạo báo cáo và xem snapshot dữ liệu.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Phân tích theo thời gian',subtitle:'Chọn khoảng dữ liệu sức khỏe để phân tích.',fields:[{key:'reportPeriod',label:'Khoảng thời gian',kind:'choice',options:['3 ngày','7 ngày','30 ngày','60 ngày','90 ngày']},{key:'reportSections',label:'Nội dung báo cáo',kind:'choice',options:['Tổng quan sức khỏe','Giấc ngủ và cảm nhận','Biểu hiện và tín hiệu','Kế hoạch theo dõi']} ]},
{title:'Chọn và xem lại báo cáo',subtitle:'Kiểm tra nguồn dữ liệu và nội dung trước khi tạo job.',note:'Báo cáo dùng snapshot tại thời điểm tạo. Dữ liệu thiếu được thể hiện riêng, không tự quy đổi thành 0.',action:'Tạo báo cáo'},
{title:'Báo cáo của tôi',subtitle:'Danh sách báo cáo và trạng thái xử lý.',note:'Báo cáo sức khỏe 7 ngày · Đã hoàn tất · 27/10/2026'},
{title:'Chi tiết báo cáo',subtitle:'Báo cáo giữ nguyên nguồn và nội dung tại thời điểm tạo.',note:'Tổng quan · Điểm theo dõi mẫu · Biểu đồ giấc ngủ · Biểu hiện · Nguồn dữ liệu'},
{title:'Truy dữ liệu nguồn',subtitle:'Mỗi kết luận cần truy ngược về bản ghi nguồn tương ứng.',note:'Huyết áp 118/76 · Ghi nhận 07:30 · Nguồn tự nhập'},
{title:'Xem lại tệp báo cáo',subtitle:'Kiểm tra trước khi tải hoặc chia sẻ báo cáo.',fields:[{key:'reportShare',label:'Phạm vi chia sẻ',kind:'choice',options:['Chỉ tải về thiết bị','Chia sẻ với người thân đang có quyền']}],action:'Xác nhận'}
]},
{ id:13,title:'Family Plus và khôi phục gói',summary:'Xem quyền lợi, kiểm tra giao dịch và quản lý gia hạn.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Family Plus',subtitle:'Tìm hiểu quyền lợi và lựa chọn gói.',note:'Family Plus · 59.000 đ/tháng · Giá mẫu để kiểm thử, chưa phải chính sách chính thức.',action:'Xem lại gói'},
{title:'Xem lại gói đăng ký',subtitle:'Kiểm tra giá, chu kỳ và tài khoản cửa hàng trước khi tiếp tục.',note:'Gói Family Plus · 59.000 đ · Gia hạn hàng tháng',action:'Mô phỏng mua gói'},
{title:'Quản lý Family Plus',subtitle:'Thanh toán, xác minh và quyền lợi là các trạng thái riêng.',note:'Giao dịch STORE-DEMO-001 · Đang xác minh · Chưa kích hoạt quyền lợi',action:'Kiểm tra trạng thái'},
{title:'Khôi phục giao dịch',subtitle:'Chỉ khôi phục giao dịch gắn với tài khoản cửa hàng và HealMata tương ứng.',fields:[{key:'storeReceipt',label:'Mã giao dịch cửa hàng',initial:'STORE-DEMO-001'}],action:'Kiểm tra và khôi phục'},
{title:'Đối soát Family Plus',subtitle:'Vai Finance kiểm tra giao dịch và entitlement.',role:'Finance · Đối soát',note:'Đối chiếu tham chiếu giao dịch, trạng thái cửa hàng và quyền lợi.'}
]},
{ id:14,title:'Chọn bác sĩ và đặt lịch',summary:'Tìm bác sĩ, chọn người khám, giữ chỗ và xác nhận lịch.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Danh mục bác sĩ',subtitle:'Khám phá bác sĩ và chuyên khoa phù hợp.',note:'BS. Cindy Hoa · Nội tổng quát · 4.9/5\nBS. Chris Tan · Y học gia đình · 4.7/5\nBS. Laura Kim · Chăm sóc ban đầu · 4.8/5'},
{title:'Hồ sơ bác sĩ',subtitle:'Xem chuyên môn, hình thức tư vấn và chi phí.',note:'Tư vấn video · 30 phút · 240.000 đ (fixture minh họa)'},
{title:'Người khám và khung giờ',subtitle:'Chọn đúng người được tư vấn và khung giờ còn trống.',fields:[{key:'patient',label:'Người được tư vấn',kind:'choice',options:['Ngọc Mai','Minh']},{key:'bookingDate',label:'Ngày tư vấn',initial:'2026-12-10'},{key:'bookingSlot',label:'Khung giờ',kind:'choice',options:['09:00 – 09:30','14:30 – 15:00','16:00 – 16:30']},{key:'bookingReason',label:'Lý do tư vấn',kind:'long'}],action:'Giữ chỗ và xem lại'},
{title:'Xem lại trước thanh toán',subtitle:'Giữ chỗ có thời hạn; lịch hiện tại chưa được xác nhận.',note:'Phí tư vấn 240.000 đ · Giữ chỗ 5 phút (fixture review).',action:'Tiếp tục thanh toán'},
{title:'Thanh toán',subtitle:'Mô phỏng kết quả thanh toán; không phát sinh giao dịch thật.',fields:[{key:'paymentResult',label:'Kết quả',kind:'choice',options:['Thanh toán thành công','Đã trả nhưng chưa tạo lịch']}],action:'Xác nhận kết quả thanh toán'},
{title:'Kết quả thanh toán và lịch',subtitle:'Đã nhận tiền chưa có nghĩa là lịch đã được xác nhận.',note:'Giao dịch PAY-DEMO-028 · Đang kiểm tra trạng thái lịch',action:'Kiểm tra kết quả tạo lịch'},
{title:'Lịch tư vấn',subtitle:'Danh sách các lịch đã xác nhận.',note:'Lịch HM-2810-042 · BS. Cindy Hoa · 10/12/2026 · 14:30'}
]},
{ id:15,title:'Đổi, hủy lịch và hoàn tiền',summary:'Kiểm tra điều kiện, đổi lịch, hủy và theo dõi hoàn tiền.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Danh sách lịch',subtitle:'Xem lịch sắp tới và lịch sử.',note:'HM-2810-042 · BS. Cindy Hoa · Đã xác nhận'},
{title:'Chi tiết lịch hiện hành',subtitle:'Kiểm tra thông tin người khám, bác sĩ và trạng thái.',note:'Người khám: Ngọc Mai · 10/12/2026 · 14:30'},
{title:'Điều kiện và ảnh hưởng tiền',subtitle:'Xem điều kiện đổi/hủy trước khi xác nhận.',note:'Policy fixture: đổi trước 2 giờ không thêm phí; hủy trước 2 giờ dự kiến hoàn đủ phí. Chưa phải chính sách chính thức.'},
{title:'Chọn lịch thay thế',subtitle:'Lịch cũ được giữ cho đến khi thay đổi thành công.',fields:[{key:'newDate',label:'Ngày mới',initial:'2026-12-11'},{key:'newSlot',label:'Khung giờ mới',kind:'choice',options:['09:00 – 09:30','14:30 – 15:00','16:00 – 16:30']} ]},
{title:'Xem lại thay đổi',subtitle:'So sánh lịch cũ và lịch mới trước khi xác nhận.',action:'Xác nhận đổi lịch'},
{title:'Xác nhận hủy lịch',subtitle:'Hủy lịch và yêu cầu hoàn tiền là hai trạng thái cần theo dõi riêng.',action:'Gửi yêu cầu hủy và hoàn tiền'},
{title:'Theo dõi hoàn tiền',subtitle:'Đã nhận yêu cầu chưa có nghĩa tiền đã về tài khoản.',note:'REF-DEMO-028 · Đang xử lý · Kênh thanh toán ban đầu'}
]},
{ id:16,title:'Chuẩn bị, tham gia và tài liệu',summary:'Chia sẻ packet theo buổi, tham gia phiên tư vấn và nhận tài liệu.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Chọn dữ liệu chia sẻ',subtitle:'Chỉ chọn dữ liệu cần thiết cho buổi tư vấn cụ thể.',fields:[{key:'packetMedicine',label:'Lịch thuốc hiện tại',kind:'toggle',initial:'true'},{key:'packetHealth',label:'Ghi nhận sức khỏe 7 ngày',kind:'toggle',initial:'true'},{key:'packetReport',label:'Báo cáo tóm tắt',kind:'toggle',initial:'false'}]},
{title:'Xem lại packet',subtitle:'Packet có phiên bản riêng; không tạo quyền truy cập dài hạn.',action:'Xác nhận chia sẻ packet'},
{title:'Kiểm tra thiết bị',subtitle:'Kiểm tra micro, camera và kết nối trước khi tham gia.',fields:[{key:'micro',label:'Micro sẵn sàng',kind:'toggle',initial:'true'},{key:'camera',label:'Camera sẵn sàng',kind:'toggle',initial:'true'}],action:'Tham gia buổi tư vấn'},
{title:'Buổi tư vấn',subtitle:'Phiên gọi đang được mô phỏng trong bản Frontend.',note:'BS. Cindy Hoa · Đang kết nối · 12:36',action:'Kết thúc phiên'},
{title:'Kết quả sau phiên',subtitle:'Kết thúc kết nối không tự xác nhận dịch vụ hoàn tất.',note:'Phiên đã kết thúc · Chờ bác sĩ xác nhận dịch vụ'},
{title:'Lịch tư vấn của bác sĩ',subtitle:'Bác sĩ xem lịch được phân công.',role:'Bác sĩ',note:'HM-2810-042 · Ngọc Mai · Đã kết thúc'},
{title:'Packet được chia sẻ',subtitle:'Chỉ hiển thị dữ liệu trong phạm vi packet đang hiệu lực.',role:'Bác sĩ',note:'Lịch thuốc · Sức khỏe 7 ngày · Phiên bản 1'},
{title:'Soạn và review tài liệu',subtitle:'Bác sĩ lưu nháp, review nội dung và công bố tài liệu.',role:'Bác sĩ',fields:[{key:'documentTitle',label:'Tiêu đề',initial:'Tóm tắt buổi tư vấn'},{key:'documentBody',label:'Nội dung',kind:'long'}],action:'Lưu và công bố tài liệu'},
{title:'Nhận tài liệu',subtitle:'Chỉ xem được tài liệu sau khi bác sĩ review và công bố.',role:'Ngọc Mai · Chủ hồ sơ',note:'Tóm tắt buổi tư vấn · Đã công bố · Phiên bản 1'}
]},
{ id:17,title:'Phản ánh, hỗ trợ và kháng nghị',summary:'Gửi phản ánh, theo dõi xử lý và gửi kháng nghị.',role:'Ngọc Mai · Chủ hồ sơ',steps:[
{title:'Gửi phản ánh',subtitle:'Mô tả sự việc và đính kèm mã tham chiếu nếu có.',fields:[{key:'caseType',label:'Nhóm phản ánh',kind:'choice',options:['Tài khoản','Dữ liệu sức khỏe','Lịch tư vấn','Tài liệu','Khác']},{key:'caseDetail',label:'Nội dung',kind:'long'},{key:'caseReference',label:'Mã tham chiếu (nếu có)'}],action:'Gửi phản ánh'},
{title:'Theo dõi và bổ sung',subtitle:'Theo dõi trạng thái và bổ sung thông tin cho hồ sơ.',note:'CASE-2026-028 · Đã tiếp nhận · Chờ phân tuyến',fields:[{key:'caseAdditional',label:'Thông tin bổ sung',kind:'long'}],action:'Gửi bổ sung'},
{title:'Hàng đợi phản ánh',subtitle:'Support phân tuyến ca theo nhóm và mức độ ưu tiên.',role:'Support',note:'CASE-2026-028 · Chờ review'},
{title:'Review và quyết định',subtitle:'Ghi nhận căn cứ và quyết định xử lý; không tự kết luận hoàn tiền.',role:'Support',fields:[{key:'caseDecision',label:'Kết quả review',kind:'choice',options:['Cần bổ sung','Chấp nhận phản ánh','Không chấp nhận']},{key:'caseResolution',label:'Lý do và hướng xử lý',kind:'long'}],action:'Lưu quyết định'},
{title:'Đọc kết quả',subtitle:'Người gửi xem quyết định và căn cứ xử lý.',role:'Ngọc Mai · Chủ hồ sơ',note:'Kết quả xử lý đã được cập nhật. Bạn có thể gửi kháng nghị nếu chưa đồng ý.'},
{title:'Kháng nghị quyết định',subtitle:'Nêu rõ điểm chưa đồng ý và thông tin hỗ trợ.',fields:[{key:'appealReason',label:'Nội dung kháng nghị',kind:'long'}],action:'Gửi kháng nghị'},
{title:'Phản ánh phía bác sĩ',subtitle:'Bác sĩ có thể gửi phản ánh liên quan đến lịch hoặc dịch vụ.',role:'Bác sĩ',fields:[{key:'doctorCase',label:'Nội dung phản ánh',kind:'long'}],action:'Gửi phản ánh'}
]},
{ id:18,title:'Đối soát và chi trả',summary:'Đối chiếu sổ, xác minh bên nhận, phê duyệt và thực hiện chi.',role:'Finance · Chuẩn bị',steps:[
{title:'Sổ và đối soát',subtitle:'Khớp nguồn giao dịch trước khi xác định khoản phải trả.',role:'Finance · Chuẩn bị',note:'Nguồn: PAY-DEMO-028 · Gross 240.000 đ · Phí 40.000 đ · Net 200.000 đ',action:'Khớp nguồn giao dịch'},
{title:'Xử lý sai lệch',subtitle:'Sai lệch phải được giải trình và lưu dấu vết trước khi tiếp tục.',role:'Finance · Chuẩn bị',fields:[{key:'discrepancyReason',label:'Lý do sai lệch',kind:'long'}],action:'Lưu điều chỉnh'},
{title:'Khoản phải trả',subtitle:'Kiểm tra eligibility, khoản giữ lại và số tiền net.',role:'Finance · Chuẩn bị',note:'Đủ điều kiện · Net 200.000 đ · Chưa xác minh bên nhận'},
{title:'Xác minh đích nhận',subtitle:'Đối chiếu thông tin người nhận trước khi tạo đề nghị chi.',role:'Finance · Chuẩn bị',fields:[{key:'payeeName',label:'Tên người nhận',initial:'BS. Cindy Hoa'},{key:'payeeAccount',label:'Tài khoản nhận',initial:'•••• 0288'}],action:'Xác minh bên nhận'},
{title:'Chuẩn bị đề nghị chi',subtitle:'Tạo đề nghị theo đúng phiên bản khoản phải trả.',role:'Finance · Chuẩn bị',action:'Tạo đề nghị chi'},
{title:'Phê duyệt đề nghị chi',subtitle:'Người phê duyệt độc lập kiểm tra đề nghị và phiên bản.',role:'Finance · Phê duyệt',fields:[{key:'approvalDecision',label:'Quyết định',kind:'choice',options:['Phê duyệt','Trả lại để bổ sung','Từ chối']}],action:'Gửi quyết định phê duyệt'},
{title:'Thực hiện và tra kết quả chi',subtitle:'Tra cứu cùng operation khi kết quả chưa rõ; không tạo lệnh chi mới.',role:'Finance · Thực hiện chi',note:'Đề nghị PAYOUT-DEMO-028 · Đã phê duyệt · Chờ thực hiện',action:'Thực hiện chi và kiểm tra'},
{title:'Sao kê của bác sĩ',subtitle:'Nhà cung cấp xem khoản chi và trạng thái đối soát.',role:'Bác sĩ',note:'Khoản chi 200.000 đ · Tham chiếu PAYOUT-DEMO-028'}
]}
];

const ink='#193D32', green='#087B68', mint='#EAF8F1', muted='#71867D';
const storageKey='HEALMATA_FLOW_PROGRESS_V1';
export default function FlowsScreen(){
 const {language}=useLanguage(); const en=language==='en';
 const [flowId,setFlowId]=useState(3); const [stepIndex,setStepIndex]=useState(0);
 const [values,setValues]=useState<Record<string,string>>({}); const [completed,setCompleted]=useState<Record<string,boolean>>({});
 const [saved,setSaved]=useState(false);
 const flow=useMemo(()=>flows.find(x=>x.id===flowId)||flows[0],[flowId]); const step=flow.steps[stepIndex];
 useEffect(()=>{void SecureStore.getItemAsync(storageKey).then(raw=>{if(raw){try{const parsed=JSON.parse(raw);setCompleted(parsed.completed||{});setValues(parsed.values||{})}catch{}}})},[]);
 const persist=async(nextValues=values,nextCompleted=completed)=>{await SecureStore.setItemAsync(storageKey,JSON.stringify({values:nextValues,completed:nextCompleted}));};
 const setField=(key:string,value:string)=>setValues(old=>({...old,[key]:value}));
 const finishStep=async()=>{const next={...completed,[flowId+':'+stepIndex]:true};setCompleted(next);await persist(values,next);setSaved(true);setTimeout(()=>setSaved(false),1400);if(stepIndex<flow.steps.length-1)setStepIndex(stepIndex+1);else Alert.alert(en?'Flow completed':'Đã hoàn thành hành trình',en?'Demo flow completed.':'Bạn đã đi hết các bước của hành trình mẫu.');};
 const changeFlow=(id:number)=>{setFlowId(id);setStepIndex(0);setSaved(false)};
 const goBack=()=>{if(stepIndex>0)setStepIndex(stepIndex-1);else router.back()};
 return <View style={styles.screen}><SafeAreaView style={styles.safe} edges={['top','bottom']}>
 <View style={styles.topbar}><Pressable onPress={goBack} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable><View style={{flex:1}}><Text style={styles.brand}>HealMata</Text><Text style={styles.topSub}>{en?'CARE JOURNEYS':'HÀNH TRÌNH CHĂM SÓC'}</Text></View><View style={styles.flowPill}><Text style={styles.flowPillText}>{String(flowId).padStart(2,'0')} / 18</Text></View></View>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.flowStrip}>{flows.map(item=><Pressable key={item.id} onPress={()=>changeFlow(item.id)} style={[styles.flowChip,item.id===flowId&&styles.flowChipActive]}><Text style={[styles.flowChipNum,item.id===flowId&&styles.flowChipNumActive]}>{String(item.id).padStart(2,'0')}</Text><Text numberOfLines={1} style={[styles.flowChipText,item.id===flowId&&styles.flowChipTextActive]}>{item.title}</Text></Pressable>)}</ScrollView>
 <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
 <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
 <View style={styles.eyebrowRow}><Text style={styles.eyebrow}>{en?'FLOW':'HÀNH TRÌNH'} {String(flowId).padStart(2,'0')}</Text><Text style={styles.progress}>{stepIndex+1} / {flow.steps.length}</Text></View>
 <Text style={styles.heading}>{step.title}</Text><Text style={styles.subtitle}>{step.subtitle}</Text>
 <View style={styles.roleCard}><View style={styles.avatar}><Text style={styles.avatarText}>{(step.role||flow.role).slice(0,1)}</Text></View><View style={{flex:1}}><Text style={styles.roleCaption}>{en?'CURRENT ROLE':'VAI TRÒ HIỆN TẠI'}</Text><Text style={styles.roleName}>{step.role||flow.role}</Text></View><View style={styles.statusDot}/></View>
 <View style={styles.card}>
 <Text style={styles.cardTitle}>{step.fields?.length?(en?'Information':'Thông tin'):(en?'Details':'Thông tin chi tiết')}</Text>
 {step.fields?.map(field=><View key={field.key} style={styles.fieldWrap}>
 <Text style={styles.label}>{field.label}</Text>
 {field.kind==='toggle'?<View style={styles.toggleRow}><Text style={styles.toggleHint}>{(values[field.key]??field.initial??'false')==='true'?'Đang bật':'Đang tắt'}</Text><Switch value={(values[field.key]??field.initial)==='true'} onValueChange={v=>setField(field.key,String(v))} trackColor={{false:'#DCE7E1',true:'#9BDCC8'}} thumbColor={(values[field.key]??field.initial)==='true'?green:'#FFFFFF'}/></View>
 :field.kind==='choice'?<View style={styles.choices}>{field.options?.map(option=><Pressable key={option} onPress={()=>setField(field.key,option)} style={[styles.choice,(values[field.key]||field.initial)===option&&styles.choiceSelected]}><Text style={[styles.choiceText,(values[field.key]||field.initial)===option&&styles.choiceTextSelected]}>{option}</Text></Pressable>)}</View>
 :<TextInput value={values[field.key]??field.initial??''} onChangeText={v=>setField(field.key,v)} placeholder={field.placeholder||field.label} placeholderTextColor="#A5B4AC" multiline={field.kind==='long'} textAlignVertical={field.kind==='long'?'top':'center'} style={[styles.input,field.kind==='long'&&styles.textarea]}/>}
 </View>)}
 {step.note?<View style={styles.note}><Text style={styles.noteIcon}>✦</Text><Text style={styles.noteText}>{step.note}</Text></View>:null}
 </View>
 <View style={styles.progressCard}><View style={styles.progressHeader}><Text style={styles.progressTitle}>{en?'Journey progress':'Tiến trình hành trình'}</Text><Text style={styles.progressPercent}>{Math.round(((stepIndex+1)/flow.steps.length)*100)}%</Text></View><View style={styles.track}><View style={[styles.fill,{width:(100*(stepIndex+1)/flow.steps.length)+'%'}]}/></View><Text style={styles.progressFoot}>{flow.summary}</Text></View>
 <View style={{height:18}}/>
 </ScrollView>
 <View style={styles.footer}><Pressable onPress={goBack} style={styles.secondary}><Text style={styles.secondaryText}>{stepIndex===0?(en?'Back':'Quay lại'):(en?'Previous':'Trước')}</Text></Pressable><Pressable onPress={()=>void finishStep()} style={styles.primary}><Text style={styles.primaryText}>{step.action|| (stepIndex===flow.steps.length-1?(en?'Complete':'Hoàn tất'):(en?'Continue':'Tiếp tục'))}　›</Text></Pressable></View>
 </KeyboardAvoidingView>
 </SafeAreaView></View>;
}

const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#F5FAF7'},safe:{flex:1},topbar:{height:62,paddingHorizontal:18,flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#FFFFFF'},back:{width:38,height:38,borderRadius:14,backgroundColor:'#F0F8F3',alignItems:'center',justifyContent:'center'},backText:{fontSize:30,lineHeight:32,color:green},brand:{fontSize:18,fontWeight:'800',color:ink,letterSpacing:-.4},topSub:{fontSize:9,fontWeight:'700',letterSpacing:1.5,color:'#8BA198',marginTop:2},flowPill:{backgroundColor:mint,borderRadius:20,paddingHorizontal:12,paddingVertical:7},flowPillText:{fontSize:11,fontWeight:'800',color:green},
 flowStrip:{paddingHorizontal:16,paddingVertical:12,gap:8,backgroundColor:'#FFFFFF',borderBottomWidth:1,borderBottomColor:'#E8F0EB'},flowChip:{maxWidth:170,minWidth:72,height:36,paddingHorizontal:10,borderRadius:12,borderWidth:1,borderColor:'#E5EEE8',backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',gap:7},flowChipActive:{backgroundColor:'#E8F7EF',borderColor:'#A9DCC7'},flowChipNum:{fontSize:10,fontWeight:'800',color:'#9AAEA3'},flowChipNumActive:{color:green},flowChipText:{fontSize:10,color:'#70857A',flexShrink:1},flowChipTextActive:{color:ink,fontWeight:'700'},
 content:{paddingHorizontal:20,paddingTop:22,paddingBottom:18},eyebrowRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.7,color:green},progress:{fontSize:11,fontWeight:'700',color:'#8BA198'},heading:{fontSize:25,lineHeight:31,fontWeight:'800',letterSpacing:-.8,color:ink,marginTop:12},subtitle:{fontSize:13,lineHeight:20,color:'#70857A',marginTop:7},roleCard:{marginTop:20,marginBottom:16,padding:13,borderRadius:18,backgroundColor:'#EAF7F0',flexDirection:'row',alignItems:'center',gap:11},avatar:{width:38,height:38,borderRadius:14,backgroundColor:'#CDEBDD',alignItems:'center',justifyContent:'center'},avatarText:{fontSize:15,fontWeight:'800',color:green},roleCaption:{fontSize:9,fontWeight:'800',letterSpacing:1,color:'#82A194'},roleName:{fontSize:12,fontWeight:'700',color:ink,marginTop:3},statusDot:{width:8,height:8,borderRadius:5,backgroundColor:'#36B58E'},
 card:{padding:18,borderRadius:22,borderWidth:1,borderColor:'#E8F0EA',backgroundColor:'#FFFFFF',shadowColor:'#25483A',shadowOpacity:.045,shadowRadius:12,shadowOffset:{width:0,height:4},elevation:2},cardTitle:{fontSize:15,fontWeight:'800',color:ink,marginBottom:14},fieldWrap:{marginTop:11},label:{fontSize:12,fontWeight:'700',color:'#526D63',marginBottom:8},input:{minHeight:48,borderRadius:13,borderWidth:1,borderColor:'#E2ECE5',backgroundColor:'#FBFDFC',paddingHorizontal:13,color:ink,fontSize:13},textarea:{minHeight:96,paddingTop:12},choices:{flexDirection:'row',flexWrap:'wrap',gap:8},choice:{borderWidth:1,borderColor:'#E2ECE5',borderRadius:12,paddingHorizontal:12,paddingVertical:10,backgroundColor:'#FBFDFC'},choiceSelected:{borderColor:'#72C8A7',backgroundColor:'#EAF8F1'},choiceText:{fontSize:12,color:'#71867D'},choiceTextSelected:{color:green,fontWeight:'800'},toggleRow:{minHeight:48,paddingHorizontal:12,borderRadius:13,borderWidth:1,borderColor:'#E2ECE5',backgroundColor:'#FBFDFC',flexDirection:'row',alignItems:'center',justifyContent:'space-between'},toggleHint:{fontSize:12,color:'#71867D'},note:{marginTop:17,padding:13,borderRadius:14,backgroundColor:'#F0F8F3',flexDirection:'row',gap:9},noteIcon:{color:green,fontSize:15},noteText:{flex:1,fontSize:12,lineHeight:19,color:'#567267'},
 progressCard:{marginTop:15,padding:16,borderRadius:18,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E8F0EA'},progressHeader:{flexDirection:'row',justifyContent:'space-between'},progressTitle:{fontSize:12,fontWeight:'800',color:ink},progressPercent:{fontSize:12,fontWeight:'800',color:green},track:{height:6,backgroundColor:'#EAF1EC',borderRadius:8,overflow:'hidden',marginTop:12},fill:{height:6,backgroundColor:'#62C9A4',borderRadius:8},progressFoot:{fontSize:11,lineHeight:17,color:'#81958B',marginTop:10},
 footer:{paddingHorizontal:18,paddingVertical:12,backgroundColor:'#FFFFFF',borderTopWidth:1,borderTopColor:'#E7EFEA',flexDirection:'row',gap:10},secondary:{minWidth:88,height:48,borderRadius:15,borderWidth:1,borderColor:'#DDE9E1',alignItems:'center',justifyContent:'center'},secondaryText:{fontSize:12,fontWeight:'700',color:'#658074'},primary:{flex:1,height:48,borderRadius:15,backgroundColor:green,alignItems:'center',justifyContent:'center'},primaryText:{fontSize:12,fontWeight:'800',color:'#FFFFFF'}
});
