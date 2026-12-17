import type { ReportSnapshot } from '../types/reportTypes';
import { average } from './reportAnalytics';

const formatDate = (value: string, en: boolean) => {
  const [year, month, day] = value.split('-');
  return en ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
};

const number = (value: number | null, en: boolean) =>
  value === null ? '—' : value.toFixed(1).replace('.', en ? '.' : ',');

const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));
  export const buildReportHtml = (report: ReportSnapshot, en: boolean) => {
    const data = report.ai;
    const rows = [
      [en ? 'Average sleep' : 'Thời lượng ngủ trung bình', data.sleep === null ? '—' : `${number(data.sleep, en)} ${en ? 'hours' : 'giờ'}`],
      [en ? 'Headache days' : 'Số ngày đau đầu', String(data.headaches)],
      [en ? 'Fatigue days' : 'Số ngày mệt mỏi', String(data.fatigue)],
      [en ? 'Recorded days' : 'Ngày có dữ liệu', `${data.covered}/${report.periodDays}`],
      [en ? 'Average energy' : 'Năng lượng trung bình', number(average(data.daily.map(day => day.answers.feeling)), en) + ' / 5'],
      [en ? 'Sleep quality' : 'Chất lượng giấc ngủ', number(average(data.daily.map(day => day.answers.sleepQuality)), en) + ' / 5'],
      [en ? 'Stress level' : 'Mức căng thẳng', number(average(data.daily.map(day => day.answers.stress)), en) + ' / 5'],
      [en ? 'Stress + symptom days' : 'Ngày căng thẳng kèm biểu hiện', String(data.cooccurrence)],
      [en ? 'Wellbeing score' : 'Điểm sức khỏe tổng hợp', data.score === null ? '—' : `${data.score}/100`],
    ];
    const tableRows = rows.map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join('');
    const dailyRows = data.daily.map(day => `<tr><td>${escapeHtml(formatDate(day.date, en))}</td><td>${escapeHtml(day.answers.sleepHours ?? '—')}</td><td>${escapeHtml(day.answers.stress ?? '—')}</td><td>${escapeHtml(day.symptoms.join(', ') || (en ? 'No symptom' : 'Không biểu hiện'))}</td></tr>`).join('');
    const scoreRows = (en ? ['Sleep quality', 'Activity', 'Energy', 'Balance'] : ['Chất lượng ngủ', 'Vận động', 'Năng lượng', 'Cân bằng']).map((label, index) => `<li>${escapeHtml(label)}: ${data.categoryScores[index] === null ? '—' : Math.round(data.categoryScores[index] as number)}/100</li>`).join('');
    const chartSvg = (field: 'sleepHours' | 'feeling', label: string, max: number) => {
      const points = data.daily.filter(day => typeof day.answers[field] === 'number');
      const width = 700; const height = 180; const left = 34; const right = 16; const top = 12; const bottom = 28;
      const plotWidth = width - left - right; const plotHeight = height - top - bottom;
      const coords = points.map((day, index) => ({ x: left + (points.length <= 1 ? plotWidth / 2 : index * plotWidth / (points.length - 1)), y: top + plotHeight - ((day.answers[field] as number) / max) * plotHeight, date: day.date, value: day.answers[field] as number }));
      const paths = coords.map((point, index) => `${index && (Date.parse(points[index].date) - Date.parse(points[index - 1].date)) === 86400000 ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
      const circles = coords.map(point => `<circle cx="${point.x}" cy="${point.y}" r="3.5"><title>${escapeHtml(point.date)} · ${point.value}</title></circle>`).join('');
      return `<h3>${escapeHtml(label)}</h3><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}" style="width:100%;height:auto"><path d="M${left} ${top+plotHeight}H${width-right}" stroke="#dce8e2"/><path d="M${left} ${top}V${top+plotHeight}" stroke="#dce8e2"/><path d="${paths}" fill="none" stroke="#128775" stroke-width="3"/>${circles}<text x="${left}" y="${height-5}" fill="#657d75" font-size="11">${escapeHtml(points[0]?.date || '')}</text><text x="${width-right}" y="${height-5}" text-anchor="end" fill="#657d75" font-size="11">${escapeHtml(points[points.length-1]?.date || '')}</text></svg>`;
    };
    const sourceRecordRows = report.snapshot.slice().sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time)).map(item => `<tr><td>${escapeHtml(formatDate(item.date, en))} ${escapeHtml(item.time)}</td><td>${escapeHtml(item.answers?.sleepHours ?? '—')}</td><td>${escapeHtml(item.answers?.sleepQuality ?? '—')}</td><td>${escapeHtml(item.answers?.feeling ?? '—')}</td><td>${escapeHtml(item.answers?.activityMinutes ?? '—')}</td><td>${escapeHtml(item.answers?.stress ?? '—')}</td><td>${escapeHtml(item.answers?.symptom && item.answers.symptom !== 'none' ? item.answers.symptom : (en ? 'None' : 'Không'))}</td></tr>`).join('');
    return `<!doctype html><html lang="${en ? 'en' : 'vi'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${en ? 'HealMata health report' : 'Báo cáo sức khỏe HealMata'}</title><style>
      *{box-sizing:border-box}body{font:15px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#24463d;background:#f7fbf8;max-width:820px;margin:0 auto;padding:28px 18px}
      header{padding:24px;border-radius:18px;background:linear-gradient(120deg,#e8f8ed,#e5f7f7);margin-bottom:18px}h1{font-size:25px;margin:6px 0;color:#173d35}h2{font-size:18px;margin:0 0 12px;color:#1c5143}
      .eyebrow{font-size:11px;font-weight:700;letter-spacing:1px;color:#28745e}.muted{color:#657d75;font-size:13px}.card{background:#fff;border:1px solid #dcebe3;border-radius:16px;padding:18px;margin:14px 0;page-break-inside:avoid}
      table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:9px 7px;border-bottom:1px solid #e6eee9;font-size:13px}th{color:#63786f;font-weight:500}td{text-align:right;font-weight:700;color:#24463d}
      .daily td{text-align:left;font-weight:400}.notice{font-size:12px;color:#71847b;margin-top:18px}.score{font-size:28px;font-weight:800;color:#14775e}
      @media print{body{background:#fff;padding:0}.card{break-inside:avoid}header{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
    </style></head><body>
      <header><div class="eyebrow">HEALMATA · ${en ? 'STATIC FRONTEND DEMO' : 'DỮ LIỆU MẪU KIỂM THỬ FE'}</div><h1>${en ? 'Health analysis report' : 'Báo cáo phân tích sức khỏe'}</h1><div>${escapeHtml(report.subjectName)}</div><div class="muted">${escapeHtml(formatDate(report.from, en))} – ${escapeHtml(formatDate(report.to, en))} · ${report.periodDays} ${en ? 'days' : 'ngày'}</div></header>
      <section class="card"><h2>${en ? 'Health overview' : 'Tổng quan sức khỏe'}</h2><p>${en ? 'The report summarizes' : 'Báo cáo tổng hợp'} ${data.records} ${en ? 'check-ins across' : 'lượt hỏi đáp trong'} ${data.covered}/${report.periodDays} ${en ? 'recorded days.' : 'ngày có dữ liệu.'}</p><table>${tableRows}</table></section>
      <section class="card"><h2>${en ? 'Score breakdown' : 'Chi tiết chỉ số'}</h2><div class="score">${data.score === null ? '—' : data.score + '/100'}</div><ul>${scoreRows}</ul></section>
      <section class="card"><h2>${en ? 'Trends and charts' : 'Xu hướng và biểu đồ'}</h2>${chartSvg('sleepHours', en ? 'Sleep duration by day' : 'Thời lượng ngủ theo ngày', 10)}${chartSvg('feeling', en ? 'Energy by day' : 'Năng lượng theo ngày', 5)}<p>${en ? 'Missing dates are not treated as zero.' : 'Ngày không có dữ liệu không được tính bằng 0.'}</p></section>
      <section class="card"><h2>${en ? 'Symptoms and signals' : 'Biểu hiện và tín hiệu'}</h2><p>${en ? 'Headache days' : 'Ngày đau đầu'}: ${data.headaches} · ${en ? 'Fatigue days' : 'Ngày mệt mỏi'}: ${data.fatigue}</p><p>${en ? 'Days with both a symptom and high stress' : 'Ngày có biểu hiện kèm căng thẳng cao'}: ${data.cooccurrence}</p></section>
      <section class="card"><h2>${en ? 'Co-occurring factors' : 'Yếu tố cùng xuất hiện'}</h2><p>${en ? `${data.cooccurrence} day(s) included both a symptom and a stress score of 4 or higher.` : `${data.cooccurrence} ngày có biểu hiện đồng thời với mức căng thẳng từ 4 trở lên.`}</p></section>
      <section class="card"><h2>${en ? 'Suggested plan' : 'Kế hoạch gợi ý'}</h2><p>${en ? 'Short term: keep a regular sleep schedule and record daily energy and symptoms. Long term: review recurring patterns with a qualified healthcare professional.' : 'Ngắn hạn: duy trì giờ ngủ ổn định và ghi nhận năng lượng, biểu hiện hằng ngày. Dài hạn: trao đổi với nhân viên y tế nếu các mẫu biểu hiện lặp lại.'}</p><p class="muted">${en ? 'General wellbeing guidance for prototype demonstration only.' : 'Gợi ý chăm sóc sức khỏe tổng quát chỉ dùng minh họa prototype.'}</p></section>
      <section class="card"><h2>${en ? 'Professional follow-up' : 'Định hướng trao đổi với chuyên gia'}</h2><p>${en ? 'Bring this report and original records to your healthcare professional. Discuss symptom frequency, sleep changes and stress patterns.' : 'Mang báo cáo và dữ liệu gốc để trao đổi với nhân viên y tế về tần suất biểu hiện, thay đổi giấc ngủ và mức căng thẳng.'}</p></section>
      <section class="card"><h2>${en ? 'Daily source summary' : 'Tổng hợp dữ liệu theo ngày'}</h2><table class="daily"><thead><tr><th>${en ? 'Date' : 'Ngày'}</th><th>${en ? 'Sleep' : 'Ngủ'}</th><th>${en ? 'Stress' : 'Căng thẳng'}</th><th>${en ? 'Symptoms' : 'Biểu hiện'}</th></tr></thead><tbody>${dailyRows}</tbody></table></section>
      <section class="card"><h2>${en ? 'Original snapshot records' : 'Bản ghi snapshot gốc'}</h2><table class="daily"><thead><tr><th>${en ? 'Date / time' : 'Ngày / giờ'}</th><th>${en ? 'Sleep' : 'Ngủ'}</th><th>${en ? 'Quality' : 'Chất lượng'}</th><th>${en ? 'Energy' : 'Năng lượng'}</th><th>${en ? 'Activity' : 'Vận động'}</th><th>${en ? 'Stress' : 'Căng thẳng'}</th><th>${en ? 'Symptom' : 'Biểu hiện'}</th></tr></thead><tbody>${sourceRecordRows}</tbody></table></section>
      <p class="notice">${en ? 'Generated locally from static demo data for frontend testing. This is not a diagnosis and has not been analyzed by a live AI service.' : 'Tạo cục bộ từ dữ liệu tĩnh để kiểm thử Frontend. Đây không phải chẩn đoán và chưa được phân tích bởi dịch vụ AI thực tế.'}</p>
      <p class="muted">${en ? 'Report ID' : 'Mã báo cáo'}: ${escapeHtml(report.id)} · ${escapeHtml(new Date(report.createdAt).toLocaleString(en ? 'en-US' : 'vi-VN'))}</p>
    </body></html>`;
  };
