import { useState } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { useLanguage } from '../../i18n/LanguageProvider';

const doctors = [
  { name: 'BS. Cindy Hoa', specialty: 'Nội tổng quát', experience: '15 năm kinh nghiệm', rating: '4.9', price: '240.000đ', image: require('../../assets/doctor-cindy.png') },
  { name: 'BS. Laura Kim', specialty: 'Chăm sóc ban đầu', experience: '9 năm kinh nghiệm', rating: '4.8', price: '240.000đ', image: require('../../assets/doctor-avatar.png') },
  { name: 'BS. Chris Tan', specialty: 'Y học gia đình', experience: '12 năm kinh nghiệm', rating: '4.7', price: '240.000đ', image: require('../../assets/doctor-chris.png') },
];

export default function ConsultationScreen() {
  const params = useLocalSearchParams<{ doctor?: string }>();
  const doctorIndex = Math.max(0, Math.min(doctors.length - 1, Number(params.doctor || 0)));
  const doctor = doctors[doctorIndex];
  const { language } = useLanguage();
  const en = language === 'en';
  const [showSchedule, setShowSchedule] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [patient, setPatient] = useState('Ngọc Mai');
  const [date, setDate] = useState('2026-10-28');
  const [slot, setSlot] = useState('14:30');
  const [reason, setReason] = useState('Tôi muốn trao đổi về việc chăm sóc sức khỏe hằng ngày.');
  const [consent, setConsent] = useState(false);

  const back = () => {
    if (showReview) setShowReview(false);
    else if (showSchedule) setShowSchedule(false);
    else if (router.canGoBack()) router.back();
    else router.replace('/health-reports' as Href);
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safe} edges={[]}>
        <AppScreenHeader variant="standard">
          <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Back' : 'Quay lại'} onPress={back} style={styles.back}>
            <LineIcon name="chevron" size={20} color="#20BFA5" style={{ transform: [{ rotate: '180deg' }] }} />
          </Pressable>
          <Text numberOfLines={1} style={styles.title}>{en ? 'Doctor profile' : 'Hồ sơ bác sĩ'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Help' : 'Trợ giúp'} onPress={() => router.push('/help' as Href)} style={styles.helpButton}>
            <View style={styles.helpCircle}><Text style={styles.helpQuestion}>?</Text></View>
          </Pressable>
          <LanguagePicker placement="home" />
        </AppScreenHeader>
        <View style={styles.context}><Text style={styles.contextText}>{en ? 'Profile: Ngoc Mai' : 'Hồ sơ: Ngọc Mai'}</Text></View>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <AppCard>
            <View style={styles.doctorRow}>
              <Image source={doctor.image} style={styles.avatar} />
              <View style={styles.doctorCopy}>
                <Text style={styles.doctorName}>{doctor.name}</Text>
                <Text style={styles.meta}>{doctor.specialty}</Text>
                <Text style={styles.meta}>{doctor.experience}</Text>
                <Text style={styles.rating}>★ {doctor.rating} · {en ? 'Illustrative profile' : 'Hồ sơ minh họa'}</Text>
              </View>
            </View>
          </AppCard>
          <AppCard>
            <Text style={styles.cardTitle}>{en ? 'About the doctor' : 'Về bác sĩ'}</Text>
            <Text style={styles.body}>{en ? 'Support for discussing common health concerns and guidance on care within the professional scope.' : 'Hỗ trợ trao đổi về các vấn đề sức khỏe thông thường và hướng dẫn chăm sóc phù hợp trong phạm vi chuyên môn.'}</Text>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Format' : 'Hình thức'}</Text><Text style={styles.metricValue}>{en ? 'Video consultation · 30 minutes' : 'Tư vấn video · 30 phút'}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Language' : 'Ngôn ngữ'}</Text><Text style={styles.metricValue}>{en ? 'Vietnamese' : 'Tiếng Việt'}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Consultation fee' : 'Phí tư vấn'}</Text><Text style={styles.metricValue}>{doctor.price}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Rating' : 'Đánh giá'}</Text><Text style={styles.metricValue}>{doctor.rating} / 5 · {en ? 'Illustrative data' : 'Dữ liệu minh họa'}</Text></View>
            <Pressable style={styles.gradientButton} onPress={() => setShowSchedule(true)}>
              <ImageBackground source={require('../../assets/flow12-button-gradient.png')} resizeMode="stretch" style={styles.gradientFill}>
                <Text style={styles.gradientText}>{en ? 'Choose patient and time' : 'Chọn người khám và giờ'}</Text>
              </ImageBackground>
            </Pressable>
          </AppCard>
          <AppCard>
            <Text style={styles.cardTitle}>{en ? 'Before booking' : 'Trước khi đặt lịch'}</Text>
            <Text style={styles.body}>{en ? 'You can review the fee, cancellation policy and sharing scope before confirming. Remote consultation does not replace emergency care.' : 'Bạn được xem phí, chính sách đổi hủy và phạm vi chia sẻ trước khi xác nhận. Tư vấn từ xa không thay thế xử trí cấp cứu.'}</Text>
          </AppCard>
          {showSchedule && <AppCard>
            <Text style={styles.cardTitle}>{en ? 'Your consultation schedule' : 'Lịch tư vấn của bạn'}</Text>
            <Text style={styles.label}>{en ? 'Patient' : 'Người được tư vấn'}</Text>
            <View style={styles.choiceRow}>
              {['Ngọc Mai', 'Minh'].map(name => <Pressable key={name} onPress={() => setPatient(name)} style={[styles.choice, patient === name && styles.choiceActive]}><Text style={[styles.choiceText, patient === name && styles.choiceTextActive]}>{name}</Text></Pressable>)}
            </View>
            <Text style={styles.label}>{en ? 'Consultation date' : 'Ngày tư vấn'}</Text>
            <TextInput value={date} onChangeText={setDate} style={styles.input} />
            <Text style={styles.label}>{en ? 'Time slot · Vietnam time (UTC+7)' : 'Khung giờ · giờ Việt Nam (UTC+7)'}</Text>
            <View style={styles.choiceRow}>
              {['09:00', '14:30', '16:00'].map(time => <Pressable key={time} onPress={() => setSlot(time)} style={[styles.choice, slot === time && styles.choiceActive]}><Text style={[styles.choiceText, slot === time && styles.choiceTextActive]}>{time} – {time === '09:00' ? '09:30' : time === '14:30' ? '15:00' : '16:30'}</Text></Pressable>)}
            </View>
            <Text style={styles.label}>{en ? 'Reason for consultation' : 'Lý do tư vấn'}</Text>
            <TextInput value={reason} onChangeText={setReason} multiline style={[styles.input, styles.textArea]} />
            <Pressable style={styles.consentRow} onPress={() => setConsent(value => !value)}>
              <View style={[styles.checkbox, consent && styles.checkboxActive]}>{consent ? <Text style={styles.checkmark}>✓</Text> : null}</View>
              <Text style={styles.body}>{en ? 'I have selected the correct patient' : 'Tôi đã xác định đúng người được tư vấn'}</Text>
            </Pressable>
            <Pressable disabled={!consent || !date.trim()} style={[styles.gradientButton, (!consent || !date.trim()) && styles.disabled]} onPress={() => { setShowSchedule(false); setShowReview(true); }}>
              <ImageBackground source={require('../../assets/flow12-button-gradient.png')} resizeMode="stretch" style={styles.gradientFill}>
                <Text style={styles.gradientText}>{en ? 'Review schedule' : 'Giữ chỗ và xem lại'}</Text>
              </ImageBackground>
            </Pressable>
          </AppCard>}
          {showReview && <AppCard>
            <Text style={styles.cardTitle}>{en ? 'Your held consultation' : 'Lịch đang giữ chỗ'}</Text>
            <Text style={styles.holdStatus}>{en ? 'Held for 5 minutes' : 'Giữ chỗ trong 5 phút'}</Text>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Doctor' : 'Bác sĩ'}</Text><Text style={styles.metricValue}>{doctor.name}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Patient' : 'Người được tư vấn'}</Text><Text style={styles.metricValue}>{patient}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Date and time' : 'Ngày giờ'}</Text><Text style={styles.metricValue}>{date} · {slot}</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Timezone' : 'Múi giờ'}</Text><Text style={styles.metricValue}>Việt Nam · UTC+7</Text></View>
            <View style={styles.metric}><Text style={styles.metricLabel}>{en ? 'Consultation fee' : 'Phí dịch vụ'}</Text><Text style={styles.metricValue}>{doctor.price}</Text></View>
            <Text style={styles.body}>{reason}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => { setShowReview(false); setShowSchedule(true); }}><Text style={styles.secondaryText}>{en ? 'Choose another time' : 'Chọn lại khung giờ'}</Text></Pressable>
          </AppCard>}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  safe: { flex: 1, backgroundColor: 'transparent' },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, marginRight: 130, color: '#29483E', fontFamily: 'LatoBold', fontSize: 18, lineHeight: 23 },
  helpButton: { position: 'absolute', right: 105, top: 11, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  helpCircle: { width: 18, height: 18, borderWidth: 1.5, borderColor: '#20BFA5', borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  helpQuestion: { color: '#20BFA5', fontFamily: 'LatoBold', fontSize: 12, lineHeight: 15 },
  context: { minHeight: 23, paddingHorizontal: 19, justifyContent: 'center' },
  contextText: { color: '#779087', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 28 },
  doctorRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: { width: 62, height: 62, borderRadius: 31, resizeMode: 'cover' },
  doctorCopy: { flex: 1, minWidth: 0 },
  doctorName: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 15, lineHeight: 21 },
  meta: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 3 },
  rating: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 4 },
  cardTitle: { color: '#29483E', fontFamily: 'LatoBold', fontSize: 17, lineHeight: 24, marginBottom: 12 },
  body: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginVertical: 6 },
  metric: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#E4ECE8', paddingVertical: 8 },
  metricLabel: { flex: 1, color: '#738781', fontFamily: 'LatoRegular', fontSize: 12 },
  metricValue: { flex: 1, color: '#334844', fontFamily: 'LatoBold', fontSize: 12, textAlign: 'right' },
  gradientButton: { minHeight: 46, borderRadius: 15, overflow: 'hidden', marginTop: 10 },
  gradientFill: { minHeight: 46, width: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  gradientText: { color: '#24675E', fontFamily: 'LatoBold', fontSize: 13, lineHeight: 18 },
  holdStatus:{color:'#9B742C',fontFamily:'LatoBold',fontSize:12,marginBottom:8},
  secondaryButton:{minHeight:46,borderRadius:15,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10},
  secondaryText:{color:'#526B61',fontFamily:'LatoBold',fontSize:13,lineHeight:18},
  label: { color: '#39594B', fontFamily: 'LatoBold', fontSize: 14, lineHeight: 21, marginTop: 14, marginBottom: 8 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 38, borderWidth: 1, borderColor: '#B9D7CD', borderRadius: 10, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  choiceActive: { backgroundColor: '#E1F5EB', borderColor: '#14775E', borderWidth: 1.5 },
  choiceText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 12 },
  choiceTextActive: { color: '#14775E', fontFamily: 'LatoBold' },
  input: { minHeight: 45, borderWidth: 1, borderColor: '#DFE9E2', borderRadius: 13, backgroundColor: '#FFFFFF', paddingHorizontal: 12, color: '#334844', fontFamily: 'LatoRegular', fontSize: 14 },
  textArea: { minHeight: 82, paddingTop: 12, textAlignVertical: 'top' },
  consentRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  checkbox: { width: 21, height: 21, borderRadius: 5, borderWidth: 1.5, borderColor: '#B9D7CD', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: '#14775E', borderColor: '#14775E' },
  checkmark: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 14 },
  disabled: { opacity: 0.5 },
});
