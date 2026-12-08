/* AI check-in and report simulation. All narratives use the saved source snapshot. */
(() => {
  'use strict';
  const H = window.HM;
  const state = () => H.s;
  const clone = value => JSON.parse(JSON.stringify(value));
  const t = (key, values = {}) => H.t('ai_health.' + key, values);
  const esc = H.esc;
  const periods = [3, 7, 30, 60, 90];
  const questions = [
    { id: 'feeling', title: 'question_feeling', options: [[5, 'energetic'], [4, 'good'], [3, 'okay'], [2, 'tired'], [1, 'exhausted']] },
    { id: 'sleepHours', title: 'question_sleep', options: [4, 5, 6, 7, 8, 9].map(value => [value, 'hours']) },
    { id: 'sleepQuality', title: 'question_quality', options: [1, 2, 3, 4, 5].map(value => [value, 'quality_' + value]) },
    { id: 'activityMinutes', title: 'question_activity', options: [0, 15, 30, 45, 60].map(value => [value, 'minutes']) },
    { id: 'stress', title: 'question_stress', options: [1, 2, 3, 4, 5].map(value => [value, 'stress_' + value]) },
    { id: 'symptom', title: 'question_symptom', options: ['none', 'headache', 'fatigue', 'other'].map(value => [value, value]) },
    { id: 'severity', title: 'question_severity', options: [1, 2, 3, 4, 5].map(value => [value, 'severity_' + value]) }
  ];

  function dateOffset(date, offset) {
    const value = new Date(date + 'T12:00:00Z');
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  }

  function rangeFor(days, to = H.demoDate) {
    return { from: dateOffset(to, 1 - days), to, days };
  }

  function prepare(value) {
    value.aiCheckinDrafts ||= {};
    value.aiReportDays ||= 30;
    value.aiDraftSequence ||= 1;
    if (!value.aiHealthSchema) {
      value.aiHealthSchema = 1;
      if (!value.deleted) {
        for (let index = 0; index < 180; index++) {
          if (index % 13 === 0 && index < 177) continue;
          const stress = 1 + ((index * 3 + Math.floor(index / 8)) % 5);
          const sleepHours = 5 + ((index + Math.floor(index / 7)) % 5);
          const symptom = index % 5 === 0 ? 'headache' : index % 9 === 0 ? 'fatigue' : 'none';
          value.health.push({
            id: 'AI-DEMO-MAI-' + index,
            metric: 'AI hỏi đáp', value: 'Lượt hỏi đáp sức khỏe', unit: '',
            date: dateOffset(H.demoDate, index - 179), time: '20:30',
            source: 'Dữ liệu mẫu', actor: value.profile.name, subject: 'mai',
            version: 1, sample: true, questionnaireVersion: 'demo-1',
            aiAnswers: {
              feeling: 2 + index % 4, sleepHours, sleepQuality: 2 + index % 4,
              activityMinutes: [0, 15, 30, 45, 60][index % 5], stress, symptom,
              severity: symptom === 'none' ? null : 1 + index % 3
            }
          });
        }
      }
    }
    return value;
  }

  const previousNewState = H.newState;
  H.newState = () => prepare(previousNewState());
  prepare(state());
  const canRead = () => !state().deleted && state().subject === 'mai' && H.canRead() && (state().role === 'owner' || state().grant.scopes.health);
  const canWrite = () => canRead() && H.canWrite();
  const subject = record => record.subject || record._subject || 'mai';
  const records = () => state().health.filter(record => subject(record) === state().subject);
  const draftKey = () => state().account + '|' + state().subject;

  function draft() {
    return state().aiCheckinDrafts[draftKey()];
  }

  function pendingEntry(value) {
    return state().operations.find(operation => operation.account === state().account &&
      operation.command === 'saveHealth' && operation.payload.entryId === value.entryId &&
      ['unknown', 'queued'].includes(operation.status));
  }

  function pendingCard(operation) {
    const queued = operation.status === 'queued';
    return H.card(t('checkin_title'), H.pill(queued ? 'Đã lưu trên máy · Chờ đồng bộ' : 'Chưa rõ kết quả', 'warn') +
      (queued ? H.goBtn('Xem thao tác chờ gửi', 's38') : H.btn('Kiểm tra kết quả', 'aiCheckResult', operation.id)) +
      H.btn(t('new_checkin'), 'aiRestart', '', 'secondary'));
  }

  function startDraft() {
    state().aiCheckinDrafts[draftKey()] = {
      entryId: 'AI-ENTRY-' + state().account + '-' + state().aiDraftSequence++,
      subject: state().subject, account: state().account,
      index: 0, answers: {}, date: H.demoDate, time: '20:45'
    };
    return draft();
  }

  function activeQuestions(value) {
    const symptom = value.answers.symptom;
    return symptom && symptom !== 'none' ? questions : questions.slice(0, 6);
  }

  function answerLabel(question, answer) {
    if (answer === undefined || answer === null) return t('skipped');
    const option = question.options.find(([value]) => String(value) === String(answer));
    return option ? t(option[1], { value: option[0] }) : t('skipped');
  }

  function answerSummary(answers) {
    return H.summary(questions.filter(question => question.id !== 'severity' || answers.symptom && answers.symptom !== 'none')
      .map(question => [esc(t(question.title)), esc(answerLabel(question, answers[question.id]))]));
  }

  function moveAfterAnswer(value) {
    const list = activeQuestions(value);
    if (value.index + 1 >= list.length) H.navigate('s15-ai-review');
    else {
      value.index++;
      H.navigate('s15-question');
      H.render();
    }
    H.persist();
    document.getElementById('app-content').scrollTop = 0;
  }

  H.actions.aiStart = () => {
    if (!canWrite()) return H.openPopup('accessDenied');
    if (!draft() || state().healthReceipts[draft().entryId]) startDraft();
    H.navigate('s15-question');
  };
  H.actions.aiRestart = () => {
    if (!canWrite()) return H.openPopup('accessDenied');
    startDraft();
    H.navigate('s15-question');
  };
  H.actions.aiPrevious = () => {
    if (!canWrite() || !draft()) return H.openPopup('accessDenied');
    draft().index = Math.max(0, draft().index - 1);
    H.render();
  };
  H.actions.aiSkip = () => {
    if (!canWrite() || !draft()) return H.openPopup('accessDenied');
    const question = activeQuestions(draft())[draft().index];
    draft().answers[question.id] = null;
    if (question.id === 'symptom') delete draft().answers.severity;
    moveAfterAnswer(draft());
  };
  H.forms.aiAnswer = form => {
    if (!canWrite() || !draft()) return H.openPopup('accessDenied');
    const value = draft();
    const question = activeQuestions(value)[value.index];
    const option = question.options.find(([code]) => String(code) === form.answer);
    if (!option) return H.toast(t('choose_answer'));
    value.answers[question.id] = option[0];
    if (question.id === 'symptom' && option[0] === 'none') delete value.answers.severity;
    moveAfterAnswer(value);
  };

  const savedRecordScreen = H.screens.s29.render;
  H.screens.s29.render = () => {
    const record = records().find(item => item.id === state().draft.healthId);
    if (!record?.aiAnswers) return savedRecordScreen();
    if (!canRead()) return H.denied();
    return H.card(t('checkin_title'),
      H.pill(record.sample ? t('mock_label') : t('answered', { count: Object.values(record.aiAnswers).filter(value => value !== null).length })) +
      H.summary([[t('source_id'), esc(record.id)], [t('date'), esc(record.date + ' · ' + record.time)]]) + answerSummary(record.aiAnswers)) +
      H.goBtn(t('analysis_title'), 's31', 'gradient') + H.goBtn(t('history'), 's14', 'secondary');
  };

  H.screens.s15.render = () => {
    if (!canRead()) return H.denied();
    return H.card('', '<div class="hero"><img class="mascot" src="assets/mascot-large-original.png" alt="HealMata"><div><h3>' + esc(t('checkin_title')) + '</h3><p>' + esc(t('checkin_intro')) + '</p></div></div>' +
      H.btn(t('checkin_start'), 'aiStart', '', 'gradient', !canWrite())) +
      H.card('', H.row('Nhập số đo đã có', 'Giá trị, đơn vị và nguồn rõ ràng', 's15-measure', 'plus')) + H.note(t('mock_checkin'));
  };
  H.screens['s15-question'].title = 'AI hỏi thăm sức khỏe';
  H.screens['s15-question'].render = () => {
    if (!canWrite()) return H.denied();
    const value = draft() || startDraft();
    const pending = pendingEntry(value);
    if (pending) return pendingCard(pending);
    if (state().healthReceipts[value.entryId]) return H.card(t('saved'), H.btn(t('new_checkin'), 'aiRestart') + H.goBtn(t('history'), 's14'));
    const list = activeQuestions(value);
    value.index = Math.min(value.index, list.length - 1);
    const question = list[value.index];
    const options = question.options.map(([code, label]) => '<label class="ai-answer"><input type="radio" name="answer" value="' + esc(code) + '" ' +
      (value.answers[question.id] === code ? 'checked' : '') + '><span>' + esc(t(label, { value: code })) + '</span></label>').join('');
    return '<div class="ai-question-top"><img src="assets/mascot-large-original.png" alt="HealMata"><div>' + H.pill(t('question_count', { current: value.index + 1, total: list.length })) + H.note(t('mock_checkin')) + '</div></div>' +
      '<div class="ai-progress" role="progressbar" aria-label="' + esc(t('checkin_title')) + '" aria-valuemin="0" aria-valuemax="' + list.length + '" aria-valuenow="' + (value.index + 1) + '"><span style="width:' + ((value.index + 1) / list.length * 100) + '%"></span></div>' +
      H.card('', H.form('aiAnswer', '<fieldset class="ai-question"><legend>' + esc(t(question.title)) + '</legend>' +
        (question.id === 'severity' ? H.note(t('followup')) : '') + '<div class="ai-answers">' + options + '</div></fieldset>', t(value.index + 1 === list.length ? 'review' : 'next')) +
        H.btn(t('skip'), 'aiSkip', '', 'ghost') + (value.index ? H.btn(t('previous'), 'aiPrevious', '', 'secondary') : ''));
  };

  H.register('s15-ai-review', 'HM-SCR-15', 'Xem lại câu trả lời', () => {
    if (!canWrite()) return H.denied();
    const value = draft();
    if (!value) return H.card(t('checkin_title'), H.btn(t('checkin_start'), 'aiStart'));
    const pending = pendingEntry(value);
    if (pending) return pendingCard(pending);
    if (state().healthReceipts[value.entryId]) return H.card(t('saved'), H.btn(t('new_checkin'), 'aiRestart') + H.goBtn(t('history'), 's14'));
    return H.card(t('review'), answerSummary(value.answers) + H.form('aiCheckinReview', H.field(t('record_time'), 'time', value.time, 'time'), t('save')) +
      H.btn(t('edit_answers'), 'aiEditAnswers', '', 'secondary'));
  }, { data: true });
  H.actions.aiEditAnswers = () => {
    if (!canWrite() || !draft()) return H.openPopup('accessDenied');
    if (pendingEntry(draft())) return H.navigate('s15-ai-review');
    draft().index = 0;
    H.navigate('s15-question');
  };
  H.forms.aiCheckinReview = form => {
    if (!canWrite() || !draft()) return H.openPopup('accessDenied');
    const value = draft();
    const pending = pendingEntry(value);
    if (pending) return pending.status === 'queued' ? H.navigate('s38') : H.actions.aiCheckResult(pending.id);
    if (!/^\d{2}:\d{2}$/.test(form.time)) return;
    value.time = form.time;
    state().draft.health = {
      metric: 'AI hỏi đáp', value: 'Lượt hỏi đáp sức khỏe', unit: '',
      source: 'Tự báo', date: value.date, time: value.time,
      entryId: value.entryId, subject: value.subject, questionnaireVersion: 'demo-1',
      aiAnswers: clone(value.answers), skipped: Object.values(value.answers).every(answer => answer === null)
    };
    H.actions.saveHealth();
  };
  H.actions.aiCheckResult = id => {
    const operation = state().operations.find(item => item.id === id && item.account === state().account &&
      item.payload._subject === state().subject && item.command === 'saveHealth');
    if (!canRead() || !operation) return H.openPopup('accessDenied');
    state().pendingOperation = operation.id;
    H.openPopup('unknownResult', { id: operation.id });
  };
  const previousTransact = H.transact;
  H.transact = (command, payload, next, options) => {
    if (command === 'saveHealth' && payload?.aiAnswers) payload = { ...payload, _requestKey: payload.entryId };
    return previousTransact(command, payload, next, options);
  };

  H.actions.aiHistoryToggle = () => { state().aiShowAllRecords = !state().aiShowAllRecords; H.render(); };
  H.screens.s14.render = () => {
    if (!canRead()) return H.denied();
    const all = records().slice().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const visible = state().aiShowAllRecords ? all : all.slice(0, 8);
    return H.btn(t('checkin_start'), 'aiStart', '', 'gradient', !canWrite()) + H.goBtn('Nhập số đo đã có', 's15-measure', 'secondary') +
      '<div class="section-heading">' + esc(t('history')) + '</div>' + H.card('', visible.map(record =>
        '<button class="list-row" data-action="viewHealth" data-value="' + esc(record.id) + '"><span class="row-icon">' + H.icon('heart') + '</span><span class="row-content"><strong>' +
        esc(record.metric) + '</strong><small>' + esc(record.date + ' · ' + record.time) + '</small>' +
        (record.aiAnswers ? '<small>' + esc(answerLabel(questions[0], record.aiAnswers.feeling)) + '</small>' : '<small>' + esc(record.value + ' ' + record.unit) + '</small>') + '</span>' + H.icon('chevron', 15) + '</button>').join('')) +
      (all.length > 8 ? H.btn(t(state().aiShowAllRecords ? 'show_less' : 'show_all', { count: all.length }), 'aiHistoryToggle', '', 'ghost') : '') +
      H.goBtn(t('analysis_title'), 's31', 'gradient') + H.goBtn('Xem biểu đồ cơ bản', 's30', 'secondary');
  };

  function dailyValues(snapshot) {
    const byDate = new Map();
    const ordered = snapshot.filter(record => record.aiAnswers).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    for (const record of ordered) {
      const day = byDate.get(record.date) || { date: record.date, answers: {}, symptoms: [] };
      for (const [key, value] of Object.entries(record.aiAnswers)) {
        if (value !== null && value !== undefined) day.answers[key] = value;
      }
      const symptom = record.aiAnswers.symptom;
      if (symptom && symptom !== 'none' && !day.symptoms.includes(symptom)) day.symptoms.push(symptom);
      byDate.set(record.date, day);
    }
    return [...byDate.values()];
  }
  function average(values) {
    const valid = values.filter(value => typeof value === 'number' && Number.isFinite(value));
    return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
  }
  const locale = () => window.HMI18N?.language || (localStorage.getItem('healmata:language') === 'en' ? 'en' : 'vi');
  const number = value => value === null ? '—' : Number(value.toFixed(1)).toLocaleString(locale() === 'vi' ? 'vi-VN' : 'en-US');

  function aggregate(snapshot, range) {
    const daily = dailyValues(snapshot);
    const answerRows = snapshot.filter(record => record.aiAnswers);
    const count = metric => daily.filter(day => typeof day.answers[metric] === 'number').length;
    const avg = metric => average(daily.map(day => day.answers[metric]));
    const categoryScores = [
      average(daily.map(day => typeof day.answers.sleepQuality === 'number' ? (day.answers.sleepQuality - 1) * 25 : null)),
      average(daily.map(day => typeof day.answers.activityMinutes === 'number' ? Math.min(100, day.answers.activityMinutes / 30 * 100) : null)),
      average(daily.map(day => typeof day.answers.feeling === 'number' ? (day.answers.feeling - 1) * 25 : null)),
      average(daily.map(day => typeof day.answers.stress === 'number' ? (5 - day.answers.stress) * 25 : null))
    ];
    return {
      range, daily, records: answerRows.length, covered: daily.length,
      sampleCount: answerRows.filter(record => record.sample).length,
      sleep: avg('sleepHours'), sleepCount: count('sleepHours'),
      headaches: daily.filter(day => day.symptoms.includes('headache')).length,
      fatigue: daily.filter(day => day.symptoms.includes('fatigue')).length,
      cooccurrence: new Set(answerRows.filter(record => record.aiAnswers.symptom && record.aiAnswers.symptom !== 'none' && record.aiAnswers.stress >= 4).map(record => record.date)).size,
      categoryScores, score: categoryScores.every(value => value !== null) ? Math.round(average(categoryScores)) : null
    };
  }

  function sourceFor(range) {
    return records().filter(record => record.date >= range.from && record.date <= range.to);
  }

  function buildReport(options, status = 'processing', id) {
    const days = Number(options.period);
    const range = { from: options.from, to: options.to, days };
    const snapshot = options.health === 'on' ? clone(sourceFor(range)) : [];
    const previousRange = rangeFor(days, dateOffset(range.from, -1));
    return {
      id: id || 'RPT-AI-' + state().sequence, status, period: String(days),
      subject: state().subject, owner: state().profile.name,
      created: H.demoDate + ' · 20:45', version: 1, aiVersion: 'mock-1',
      scope: { ...options, health: options.health === 'on', med: options.med === 'on' },
      snapshot, medicineSnapshot: options.med === 'on' ? H.medicationSnapshot(range.from, range.to) : null,
      ai: aggregate(snapshot, range), previous: aggregate(clone(sourceFor(previousRange)), previousRange)
    };
  }

  function lineChart(data, field, titleKey, maximum) {
    const { from, days } = data.range;
    const points = data.daily.filter(day => typeof day.answers[field] === 'number').map(day => ({
      day: Math.round((Date.parse(day.date) - Date.parse(from)) / 86400000),
      date: day.date, value: day.answers[field]
    }));
    const x = day => 40 + 260 * day / Math.max(1, days - 1);
    const y = value => 135 - value / maximum * 100;
    const path = points.map((point, index) => (index && point.day === points[index - 1].day + 1 ? 'L' : 'M') + x(point.day) + ' ' + y(point.value)).join(' ');
    return '<svg class="chart ai-chart" viewBox="0 0 330 180" role="img" aria-label="' + esc(t(titleKey)) + '"><title>' + esc(t(titleKey)) + '</title>' +
      [0, maximum / 2, maximum].map(value => '<path d="M40 ' + y(value) + 'H302" stroke="#dce8e2"/><text x="8" y="' + (y(value) + 4) + '">' + value + '</text>').join('') +
      '<path d="' + path + '" fill="none" stroke="#128775" stroke-width="2"/>' + points.map(point => '<circle cx="' + x(point.day) + '" cy="' + y(point.value) + '" r="3" fill="#128775"><title>' + esc(point.date + ' · ' + point.value) + '</title></circle>').join('') +
      '<text x="40" y="163">' + esc(from.slice(5)) + '</text><text x="302" y="163" text-anchor="end">' + esc(data.range.to.slice(5)) + '</text></svg>';
  }

  function symptomChart(data) {
    const symptomCounts = ['headache', 'fatigue', 'other'].map(symptom => ({ symptom, count: data.daily.filter(day => day.symptoms.includes(symptom)).length }));
    return '<div class="ai-symptom-bars">' + symptomCounts.map(item => '<div><span>' + esc(t(item.symptom)) + '</span><strong>' + item.count + '</strong><div class="ai-bar-track"><span style="width:' + item.count / data.range.days * 100 + '%"></span></div></div>').join('') + '</div>';
  }

  function scoreBody(data) {
    const scoreText = data.score === null ? '—' : data.score;
    return '<div class="ai-score-layout"><div class="ai-score-ring" style="--score:' + (data.score || 0) + '" role="img" aria-label="' + esc(t('score_title') + ' ' + scoreText + '/100') + '"><span><strong>' + scoreText + '</strong><small>/100</small></span></div><div class="ai-score-bars">' +
      ['sleep_quality', 'activity', 'energy', 'balance'].map((key, index) => '<div class="ai-score-row"><span>' + esc(t(key)) + '</span><strong>' + (data.categoryScores[index] === null ? '—' : Math.round(data.categoryScores[index])) + '</strong><div class="ai-bar-track"><span style="width:' + (data.categoryScores[index] || 0) + '%"></span></div></div>').join('') + '</div></div>' + (data.score === null ? H.note(t('not_enough')) : '') + H.note(t('score_note'));
  }

  function reportBody(report, preview = false) {
    const data = report.ai;
    const range = data.range;
    const comparison = data.sleepCount >= 3 && report.previous?.sleepCount >= 3
      ? t('sleep_delta', { delta: number(data.sleep - report.previous.sleep) }) : t('comparison_missing');
    const coverage = t('coverage', { recorded: data.covered, total: range.days });
    let body = '<div class="ai-report-heading"><div class="ai-eyebrow">' + esc(t('mock_label')) + '</div><h2>' + esc(t('report_title')) + '</h2><p>' + esc(t('range', range)) + '</p></div>';
    body += H.card(t('overview'), '<p>' + esc(t('overview_text', { days: range.days, records: data.records, covered: data.covered })) + '</p>' + (data.records ? '' : H.note(t('no_data'))) + '<h4>' + esc(t('findings')) + '</h4><ul>' +
      (data.sleep !== null ? '<li>' + esc(t('sleep_average', { value: number(data.sleep), count: data.sleepCount })) + '</li>' : '') +
      '<li>' + esc(t('symptom_days', { count: data.headaches })) + '</li><li>' + esc(t('fatigue_days', { count: data.fatigue })) + '</li></ul><h4>' + esc(t('focus')) + '</h4><p>' + esc(t('focus_text')) + '</p>');
    body += H.card(t('score_title'), scoreBody(data));
    body += H.card(t('trend_title'), '<h4>' + esc(t('sleep_chart')) + '</h4>' + lineChart(data, 'sleepHours', 'sleep_chart', 10) + '<h4>' + esc(t('energy_chart')) + '</h4>' +
      lineChart(data, 'feeling', 'energy_chart', 5) + '<h4>' + esc(t('symptom_chart')) + '</h4>' + symptomChart(data) + '<p>' + esc(comparison) + '</p>' + H.note(t('coverage_note')));
    if (preview) return '<div class="ai-report">' + body + '</div>';
    body += H.card(t('signals'), '<p>' + esc(t('signals_text')) + '</p><h4>' + esc(t('prediction')) + '</h4><p>' + esc(t('prediction_text')) + '</p>' + H.note(t('clinical_note')));
    body += H.card(t('factors'), '<p>' + esc(t('cooccurrence', { count: data.cooccurrence })) + '</p>' + H.note(t('factors_note')));
    body += H.card(t('plan'), '<h4>' + esc(t('short_term')) + '</h4><ul><li>' + esc(t('plan_1')) + '</li><li>' + esc(t('plan_2')) + '</li></ul><h4>' + esc(t('long_term')) + '</h4><ul><li>' + esc(t('plan_3')) + '</li><li>' + esc(t('plan_4')) + '</li></ul>');
    body += H.card(t('experts'), '<p>' + esc(t('expert_intro')) + '</p>' + H.doctors.slice(0, 3).map((doctor, index) => '<div class="ai-expert"><img class="avatar" src="' + esc(doctor.image) + '" alt="' + esc(doctor.name) + '"><div><strong>' + esc(doctor.name) + '</strong><small>' + esc(doctor.specialty) + '</small></div>' + H.btn(t('schedule'), 'aiSelectDoctor', index, 'secondary') + '</div>').join(''));
    body += H.card(t('forward'), '<div class="hero"><img class="mascot" src="assets/mascot-large-original.png" alt="HealMata"><p>' + esc(t('forward_text')) + '</p></div>');
    body += '<details class="ai-sources"><summary>' + esc(t('sources')) + '</summary><p>' + esc(coverage) + '</p><p>' + esc(t('sample_count', { count: data.sampleCount })) + '</p><p>' + esc(t('source_note')) + '</p><p>' + esc(t('score_formula')) + '</p>' +
      H.summary([['ID', esc(report.id)], ['AI', esc(report.aiVersion)], ['Timezone', 'Asia/Ho_Chi_Minh']]) +
      '<div class="ai-source-table"><table class="data-table"><thead><tr><th>' + esc(t('date')) + '</th><th>' + esc(t('sleep')) + '</th><th>' + esc(t('stress')) + '</th><th>' + esc(t('symptom')) + '</th></tr></thead><tbody>' + data.daily.map(day => '<tr><td>' + esc(day.date.slice(5)) + '</td><td>' + (day.answers.sleepHours ?? '—') + '</td><td>' + (day.answers.stress ?? '—') + '</td><td>' + esc(day.symptoms.length ? day.symptoms.map(symptom => t(symptom)).join(', ') : day.answers.symptom === 'none' ? t('none') : '—') + '</td></tr>').join('') + '</tbody></table></div>' +
      H.goBtn(t('source_records'), 's14', 'secondary') + '</details>';
    if (report.medicineSnapshot) body += H.card('Thuốc', H.summary([['Số lịch thuốc', report.medicineSnapshot.schedules.length], ['Số sự kiện thuốc', report.medicineSnapshot.history.length]]));
    return '<div class="ai-report">' + body + '</div>';
  }

  function currentReport() {
    return state().reports.find(report => report.id === state().draft.reportId && subject(report) === state().subject) ||
      state().reports.find(report => subject(report) === state().subject);
  }

  function currentPreview() {
    const range = rangeFor(state().aiReportDays);
    return buildReport({ ...range, period: String(range.days), health: 'on' }, 'ready', 'AI-PREVIEW');
  }

  const oldCreateReport = H.operations.createReport;
  H.operations.createReport = options => {
    if (options.ai !== 'yes') return oldCreateReport(options);
    const report = buildReport(options);
    state().reports.unshift(report);
    state().draft.reportId = report.id;
  };
  const previousAuthorize = H.authorizeOperation;
  H.authorizeOperation = (command, payload = {}) => {
    if (command === 'createReport' && payload.ai === 'yes') {
      if (!canRead() || payload._subject !== state().subject) return false;
    }
    if (command === 'saveHealth' && payload.aiAnswers) {
      if (!canWrite() || payload.subject !== state().subject || payload._subject !== state().subject) return false;
    }
    return previousAuthorize(command, payload);
  };
  const oldPrepareReport = H.forms.prepareReport;
  H.forms.prepareReport = form => {
    if (form.ai !== 'yes') return oldPrepareReport(form);
    if (!canRead()) return H.openPopup('accessDenied');
    const days = Number(form.period);
    const span = (Date.parse(form.to) - Date.parse(form.from)) / 86400000 + 1;
    if (!periods.includes(days) || !Number.isFinite(span) || span !== days || form.to > H.demoDate) {
      return H.formError('prepareReport', 'to', t('report_range_error', { days, date: H.demoDate }));
    }
    if (form.health !== 'on') return H.formError('prepareReport', 'period', t('health_scope_required'));
    H.transact('createReport', form, 's32');
  };

  H.screens.s31.title = 'Phân tích & báo cáo AI';
  H.screens.s31.render = () => {
    if (!canRead()) return H.denied();
    const report = currentPreview();
    return H.card('', H.select(t('period'), 'aiPeriod', periods.map(days => [String(days), t('days', { count: days })]), String(state().aiReportDays)) +
      H.pill(t('coverage', { recorded: report.ai.covered, total: report.ai.range.days })) + H.note(t('sample_date', { date: H.demoDate }))) +
      H.goBtn(t('preview'), 's31-ai-report', 'secondary') + H.goBtn(t('create_report'), 's34', 'gradient') + H.goBtn(t('reports'), 's32', 'secondary') + reportBody(report, true);
  };
  H.register('s31-ai-report', 'HM-SCR-31', 'Xem trước báo cáo AI', () => {
    if (!canRead()) return H.denied();
    return reportBody(currentPreview()) + H.goBtn(t('create_report'), 's34', 'gradient');
  }, { data: true });
  H.screens.s34.render = () => {
    if (!canRead()) return H.denied();
    const range = rangeFor(state().aiReportDays);
    return H.card(t('create_report'), H.form('prepareReport', '<input type="hidden" name="ai" value="yes">' +
      H.select(t('period'), 'period', periods.map(days => [String(days), t('days', { count: days })]), String(range.days)) +
      H.field('Từ ngày', 'from', range.from, 'date') + H.field('Đến ngày', 'to', range.to, 'date') +
      H.check(t('health_scope'), 'health') + H.check(t('med_scope'), 'med', false), t('create_report'))) + H.note(t('snapshot_note'));
  };
  H.screens.s32.render = () => {
    if (!canRead()) return H.denied();
    const reports = state().reports.filter(report => subject(report) === state().subject);
    return H.goBtn(t('create_report'), 's34', 'gradient') + H.card(t('reports'), reports.map(report => '<button class="list-row" data-action="viewReport" data-value="' + esc(report.id) + '"><span class="row-icon">' + H.icon('file') + '</span><span class="row-content"><strong>' + esc(report.id) + '</strong><small>' +
      esc((report.ai ? t('days', { count: report.ai.range.days }) : report.period) + ' · ' + t(report.status === 'ready' ? 'ready' : 'processing')) + '</small><small>' + esc(report.created) + '</small></span>' + H.icon('chevron', 15) + '</button>').join('')) + H.btn(t('poll'), 'pollReports', '', 'secondary');
  };
  const oldReportScreen = H.screens.s33.render;
  H.screens.s33.render = () => {
    if (!canRead()) return H.denied();
    const report = currentReport();
    if (!report) return H.card(t('reports'), H.note(t('no_data')) + H.goBtn(t('create_report'), 's34'));
    if (!report?.ai) return oldReportScreen();
    if (report.status !== 'ready') return H.card(t('processing'), H.btn(t('poll'), 'pollReportDetail'));
    return reportBody(report) + H.goBtn(t('share_review'), 's33-share', 'gradient') + H.note(t('snapshot_note'));
  };
  H.actions.viewReport = id => {
    const report = state().reports.find(item => item.id === id && subject(item) === state().subject);
    if (!canRead() || !report) return H.openPopup('accessDenied');
    state().draft.reportId = id;
    H.navigate('s33');
  };
  const oldShareScreen = H.screens['s33-share'].render;
  H.screens['s33-share'].render = () => {
    if (!canRead()) return H.denied();
    const report = currentReport();
    if (!report) return H.card(t('reports'), H.note(t('no_data')) + H.goBtn(t('create_report'), 's34'));
    if (!report?.ai) return oldShareScreen();
    return H.card(t('share_review'), H.summary([['ID', esc(report.id)], [t('period'), esc(t('days', { count: report.ai.range.days }))]]) +
      H.note(t('snapshot_note')) + H.btn(t('download'), 'downloadReport') + H.goBtn(t('report_title'), 's33'));
  };
  const oldDownloadReport = H.actions.downloadReport;
  H.actions.downloadReport = () => {
    if (!canRead()) return H.openPopup('accessDenied');
    const report = currentReport();
    if (!report) return H.toast(t('no_data'));
    if (!report?.ai) return oldDownloadReport();
    if (report.status !== 'ready') return H.toast(t('processing'));
    const content = reportBody(report).replace(/<img\b[^>]*>/g, '').replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '');
    H.download(report.id + '.html', '<!doctype html><html lang="' + locale() + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(t('report_title')) + '</title><style>body{font:16px/1.6 Arial;color:#24463d;max-width:780px;margin:24px auto;padding:16px}h2,h3,h4{line-height:1.35}.card{border:1px solid #d9e8e1;border-radius:16px;padding:20px;margin:16px 0}.chart{width:100%;max-height:240px}.chart text{font:12px Arial}.ai-score-ring strong{font-size:38px}.ai-bar-track{height:9px;background:#e0f2eb}.ai-bar-track span{display:block;height:100%;background:#128775}.ai-score-row{margin:12px 0}.ai-expert{margin:12px 0}.data-table,.summary{width:100%}th,td{padding:8px;text-align:left}summary{font-weight:bold}.small{font-size:14px}</style></head><body>' + content + '</body></html>', 'text/html');
  };
  H.actions.aiSelectDoctor = index => {
    state().doctor = Number(index);
    H.navigate('s50');
  };
  document.addEventListener('change', event => {
    const input = event.target;
    if (input.closest('form[data-form="aiAnswer"]') && input.name === 'answer' && draft() && canWrite()) {
      const question = activeQuestions(draft())[draft().index];
      const option = question.options.find(([code]) => String(code) === input.value);
      if (option) { draft().answers[question.id] = option[0]; H.persist(); }
    }
    if (input.name !== 'aiPeriod' && !(input.name === 'period' && input.closest('form[data-form="prepareReport"]'))) return;
    const days = Number(input.value);
    if (!periods.includes(days)) return;
    state().aiReportDays = days;
    H.persist();
    H.render();
  });
  document.addEventListener('input', event => {
    if (event.target.name === 'time' && event.target.closest('form[data-form="aiCheckinReview"]') && draft() && canWrite()) {
      draft().time = event.target.value;
      H.persist();
    }
  });

  const previousSeed = H.seed;
  H.seed = id => {
    prepare(state());
    const hadReports = state().reports.length > 0;
    previousSeed(id);
    if (id === 12 && !hadReports) state().reports = state().reports.filter(report => report.id !== 'RPT-001');
    if (id === 12 && !state().deleted && !state().reports.some(report => report.ai && subject(report) === state().subject)) {
      const range = rangeFor(30);
      const report = buildReport({ ...range, period: '30', health: 'on' }, 'ready', 'RPT-AI-DEMO-30');
      state().reports.unshift(report);
      state().draft.reportId = report.id;
    }
    H.persist();
    H.render();
  };
  const previousDeletion = H.operations.processDeletion;
  H.operations.processDeletion = () => {
    previousDeletion();
    state().aiCheckinDrafts = {};
    state().aiShowAllRecords = false;
    state().aiHealthSchema = 1;
  };

  H.flows[3].title = 'AI hỏi đáp và ghi nhận sức khỏe';
  H.flows[3].note = t('flow04_note');
  H.flows[3].nodes[2][1] = 'AI hỏi thăm sức khỏe';
  H.flows[3].nodes.push(['s15-ai-review', 'Xem lại câu trả lời']);
  H.flows[11].title = 'AI phân tích và tạo báo cáo';
  H.flows[11].note = t('flow12_note');
  H.flows[11].nodes[0][1] = 'Phân tích & báo cáo AI';
  H.flows[11].nodes[3][1] = 'Báo cáo sức khỏe AI';
  H.flows[11].nodes.push(['s31-ai-report', 'Xem trước báo cáo AI']);
  H.aiHealth = { rangeFor, aggregate, dailyValues, buildReport, records, questions };
  H.render();
})();
