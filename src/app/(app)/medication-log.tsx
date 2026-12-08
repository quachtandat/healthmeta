import { useCallback, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { medicationApi, type MedicationSchedule } from '../../features/medications/medicationApi';
import { useLanguage } from '../../i18n/LanguageProvider';
import { MedicationDoseDetailScreen } from '../../features/medication-log/screens/MedicationDoseDetailScreen';
import { MedicationConfirmationScreen } from '../../features/medication-log/screens/MedicationConfirmationScreen';
import { MedicationHistoryScreen } from '../../features/medication-log/screens/MedicationHistoryScreen';
import { MedicationAmendmentScreen } from '../../features/medication-log/screens/MedicationAmendmentScreen';
import { MedicationAmendmentReviewScreen } from '../../features/medication-log/screens/MedicationAmendmentReviewScreen';

type Event = { id: string; type: 'confirmed'|'amended'; time: string; status: 'taken'|'not-taken'; reason?: string; createdAt: string; actor: string };
type Receipt = { scheduleId: string; date: string; events: Event[] };
type Stage = 'select'|'detail'|'confirm'|'history'|'amend'|'review-amend';
const ink='#193D32', green='#087B68';
const storageKey=(id:string)=>`HEALMATA_MEDICATION_RECEIPTS_${id}`;
const dateKey=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const clockNow=()=>new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:false});

export default function MedicationLogScreen(){
  const {language}=useLanguage();const en=language==='en';const user=useAuthStore(x=>x.currentUser);const account=user?.userId??'';
  const [schedules,setSchedules]=useState<MedicationSchedule[]>([]);const [selected,setSelected]=useState<MedicationSchedule|null>(null);const [receipts,setReceipts]=useState<Receipt[]>([]);const [stage,setStage]=useState<Stage>('select');const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const [proposedTime,setProposedTime]=useState(clockNow());const [proposedStatus,setProposedStatus]=useState<'taken'|'not-taken'>('taken');const [reason,setReason]=useState('');
  const load=useCallback(async()=>{if(!account)return;setLoading(true);setError('');try{const [list,raw]=await Promise.all([medicationApi.list(account,'ACTIVE'),SecureStore.getItemAsync(storageKey(account))]);setSchedules(list.items);setReceipts(raw?JSON.parse(raw):[])}catch(cause){setError((cause as Error).message||(en?'Could not load medication schedules.':'Không tải được lịch thuốc.'))}finally{setLoading(false)}},[account,en]);
  useFocusEffect(useCallback(()=>{void load()},[load]));
  const receipt=useMemo(()=>receipts.find(x=>x.scheduleId===selected?.schedule_id&&x.date===dateKey()),[receipts,selected]);
  const latest=receipt?.events[receipt.events.length-1];
  const saveReceipts=async(next:Receipt[])=>{setReceipts(next);await SecureStore.setItemAsync(storageKey(account),JSON.stringify(next))};
  const saveConfirmation=async()=>{if(!selected)return;setBusy(true);try{const current=receipts.find(x=>x.scheduleId===selected.schedule_id&&x.date===dateKey())??{scheduleId:selected.schedule_id,date:dateKey(),events:[]};const event:Event={id:`evt-${Date.now()}`,type:'confirmed',time:clockNow(),status:'taken',createdAt:new Date().toISOString(),actor:user?.fullName||user?.email||'User'};const next=[...receipts.filter(x=>!(x.scheduleId===current.scheduleId&&x.date===current.date)),{...current,events:[...current.events,event]}];await saveReceipts(next);setStage('detail')}catch{setError(en?'Could not save this entry on the device.':'Không lưu được ghi nhận trên thiết bị.')}finally{setBusy(false)}};
  const openAmend=()=>{if(!latest)return;setProposedTime(latest.time);setProposedStatus(latest.status);setReason('');setStage('amend')};
  const saveAmendment=async()=>{if(!selected||!latest)return;setBusy(true);try{const current=receipts.find(x=>x.scheduleId===selected.schedule_id&&x.date===dateKey())!;const event:Event={id:`evt-${Date.now()}`,type:'amended',time:proposedTime,status:proposedStatus,reason:reason.trim(),createdAt:new Date().toISOString(),actor:user?.fullName||user?.email||'User'};const next=[...receipts.filter(x=>!(x.scheduleId===current.scheduleId&&x.date===current.date)),{...current,events:[...current.events,event]}];await saveReceipts(next);setStage('history')}catch{setError(en?'Could not save the correction.':'Không lưu được hiệu chỉnh.')}finally{setBusy(false)}};
  const back=()=>{if(stage==='select')router.back();else if(stage==='detail')setStage('select');else if(stage==='history')setStage('detail');else if(stage==='review-amend')setStage('amend');else if(stage==='amend')setStage('history');else if(stage==='confirm')setStage('detail')};
  const title=stage==='select'?(en?'Medication use':'Ghi nhận thuốc'):stage==='detail'?(en?'Dose details':'Chi tiết lần dùng'):stage==='confirm'?(en?'Review confirmation':'Xem lại ghi nhận'):stage==='history'?(en?'Medication history':'Lịch sử ghi nhận'):stage==='review-amend'?(en?'Review amendment':'Xem lại hiệu chỉnh'):(en?'Amend entry':'Hiệu chỉnh ghi nhận');
  return <SafeAreaView style={s.safe} edges={['top','bottom']}><View style={s.header}><Pressable accessibilityRole="button" onPress={back}><Text style={s.back}>‹</Text></Pressable><Text style={s.title}>{title}</Text><View style={{width:32}}/></View>
    {loading&&<ActivityIndicator color={green} style={{marginTop:18}}/>}<ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
      {stage==='select'&&<><Text style={s.intro}>{en?'Choose an active medication schedule to review today’s dose.':'Chọn lịch thuốc đang hiệu lực để xem lần dùng hôm nay.'}</Text>{schedules.map(item=><Pressable key={item.schedule_id} style={s.card} onPress={()=>{setSelected(item);setStage('detail')}}><View style={s.row}><Text style={s.cardTitle}>{item.medication_name}</Text><Text style={s.badge}>{en?'Active':'Đang dùng'}</Text></View><Text style={s.muted}>{item.recurrence.local_times.join(' · ')} · {item.recurrence.type==='DAILY'?(en?'Daily':'Hằng ngày'):item.recurrence.type==='WEEKDAYS'?(en?'Weekdays':'Ngày trong tuần'):(en?'One time':'Một lần')}</Text>{item.instructions?<Text style={s.muted}>{item.instructions}</Text>:null}</Pressable>)}{!loading&&!schedules.length&&<View style={s.card}><Text style={s.cardTitle}>{en?'No active schedule':'Chưa có lịch đang dùng'}</Text><Text style={s.muted}>{en?'Create a schedule first, then return here to record a dose.':'Hãy tạo lịch thuốc trước rồi quay lại để ghi nhận.'}</Text></View>}</>}
      {stage==='detail'&&selected&&<MedicationDoseDetailScreen
        schedule={selected} latest={latest} en={en}
        onConfirm={()=>setStage('confirm')} onHistory={()=>setStage('history')}
        onSchedule={()=>router.push('/medications')}
      />}
      {stage==='confirm'&&selected&&<MedicationConfirmationScreen
        schedule={selected} actor={user?.fullName||user?.email||'—'} reportedAt={clockNow()} en={en} busy={busy}
        onConfirm={()=>void saveConfirmation()} onBack={()=>setStage('detail')}
      />}
      {stage==='history'&&selected&&<MedicationHistoryScreen
        schedule={selected} events={receipt?.events??[]} en={en} date={dateKey()} onAmend={openAmend}
      />}
      {stage==='amend'&&latest&&<MedicationAmendmentScreen
        latest={latest} en={en} time={proposedTime} status={proposedStatus} reason={reason}
        onTimeChange={setProposedTime} onStatusChange={setProposedStatus} onReasonChange={setReason}
        onReview={()=>setStage('review-amend')}
      />}
      {stage==='review-amend'&&latest&&<MedicationAmendmentReviewScreen
        latest={latest} time={proposedTime} status={proposedStatus} reason={reason} en={en} busy={busy}
        onSave={()=>void saveAmendment()} onBack={()=>setStage('amend')}
      />}
    </ScrollView></SafeAreaView>
}
function Info({label,value}:{label:string;value:string}){return <View style={s.info}><Text style={s.infoLabel}>{label}</Text><Text style={s.infoValue}>{value}</Text></View>}
function Action({label,onPress,secondary,disabled}:{label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.action,secondary&&s.actionSecondary,disabled&&{opacity:.5}]}><Text style={[s.actionText,secondary&&s.actionTextSecondary]}>{label}</Text></Pressable>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#F5F8F6'},header:{height:58,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20},back:{fontSize:34,lineHeight:38,color:green},title:{fontSize:18,fontFamily:'LatoBold',color:ink},content:{padding:19,paddingBottom:35,gap:11},intro:{color:'#738781',fontFamily:'LatoRegular',fontSize:13,lineHeight:20,marginBottom:4},card:{backgroundColor:'#fff',borderRadius:22,borderWidth:1,borderColor:'#EDF1ED',padding:18,marginBottom:12},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},cardTitle:{fontSize:16,fontFamily:'LatoBold',color:ink},muted:{fontSize:12,lineHeight:18,color:'#738781',fontFamily:'LatoRegular',marginTop:6},badge:{backgroundColor:'#E6F7EF',color:green,borderRadius:20,overflow:'hidden',paddingHorizontal:9,paddingVertical:5,fontSize:10,fontFamily:'LatoBold'},badgeWarn:{backgroundColor:'#FFF3D6',color:'#9B742C'},info:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:10,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},infoLabel:{fontSize:12,color:'#738781',flex:1},infoValue:{fontSize:12,color:ink,fontFamily:'LatoBold',textAlign:'right',flex:1},notice:{backgroundColor:'#EEF7F1',borderRadius:13,padding:12,color:'#5D7B6B',fontSize:11,lineHeight:17,marginTop:12},action:{minHeight:46,backgroundColor:green,borderRadius:15,alignItems:'center',justifyContent:'center',padding:11,marginTop:12},actionSecondary:{backgroundColor:'#fff',borderColor:'#DCE9E2',borderWidth:1},actionText:{color:'#fff',fontFamily:'LatoBold',fontSize:13,textAlign:'center'},actionTextSecondary:{color:green},event:{flexDirection:'row',gap:12,paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#EFF3EF'},eventDot:{width:9,height:9,borderRadius:5,backgroundColor:'#86CDB3',marginTop:5},eventTitle:{color:ink,fontFamily:'LatoBold',fontSize:13},label:{color:'#39594B',fontFamily:'LatoRegular',fontSize:13,marginTop:15,marginBottom:6},input:{height:47,borderWidth:1,borderColor:'#DFE9E3',borderRadius:13,paddingHorizontal:12,color:ink,fontSize:15,backgroundColor:'#fff'},segment:{gap:8,marginTop:3},segmentItem:{borderWidth:1,borderColor:'#E4EAE4',backgroundColor:'#fff',borderRadius:13,padding:13},segmentOn:{backgroundColor:'#DEF4E9',borderColor:'#9ED9C3'},segmentText:{fontSize:12,color:'#526B61'},segmentTextOn:{color:'#277B65',fontFamily:'LatoBold'},error:{color:'#A63D3D',backgroundColor:'#FFF0EE',padding:12,borderRadius:12,fontFamily:'LatoRegular'}});
