import { colors } from '../../../theme';
import { Text } from 'react-native';
import type { ReactNode } from 'react';
import { FamilyAction, FamilyCard, FamilyInfoRow } from '../components/FamilyFlowUI';

export function ReviewFamilyInviteScreen({ name, email, ownerName, scopes, en, onCreate, onBack }: {
  name: string;
  email: string;
  ownerName: string;
  scopes: string[];
  en: boolean;
  onCreate: () => void;
  onBack: () => void;
}) {
  const has = (...terms: string[]) =>
    scopes.some(scope => terms.some(term => scope.toLocaleLowerCase().includes(term)));

  const write = has('nhập hộ', 'on your behalf', 'can enter');

  return (
    <FamilyCard>
      <TextTitle>{ownerName} → {name}</TextTitle>
      <FamilyInfoRow label={en ? 'Recipient' : 'Người nhận'} value={email} />
      <FamilyInfoRow
        label={en ? 'Data' : 'Dữ liệu'}
        value={en ? 'Selected medication and health data' : 'Thuốc và sức khỏe đã chọn'}
      />
      <FamilyInfoRow
        label={en ? 'On your behalf' : 'Nhập hộ'}
        value={write ? (en ? 'Allowed' : 'Cho phép') : (en ? 'Not allowed' : 'Không cho phép')}
      />
      <FamilyInfoRow
        label={en ? 'Activation' : 'Kích hoạt'}
        value={en
          ? `${name} accepts → ${ownerName} confirms the correct recipient`
          : `${name} nhận → ${ownerName} xác nhận đúng người`}
      />
      <FamilyAction label={en ? 'Create invitation' : 'Tạo lời mời'} onPress={onCreate} />
      <FamilyAction label={en ? 'Back to permissions' : 'Quay lại chọn quyền'} onPress={onBack} variant="ghost" />
    </FamilyCard>
  );
}

function TextTitle({ children }: { children: ReactNode }) {
  return (
    <Text style={{ color: 'colors.textPrimary', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 13 }}>
      {children}
    </Text>
  );
}
