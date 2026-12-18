import { readStoredValue, writeStoredValue } from '../utils/secureStorage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Language = 'vi' | 'en';

const LANGUAGE_KEY = 'HEALMATA_LANGUAGE';

const messages = {
  vi: {
    welcome: 'Chào mừng đến với HealMata', loginGreeting: 'Chào bạn trở lại', loginSubtitle: 'Cùng chăm sóc sức khỏe mỗi ngày.',
    email: 'Email', password: 'Mật khẩu', login: 'Đăng nhập', loggingIn: 'Đang đăng nhập…', forgotPassword: 'Quên mật khẩu?',
    orContinue: 'Hoặc tiếp tục với', createAccount: 'Tạo tài khoản bằng email', help: 'Trợ giúp',
    termsContinue: 'Bằng việc tiếp tục, bạn đã đọc các điều khoản.', invalidLogin: 'Vui lòng nhập email hợp lệ và mật khẩu từ 6 ký tự.',
    demoCredentials: 'Bản mẫu chỉ hỗ trợ mai@example.com hoặc minh@example.com. Mật khẩu bất kỳ từ 6 ký tự.',
    genericLoginError: 'Không thể đăng nhập. Kiểm tra thông tin hoặc thử lại.', language: 'Ngôn ngữ', vietnamese: 'Tiếng Việt', english: 'English', cancel: 'Hủy',
    signupTitle: 'Bắt đầu cùng HealMata', displayName: 'Tên hiển thị', confirmPassword: 'Nhập lại mật khẩu',
    acceptTerms: 'Tôi đã đọc điều khoản và chính sách riêng tư', create: 'Tạo tài khoản', haveAccount: 'Đã có tài khoản? Đăng nhập',
    termsTitle: 'Điều khoản sử dụng', privacyTitle: 'Thông tin riêng tư', sampleLegal: 'Nội dung minh họa của bản mẫu.',
    readBeforeConfirm: 'Đọc trước khi xác nhận', termsSample: 'Điều khoản sử dụng bản mẫu', privacySample: 'Thông tin riêng tư bản mẫu',
    termsBodyOne: 'Bản mẫu dành cho thử giao diện và luồng thao tác. Tài khoản, lịch tư vấn, thanh toán và cuộc gọi đều được mô phỏng; không tạo dịch vụ hoặc giao dịch tiền thật.',
    termsBodyTwo: 'Dữ liệu hiển thị là dữ liệu mẫu. Chỉ nhập thông tin giả để thử. Nội dung này giải thích bản prototype; điều khoản dịch vụ chính thức sẽ được cung cấp khi triển khai sản phẩm.',
    privacyBodyOne: 'Trạng thái thử được lưu trên thiết bị này. Bản mẫu không gửi dữ liệu đến backend và không mở camera hoặc micro thật.',
    privacyBodyTwo: 'Bạn có thể đặt lại dữ liệu mẫu bằng nút Đặt lại toàn bộ ở ngoài app. Tệp đã tải do bạn quản lý. Chính sách riêng tư chính thức và quy tắc lưu giữ cần được hoàn thiện trước khi vận hành.',
    legalDone: 'Đã đọc, quay lại form', close: 'Đóng',
    nameRequired: 'Vui lòng nhập tên hiển thị.', invalidEmail: 'Vui lòng nhập email hợp lệ.', passwordMin: 'Mật khẩu mẫu cần từ 6 ký tự.',
    passwordMismatch: 'Hai mật khẩu chưa khớp.', acceptPolicy: 'Hãy đọc và chọn xác nhận điều khoản',
    findAccount: 'Tìm lại tài khoản', recoveryDescription: 'Nhập email để nhận hướng dẫn. Phản hồi không cho biết email có tồn tại hay không.',
    sendInstructions: 'Gửi hướng dẫn', backToLogin: 'Quay lại đăng nhập',
    checkInbox: 'Kiểm tra hộp thư của bạn', codeSent: 'Mã đã gửi tới', sampleCode: 'Mã xác minh mẫu', verifyEmail: 'Xác minh email', resendCode: 'Gửi lại mã', editEmail: 'Sửa email',
    wrongCode: 'Mã mẫu chưa đúng. Dùng 123456.', resentCode: 'Đã gửi lại mã mẫu 123456.',
    newPassword: 'Tạo mật khẩu mới', recoveryCode: 'Mã khôi phục mẫu', saveChanges: 'Lưu thay đổi',
    emailExists: 'Email đã có tài khoản', verifyExisting: 'Xác thực tài khoản hiện có trước khi liên kết với',
    existingEmail: 'Email tài khoản hiện có', verifyAndLink: 'Xác thực và liên kết', cancelLink: 'Hủy liên kết',
    verifyError: 'Vui lòng xác minh bằng email và mật khẩu hợp lệ.',
    demoAccountLinkError: 'Bản mẫu chỉ hỗ trợ tài khoản mai@example.com hoặc minh@example.com và mật khẩu từ 6 ký tự.',
    checkingSession: 'Đang kiểm tra phiên', preparingAccount: 'HealMata đang chuẩn bị đúng tài khoản của bạn.',
    firstSetupTitle: 'Để HealMata gọi đúng tên bạn', timezone: 'Múi giờ chăm sóc', vietnamTimezone: 'Việt Nam · UTC+07:00', singaporeTimezone: 'Singapore · UTC+08:00', saveContinue: 'Lưu và tiếp tục',
    today: 'Hôm nay', medicine: 'Thuốc', health: 'Sức khỏe', family: 'Gia đình', personal: 'Cá nhân',
    notifications: 'Thông báo', noNewNotifications: 'Bạn chưa có thông báo mới.', profile: 'Đổi hồ sơ', greeting: 'Chào',
    howAreYou: 'Hôm nay bạn thế nào?', dailyCare: 'Một chút quan tâm, mỗi ngày.', recordHealth: 'Ghi nhận sức khỏe',
    todaySchedule: 'Lịch hôm nay', seeAll: 'Xem tất cả', notConfirmed: 'Chưa xác nhận', medicineA: 'Thuốc A', medicineDetails: '08:00 · Theo hướng dẫn bạn đã nhập',
    yourTracking: 'Theo dõi của bạn', healthEntries: 'Ghi nhận sức khỏe', chartsReports: 'Biểu đồ & báo cáo', reminderSettings: 'Cài đặt lời nhắc',
    careTogether: 'Cùng chăm sóc', familyConnections: 'Gia đình và kết nối', shareWithinScope: 'Chia sẻ trong phạm vi bạn chọn', careTasks: 'Việc chăm sóc', handoffClearly: 'Nhận việc và bàn giao rõ ràng', doctorConsult: 'Tư vấn cùng bác sĩ', chooseDoctor: 'Chọn người và khung giờ phù hợp',
    homeTabOnly: 'Bạn đang dùng bản giao diện FE của flow 01.', otherFlow: 'Màn hình này thuộc flow khác trong prototype.',
    personalTitle: 'Cá nhân', accountSection: 'Tài khoản', offlineSync: 'Ngoại tuyến và đồng bộ', signedInSecurely: 'Phiên đăng nhập được lưu trong vùng bảo mật của thiết bị.',
    networkChecking: 'Đang kiểm tra kết nối…', networkOnline: 'Đang có kết nối mạng', networkOffline: 'Đang ngoại tuyến', pendingOperations: 'Thao tác chờ đồng bộ', noPendingOperations: 'Không có thao tác đang chờ của tài khoản này.',
    syncNow: 'Đồng bộ ngay', syncing: 'Đang đồng bộ…', syncComplete: 'Đã đồng bộ các thao tác của tài khoản này.', syncConflict: 'Có thao tác xung đột phiên bản. Hãy mở lịch thuốc, tải dữ liệu mới nhất và xem lại trước khi gửi.',
    logout: 'Đăng xuất', switchAccount: 'Đổi tài khoản', logoutTitle: 'Đăng xuất tài khoản?', logoutBody: 'Phiên và bản lưu thao tác trên thiết bị sẽ bị xóa. Dữ liệu đã lưu trên máy chủ không bị xóa.',
    operationCreate: 'Tạo lịch thuốc', operationUpdate: 'Cập nhật lịch thuốc', operationStop: 'Dừng lịch thuốc', reviewConflict: 'Xem lại lịch',
    syncBeforeLogout: 'Đồng bộ rồi đăng xuất', logoutDiscard: 'Bỏ phần chưa gửi và đăng xuất', staySignedIn: 'Ở lại', discardNotice: 'Chỉ xóa bản chờ trên thiết bị; không hoàn tác thao tác máy chủ đã nhận. Thao tác chưa gửi sẽ mất.',
    sessionCacheCleared: 'Đã xóa phiên đăng nhập và dữ liệu chờ cục bộ.', pendingSyncFailed: 'Chưa đồng bộ xong. Giữ phiên đăng nhập để thử lại hoặc xác nhận bỏ thao tác chờ.',
    helpTitle: 'Trợ giúp HealMata', helpIntro: 'Đây là trang trợ giúp mẫu cho Flow 01.', helpLogin: 'Đăng nhập mẫu: mai@example.com hoặc minh@example.com.', helpPassword: 'Mật khẩu mẫu cần có ít nhất 6 ký tự.', helpPending: 'Kênh hỗ trợ thật sẽ được bổ sung khi có địa chỉ được duyệt.', back: 'Quay lại',
  },
  en: {
    welcome: 'Welcome to HealMata', loginGreeting: 'Welcome back', loginSubtitle: 'Care for your health, every day.',
    email: 'Email', password: 'Password', login: 'Log in', loggingIn: 'Signing in…', forgotPassword: 'Forgot password?',
    orContinue: 'Or continue with', createAccount: 'Create an account with email', help: 'Help',
    termsContinue: 'By continuing, you have read the terms.', invalidLogin: 'Enter a valid email and a password with at least 6 characters.',
    demoCredentials: 'This prototype supports mai@example.com or minh@example.com. Use any password with at least 6 characters.',
    genericLoginError: 'Unable to log in. Check your details or try again.', language: 'Language', vietnamese: 'Tiếng Việt', english: 'English', cancel: 'Cancel',
    signupTitle: 'Get started with HealMata', displayName: 'Display name', confirmPassword: 'Confirm password',
    acceptTerms: 'I have read the terms and privacy policy', create: 'Create account', haveAccount: 'Already have an account? Log in',
    termsTitle: 'Terms of Use', privacyTitle: 'Privacy information', sampleLegal: 'Sample content for this prototype.',
    readBeforeConfirm: 'Read before confirming', termsSample: 'Prototype terms of use', privacySample: 'Prototype privacy information',
    termsBodyOne: 'This prototype is for testing the interface and workflows. Accounts, appointments, payments and calls are simulated; no real service or money transaction is created',
    termsBodyTwo: 'The displayed data is sample data. Enter fictional information only. This content explains the prototype; official service terms will be provided when the product is launched.',
    privacyBodyOne: 'Test progress is saved in this browser`s localStorage on this device. The prototype does not send data to a backend or activate a real camera or microphone.',
    privacyBodyTwo: 'Use Reset all outside the app to reset the sample data. You manage downloaded files. The official privacy policy and retention rules must be completed before launch',
    legalDone: 'Done reading, return to form', close: 'Close',
    nameRequired: 'Enter a display name.', invalidEmail: 'Enter a valid email address.', passwordMin: 'The sample password must have at least 6 characters.',
    passwordMismatch: 'The passwords do not match.', acceptPolicy: 'Read and accept the terms to continue.',
    findAccount: 'Recover your account', recoveryDescription: 'Enter your email to receive instructions. The response will not reveal whether the email exists.',
    sendInstructions: 'Send instructions', backToLogin: 'Back to log in',
    checkInbox: 'Check your inbox', codeSent: 'A code was sent to', sampleCode: 'Sample verification code', verifyEmail: 'Verify email', resendCode: 'Resend code', editEmail: 'Edit email',
    wrongCode: 'Incorrect sample code. Use 123456.', resentCode: 'Sample code 123456 sent again.',
    newPassword: 'Create a new password', recoveryCode: 'Sample recovery code', saveChanges: 'Save changes',
    emailExists: 'This email already has an account', verifyExisting: 'Verify your existing account before linking with',
    existingEmail: 'Existing account email', verifyAndLink: 'Verify and link', cancelLink: 'Cancel linking',
    verifyError: 'Enter a valid email and password to verify.',
    demoAccountLinkError: 'This prototype supports mai@example.com or minh@example.com with a password of at least 6 characters.',
    checkingSession: 'Checking session', preparingAccount: 'HealMata is preparing the right account for you.',
    firstSetupTitle: 'Let HealMata know what to call you', timezone: 'Care timezone', vietnamTimezone: 'Vietnam · UTC+07:00', singaporeTimezone: 'Singapore · UTC+08:00', saveContinue: 'Save and continue',
    today: 'Today', medicine: 'Medicine', health: 'Health', family: 'Family', personal: 'Profile',
    notifications: 'Notifications', noNewNotifications: 'You have no new notifications.', profile: 'Switch profile', greeting: 'Hello',
    howAreYou: 'How are you today?', dailyCare: 'A little care, every day.', recordHealth: 'Record health information',
    todaySchedule: 'Today’s schedule', seeAll: 'See all', notConfirmed: 'Not confirmed', medicineA: 'Medicine A', medicineDetails: '08:00 · As you entered',
    yourTracking: 'Your tracking', healthEntries: 'Record health information', chartsReports: 'Charts & reports', reminderSettings: 'Reminder settings',
    careTogether: 'Care together', familyConnections: 'Family connections', shareWithinScope: 'Share within your chosen scope', careTasks: 'Care tasks', handoffClearly: 'Clear task acceptance and handoffs', doctorConsult: 'Consult a doctor', chooseDoctor: 'Choose a suitable doctor and time',
    homeTabOnly: 'You are viewing the FE interface for Flow 01.', otherFlow: 'This screen belongs to another prototype flow.',
    personalTitle: 'Personal', accountSection: 'Account', offlineSync: 'Offline and sync', signedInSecurely: 'Your session is stored in the device secure storage.',
    networkChecking: 'Checking connection…', networkOnline: 'Connected to the network', networkOffline: 'Offline', pendingOperations: 'Pending operations', noPendingOperations: 'There are no pending operations for this account.',
    syncNow: 'Sync now', syncing: 'Syncing…', syncComplete: 'This account’s pending operations were synced.', syncConflict: 'A version conflict needs review. Open the medication schedule, reload the latest data, and review before submitting again.',
    logout: 'Log out', switchAccount: 'Switch account', logoutTitle: 'Log out of this account?', logoutBody: 'The session and local pending copies will be cleared. Data already saved on the server will remain.',
    operationCreate: 'Create medication schedule', operationUpdate: 'Update medication schedule', operationStop: 'Stop medication schedule', reviewConflict: 'Review schedule',
    syncBeforeLogout: 'Sync and log out', logoutDiscard: 'Discard unsent changes and log out', staySignedIn: 'Stay signed in', discardNotice: 'This removes only the local pending copy; it cannot undo an operation the server already accepted. Unsent changes will be lost.',
    sessionCacheCleared: 'The session and local pending data were cleared.', pendingSyncFailed: 'Sync is incomplete. Stay signed in to retry, or confirm that you want to discard the pending operation.',
    helpTitle: 'HealMata Help', helpIntro: 'This is the sample Help page for Flow 01.', helpLogin: 'Sample login: mai@example.com or minh@example.com.', helpPassword: 'The sample password must contain at least 6 characters.', helpPending: 'A real support channel will be added when an approved destination is available.', back: 'Back',
  },
} as const;

type MessageKey = keyof typeof messages.vi;
type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (key: MessageKey) => string };

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('vi');

  useEffect(() => {
    void readStoredValue(LANGUAGE_KEY)
      .then((saved) => { if (saved === 'vi' || saved === 'en') setLanguageState(saved); })
      .catch(() => undefined);
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    void writeStoredValue(LANGUAGE_KEY, next).catch(() => undefined);
  }, []);

  const t = useCallback((key: MessageKey) => messages[language][key], [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used within LanguageProvider');
  return value;
}

