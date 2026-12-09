import { FamilyAction, FamilyCard, FamilyCardTitle, FamilyInfoRow } from '../components/FamilyFlowUI';

export function ReviewFamilyInviteScreen({ name, email, scopeSummary, write, en, onCreate, onBack }: {
  name: string; email: string; scopeSummary: string; write: boolean; en: boolean; onCreate: () => void; onBack: () => void;
}) {
  return <FamilyCard>
    <FamilyCardTitle>{en ? 'Review invitation' : 'Xem lại lời mời'}</FamilyCardTitle>
    <FamilyInfoRow label={en ? 'Sharer' : 'Người chia sẻ'} value={en ? 'Ngoc Mai' : 'Ngọc Mai'} />
    <FamilyInfoRow label={en ? 'Recipient' : 'Người nhận'} value={name} />
    <FamilyInfoRow label="Email" value={email} />
    <FamilyInfoRow label={en ? 'Scope' : 'Phạm vi'} value={scopeSummary} />
    <FamilyInfoRow label={en ? 'On your behalf' : 'Nhập hộ'} value={write ? (en ? 'Allowed' : 'Cho phép') : (en ? 'Not allowed' : 'Không cho phép')} />
    <FamilyInfoRow label={en ? 'Activation' : 'Kích hoạt'} value={en ? 'Recipient accepts → owner confirms' : 'Người nhận đồng ý → chủ hồ sơ xác nhận'} />
    <FamilyAction label={en ? 'Create invitation' : 'Tạo lời mời'} onPress={onCreate} />
    <FamilyAction label={en ? 'Back to permissions' : 'Quay lại chọn quyền'} onPress={onBack} variant="ghost" />
  </FamilyCard>;
}
