export type HealthCheckInQuestion = {
  key: string;
  title: string;
  options: string[];
  inputType?: string;
};

export const HEALTH_CHECK_IN_QUESTION_VALUES: readonly (readonly (number | string)[])[] = [
  [5, 4, 3, 2, 1],
  [4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 5],
  [0, 15, 30, 45, 60],
  [1, 2, 3, 4, 5],
  ['none', 'headache', 'fatigue', 'other'],
  [1, 2, 3, 4, 5],
];

export function getHealthCheckInQuestions(en: boolean): HealthCheckInQuestion[] {
  return [
    {
      key: 'feeling',
      title: en ? 'How do you feel today?' : 'Hôm nay bạn cảm thấy thế nào?',
      options: en
        ? ['Very energetic', 'Quite comfortable', 'Okay', 'A little tired', 'Very tired']
        : ['Rất khỏe khoắn', 'Khá thoải mái', 'Bình thường', 'Hơi mệt', 'Rất mệt'],
    },
    {
      key: 'sleepHours',
      title: en ? 'About how long did you sleep last night?' : 'Đêm qua bạn ngủ khoảng bao lâu?',
      options: [4, 5, 6, 7, 8, 9].map((value) => String(value) + (en ? ' hours' : ' giờ')),
    },
    {
      key: 'sleepQuality',
      title: en ? 'How was your sleep last night?' : 'Bạn thấy giấc ngủ đêm qua thế nào?',
      options: en
        ? ['Very poor', 'Not restful', 'Fair', 'Quite good', 'Very good']
        : ['Rất khó ngủ', 'Ngủ chưa ngon', 'Tạm ổn', 'Ngủ khá ngon', 'Rất ngon giấc'],
    },
    {
      key: 'activityMinutes',
      title: en ? 'About how long were you active today?' : 'Hôm nay bạn vận động khoảng bao lâu?',
      options: en
        ? ['0 minutes', '15 minutes', '30 minutes', '45 minutes', '60 minutes']
        : ['0 phút', '15 phút', '30 phút', '45 phút', '60 phút'],
    },
    {
      key: 'stress',
      title: en ? 'How stressed did you feel today?' : 'Mức căng thẳng bạn cảm nhận hôm nay?',
      options: en
        ? ['Very relaxed', 'A little stressed', 'Moderately stressed', 'Quite stressed', 'Very stressed']
        : ['Rất thư giãn', 'Ít căng thẳng', 'Căng thẳng vừa', 'Khá căng thẳng', 'Rất căng thẳng'],
    },
    {
      key: 'symptom',
      title: en ? 'What symptom would you like to record today?' : 'Bạn muốn ghi lại biểu hiện nào hôm nay?',
      options: en
        ? ['No symptom to record', 'Headache', 'Fatigue', 'Other discomfort']
        : ['Không có biểu hiện muốn ghi', 'Đau đầu', 'Mệt mỏi', 'Khó chịu khác'],
    },
    {
      key: 'severity',
      title: en ? 'How uncomfortable was that symptom?' : 'Biểu hiện đó gây khó chịu ở mức nào?',
      options: en
        ? ['Very mild', 'Mild', 'Moderate', 'Quite a lot', 'Very strong']
        : ['Rất nhẹ', 'Nhẹ', 'Vừa', 'Khá nhiều', 'Rất nhiều'],
    },
  ];
}
