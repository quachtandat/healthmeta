import { Text } from 'react-native';
import type { ReactNode } from 'react';
import { FamilyAction, FamilyCard, FamilyInfoRow } from '../components/FamilyFlowUI';

export function ReviewFamilyInviteScreen({ name, email, scopes, en, onCreate, onBack }: {
  name: string; email: string; scopes: string[]; en: boolean; onCreate: () => void; onBack: () => void;
}) {
  const has = (...terms: string[]) => scopes.some(scope => terms.some(term => scope.toLocaleLowerCase().includes(term)));
  const data = [
    has('lịch thuốc', 'medication schedules') ? (en ? 'Medication schedules' : 'Lịch thuốc') : '',
    has('ghi nhận thuốc', 'medication records') ? (en ? 'Medication records' : 'Ghi nhận thuốc') : '',
    has('sức khỏe', 'health records', 'dữ liệu sức khỏe') ? (en ? 'Health records' : 'Sức khỏe') : '',
  ].filter(Boolean).join(' · ');
  const write = has('nhập hộ', 'on your behalf', 'can enter');
  return <FamilyCard>
    <TextTitle>{en ? 'Sharing direction' : 'Chiều chia sẻ'}</TextTitle>
    <FamilyInfoRow label={en ? 'From → to' : 'Ngọc Mai → người nhận'} value={name} />
    <FamilyInfoRow label={en ? 'Recipient' : 'Người nhận'} value={email} />
    <FamilyInfoRow label={en ? 'Selected data' : 'Dữ liệu đã chọn'} value={data || (en ? 'No data selected' : 'Chưa chọn dữ liệu')} />
    <FamilyInfoRow label={en ? 'On your behalf' : 'Nhập hộ'} value={write ? (en ? 'Allowed' : 'Cho phép') : (en ? 'Not allowed' : 'Không cho phép')} />
    <FamilyInfoRow label={en ? 'Activation' : 'Kích hoạt'} value={en ? 'Recipient accepts → owner confirms the correct person' : `${name} nhận → Ngọc Mai xác nhận đúng người`} />
    <FamilyAction label={en ? 'Create invitation' : 'Tạo lời mời'} onPress={onCreate} />
    <FamilyAction label={en ? 'Back to permissions' : 'Quay lại chọn quyền'} onPress={onBack} variant="ghost" />
  </FamilyCard>;
}

function TextTitle({ children }: { children: ReactNode }) {
  return <Text style={{ color: '#334844', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 13 }}>{children}</Text>;
}

