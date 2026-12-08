import { useCallback, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Doctor = { name: string; specialty: string; experience: string; rating: string; price: number };
type Booking = {
  id: string; status: 'pending' | 'confirmed' | 'cancelled'; doctorIndex: number; patient: string; date: string; slot: string; version: number;
  paymentStatus: 'none' | 'pending' | 'paid' | 'unknown' | 'failed'; paymentReference: string;
  refundStatus: 'none' | 'requested' | 'processing' | 'verified'; refundReference: string;
  packet: { shared: boolean; version: number; scope: string[] };
  session: { status: 'waiting' | 'connected' | 'interrupted' | 'ended'; mic: boolean; camera: boolean; serviceConfirmed: boolean };
  document: { status: 'draft' | 'published'; version: number; title: string; body: string; amendments: string[] };
};
type Stage = 'catalog' | 'doctor' | 'slot' | 'quote' | 'payment' | 'result' | 'list' | 'detail' | 'change-slot' | 'change-review' | 'refund' | 'prepare' | 'precheck' | 'session' | 'after' | 'document';
const doctors: Doctor[] = [
  { name: 'BS. Cindy Hoa', specialty: 'Nội tổng quát', experience: '15 năm kinh nghiệm', rating: '4.9', price: 240000 },
  { name: 'BS. Laura Kim', specialty: 'Chăm sóc ban đầu', experience: '9 năm kinh nghiệm', rating: '4.8', price: 240000 },
  { name: 'BS. Chris Tan', specialty: 'Y học gia đình', experience: '12 năm kinh nghiệm', rating: '4.7', price: 240000 },
];
const slots = ['09:00', '10:30', '14:30', '16:00'];
const green = '#167C70'; const ink = '#334844'; const keyFor = (id: string) => 'HEALMATA_APPOINTMENT_' + id;
const demoDate = '2026-10-28';
const emptyBooking = (): Booking | null => null;

export default function AppointmentsScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const account = user?.userId ?? 'local';
  const [stage, setStage] = useState<Stage>('catalog');
  const [query, setQuery] = useState('');
  const [doctorIndex, setDoctorIndex] = useState(0);
  const [patient, setPatient] = useState('Ngọc Mai');
  const [selectedSlot, setSelectedSlot] = useState('14:30');
  const [selectedDate, setSelectedDate] = useState(demoDate);
  const [booking, setBooking] = useState<Booking | null>(emptyBooking());
  const [packetScope, setPacketScope] = useState<string[]>(['medicine', 'health']);
  const [network, setNetwork] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(keyFor(account));
      setBooking(raw ? JSON.parse(raw) as Booking : null);
    } catch { setBooking(null); }
  }, [account]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const persist = async (next: Booking | null) => {
    setBooking(next);
    if (next) await SecureStore.setItemAsync(keyFor(account), JSON.stringify(next));
    else await SecureStore.deleteItemAsync(keyFor(account));
  };
  const openDoctor = (index: number) => { setDoctorIndex(index); setStage('doctor'); setError(''); };
  const chooseSlot = (forChange = false) => { setSelectedDate(demoDate); setSelectedSlot(forChange && booking ? booking.slot : '14:30'); setStage(forChange ? 'change-slot' : 'slot'); };
  const holdSlot = () => { setError(''); setStage('quote'); };
  const confirmQuote = () => { if (!__DEV__) { setError('Kênh giữ chỗ và thanh toán thật chưa được tích hợp.'); return; } setStage('payment'); };
  const beginPayment = async () => {
    if (!__DEV__) { setError('Kênh thanh toán thật chưa được tích hợp.'); return; }
    const next: Booking = {
      id: 'HM-2810-' + String(Date.now()).slice(-3), status: 'pending', doctorIndex, patient, date: selectedDate, slot: selectedSlot, version: 1,
      paymentStatus: 'pending', paymentReference: 'PAY-' + Date.now(), refundStatus: 'none', refundReference: '',
      packet: { shared: false, version: 1, scope: [] },
      session: { status: 'waiting', mic: true, camera: true, serviceConfirmed: false },
      document: { status: 'draft', version: 1, title: 'Tóm tắt buổi tư vấn', body: 'Ghi lại nội dung trao đổi trong buổi tư vấn theo mẫu.', amendments: [] },
    };
    await persist(next);
    setStage('result');
  };
  const verifyPayment = async (result: 'paid' | 'unknown' | 'failed') => {
    if (!booking || !__DEV__) return;
    const next = { ...booking, status: result === 'paid' ? 'confirmed' as const : result === 'failed' ? 'cancelled' as const : 'pending' as const, paymentStatus: result, paymentReference: booking.paymentReference || 'PAY-DEMO-001' };
    await persist(next);
    setStage('result');
  };
  const cancelPayment = async () => {
    if (!booking) return;
    await persist({ ...booking, status: 'cancelled', paymentStatus: 'failed' });
    setStage('result');
  };
  const confirmReschedule = async () => {
    if (!booking || booking.status !== 'confirmed') { setError('Chỉ lịch đã xác nhận mới có thể đổi.'); return; }
    if (!__DEV__) { setError('Backend hiện chưa cung cấp API đổi lịch.'); return; }
    await persist({ ...booking, date: selectedDate, slot: selectedSlot, version: booking.version + 1 });
    setStage('detail');
  };
  const cancelBooking = () => {
    if (!booking || booking.status !== 'confirmed') return;
    Alert.alert('Xác nhận hủy lịch?', 'Lịch sẽ bị hủy trong bản mô phỏng. Yêu cầu hoàn tiền được theo dõi riêng; chưa có nghĩa tiền đã về.', [
      { text: 'Giữ lịch hiện tại', style: 'cancel' },
      { text: 'Hủy lịch và gửi yêu cầu hoàn', style: 'destructive', onPress: () => {
        const next = { ...booking, status: 'cancelled' as const, refundStatus: 'requested' as const, refundReference: 'RF-' + Date.now(), version: booking.version + 1 };
        void persist(next); setStage('refund');
      } },
    ]);
  };
  const pollRefund = async () => {
    if (!booking) return;
    const status = booking.refundStatus === 'requested' ? 'processing' : booking.refundStatus === 'processing' ? 'verified' : booking.refundStatus;
    await persist({ ...booking, refundStatus: status });
  };
  const sharePacket = async () => {
    if (!booking || !packetScope.length) { setError('Chọn ít nhất một nguồn dữ liệu.'); return; }
    const next = { ...booking, packet: { shared: true, version: booking.packet.version + 1, scope: packetScope } };
    await persist(next); setStage('precheck');
  };
  const revokePacket = async () => { if (!booking) return; await persist({ ...booking, packet: { ...booking.packet, shared: false, version: booking.packet.version + 1 } }); };
  const joinSession = async () => {
    if (!booking || booking.status !== 'confirmed') { setError('Cần lịch đã xác nhận để tham gia.'); return; }
    if (!network) { setError('Chưa có kết nối. Kiểm tra mạng rồi thử lại cùng phiên.'); return; }
    await persist({ ...booking, session: { ...booking.session, status: 'connected' } });
    setStage('session');
  };
  const reconnect = async () => { if (!booking) return; await persist({ ...booking, session: { ...booking.session, status: booking.session.status === 'interrupted' ? 'connected' : 'interrupted' } }); };
  const leaveSession = async () => { if (!booking) return; await persist({ ...booking, session: { ...booking.session, status: 'ended' } }); setStage('after'); };
  const publishDocument = async () => {
    if (!booking || !__DEV__) return;
    await persist({ ...booking, document: { ...booking.document, status: 'published', version: booking.document.version + 1 } });
  };
  const shareDocument = async () => {
    if (!booking || booking.document.status !== 'published') return;
    await Share.share({ title: booking.document.title, message: booking.document.title + '\n' + booking.document.body + '\nPhiên bản ' + booking.document.version });
  };

  const title = stage === 'catalog' ? 'Tìm bác sĩ' : stage === 'doctor' ? 'Hồ sơ bác sĩ' : stage === 'slot' ? 'Chọn lịch tư vấn' : stage === 'quote' ? 'Xem lại lịch và chi phí' : stage === 'payment' ? 'Thanh toán' : stage === 'result' ? 'Kết quả đặt lịch' : stage === 'list' ? 'Lịch tư vấn của tôi' : stage === 'detail' ? 'Chi tiết lịch tư vấn' : stage === 'change-slot' || stage === 'change-review' ? 'Đổi lịch tư vấn' : stage === 'refund' ? 'Theo dõi hoàn tiền' : stage === 'prepare' ? 'Chuẩn bị buổi tư vấn' : stage === 'precheck' ? 'Kiểm tra thiết bị' : stage === 'session' ? 'Buổi tư vấn' : stage === 'after' ? 'Sau buổi tư vấn' : 'Tài liệu tư vấn';
  const selectedDoctor = doctors[booking?.doctorIndex ?? doctorIndex];

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={styles.header}><Pressable onPress={() => stage === 'catalog' ? router.back() : setStage(stage === 'doctor' ? 'catalog' : stage === 'slot' ? 'doctor' : stage === 'quote' ? 'slot' : stage === 'payment' ? 'quote' : stage === 'change-slot' ? 'detail' : stage === 'change-review' ? 'change-slot' : stage === 'precheck' ? 'prepare' : stage === 'session' ? 'precheck' : stage === 'after' ? 'detail' : 'catalog')}><Text style={styles.back}>‹</Text></Pressable><Text style={styles.title}>{title}</Text><LanguagePicker placement="home" /></View>
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {stage === 'catalog' && <>
          <View style={styles.card}><Text style={styles.heroTitle}>Chọn người đồng hành</Text><Text style={styles.description}>Khám phá hồ sơ và lịch tư vấn phù hợp.</Text><TextInput value={query} onChangeText={setQuery} placeholder="Tên hoặc chuyên khoa" style={styles.input}/></View>
          {doctors.filter(item => !query || (item.name + item.specialty).toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(item => <Pressable key={item.name} style={styles.card} onPress={() => openDoctor(doctors.indexOf(item))}><View style={styles.row}><Text style={styles.cardTitle}>{item.name}</Text><Text style={styles.rating}>★ {item.rating}</Text></View><Text style={styles.description}>{item.specialty} · {item.experience}</Text><Text style={styles.price}>{item.price.toLocaleString('vi-VN')} đ / 30 phút</Text><Text style={styles.link}>Xem hồ sơ ›</Text></Pressable>)}
          <Action label="Lịch tư vấn của tôi" secondary onPress={() => setStage('list')}/>
        </>}
        {stage === 'doctor' && <View style={styles.card}>
          <Text style={styles.eyebrow}>HỒ SƠ BÁC SĨ</Text><Text style={styles.heroTitle}>{doctors[doctorIndex].name}</Text><Text style={styles.description}>{doctors[doctorIndex].specialty} · {doctors[doctorIndex].experience}</Text><Info label="Đánh giá mẫu" value={doctors[doctorIndex].rating + '/5'}/><Info label="Hình thức" value="Tư vấn video · 30 phút"/><Info label="Phí tư vấn" value={doctors[doctorIndex].price.toLocaleString('vi-VN') + ' đ'}/><Info label="Ngôn ngữ" value="Tiếng Việt"/><Text style={styles.note}>Thông tin bác sĩ và đánh giá trong bản mẫu chưa phải chứng cứ xác minh chuyên môn hoặc kết quả điều trị.</Text><Action label="Chọn bác sĩ và xem lịch" onPress={() => chooseSlot(false)}/>
        </View>}
        {(stage === 'slot' || stage === 'change-slot') && <View style={styles.card}>
          <Text style={styles.cardTitle}>Chọn người được tư vấn</Text><View style={styles.chips}>{['Ngọc Mai'].map(name => <Pressable key={name} onPress={() => setPatient(name)} style={[styles.chip,patient===name&&styles.chipOn]}><Text style={[styles.chipText,patient===name&&styles.chipTextOn]}>{name}</Text></Pressable>)}</View>
          <Text style={styles.label}>Ngày tư vấn (YYYY-MM-DD)</Text><TextInput value={selectedDate} onChangeText={setSelectedDate} style={styles.input}/>
          <Text style={styles.label}>Khung giờ · Asia/Ho_Chi_Minh</Text><View style={styles.slots}>{slots.map(slot => <Pressable key={slot} onPress={() => setSelectedSlot(slot)} style={[styles.slot,selectedSlot===slot&&styles.slotOn]}><Text style={[styles.slotText,selectedSlot===slot&&styles.slotTextOn]}>{slot}</Text></Pressable>)}</View>
          <Info label="Thời lượng" value="30 phút"/><Info label="Bác sĩ" value={doctors[stage==='change-slot'&&booking?booking.doctorIndex:doctorIndex].name}/>
          <Action label={stage==='change-slot'?'Xem lại thay đổi':'Giữ chỗ và xem lại'} onPress={() => stage==='change-slot'?setStage('change-review'):holdSlot()}/>
        </View>}
        {stage === 'quote' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Xem lại trước khi tiếp tục</Text><Info label="Người được tư vấn" value={patient}/><Info label="Người đặt" value={user?.fullName || 'Ngọc Mai'}/><Info label="Bác sĩ" value={doctors[doctorIndex].name}/><Info label="Dịch vụ" value="Tư vấn video · 30 phút"/><Info label="Ngày giờ" value={selectedDate + ' · ' + selectedSlot + ' · Asia/Ho_Chi_Minh'}/><Info label="Giữ chỗ" value="Mô phỏng · hết hạn sau 5 phút"/><Info label="Tổng giá" value={doctors[doctorIndex].price.toLocaleString('vi-VN') + ' đ'}/><Text style={styles.note}>Chỗ giữ và quote trong bản mẫu chưa phải lịch đã xác nhận. Chính sách hủy/đổi cần được cung cấp từ nguồn đã duyệt.</Text><Action label="Xác nhận điều kiện và tiếp tục" onPress={confirmQuote}/>
        </View>}
        {stage === 'payment' && <View style={styles.card}>
          <Text style={styles.cardTitle}>Chuyển tới kênh thanh toán</Text><Info label="Mã quote" value="QUOTE-DEMO-001"/><Info label="Tổng tiền" value={doctors[doctorIndex].price.toLocaleString('vi-VN') + ' đ'}/><Text style={styles.note}>Không nhập thông tin thẻ hoặc mật khẩu thanh toán trong HealMata. Các nút bên dưới chỉ mô phỏng phản hồi từ cửa hàng.</Text><Action label="Mô phỏng đã thanh toán" onPress={() => void beginPayment()}/><Action label="Quay lại" secondary onPress={() => setStage('quote')}/>
        </View>}
        {stage === 'result' && booking && <View style={styles.card}>
          <Text style={styles.cardTitle}>{booking.status==='confirmed'?'Lịch tư vấn đã xác nhận':booking.paymentStatus==='pending'?'Đang xác minh thanh toán':booking.paymentStatus==='unknown'?'Chưa rõ kết quả thanh toán':'Chưa xác nhận lịch'}</Text><Info label="Mã lịch" value={booking.id}/><Info label="Trạng thái thanh toán" value={booking.paymentStatus}/><Info label="Tham chiếu thanh toán" value={booking.paymentReference}/><Info label="Trạng thái lịch" value={booking.status}/><Text style={styles.note}>Thanh toán thành công và lịch được xác nhận là hai điều kiện riêng. Kiểm tra trạng thái trước khi tiếp tục.</Text>{booking.paymentStatus==='pending'?<><Action label="Xác minh giao dịch hợp lệ" onPress={() => void verifyPayment('paid')}/><Action label="Kết quả chưa rõ" secondary onPress={() => void verifyPayment('unknown')}/><Action label="Thanh toán thất bại" ghost onPress={() => void cancelPayment()}/></>:null}<Action label="Xem lịch tư vấn" secondary onPress={() => setStage('detail')}/>
        </View>}
        {stage === 'list' && <View style={styles.card}><Text style={styles.cardTitle}>Lịch của bạn</Text>{booking?<Pressable onPress={() => setStage('detail')} style={styles.listRow}><Text style={styles.cardTitle}>{doctors[booking.doctorIndex].name}</Text><Text style={styles.description}>{booking.date} · {booking.slot} · {booking.status==='confirmed'?'Đã xác nhận':booking.status==='pending'?'Đang xử lý':'Đã hủy'}</Text><Text style={styles.link}>Xem chi tiết ›</Text></Pressable>:<Text style={styles.note}>Chưa có lịch tư vấn.</Text>}<Action label="Tìm bác sĩ" secondary onPress={() => setStage('catalog')}/></View>}
        {stage === 'detail' && booking && <View style={styles.card}><Text style={styles.cardTitle}>Lịch của bạn</Text><Info label="Mã lịch" value={booking.id}/><Info label="Bác sĩ" value={doctors[booking.doctorIndex].name}/><Info label="Người được tư vấn" value={booking.patient}/><Info label="Ngày giờ" value={booking.date+' · '+booking.slot+' · Asia/Ho_Chi_Minh'}/><Info label="Thanh toán" value={booking.paymentStatus}/><Info label="Trạng thái lịch" value={booking.status}/>{booking.status==='confirmed'?<><Action label="Chuẩn bị buổi tư vấn" onPress={() => setStage('prepare')}/><Action label="Đổi hoặc hủy lịch" secondary onPress={() => setStage('change-slot')}/></>:<Action label="Theo dõi xử lý tiền" secondary onPress={() => setStage('refund')}/>}<Action label="Tài liệu sau tư vấn" ghost onPress={() => setStage('document')}/><Action label="Gửi phản ánh về lịch" secondary onPress={() => router.push('/support')}/></View>}
        {stage === 'change-review' && booking && <View style={styles.card}><Text style={styles.cardTitle}>Lịch cũ → Lịch mới</Text><Info label="Lịch cũ" value={booking.date+' · '+booking.slot}/><Info label="Lịch mới" value={selectedDate+' · '+selectedSlot}/><Info label="Chênh lệch phí" value="0 đ · mẫu"/><Info label="Trạng thái" value="Chưa thay đổi lịch hiện hành"/><Action label="Xác nhận đổi lịch" onPress={() => void confirmReschedule()}/><Action label="Giữ lịch hiện tại" secondary onPress={() => setStage('detail')}/></View>}
        {stage === 'refund' && booking && <View style={styles.card}><Text style={styles.cardTitle}>Hoàn tiền lịch tư vấn</Text><Status label={booking.refundStatus==='requested'?'Đã nhận yêu cầu':booking.refundStatus==='processing'?'Đang xử lý':booking.refundStatus==='verified'?'Đã xác minh hoàn tiền':'Chưa có yêu cầu'}/><Info label="Tham chiếu" value={booking.refundReference||'Chưa có'}/><Info label="Số tiền" value={doctors[booking.doctorIndex].price.toLocaleString('vi-VN')+' đ'}/><Info label="Nguồn tiền" value="Kênh thanh toán ban đầu"/><Text style={styles.note}>Ngân hàng có thể ghi có sau thời điểm bên thanh toán xác nhận hoàn. Bản mẫu chỉ mô phỏng các lần cập nhật trạng thái.</Text>{booking.refundStatus!=='none'?<Action label="Kiểm tra cập nhật hoàn tiền" onPress={() => void pollRefund()}/>:<Text style={styles.note}>Chưa có yêu cầu hoàn tiền.</Text>}<Action label="Cần hỗ trợ" secondary onPress={() => router.push('/support')}/></View>}
        {stage === 'prepare' && booking && <View style={styles.card}><Text style={styles.cardTitle}>Dữ liệu cho buổi tư vấn</Text><Status label={booking.packet.shared?'Đã chia sẻ packet phiên bản '+booking.packet.version:'Chưa chia sẻ'}/>{[['medicine','Lịch thuốc hiện tại'],['health','Ghi nhận sức khỏe 7 ngày'],['report','Báo cáo tóm tắt sẵn sàng']].map(([key,label])=><Toggle key={key} label={label} value={packetScope.includes(key)} onChange={value=>setPacketScope(current=>value?[...current,key]:current.filter(item=>item!==key))}/>)}{booking.packet.shared?<Action label="Thu hồi quyền xem packet" danger onPress={() => void revokePacket()}/>:null}<Text style={styles.note}>Chỉ bác sĩ được phân công cho lịch này có thể xem packet đang hiệu lực. Chia sẻ không tạo quyền dài hạn cho hồ sơ.</Text><Action label="Xem lại và chia sẻ" onPress={() => void sharePacket()}/><Action label="Kiểm tra micro và camera" secondary onPress={() => setStage('precheck')}/></View>}
        {stage === 'precheck' && booking && <View style={styles.card}><Text style={styles.cardTitle}>Sẵn sàng tham gia?</Text><Info label="Micro" value={booking.session.mic?'Sẵn sàng':'Đang tắt'}/><Info label="Camera" value={booking.session.camera?'Sẵn sàng':'Đang tắt'}/><Info label="Mạng" value={network?'Kết nối ổn định':'Chưa kết nối'}/><Toggle label="Micro" value={booking.session.mic} onChange={value=>void persist({...booking,session:{...booking.session,mic:value}})}/><Toggle label="Camera" value={booking.session.camera} onChange={value=>void persist({...booking,session:{...booking.session,camera:value}})}/><Toggle label="Mô phỏng mạng ổn định" value={network} onChange={setNetwork}/><Action label="Tham gia buổi tư vấn" onPress={() => void joinSession()}/></View>}
        {stage === 'session' && booking && <View style={styles.card}><Text style={styles.cardTitle}>{selectedDoctor.name}</Text><View style={styles.video}><Text style={styles.videoIcon}>◉</Text><Text style={styles.videoLabel}>{booking.session.status==='interrupted'?'Kết nối gián đoạn · đang chờ nối lại':'Đang kết nối · Phiên tư vấn'}</Text></View><Info label="Micro" value={booking.session.mic?'Bật':'Tắt'}/><Info label="Camera" value={booking.session.camera?'Bật':'Tắt'}/><Action label="Mô phỏng gián đoạn / Nối lại" secondary onPress={() => void reconnect()}/><Action label="Rời phiên" danger onPress={() => void leaveSession()}/><Text style={styles.note}>Rời phòng không chứng minh dịch vụ đã hoàn tất. Bản mẫu không thu âm hoặc thu hình.</Text></View>}
        {stage === 'after' && booking && <View style={styles.card}><Text style={styles.cardTitle}>Kết quả phiên</Text><Info label="Kết nối" value={booking.session.status==='ended'?'Đã kết thúc':'Chưa kết thúc'}/><Info label="Dịch vụ" value={booking.session.serviceConfirmed?'Đã xác nhận hoàn tất':'Đang chờ xác nhận'}/><Info label="Tài liệu" value={booking.document.status==='published'?'Đã công bố':'Chưa có tài liệu công bố'}/><Action label="Xem tài liệu của bác sĩ" onPress={() => setStage('document')}/><Action label="Gửi phản ánh về buổi tư vấn" secondary onPress={() => router.push('/support')}/><Text style={styles.note}>Tài liệu tư vấn không tự tạo hoặc sửa lịch thuốc và dữ liệu sức khỏe của bạn.</Text>{__DEV__?<Action label="Mô phỏng bác sĩ công bố tài liệu" ghost onPress={() => void publishDocument()}/>:null}</View>}
        {stage === 'document' && booking && <View style={styles.card}><Text style={styles.cardTitle}>{booking.document.title}</Text>{booking.document.status!=='published'?<Text style={styles.note}>Tài liệu đang được chuẩn bị. Bạn chỉ xem được sau khi bác sĩ review và công bố.</Text>:<><Status label={'Đã công bố · v'+booking.document.version}/><Info label="Tác giả" value={doctors[booking.doctorIndex].name}/><Info label="Lịch" value={booking.id}/><Text style={styles.documentBody}>{booking.document.body}</Text><Action label="Chia sẻ tài liệu" onPress={() => void shareDocument()}/></>}<Action label="Phản ánh về tài liệu" secondary onPress={() => router.push('/support')}/></View>}
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}
function Info({label,value}:{label:string;value:string}){return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>}
function Action({label,onPress,secondary=false,danger=false,ghost=false}:{label:string;onPress:()=>void;secondary?:boolean;danger?:boolean;ghost?:boolean}){return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.action,secondary&&styles.secondary,danger&&styles.danger,ghost&&styles.ghost]}><Text style={[styles.actionText,(secondary||ghost)&&styles.secondaryText]}>{label}</Text></Pressable>}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:(value:boolean)=>void}){return <Pressable onPress={()=>onChange(!value)} style={styles.toggleRow}><Text style={styles.toggleLabel}>{label}</Text><View style={[styles.checkbox,value&&styles.checkboxOn]}>{value?<Text style={styles.check}>✓</Text>:null}</View></Pressable>}
function Status({label}:{label:string}){return <View style={styles.status}><Text style={styles.statusText}>{label}</Text></View>}
const styles=StyleSheet.create({background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,gap:10},back:{fontSize:34,color:green,lineHeight:38},title:{flex:1,fontSize:19,color:ink,fontFamily:'LatoBold'},content:{padding:19,paddingTop:8,paddingBottom:30,gap:12},card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#EDF1ED',borderRadius:23,padding:18},cardTitle:{fontSize:17,color:ink,fontFamily:'LatoBold',marginBottom:9},heroTitle:{fontSize:21,color:ink,fontFamily:'LatoBold'},description:{fontSize:13,lineHeight:21,color:'#526D63',fontFamily:'LatoRegular',marginTop:5},input:{minHeight:44,borderWidth:1,borderColor:'#DCE9E2',borderRadius:12,paddingHorizontal:12,color:ink,fontFamily:'LatoRegular',marginTop:12},rating:{color:'#B47A23',fontFamily:'LatoBold',fontSize:13},price:{color:green,fontFamily:'LatoBold',fontSize:15,marginTop:7},link:{color:green,fontFamily:'LatoBold',fontSize:13,marginTop:9},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},eyebrow:{color:green,fontFamily:'LatoBold',fontSize:10,letterSpacing:1,marginBottom:8},info:{minHeight:39,flexDirection:'row',justifyContent:'space-between',gap:10,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{flex:1,color:'#526D63',fontFamily:'LatoRegular',fontSize:13},infoValue:{flex:1.2,color:ink,fontFamily:'LatoRegular',fontSize:13,textAlign:'right'},note:{color:'#738781',fontFamily:'LatoRegular',fontSize:12,lineHeight:19,marginTop:11},action:{minHeight:48,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center',marginTop:11,paddingHorizontal:12},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:14,textAlign:'center'},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DCE9E2'},secondaryText:{color:green},danger:{backgroundColor:'#A63D3D'},ghost:{backgroundColor:'transparent'},chips:{flexDirection:'row',gap:8,marginTop:8},chip:{paddingHorizontal:15,paddingVertical:9,borderRadius:15,borderWidth:1,borderColor:'#DCE9E2'},chipOn:{backgroundColor:'#E5F5EE',borderColor:green},chipText:{color:'#526D63',fontFamily:'LatoRegular'},chipTextOn:{color:green,fontFamily:'LatoBold'},label:{color:'#526D63',fontFamily:'LatoBold',fontSize:13,marginTop:12,marginBottom:7},slots:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:8},slot:{paddingHorizontal:16,paddingVertical:12,borderRadius:13,borderWidth:1,borderColor:'#DCE9E2'},slotOn:{backgroundColor:'#E5F5EE',borderColor:green},slotText:{color:'#526D63',fontFamily:'LatoRegular'},slotTextOn:{color:green,fontFamily:'LatoBold'},listRow:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},status:{alignSelf:'flex-start',backgroundColor:'#FFF3D6',borderRadius:13,paddingHorizontal:10,paddingVertical:6,marginVertical:8},statusText:{color:green,fontFamily:'LatoBold',fontSize:12},toggleRow:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#EFF3EF'},toggleLabel:{color:'#526D63',fontFamily:'LatoRegular',fontSize:13},checkbox:{width:22,height:22,borderWidth:1.5,borderColor:'#B8C9BF',borderRadius:6,alignItems:'center',justifyContent:'center'},checkboxOn:{backgroundColor:green,borderColor:green},check:{color:'#fff',fontSize:14},video:{height:210,backgroundColor:'#DCECE4',borderRadius:18,alignItems:'center',justifyContent:'center',marginVertical:12},videoIcon:{fontSize:48,color:green},videoLabel:{color:ink,fontFamily:'LatoBold',fontSize:13,marginTop:9},documentBody:{color:'#526D63',fontFamily:'LatoRegular',fontSize:14,lineHeight:23,marginTop:14},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,marginBottom:10}});
