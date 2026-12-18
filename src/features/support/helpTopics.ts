export type HelpTopicIcon = 'help' | 'file' | 'shield';

export type HelpTopic = {
  icon: HelpTopicIcon;
  title: string;
  description: string;
};

export function getHelpTopics(english: boolean): HelpTopic[] {
  return [
    {
      icon: 'help',
      title: english ? 'Send feedback' : 'Gửi phản ánh',
      description: english ? 'Choose an issue and follow it in the app' : 'Chọn vấn đề và theo dõi trong app',
    },
    {
      icon: 'file',
      title: english ? 'My requests' : 'Yêu cầu của tôi',
      description: english ? 'View updates and add information' : 'Xem cập nhật và bổ sung thông tin',
    },
    {
      icon: 'shield',
      title: english ? 'Data and privacy' : 'Dữ liệu và riêng tư',
      description: english ? 'Export data or request deletion' : 'Xuất dữ liệu hoặc yêu cầu xóa',
    },
  ];
}
