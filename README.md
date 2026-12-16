# HealMata – Frontend Mobile

## 1. Công nghệ sử dụng

| Công nghệ / thư viện | Vai trò |
|---|---|
| React Native | Xây dựng ứng dụng di động đa nền tảng |
| Expo SDK 58 | Môi trường phát triển và chạy ứng dụng React Native |
| TypeScript | Ngôn ngữ lập trình, bổ sung kiểm tra kiểu dữ liệu |
| Expo Router | Điều hướng màn hình theo cấu trúc thư mục |
| React Hooks | Quản lý state, side effects và vòng đời màn hình |
| Expo SecureStore | Lưu trữ dữ liệu nhạy cảm/thiết lập cục bộ an toàn |
| Expo FileSystem | Lưu tệp báo cáo HTML/PDF trên thiết bị |
| Expo Print | Kết xuất báo cáo HTML thành PDF |
| Expo Sharing | Mở bảng chia sẻ để lưu/chia sẻ tệp báo cáo |
| Expo Network | Kiểm tra trạng thái kết nối mạng |
| @react-native-google-signin/google-signin | Tích hợp thư viện đăng nhập Google |
| @react-native-community/datetimepicker | Chọn ngày/giờ |
| Expo Font + Google Fonts | Tải và sử dụng font Be Vietnam Pro, Inter |
| Expo Status Bar / Safe Area Context | Điều chỉnh status bar và vùng hiển thị an toàn |

Phiên bản dependency chi tiết được khai báo trong file `package.json`. Cấu hình ứng dụng nằm trong `app.json` và `app.config.js`.

## 2. Thư viện và các công cụ cần cài đặt

### 2.1. Yêu cầu môi trường

| Công cụ | Mục đích |
|---|---|
| Node.js và npm | Cài đặt package và chạy dự án |
| Git | Clone source code và quản lý phiên bản |
| Android Studio + Android SDK | Chạy ứng dụng trên Android Emulator hoặc thiết bị Android |
| Expo Go hoặc Development Build | Chạy thử ứng dụng Expo; một số chức năng native như Google Sign-In cần Development Build phù hợp |
| Visual Studio Code (khuyến nghị) | Đọc và chỉnh sửa source code |

### 2.2. Các thư viện cần cài

Các dependency dưới đây được lấy từ `package.json` của dự án. Sau khi kéo cập nhật Flow 12, chạy `npm install` để đồng bộ `package-lock.json` với các dependency mới; các lần cài tiếp theo có thể dùng `npm ci` sau khi lockfile đã được cập nhật và commit.

| Nhóm | Package | Công dụng |
|---|---|---|
| Core | `expo` | Nền tảng Expo |
| Core | `react`, `react-native` | Xây dựng giao diện ứng dụng |
| Navigation | `expo-router` | Điều hướng theo cấu trúc file |
| Native modules | `expo-constants`, `expo-linking`, `expo-status-bar` | Thông tin ứng dụng, deep link và status bar |
| Native modules | `expo-secure-store` | Lưu dữ liệu cục bộ an toàn |
| Native modules | `expo-file-system`, `expo-print`, `expo-sharing` | Ghi tệp HTML, tạo PDF và chia sẻ tệp báo cáo Flow 12 |
| Native modules | `expo-network` | Kiểm tra trạng thái mạng |
| Native modules | `expo-font` | Nạp font chữ |
| Native modules | `expo-crypto` | Hỗ trợ chức năng mã hóa/tiện ích mật mã |
| Native modules | `expo-dev-client` | Tạo môi trường Development Build |
| Native modules | `@react-native-community/datetimepicker` | Chọn ngày và giờ |
| Native modules | `@react-native-google-signin/google-signin` | Đăng nhập Google |
| UI | `react-native-safe-area-context` | Xử lý vùng an toàn trên thiết bị |
| UI | `react-native-screens` | Tối ưu màn hình điều hướng |
| Fonts | `@expo-google-fonts/be-vietnam-pro`, `@expo-google-fonts/inter` | Font Be Vietnam Pro và Inter |
| Development | `typescript`, `@types/react` | Kiểm tra kiểu dữ liệu TypeScript |


**Lưu ý:** Google Sign-In cần cấu hình OAuth Client ID và cấu hình native tương ứng với Android/iOS. Cài package thành công không có nghĩa đăng nhập Google đã hoạt động nếu thiếu cấu hình từ dự án và Backend. Với các native module, nên chạy bằng Development Build đã được build với cấu hình hiện tại; Expo Go có thể không hỗ trợ đầy đủ.

## 3. Cấu trúc Frontend

Mã nguồn ứng dụng được tổ chức chủ yếu trong thư mục `src/`:

```text
src/
├── app/
│   ├── (app)/                 # Các màn hình sau khi vào ứng dụng
│   │   ├── home.tsx           # Trang chủ
│   │   ├── medications.tsx    # Danh sách và quản lý lịch thuốc
│   │   ├── medication-log.tsx # Nhật ký uống thuốc
│   │   ├── health.tsx         # Thông tin sức khỏe
│   │   ├── family.tsx         # Chức năng gia đình
│   │   ├── personal.tsx       # Trang cá nhân
│   │   ├── profile-create.tsx# Tạo hồ sơ sức khỏe
│   │   └── help.tsx           # Trợ giúp
│   └── ...                    # Các route và layout khác
│
├── components/                # Component giao diện dùng chung
│   ├── AppScreenHeader.tsx
│   ├── AppBottomNavigation.tsx
│   ├── AppCard.tsx
│   ├── AppConfirmDialog.tsx
│   ├── AppInfoRow.tsx
│   └── ...
│
├── features/
│   ├── auth/                  # Xác thực, tài khoản và hồ sơ
│   │   ├── api/               # API xác thực và hồ sơ
│   │   ├── components/        # Component thuộc luồng xác thực
│   │   ├── hooks/
│   │   ├── screens/
│   │   ├── services/
│   │   ├── stores/            # Trạng thái tài khoản/đăng nhập
│   │   └── ...
│   ├── medications/           # Nghiệp vụ lịch uống thuốc
│   │   ├── medicationApi.ts
│   │   ├── medicationMockRepository.ts
│   │   └── pendingOperations.ts
│   ├── family/                # Nghiệp vụ gia đình
│   └── medication-log/        # Nghiệp vụ nhật ký uống thuốc
│
├── i18n/                      # Cấu hình đa ngôn ngữ
├── navigation/                # Thành phần/hỗ trợ điều hướng
├── services/                  # Dịch vụ dùng chung
├── stores/                    # Trạng thái dùng chung
├── hooks/                     # Custom hooks
├── constants/                 # Hằng số
└── theme/                     # Màu sắc và giao diện
```

### Nguyên tắc tổ chức

- **app/**: định nghĩa màn hình và route điều hướng.
- **components/**: chứa các thành phần giao diện có thể tái sử dụng.
- **features/**: phân chia mã nguồn theo từng nghiệp vụ, ví dụ xác thực, lịch thuốc, gia đình.
- **api/**: tập trung các hàm giao tiếp với Backend theo từng module.
- **stores/**: quản lý trạng thái dùng chung.
- **theme/** và **i18n/**: quản lý giao diện và ngôn ngữ.

## 4. Các chức năng đã triển khai trong Frontend

Danh sách dưới đây mô tả chức năng có màn hình hoặc phần xử lý tương ứng trong source code. Việc một chức năng đã có mã nguồn không đồng nghĩa toàn bộ luồng Backend/Production đã được nghiệm thu; các nội dung cần kiểm tra tích hợp được ghi chú riêng.

### 4.1. Xác thực và tài khoản

- Xây dựng các màn hình thuộc luồng xác thực.
- Có module API dành cho xác thực và hồ sơ người dùng.
- Có Auth Store để lưu và truy xuất trạng thái tài khoản hiện tại.
- Tích hợp thư viện Google Sign-In.
- Sử dụng SecureStore cho dữ liệu phiên/thiết lập cần lưu trên thiết bị.

**File/module tham chiếu:** `src/features/auth/`

### 4.2. Trang chủ

- Xây dựng màn hình trang chủ.
- Lấy thông tin người dùng và hồ sơ sức khỏe hiện tại.
- Gọi API lấy danh sách lịch uống thuốc.
- Lọc lịch thuốc cần hiển thị theo ngày hiện tại và quy tắc lặp.
- Tải lại lịch khi người dùng quay lại trang chủ.
- Hiển thị trạng thái tải dữ liệu và lỗi khi không lấy được dữ liệu.

**File tham chiếu:** `src/app/(app)/home.tsx`

### 4.3. Quản lý lịch uống thuốc

- Xây dựng màn hình danh sách lịch uống thuốc.
- Gọi API để lấy dữ liệu lịch thuốc theo hồ sơ sức khỏe.
- Hỗ trợ các loại lặp lịch: một lần, hằng ngày và theo các ngày trong tuần.
- Xử lý luồng tạo mới và chỉnh sửa lịch thuốc.
- Có xử lý các trạng thái lỗi từ API như hết phiên đăng nhập, không đủ quyền, dữ liệu không tồn tại hoặc xung đột phiên bản.
- Có module lưu thao tác đang chờ để phục vụ xử lý đồng bộ khi cần.

**File/module tham chiếu:**
- `src/app/(app)/medications.tsx`
- `src/features/medications/medicationApi.ts`
- `src/features/medications/pendingOperations.ts`

### 4.4. Nhật ký uống thuốc

- Có màn hình riêng cho nhật ký uống thuốc.
- Phục vụ việc xem và theo dõi thông tin liên quan đến các lần uống thuốc.

**File tham chiếu:** `src/app/(app)/medication-log.tsx`

### 4.5. Hồ sơ và thông tin sức khỏe

- Có màn hình thông tin sức khỏe.
- Có màn hình tạo hồ sơ sức khỏe.
- Có API lấy danh sách hồ sơ.
- Phân biệt mã tài khoản đăng nhập và mã hồ sơ sức khỏe khi thao tác với dữ liệu liên quan.

**File/module tham chiếu:**
- `src/app/(app)/health.tsx`
- `src/app/(app)/profile-create.tsx`
- `src/features/auth/api/profileApi.ts`

### 4.6. Gia đình

- Có màn hình chức năng gia đình.
- Tổ chức module riêng cho nghiệp vụ gia đình.

**File/module tham chiếu:** `src/app/(app)/family.tsx`, `src/features/family/`

### 4.7. Trang cá nhân và giao diện dùng chung

- Xây dựng trang cá nhân.
- Hiển thị và tải danh sách hồ sơ.
- Có tùy chọn điều chỉnh cỡ chữ và lưu thiết lập trên thiết bị.
- Hiển thị trạng thái kết nối mạng.
- Có các component dùng chung như header, bottom navigation, card, dialog và toast.
- Có cấu hình hỗ trợ đa ngôn ngữ.

**File/module tham chiếu:**
- `src/app/(app)/personal.tsx`
- `src/components/`
- `src/i18n/`
- `src/theme/`

### 4.8. Flow 12 – Phân tích và tạo báo cáo sức khỏe

- Chọn kỳ phân tích 3, 7, 30, 60 hoặc 90 ngày.
- Tổng hợp dữ liệu hỏi đáp sức khỏe, giấc ngủ, năng lượng, vận động, căng thẳng và biểu hiện sức khỏe.
- Xem trước báo cáo, thiết lập phạm vi dữ liệu, tạo báo cáo và theo dõi tiến trình.
- Lưu snapshot báo cáo trên thiết bị, xem danh sách báo cáo đã tạo và mở chi tiết snapshot.
- Có các bước riêng để xem báo cáo AI đầy đủ, truy xuất toàn bộ bản ghi nguồn trong snapshot và rà soát thông tin trước khi tải/chia sẻ.
- Báo cáo đầy đủ gồm tổng quan, điểm theo dõi, biểu đồ giấc ngủ/năng lượng, biểu hiện, tín hiệu, yếu tố cùng xuất hiện, kế hoạch gợi ý và định hướng trao đổi với chuyên gia.
- Xuất báo cáo HTML hoặc PDF với biểu đồ SVG nhúng trực tiếp và bảng dữ liệu snapshot; hệ điều hành mở bảng chia sẻ để người dùng lưu tệp hoặc gửi sang ứng dụng khác.
- Bộ dữ liệu mẫu Flow 12 chỉ được khởi tạo một lần cho hồ sơ để phục vụ kiểm thử; khi người dùng xóa dữ liệu mẫu, màn hình không tự động tạo lại dữ liệu đã xóa.
- Hiện tại phần phân tích dùng dữ liệu tĩnh và quy tắc tổng hợp cục bộ để kiểm thử Frontend. Chưa kết nối AI Backend thực tế vì tài liệu API bàn giao hiện chưa công bố endpoint Flow 12. Không gửi dữ liệu sức khỏe lên nhà cung cấp AI bên thứ ba.

**File tham chiếu:** `src/app/(app)/health-reports.tsx`

**Lưu ý cài đặt:** Sau khi cập nhật nhánh, chạy `npm install` để đồng bộ `package-lock.json` với các package Expo mới. Sau đó chạy `npx expo install --check` và `npm run typecheck`.

### 4.9. Tổng hợp các Flow đã triển khai và tình trạng tích hợp Backend API

Bảng dưới đây phân biệt rõ **đã có giao diện/xử lý Frontend** và **đã gọi API Backend**. Trạng thái được ghi nhận theo source code trên nhánh `main`, không đồng nghĩa toàn bộ nghiệp vụ đã được Backend nghiệm thu.

| Flow / nghiệp vụ | Nội dung Frontend đã triển khai | Tình trạng Backend API |
|---|---|---|
| Xác thực và tài khoản | Các màn hình xác thực, quản lý phiên đăng nhập, khôi phục phiên và trạng thái người dùng; có tích hợp thư viện Google Sign-In | **Có API.** Module `authApi.ts` gọi các endpoint đăng ký, đăng nhập email/social, xác minh email, kiểm tra/khôi phục phiên, liên kết nhà cung cấp và khôi phục tài khoản. Việc Google Sign-In chạy hoàn chỉnh còn phụ thuộc cấu hình OAuth/native và Backend. |
| Hồ sơ sức khỏe | Tạo và chọn hồ sơ; hiển thị danh sách hồ sơ ở các màn hình liên quan | **Có API một phần.** `profileApi.ts` gọi `GET /profiles` và `POST /profiles`; màn hình trang cá nhân tải danh sách hồ sơ từ Backend. |
| Trang chủ và lịch thuốc hôm nay | Tải lịch thuốc, lọc lịch cần uống theo ngày hiện tại, loại lặp và trạng thái; tải lại khi quay lại màn hình | **Có API.** Trang chủ gọi API danh sách lịch thuốc qua `medicationApi.list()`, sử dụng `profileId` để truy vấn. |
| Flow 02 – Quản lý lịch uống thuốc | Danh sách, xem chi tiết, tạo mới, chỉnh sửa và dừng lịch; hỗ trợ lịch một lần, hằng ngày và theo ngày trong tuần; xử lý lỗi và thao tác chờ đồng bộ | **Có API Backend.** `medicationApi.ts` triển khai `GET` danh sách/chi tiết, `POST` tạo mới, `PATCH` cập nhật và `POST` dừng lịch tại nhóm endpoint `/profiles/{profileId}/medication-schedules`. Có gửi `Idempotency-Key` cho các thao tác ghi. |
| Nhật ký uống thuốc | Màn hình chi tiết lần uống, lịch sử và luồng hiệu chỉnh/đánh giá ghi nhận | **Tích hợp một phần.** Có sử dụng API lịch thuốc để lấy thông tin lịch; dữ liệu xác nhận lần uống/biên nhận hiện được lưu cục bộ bằng Expo SecureStore (khóa `HEALMATA_MEDICATION_RECEIPTS_{profileId}`). Chưa thể hiện API Backend riêng để lưu/đọc nhật ký uống thuốc trong phần mã đã kiểm tra. |
| Ghi nhận sức khỏe | Màn hình nhập, xem và quản lý các chỉ số/ghi nhận sức khỏe; có dữ liệu mẫu phục vụ giao diện | **Chưa tích hợp API Backend trong màn hình hiện tại.** Dữ liệu và bản nháp đang được lưu cục bộ bằng Expo SecureStore (các khóa `HEALMATA_HEALTH_*`). |
| Gia đình và chia sẻ quyền | Giao diện tạo/nhận lời mời, chấp nhận/từ chối, quản lý kết nối và quyền chia sẻ | **Chưa tích hợp API Backend trong màn hình hiện tại.** Dữ liệu lời mời đang đi qua `familyInviteStorage` và lưu cục bộ trên thiết bị. |
| Trang cá nhân và thiết lập | Hiển thị thông tin tài khoản, tải danh sách hồ sơ, trạng thái mạng, cỡ chữ và thao tác đồng bộ các lịch thuốc đang chờ | **Có API một phần.** Danh sách hồ sơ lấy từ `profileApi.list()`; thiết lập cỡ chữ lưu cục bộ. Phần đồng bộ thao tác chờ sử dụng module `pendingOperations` của nghiệp vụ lịch thuốc. |

### 4.10. Các module API Backend hiện có

| Module | Endpoint / chức năng chính |
|---|---|
| `src/features/auth/api/authApi.ts` | `/auth/registrations`, `/auth/sign-in/email`, `/auth/sign-in/social`, `/auth/email-verifications`, `/auth/session`, `/auth/session/restore`, `/auth/recovery` và các endpoint xác minh/khôi phục/liên kết tài khoản |
| `src/features/auth/api/profileApi.ts` | `GET /profiles`, `POST /profiles` |
| `src/features/medications/medicationApi.ts` | `GET /profiles/{profileId}/medication-schedules`, lấy chi tiết lịch, tạo, cập nhật và dừng lịch thuốc |
