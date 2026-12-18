import { useMemo } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, type Href } from 'expo-router';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { addCalendarDays } from '../../features/health/utils/healthDemoData';
import { useHealthReportsController } from '../../features/health-reports/hooks/useHealthReportsController';

import type { ReportSnapshot } from '../../features/health-reports/types/reportTypes';
import { ReportScoreCard } from '../../features/health-reports/components/ReportScoreCard';
import { ReportTrendChart } from '../../features/health-reports/components/ReportTrendChart';
import { ReportSourceSnapshot } from '../../features/health-reports/components/ReportSourceSnapshot';
import { formatReportDate, formatReportNumber } from '../../features/health-reports/utils/reportFormatting';
import { createReportSnapshot } from '../../features/health-reports/services/reportFactory';
import { reportPeriods } from '../../features/health-reports/services/reportWorkflow';
const DEMO_DATE = '2026-10-28';
export default function HealthReportsScreen() {
  const { en, user, account, apiProfileId, isShared, entries, reports, setReports, period, setPeriod, mode, setMode, selected, setSelected, canRead, loading, saving, exporting, includeHealth, setIncludeHealth, includeMedication, setIncludeMedication, draftPeriod, setDraftPeriod, draftFrom, setDraftFrom, draftTo, setDraftTo, showPeriodOptions, setShowPeriodOptions, datePicker, setDatePicker, showSources, setShowSources, latestDate, from, sourceRows, summary, subjectName, load, openConfigure, createReport, pollReports, openReport, retryReport, exportReport } = useHealthReportsController();
  const canRetrySelected = Boolean(apiProfileId && selected?.backend && (selected.status === 'failed' || (selected.status === 'processing' && Number.isFinite(Date.parse(selected.createdAt)) && Date.now() - Date.parse(selected.createdAt) > 60000)));

  const flattenBackendValue = (value: unknown, prefix = ''): string[] => {
    if (value === null || value === undefined) return [];
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return [prefix ? `${prefix}: ${String(value)}` : String(value)];
    }
    if (Array.isArray(value)) return value.flatMap((item, index) => flattenBackendValue(item, prefix ? `${prefix} ${index + 1}` : String(index + 1)));
    if (typeof value === 'object') {
      return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
        flattenBackendValue(child, prefix ? `${prefix} · ${key}` : key.replace(/_/g, ' ')));
    }
    return [];
  };
  const renderBackendReport = (report: ReportSnapshot) => {
    const backend = report.backend;
    const sections = backend?.sections ?? {};
    const sectionLabels: Array<[string, string]> = [
      ['overview', en ? 'Overview' : 'Tổng quan'],
      ['cited_metrics', en ? 'Cited metrics' : 'Số liệu được trích dẫn'],
      ['signals_and_cooccurring_factors', en ? 'Signals and co-occurring factors' : 'Tín hiệu và yếu tố xuất hiện cùng nhau'],
      ['tracking_plan', en ? 'Tracking plan' : 'Kế hoạch theo dõi'],
      ['specialist_next_steps', en ? 'Next steps with a specialist' : 'Bước tiếp theo khi trao đổi chuyên gia'],
    ];
    const statusLabel = backend?.status === 'READY' ? (en ? 'Ready' : 'Sẵn sàng')
      : backend?.status === 'FAILED' ? (en ? 'Failed' : 'Thất bại')
      : backend?.status === 'VALIDATING' ? (en ? 'Validating' : 'Đang kiểm chứng')
      : backend?.status === 'GENERATING' ? (en ? 'Generating' : 'Đang tạo')
      : (en ? 'Queued' : 'Đang chờ');
    return <>
      <View style={styles.reportHeading}>
        <Text style={styles.eyebrow}>{en ? 'HEALMATA · BACKEND-VERIFIED REPORT' : 'HEALMATA · BÁO CÁO TỪ BACKEND'}</Text>
        <Text style={styles.reportTitle}>{en ? 'AI health report' : 'Báo cáo sức khỏe AI'}</Text>
        <Text style={styles.reportDate}>{report.from} – {report.to}</Text>
        <Text style={styles.reportMeta}>{report.id} · {statusLabel}</Text>
      </View>
      {sectionLabels.map(([key, title]) => {
        const lines = flattenBackendValue(sections[key]);
        if (!lines.length) return null;
        return <AppCard key={key}>
          <Text style={styles.reportCardTitle}>{title}</Text>
          {lines.map((line, index) => <Text key={`${key}-${index}`} style={styles.reportBodyText}>{line}</Text>)}
        </AppCard>;
      })}
      {backend?.errorMessage ? <AppCard><Text style={styles.reportCardTitle}>{en ? 'Generation error' : 'Lỗi tạo báo cáo'}</Text><Text style={styles.reportBodyText}>{backend.errorMessage}</Text></AppCard> : null}
      {backend?.provenance ? <AppCard>
        <Text style={styles.reportCardTitle}>{en ? 'Validation and provenance' : 'Kiểm chứng và nguồn gốc dữ liệu'}</Text>
        {flattenBackendValue(backend.provenance).map((line, index) => <Text key={`provenance-${index}`} style={styles.note}>{line}</Text>)}
      </AppCard> : null}
      {!Object.keys(sections).length && !backend?.errorMessage ? <AppCard><Text style={styles.note}>{en ? 'The report is ready, but the server did not return section content.' : 'Báo cáo đã sẵn sàng nhưng máy chủ chưa trả nội dung các phần.'}</Text></AppCard> : null}
      <Text style={styles.note}>{en ? 'This report is generated and validated by the HealMata backend from the saved report snapshot. It is not a medical diagnosis.' : 'Báo cáo được Backend HealMata tạo và kiểm chứng từ snapshot đã lưu. Nội dung không thay thế chẩn đoán y khoa.'}</Text>
    </>;
  };
  const renderReport=(report:ReportSnapshot,preview=false)=>{
    if (report.backend) return renderBackendReport(report);
    const data=report.ai;
    const comparison=data.sleepCount>=3&&report.previous.sleepCount>=3&&data.sleep!==null&&report.previous.sleep!==null
      ?(en?`Average self-reported sleep changed by ${formatReportNumber(data.sleep-report.previous.sleep,en)} hours compared with the previous equal-length period.`:`Thời lượng ngủ trung bình thay đổi ${formatReportNumber(data.sleep-report.previous.sleep,en)} giờ so với kỳ trước có cùng độ dài.`)
      :(en?'At least 3 days of sleep answers in each period are needed for this sample comparison.':'Cần ít nhất 3 ngày trả lời về giấc ngủ ở mỗi kỳ để hiển thị so sánh mẫu.');
    const symptoms=[{key:'headache',label:en?'Headache':'Đau đầu'},{key:'fatigue',label:en?'Fatigue':'Mệt mỏi'},{key:'other',label:en?'Other discomfort':'Khó chịu khác'}];
    return <>
      <View style={styles.reportHeading}><Text style={styles.eyebrow}>{en?'AI simulated · Sample data':'AI mô phỏng · Dữ liệu mẫu'}</Text><Text style={styles.reportTitle}>{en?'AI health report':'Báo cáo sức khỏe AI'}</Text><Text style={styles.reportDate}>{report.from} – {report.to}</Text></View>
      <AppCard><Text style={styles.reportCardTitle}>{en?'Overview for this period':'Tổng quan trong kỳ'}</Text>
        <Text style={styles.reportBodyText}>{en?`Across the selected ${report.periodDays} days, you have ${data.records} check-ins on ${data.covered} days. The sections below summarize the saved answers.`:`Trong ${report.periodDays} ngày được chọn, bạn có ${data.records} lượt hỏi đáp trên ${data.covered} ngày. Các nội dung bên dưới được tổng hợp từ những câu trả lời đã lưu.`}</Text>
        {!data.records?<Text style={styles.note}>{en?'There are no answers in this time period.':'Chưa có câu trả lời trong khoảng thời gian này.'}</Text>:null}
        <Text style={styles.reportSubheading}>{en?'Key findings':'Điểm đáng chú ý'}</Text>
        {data.sleep!==null?<Text style={styles.reportListItem}>• {en?`Average self-reported sleep was ${formatReportNumber(data.sleep,en)} hours from ${data.sleepCount} days with answers.`:`Thời lượng ngủ tự báo trung bình ${formatReportNumber(data.sleep,en)} giờ từ ${data.sleepCount} ngày trả lời.`}</Text>:null}
        <Text style={styles.reportBodyText}>• {en?`Headaches were reported on ${data.headaches} days with data.`:`Có ghi nhận đau đầu trong ${data.headaches} ngày có dữ liệu.`}</Text>
        <Text style={styles.reportBodyText}>• {en?`Fatigue was reported on ${data.fatigue} days with data.`:`Có ghi nhận mệt mỏi trong ${data.fatigue} ngày có dữ liệu.`}</Text>
        <Text style={styles.reportSubheading}>{en?'Current focus':'Trọng tâm theo dõi'}</Text><Text style={styles.reportBodyText}>{en?'Keep recording how you feel, your sleep and symptoms to compare periods.':'Tiếp tục ghi cảm nhận, giấc ngủ và biểu hiện để có thể đối chiếu giữa các kỳ.'}</Text>
      </AppCard>
      <ReportScoreCard data={data} english={en} />
      <AppCard><Text style={styles.reportCardTitle}>{en?'Trends over time':'Xu hướng theo thời gian'}</Text>
        <ReportTrendChart report={report} field="sleepHours" maximum={10} label={en ? 'Self-reported sleep duration' : 'Thời lượng ngủ tự báo'} />
        <ReportTrendChart report={report} field="feeling" maximum={5} label={en ? 'Self-reported well-being · scale 1–5' : 'Cảm nhận tự báo · thang 1–5'} />
        <Text style={styles.reportSubheading}>{en?'Days with reported symptoms':'Số ngày ghi nhận biểu hiện'}</Text>
        {symptoms.map(item=>{const count=data.daily.filter(day=>day.symptoms.includes(item.key)).length;return <View key={item.key} style={styles.symptomRow}><View style={styles.metricRow}><Text style={styles.metricLabel}>{item.label}</Text><Text style={styles.metricValue}>{count}</Text></View><View style={styles.barTrack}><View style={[styles.barFill,{width:`${count/Math.max(1,report.periodDays)*100}%`}]}/></View></View>;})}
        <Text style={styles.reportBodyText}>{comparison}</Text><Text style={styles.note}>{en?'Missing days remain empty. Averages use valid answers within the selected period.':'Ngày trống được giữ nguyên. Các số trung bình dùng những câu trả lời hợp lệ trong kỳ.'}</Text>
      </AppCard>
      {!preview&&<>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Signals to follow up':'Tín hiệu cần theo dõi'}</Text><Text style={styles.reportBodyText}>{en?'Compare symptom days with self-reported sleep and stress in the source table.':'Đối chiếu các ngày có biểu hiện với giấc ngủ và mức căng thẳng tự báo trong bảng nguồn.'}</Text>
          <Text style={styles.reportSubheading}>{en?'What to track next':'Theo dõi trong kỳ tới'}</Text><Text style={styles.reportBodyText}>{en?'If a symptom recurs, record its time and discomfort level to provide more context when speaking with a professional.':'Ghi lại thời điểm và mức khó chịu nếu biểu hiện lặp lại, để bổ sung thông tin khi trao đổi với chuyên gia.'}</Text><Text style={styles.note}>{en?'AI content and scores are simulated from fictional data to test the report interface and flow.':'Nội dung AI và điểm số đang được mô phỏng từ dữ liệu giả để thử giao diện và luồng báo cáo.'}</Text></AppCard>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Co-occurring factors':'Yếu tố xuất hiện cùng nhau'}</Text><Text style={styles.reportBodyText}>{en?`On ${data.cooccurrence} days, a symptom was reported alongside self-reported stress of 4 or 5. These observations occurred together in the data.`:`Trong ${data.cooccurrence} ngày, biểu hiện được ghi cùng mức căng thẳng tự báo 4 hoặc 5. Hai thông tin này cùng xuất hiện trong dữ liệu.`}</Text><Text style={styles.note}>{en?'More context and professional assessment are needed to explain causes.':'Cần thêm thông tin và đánh giá chuyên môn để giải thích nguyên nhân.'}</Text></AppCard>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Personal tracking plan':'Kế hoạch theo dõi cá nhân'}</Text><Text style={styles.reportSubheading}>{en?'Over the next 7 days':'Trong 7 ngày tới'}</Text>
          <Text style={styles.reportBodyText}>• {en?'Choose a convenient time to complete a daily check-in.':'Chọn một thời điểm thuận tiện để hoàn thành lượt hỏi đáp hằng ngày.'}</Text><Text style={styles.reportBodyText}>• {en?'Record when a symptom appears and how uncomfortable it feels.':'Ghi thêm thời điểm xuất hiện và mức khó chịu của biểu hiện bạn muốn theo dõi.'}</Text>
          <Text style={styles.reportSubheading}>{en?'Longer-term tracking':'Theo dõi dài hơn'}</Text><Text style={styles.reportBodyText}>• {en?'Compare 30-, 60- and 90-day reports as data becomes available.':'So sánh báo cáo 30, 60 và 90 ngày khi có đủ dữ liệu.'}</Text><Text style={styles.reportBodyText}>• {en?'Choose the changes and questions you would like to discuss with a doctor.':'Chọn những thay đổi và câu hỏi bạn muốn trao đổi với bác sĩ.'}</Text></AppCard>
        <AppCard><Text style={styles.expertCardTitle}>{en?'Expert consultation':'Trao đổi cùng chuyên gia'}</Text><Text style={styles.expertIntro}>{en?'Choose a doctor and select which data to share before your consultation.':'Bạn có thể chọn bác sĩ và chủ động chọn dữ liệu chia sẻ trước buổi tư vấn.'}</Text>
          {[
            {name:'BS. Cindy Hoa',specialty:'Nội tổng quát',image:require('../../assets/doctor-cindy.png')},
            {name:'BS. Laura Kim',specialty:'Chăm sóc ban đầu',image:require('../../assets/doctor-avatar.png')},
            {name:'BS. Chris Tan',specialty:'Y học gia đình',image:require('../../assets/doctor-chris.png')},
          ].map((doctor,index)=><View key={doctor.name} style={styles.expertRow}><View style={styles.expertPhotoFrame}><Image source={doctor.image} style={index === 0 ? styles.expertPhotoCindy : styles.expertPhoto}/></View><View style={styles.expertCopy}><Text style={styles.expertName}>{doctor.name}</Text><Text style={styles.expertMeta}>{doctor.specialty}</Text></View><Pressable style={styles.expertScheduleButton} onPress={() => router.push({pathname:'/consultation',params:{doctor:String(index)}} as Href)}><Text style={styles.expertScheduleText}>{en?'View consultation schedule':'Xem lịch tư vấn'}</Text></Pressable></View>)}</AppCard>
        <AppCard><Text style={styles.reportCardTitle}>{en?'Your health, going forward':'Sức khỏe của bạn trong thời gian tới'}</Text><View style={styles.forwardRow}><Image source={require('../../assets/mascot-large-original.png')} style={styles.forwardMascot} accessibilityLabel="HealMata"/><Text style={styles.forwardText}>{en?'Keep recording to give future reports more context. Each saved report retains the data captured when it was created.':'Tiếp tục ghi nhận để báo cáo kỳ sau có thêm thông tin. Mỗi bản báo cáo đã lưu giữ nguyên dữ liệu tại thời điểm tạo.'}</Text></View></AppCard>
        <ReportSourceSnapshot
          report={report}
          english={en}
          expanded={showSources}
          onToggle={() => setShowSources(value => !value)}
          onOpenSource={() => router.push('/health')}
        />
      </>}
      {report.medicineSnapshot && <AppCard><Text style={styles.reportCardTitle}>{en?'Medication':'Thuốc'}</Text><Text style={styles.reportBodyText}>{en?'Medication schedules':'Số lịch thuốc'}: {report.medicineSnapshot.schedules.length}</Text><Text style={styles.reportBodyText}>{en?'Medication events':'Số sự kiện thuốc'}: {report.medicineSnapshot.history.length}</Text>{report.medicineSnapshot.schedules.map(item=><Text key={item.name} style={styles.reportBodyText}>{item.name} · {item.time}</Text>)}</AppCard>}
    </>;
  };
  const title = mode === 'analysis' ? (en ? 'AI analysis & reports' : 'Phân tích & báo cáo AI') :
    mode === 'preview' ? (en ? 'Preview AI report' : 'Xem trước báo cáo AI') :
    mode === 'configure' ? (en ? 'Prepare report' : 'Chuẩn bị báo cáo') :
    mode === 'reports' ? (en ? 'My reports' : 'Báo cáo của tôi') :
    mode === 'share' ? (en ? 'Review file before sharing' : 'Xem lại tệp báo cáo') :
    (en ? 'Report details' : 'Chi tiết báo cáo');
  const goBack = () => {
    if (mode === 'analysis') router.back();
    else if (mode === 'preview' || mode === 'configure' || mode === 'reports') setMode('analysis');
    else if (mode === 'share') setMode('detail');
    else setMode('reports');
  };
  const metricRow = (label: string, value: string) => <View style={styles.sourceSummaryRow} key={label}><Text style={styles.sourceSummaryLabel}>{label}</Text><Text style={styles.sourceSummaryValue}>{value}</Text></View>;
  const previewReport = useMemo(() => createReportSnapshot({ entries, account, subjectName, periodDays: period, from, to: latestDate, includeHealth: true, includeMedication: false, english: en }), [account, period, from, latestDate, entries, subjectName, en]);
  const selectPeriod = (days: number) => {
    setPeriod(days); setDraftPeriod(days); setDraftFrom(addCalendarDays(latestDate, 1 - days)); setDraftTo(latestDate); setShowPeriodOptions(false);
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safe} edges={[]}>
        <AppScreenHeader variant="standard">
          <Pressable onPress={goBack} style={styles.back}><LineIcon name="chevron" size={20} color="#087B68" style={{ transform: [{ rotate: '180deg' }] }}/></Pressable>
          <Text style={styles.headerTitle}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={en?'Help':'Trợ giúp'} onPress={() => router.push('/help' as Href)} style={styles.helpButton}><View style={styles.helpCircle}><Text style={styles.helpQuestion}>?</Text></View></Pressable>
          <LanguagePicker placement="home"/>
        </AppScreenHeader>
        <AppProfileStrip />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {loading ? <AppCard><Text style={styles.note}>{en ? 'Loading records…' : 'Đang tải dữ liệu…'}</Text></AppCard> :
          !canRead ? <AppCard><Text style={styles.cardTitle}>{en ? 'Access denied' : 'Không có quyền truy cập'}</Text><Text style={styles.bodyText}>{en ? 'You do not have permission to view this profile’s health records.' : 'Bạn không có quyền xem dữ liệu sức khỏe của hồ sơ này.'}</Text></AppCard> : <>
            {mode === 'analysis' && <>
              <AppCard>
                <Text style={styles.fieldLabel}>{en ? 'Time period' : 'Khoảng thời gian'}</Text>
                <Pressable style={styles.selectField} onPress={() => setShowPeriodOptions(value => !value)}>
                  <Text style={styles.selectValue}>{period} {en ? 'days' : 'ngày'}</Text>
                  <LineIcon name="chevron" size={17} color="#526D63" style={{ transform: [{ rotate: showPeriodOptions ? '270deg' : '90deg' }] }}/>
                </Pressable>
                {showPeriodOptions && <View style={styles.selectOptions}>{reportPeriods.map(days => <Pressable key={days} style={[styles.selectOption, period === days && styles.selectOptionActive]} onPress={() => selectPeriod(days)}>
                  <Text style={[styles.selectOptionText, period === days && styles.selectOptionTextActive]}>{days} {en ? 'days' : 'ngày'}</Text>
                </Pressable>)}</View>}
                <View style={styles.coverage}><View style={styles.dot}/><Text style={styles.coverageText}>{apiProfileId ? (en ? 'The backend will snapshot the selected health and medication data.' : 'Backend sẽ chốt dữ liệu sức khỏe và thuốc đã chọn vào snapshot.') : (en ? `Check-in data on ${summary.covered} / ${summary.days} days` : `${summary.covered} / ${summary.days} ngày có dữ liệu hỏi đáp`)}</Text></View>
                {!apiProfileId ? <Text style={styles.note}>{en ? `Sample data anchor · ${DEMO_DATE}` : `Mốc dữ liệu mẫu · ${DEMO_DATE}`}</Text> : null}
              </AppCard>
              {!apiProfileId ? <Pressable style={styles.secondary} onPress={() => setMode('preview')}><Text style={styles.secondaryText}>{en ? 'Preview sample report' : 'Xem trước báo cáo mẫu'}</Text></Pressable> : null}
              <Pressable style={styles.gradientButton} onPress={openConfigure}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></ImageBackground></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('reports')}><Text style={styles.secondaryText}>{en ? 'Saved reports' : 'Báo cáo đã lưu'}</Text></Pressable>
              {!apiProfileId ? renderReport(previewReport, true) : null}
            </>}
            {mode === 'preview' && <>{renderReport(previewReport)}<Pressable style={styles.gradientButton} onPress={openConfigure}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></ImageBackground></Pressable></>}
            {mode === 'configure' && <>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text>
                <Text style={styles.fieldLabel}>{en ? 'Time period' : 'Khoảng thời gian'}</Text>
                <Pressable style={styles.selectField} onPress={() => setShowPeriodOptions(value => !value)}>
                  <Text style={styles.selectValue}>{draftPeriod} {en ? 'days' : 'ngày'}</Text>
                  <LineIcon name="chevron" size={17} color="#526D63" style={{ transform: [{ rotate: showPeriodOptions ? '270deg' : '90deg' }] }}/>
                </Pressable>
                {showPeriodOptions && <View style={styles.selectOptions}>{reportPeriods.map(days => <Pressable key={days} style={[styles.selectOption, draftPeriod === days && styles.selectOptionActive]} onPress={() => { setDraftPeriod(days); setDraftFrom(addCalendarDays(draftTo, 1 - days)); setShowPeriodOptions(false); }}>
                  <Text style={[styles.selectOptionText, draftPeriod === days && styles.selectOptionTextActive]}>{days} {en ? 'days' : 'ngày'}</Text>
                </Pressable>)}</View>}
                <Text style={styles.fieldLabel}>{en ? 'From date' : 'Từ ngày'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Choose start date' : 'Chọn ngày bắt đầu'} style={styles.datePickerField} onPress={() => setDatePicker('from')}>
                  <Text style={styles.datePickerValue}>{formatReportDate(draftFrom, en)}</Text><View style={styles.calendarIcon}><View style={styles.calendarTop}/><View style={styles.calendarGrid}><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/></View></View>
                </Pressable>
                <Text style={styles.fieldLabel}>{en ? 'To date' : 'Đến ngày'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Choose end date' : 'Chọn ngày kết thúc'} style={styles.datePickerField} onPress={() => setDatePicker('to')}>
                  <Text style={styles.datePickerValue}>{formatReportDate(draftTo, en)}</Text><View style={styles.calendarIcon}><View style={styles.calendarTop}/><View style={styles.calendarGrid}><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/><View style={styles.calendarDot}/></View></View>
                </Pressable>
                {datePicker && <DateTimePicker value={new Date(`${datePicker === 'from' ? draftFrom : draftTo}T12:00:00`)} mode="date" display="default" minimumDate={datePicker === 'to' ? new Date(`${draftFrom}T12:00:00`) : undefined} onChange={(event, selectedDate) => {
                  if (event.type === 'dismissed') { setDatePicker(null); return; }
                  if (selectedDate) {
                    const value = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth()+1).padStart(2,'0')}-${String(selectedDate.getDate()).padStart(2,'0')}`;
                    if (datePicker === 'from') {
                      setDraftFrom(value);
                      if (value > draftTo) setDraftTo(value);
                    } else setDraftTo(value);
                  }
                  setDatePicker(null);
                }}/ >}
                <Text style={styles.fieldLabel}>{en ? 'Report contents' : 'Nội dung đưa vào báo cáo'}</Text>
                <Pressable style={styles.optionRow} onPress={() => setIncludeHealth(value => !value)}><View style={[styles.checkbox, includeHealth && styles.checkboxSelected]}>{includeHealth ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.optionTitle}>{en ? 'Health answers and measurements' : 'Câu trả lời và số đo sức khỏe'}</Text></Pressable>
                <Pressable style={styles.optionRow} onPress={() => setIncludeMedication(value => !value)}><View style={[styles.checkbox, includeMedication && styles.checkboxSelected]}>{includeMedication ? <Text style={styles.checkmark}>✓</Text> : null}</View><Text style={styles.optionTitle}>{en ? 'Include medication schedules and self-reports' : 'Thêm lịch thuốc và ghi nhận tự báo'}</Text></Pressable>
              </AppCard>
              <Pressable disabled={saving} style={[styles.gradientButton, saving && styles.disabled]} onPress={() => void createReport()}><View style={styles.gradientFill}><Text style={styles.gradientButtonText}>{saving ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Create report' : 'Tạo báo cáo')}</Text></View></Pressable>
              <Text style={styles.reportRetentionNote}>{en ? 'Saved reports retain their original data and content. Create a new report to include updated data.' : 'Bản đã lưu giữ nguyên dữ liệu và nội dung. Tạo báo cáo mới để lấy dữ liệu vừa cập nhật.'}</Text>
            </>}
            {mode === 'reports' && <>
              <Pressable style={styles.gradientButton} onPress={openConfigure}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Create AI report' : 'Tạo báo cáo AI'}</Text></ImageBackground></Pressable>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Saved reports' : 'Báo cáo đã lưu'}</Text>
                {reports.length ? reports.map((report, index) => <Pressable key={report.id} style={[styles.reportRow, index > 0 && styles.reportRowDivider]} onPress={() => { void openReport(report); }}>
                  <View style={styles.reportIcon}><View style={styles.fileGlyph}><View style={styles.fileFold}/><View style={styles.fileLine}/><View style={[styles.fileLine, styles.fileLineShort]}/></View></View><View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.reportId}>{report.id}</Text>
                    <Text style={styles.reportMeta}>{report.periodDays} {en ? 'days' : 'ngày'} · {report.status === 'ready' ? (en ? 'Ready' : 'Sẵn sàng') : report.status === 'failed' ? (en ? 'Failed' : 'Thất bại') : (en ? 'Generating' : 'Đang tạo')}</Text>
                    <Text style={styles.reportMeta}>{formatReportDate(report.createdAt.slice(0, 10), en)} · {report.createdAt.slice(11, 16)}</Text>
                  </View><LineIcon name="chevron" size={15} color="#A1B1A7"/>
                </Pressable>) : <Text style={styles.note}>{en ? 'There are no reports yet.' : 'Chưa có báo cáo nào.'}</Text>}
              </AppCard>
              <Pressable style={styles.secondary} onPress={() => void pollReports()}><Text style={styles.secondaryText}>{en ? 'Check progress' : 'Kiểm tra tiến độ'}</Text></Pressable>
            </>}
            {mode === 'detail' && selected && <>
              {selected.status === 'processing' ? <AppCard>
                <Text style={styles.cardTitle}>{en ? 'Report is being generated' : 'Báo cáo đang được tạo'}</Text>
                <Text style={styles.bodyText}>{selected.backend?.status === 'VALIDATING' ? (en ? 'The backend is validating the report and its cited sources.' : 'Backend đang kiểm chứng báo cáo và các nguồn số liệu.') : (en ? 'The report job has been saved. The screen will check its status automatically.' : 'Job báo cáo đã được lưu. Màn hình sẽ tự động kiểm tra tiến độ.')}</Text>
                <Pressable style={styles.primary} onPress={() => void pollReports()}><Text style={styles.primaryText}>{en ? 'Check progress' : 'Kiểm tra tiến độ'}</Text></Pressable>
                {canRetrySelected ? <Pressable disabled={saving} style={[styles.secondary, saving && styles.disabled]} onPress={() => void retryReport(selected)}><Text style={styles.secondaryText}>{saving ? (en ? 'Retrying…' : 'Đang thử lại…') : (en ? 'Retry stalled report' : 'Thử lại báo cáo đang treo')}</Text></Pressable> : null}
              </AppCard> : selected.status === 'failed' ? <AppCard>
                <Text style={styles.cardTitle}>{en ? 'Report generation failed' : 'Tạo báo cáo thất bại'}</Text>
                <Text style={styles.bodyText}>{selected.backend?.errorMessage || (en ? 'The backend could not complete this report.' : 'Backend chưa thể hoàn tất báo cáo này.')}</Text>
                {selected.backend?.errorCode ? <Text style={styles.note}>{selected.backend.errorCode}</Text> : null}
                <Pressable disabled={saving} style={[styles.primary, saving && styles.disabled]} onPress={() => void retryReport(selected)}><Text style={styles.primaryText}>{saving ? (en ? 'Retrying…' : 'Đang thử lại…') : (en ? 'Retry report' : 'Thử tạo lại báo cáo')}</Text></Pressable>
              </AppCard> : <>
                {renderReport(selected)}
                <Pressable style={styles.gradientButton} onPress={() => setMode('share')}><ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={{ borderRadius: 15 }} style={styles.gradientFill}><Text style={styles.aiReportButtonText}>{en ? 'Review file before sharing' : 'Xem lại tệp báo cáo'}</Text></ImageBackground></Pressable>
                <Text style={styles.note}>{en ? 'Saved reports keep their data and content. Create a new report to include updated records.' : 'Bản đã lưu giữ nguyên dữ liệu và nội dung. Tạo báo cáo mới để lấy dữ liệu vừa cập nhật.'}</Text>
              </>}
            </>}
            {mode === 'share' && selected && <>
              <AppCard><Text style={styles.cardTitle}>{en ? 'Review file before sharing' : 'Xem lại tệp trước khi chia sẻ'}</Text>{metricRow('ID', selected.id)}{metricRow(en ? 'Period' : 'Khoảng thời gian', `${selected.periodDays} ${en ? 'days' : 'ngày'}`)}<Text style={styles.note}>{en ? 'Saved reports retain the original data and content. Create a new report to include updated records.' : 'Bản đã lưu giữ nguyên dữ liệu và nội dung. Tạo báo cáo mới để lấy dữ liệu vừa cập nhật.'}</Text></AppCard>
              <Pressable disabled={!!exporting} style={[styles.gradientButton, !!exporting && styles.disabled]} onPress={() => void exportReport(selected, 'html')}><View style={styles.gradientFill}><Text style={styles.gradientButtonText}>{exporting === 'html' ? (en ? 'Preparing file…' : 'Đang chuẩn bị tệp…') : (en ? 'Download full report' : 'Tải bản báo cáo đầy đủ')}</Text></View></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('detail')}><Text style={styles.secondaryText}>{en ? 'Back to report' : 'Quay lại báo cáo'}</Text></Pressable>
            </>}
          </>}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );

}

const styles = StyleSheet.create({
  background:{flex:1},safe:{flex:1,backgroundColor:'transparent'},
  back:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  headerTitle:{flex:1,fontFamily:'LatoBold',fontSize:18,lineHeight:24,color:'#29483E'},
  helpButton:{position:'absolute',right:105,top:11,width:44,height:44,alignItems:'center',justifyContent:'center'},helpCircle:{width:18,height:18,borderWidth:1.5,borderColor:'#087B68',borderRadius:9,alignItems:'center',justifyContent:'center'},helpQuestion:{fontFamily:'LatoBold',fontSize:12,lineHeight:15,color:'#087B68'},
  
  content:{paddingHorizontal:19,paddingTop:8,paddingBottom:28},
  cardTitle:{fontFamily:'LatoBold',fontSize:17,lineHeight:23,color:'#29483E',marginBottom:8},
  bodyText:{fontFamily:'LatoRegular',fontSize:13,lineHeight:20,color:'#526D63',marginVertical:5},
  note:{fontFamily:'LatoRegular',fontSize:12,lineHeight:19,color:'#738781',marginTop:8},
  fieldLabel:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#39594B',marginTop:14,marginBottom:8},
  selectField:{minHeight:46,borderWidth:1,borderColor:'#DCE6E0',borderRadius:10,backgroundColor:'#FFFFFF',paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  selectValue:{fontFamily:'LatoRegular',fontSize:15,color:'#334844'},selectOptions:{borderWidth:1,borderColor:'#E4ECE8',borderRadius:12,backgroundColor:'#FFFFFF',marginTop:6,overflow:'hidden'},
  selectOption:{minHeight:42,justifyContent:'center',paddingHorizontal:13,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},selectOptionActive:{backgroundColor:'#E9F8F2'},
  selectOptionText:{fontFamily:'LatoRegular',fontSize:14,color:'#526D63'},selectOptionTextActive:{fontFamily:'LatoBold',color:'#087B68'},
  coverage:{flexDirection:'row',alignItems:'center',gap:7,alignSelf:'flex-start',backgroundColor:'#E6F7EF',borderRadius:20,paddingHorizontal:10,paddingVertical:6,marginTop:14},
  dot:{width:6,height:6,borderRadius:3,backgroundColor:'#348B74'},coverageText:{fontFamily:'LatoBold',fontSize:12,color:'#348B74'},
  metricRow:{minHeight:36,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#E4ECE8'},
  metricLabel:{flex:1,fontFamily:'LatoRegular',fontSize:13,lineHeight:19,color:'#738781'},metricValue:{flex:1,fontFamily:'LatoBold',fontSize:13,lineHeight:19,color:'#334844',textAlign:'right'},
  primary:{minHeight:46,borderRadius:15,backgroundColor:'#087B68',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10},
  primaryText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#FFFFFF'},
  secondary:{minHeight:46,borderRadius:15,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#EDF5EF',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10},
  secondaryText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#285E4C'},
  gradientButton:{alignSelf:'stretch',height:46,minHeight:46,borderRadius:15,alignItems:'stretch',justifyContent:'center',padding:0,marginTop:10,overflow:'hidden'},
  gradientButtonText:{fontFamily:'LatoBold',fontSize:14,lineHeight:20,color:'#FFFFFF',textAlign:'center'},
  aiReportButtonText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#24675E',textAlign:'center'},
  gradientFill:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'#087B68',alignItems:'center',justifyContent:'center',paddingHorizontal:14},
  datePickerField:{minHeight:47,borderWidth:1,borderColor:'#DFE9E2',borderRadius:13,backgroundColor:'#FFFFFF',paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  datePickerValue:{fontFamily:'LatoRegular',fontSize:15,lineHeight:21,color:'#334844'},
  calendarIcon:{width:19,height:19,borderWidth:1.5,borderColor:'#526D63',borderRadius:4,overflow:'hidden'},calendarTop:{height:5,borderBottomWidth:1.2,borderBottomColor:'#526D63',backgroundColor:'#E8F2EC'},calendarGrid:{flex:1,flexDirection:'row',flexWrap:'wrap',justifyContent:'space-evenly',alignContent:'space-evenly',paddingHorizontal:2},calendarDot:{width:3,height:3,borderRadius:1,backgroundColor:'#526D63'},
  reportRetentionNote:{fontFamily:'LatoRegular',fontSize:12,lineHeight:18,color:'#738781',textAlign:'left',marginTop:8,marginBottom:4,paddingHorizontal:0},
  reportHeading:{marginHorizontal:2,marginVertical:18},reportCardTitle:{fontFamily:'LatoBold',fontSize:18,lineHeight:25,color:'#29483E',marginBottom:13},reportBodyText:{fontFamily:'LatoRegular',fontSize:14,lineHeight:22,color:'#526D63',marginVertical:5},reportSubheading:{fontFamily:'LatoBold',fontSize:16,lineHeight:24,color:'#334844',marginTop:16,marginBottom:8},reportListItem:{fontFamily:'LatoRegular',fontSize:16,lineHeight:25,color:'#334844',marginVertical:4},reportDate:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#526D63',marginTop:9,marginBottom:9},eyebrow:{fontFamily:'LatoBold',fontSize:12,lineHeight:18,letterSpacing:1,color:'#286653',marginBottom:8},
  reportTitle:{fontFamily:'LatoBold',fontSize:24,lineHeight:31,color:'#29483E',marginBottom:8},
  barTrack:{height:8,borderRadius:8,backgroundColor:'#DEF4EB',overflow:'hidden'},barFill:{height:8,borderRadius:8,backgroundColor:'#128775'},
  chartBars:{height:122,flexDirection:'row',alignItems:'flex-end',gap:4,paddingTop:8,paddingHorizontal:2},
  chartColumn:{flex:1,height:'100%',alignItems:'center',justifyContent:'flex-end'},chartTrack:{width:'100%',height:88,justifyContent:'flex-end',backgroundColor:'#EAF4EF',borderRadius:4,overflow:'hidden'},
  chartBar:{width:'100%',backgroundColor:'#128775',borderTopLeftRadius:4,borderTopRightRadius:4},chartBarAlt:{backgroundColor:'#70B9C4'},
  chartMissing:{height:2,width:'100%',backgroundColor:'#DCE8E2'},chartAxis:{fontFamily:'LatoRegular',fontSize:9,color:'#738781',marginTop:4},
  symptomRow:{marginBottom:8},periodOptions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  periodOption:{minHeight:38,paddingHorizontal:11,borderRadius:10,borderWidth:1,borderColor:'#B9D7CD',backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
  periodOptionSelected:{backgroundColor:'#E1F5EB',borderColor:'#14775E',borderWidth:1.5},
  periodOptionText:{fontFamily:'LatoRegular',fontSize:13,color:'#526D63'},periodOptionTextSelected:{fontFamily:'LatoBold',color:'#14775E'},
  dateInput:{minHeight:47,borderWidth:1,borderColor:'#DFE9E2',borderRadius:13,backgroundColor:'#FFFFFF',paddingHorizontal:12,fontFamily:'LatoRegular',fontSize:15,color:'#334844'},
  optionRow:{minHeight:54,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderTopWidth:1,borderTopColor:'#E1EBE5'},
  optionTitle:{fontFamily:'LatoRegular',fontSize:14,lineHeight:20,color:'#39594B',flex:1},
  checkbox:{width:21,height:21,borderRadius:5,borderWidth:1.5,borderColor:'#B9D7CD',backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
  checkboxSelected:{backgroundColor:'#14775E',borderColor:'#14775E'},checkmark:{fontFamily:'LatoBold',fontSize:14,color:'#FFFFFF'},
  reportRow:{minHeight:55,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13},reportRowDivider:{borderTopWidth:1,borderTopColor:'#EDF1EE'},
  reportIcon:{width:40,height:40,borderRadius:14,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},fileGlyph:{width:15,height:19,borderWidth:1.5,borderColor:'#46AA93',borderRadius:2,alignItems:'flex-start',justifyContent:'flex-end',paddingHorizontal:3,paddingBottom:3,position:'relative'},fileFold:{position:'absolute',top:-1,right:-1,width:5,height:5,borderLeftWidth:1.5,borderBottomWidth:1.5,borderColor:'#46AA93',backgroundColor:'#E6F6EE'},fileLine:{width:8,height:1,borderRadius:1,backgroundColor:'#46AA93',marginBottom:3},fileLineShort:{width:6},reportId:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#29483E'},reportMeta:{fontFamily:'LatoRegular',fontSize:11,lineHeight:15,color:'#738781',marginTop:5},
  status:{fontFamily:'LatoBold',fontSize:12,marginTop:3},statusReady:{color:'#348B74'},statusProcessing:{color:'#9B742C'},
  expertCardTitle:{fontFamily:'LatoBold',fontSize:17,lineHeight:23,color:'#29483E',marginBottom:13},expertIntro:{fontFamily:'LatoRegular',fontSize:13,lineHeight:19.5,color:'#526D63',marginVertical:9},
  expertRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10,paddingVertical:14,borderTopWidth:1,borderTopColor:'#E1EBE5'},
  expertPhotoFrame:{width:48,height:48,borderRadius:24,overflow:'hidden',flexShrink:0,backgroundColor:'#E6F6EE'},expertPhoto:{width:48,height:48,borderRadius:24,resizeMode:'cover'},expertPhotoCindy:{position:'absolute',top:0,left:0,width:48,height:87,resizeMode:'stretch'},expertCopy:{flex:1,minWidth:140},expertName:{fontFamily:'LatoBold',fontSize:14,lineHeight:21,color:'#334844'},expertMeta:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#738781',marginTop:0},expertRating:{fontFamily:'LatoRegular',fontSize:14,lineHeight:21,color:'#526D63',marginTop:4},expertScheduleButton:{width:'100%',minHeight:46,borderRadius:15,borderWidth:1,borderColor:'#DFE9E3',backgroundColor:'#EDF5EF',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:3},expertScheduleText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#285E4C'},
  forwardRow:{flexDirection:'row',alignItems:'center',gap:12},forwardMascot:{width:74,height:78,resizeMode:'contain',flexShrink:0},forwardText:{flex:1,fontFamily:'LatoRegular',fontSize:12,lineHeight:18,color:'#526D63'},sourceTitle:{fontFamily:'LatoBold',fontSize:15,lineHeight:22,color:'#29483E',marginBottom:0},
  sourceToggle:{flexDirection:'row',alignItems:'center',justifyContent:'flex-start',gap:8},
  expertAvatar:{width:48,height:48,borderRadius:24,backgroundColor:'#E6F6EE',alignItems:'center',justifyContent:'center'},expertInitial:{fontFamily:'LatoBold',fontSize:15,color:'#168775'},
  sourceCard:{padding:14,marginTop:14,marginBottom:14,borderRadius:15,borderColor:'#DCE7E0',shadowOpacity:0,elevation:0},sourceParagraph:{fontFamily:'LatoRegular',fontSize:13,lineHeight:19.5,color:'#526D63',marginVertical:9},sourceSummary:{marginVertical:0},sourceSummaryRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},sourceSummaryLabel:{flex:1,minWidth:80,fontFamily:'LatoRegular',fontSize:12,lineHeight:17,color:'#738781'},sourceSummaryValue:{maxWidth:'65%',fontFamily:'LatoRegular',fontSize:12,lineHeight:17,color:'#334844',textAlign:'right'},sourceButton:{width:'100%',minHeight:46,borderWidth:1,borderColor:'#DFE9E3',borderRadius:15,backgroundColor:'#EDF5EF',alignItems:'center',justifyContent:'center',paddingHorizontal:14,marginTop:10},sourceButtonText:{fontFamily:'LatoBold',fontSize:13,lineHeight:18,color:'#285E4C'},sourceTable:{minWidth:346,width:346},
  sourceTableHeader:{minWidth:346,flexDirection:'row',marginTop:12},
  sourceTableRow:{minWidth:346,flexDirection:'row'},
  sourceCell:{fontFamily:'LatoRegular',fontSize:11,lineHeight:16,color:'#526D63',paddingVertical:9,paddingHorizontal:5,borderBottomWidth:1,borderBottomColor:'#EDF2EE'},sourceDateCell:{width:58},sourceSleepCell:{width:72},sourceStressCell:{width:104},sourceSymptomCell:{width:112,textAlign:'right'},disabled:{opacity:0.5},
});