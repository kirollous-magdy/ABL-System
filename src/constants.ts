export enum UserRole {
  CEO = 'CEO',
  TEAM_LEADER = 'TEAM_LEADER',
  TEAM_MANAGER = 'TEAM_MANAGER',
  TEAM_MEMBER = 'TEAM_MEMBER',
  ACCOUNT_MANAGER = 'ACCOUNT_MANAGER',
  CLIENT = 'CLIENT',
}

export const COMPANIES = [
  { id: 'adzonaa', name: 'Adzonaa', color: '#F59E0B', highlight: '#FBBF24', logo: '/Adzonaa.png' },
  { id: 'brinkaa', name: 'Brinkaa', color: '#3B82F6', highlight: '#60A5FA', logo: '/Brinkaa.png' },
  { id: 'logfilm', name: 'Log Film', color: '#6B7280', highlight: '#9CA3AF', logo: '/LOG Films.png' },
];

export const TEAMS = [
  { id: 'studio', name: 'Studio', icon: 'Palette' },
  { id: 'videos', name: 'Videos', icon: 'Video' },
  { id: 'content', name: 'Content', icon: 'FileText' },
  { id: 'media-buyers', name: 'Media Buyers', icon: 'BarChart' },
  { id: 'data-analysis', name: 'Data Analysis', icon: 'PieChart' },
  { id: 'account-manager', name: 'Account Manager', icon: 'Users' },
  { id: 'gm', name: 'CEO', icon: 'ShieldCheck' },
];

export const CLIENTS = [
  { id: 'c1', name: 'Al Marai', companyId: 'adzonaa', assignedBriefs: ['b1'] },
  { id: 'c2', name: 'Pepsi Co', companyId: 'adzonaa', assignedBriefs: [] },
  { id: 'c3', name: 'Netflix', companyId: 'brinkaa', assignedBriefs: [] },
  { id: 'c4', name: 'Spotify', companyId: 'brinkaa', assignedBriefs: [] },
  { id: 'c5', name: 'Emaar', companyId: 'logfilm', assignedBriefs: [] },
  { id: 'c6', name: 'EMA', companyId: 'logfilm', assignedBriefs: [] },
];

export enum RequestStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  WAITING_CLIENT = 'WAITING_CLIENT',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  DELIVERED = 'DELIVERED',
  ARCHIVED = 'ARCHIVED',
}

export enum ClientRequestStatus {
  PENDING = 'PENDING',
  AM_REVIEWING = 'AM_REVIEWING',
  AM_REPLIED = 'AM_REPLIED',
  CLIENT_REPLIED = 'CLIENT_REPLIED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  SENT_TO_TEAM = 'SENT_TO_TEAM',
}

// Timeline steps configuration
export interface ConfigStep {
  key: string;
  labelAR: string;
  labelEN: string;
  isAutoCalculated: boolean;
  daysOffset?: number;
  offsetFrom?: string;
  isIdentityOnly?: boolean;
}

export const STANDARD_TIMELINE_STEPS: ConfigStep[] = [
  { key: 'group_created', labelAR: 'إنشاء المجموعة', labelEN: 'Group Created', isAutoCalculated: false },
  { key: 'down_payment', labelAR: 'الدفعة الأولى', labelEN: 'Down Payment', isAutoCalculated: false },
  { key: 'brief_answers', labelAR: 'إجابات البريف', labelEN: 'Brief Answers', isAutoCalculated: false },
  { key: 'analysis_strategy_meeting', labelAR: 'اجتماع التحليل والاستراتيجية', labelEN: 'Analysis - Strategy Online Meeting', isAutoCalculated: true, daysOffset: 2, offsetFrom: 'brief_answers' },
  { key: 'content_artwork_meeting', labelAR: 'اجتماع المحتوى والتصميم', labelEN: 'Content - Artwork Online Meeting', isAutoCalculated: true, daysOffset: 3, offsetFrom: 'analysis_strategy_meeting' },
  { key: 'final_approval_meeting', labelAR: 'اجتماع الموافقة النهائية', labelEN: 'Final Plan Approval Meeting', isAutoCalculated: true, daysOffset: 3, offsetFrom: 'content_artwork_meeting' },
  { key: 'launch', labelAR: 'الإطلاق', labelEN: 'Launch', isAutoCalculated: false },
  { key: '2nd_month_starts', labelAR: 'بداية الشهر الثاني', labelEN: '2nd Month Starts', isAutoCalculated: true, daysOffset: 30, offsetFrom: 'launch' },
  { key: '2nd_payment', labelAR: 'الدفعة الثانية', labelEN: '2nd Payment', isAutoCalculated: false },
  { key: '3rd_month_starts', labelAR: 'بداية الشهر الثالث', labelEN: '3rd Month Starts', isAutoCalculated: true, daysOffset: 30, offsetFrom: '2nd_month_starts' },
  { key: '3rd_payment', labelAR: 'الدفعة الثالثة', labelEN: '3rd Payment', isAutoCalculated: false },
  { key: 'new_quarter_prep', labelAR: 'تحضيرات الربع الجديد', labelEN: 'New Quarter Preparations', isAutoCalculated: true, daysOffset: 14, offsetFrom: '3rd_month_starts' },
];

export const IDENTITY_TIMELINE_STEPS: ConfigStep[] = [
  { key: 'group_created', labelAR: 'إنشاء المجموعة', labelEN: 'Group Created', isAutoCalculated: false },
  { key: 'down_payment', labelAR: 'الدفعة الأولى', labelEN: 'Down Payment', isAutoCalculated: false },
  { key: 'brief_answers', labelAR: 'إجابات البريف', labelEN: 'Brief Answers', isAutoCalculated: false },
  { key: 'analysis_strategy_meeting', labelAR: 'اجتماع التحليل والاستراتيجية - استراتيجية البراند - نماذج اللوجو الأولية', labelEN: 'Analysis - Strategy - Brand Strategy - Sketches Logo Online Meeting', isAutoCalculated: true, daysOffset: 2, offsetFrom: 'brief_answers' },
  { key: 'content_artwork_meeting', labelAR: 'اجتماع المحتوى والتصميم - اللوجو النهائي - الاتجاه الفني', labelEN: 'Content - Final Logo - Art Direction Online Meeting', isAutoCalculated: true, daysOffset: 3, offsetFrom: 'analysis_strategy_meeting' },
  { key: 'final_approval_meeting', labelAR: 'اجتماع الموافقة النهائية', labelEN: 'Final Plan Approval Meeting', isAutoCalculated: true, daysOffset: 3, offsetFrom: 'content_artwork_meeting' },
  { key: 'launch', labelAR: 'الإطلاق', labelEN: 'Launch', isAutoCalculated: false },
  { key: '2nd_month_starts', labelAR: 'بداية الشهر الثاني', labelEN: '2nd Month Starts', isAutoCalculated: true, daysOffset: 30, offsetFrom: 'launch' },
  { key: '2nd_payment', labelAR: 'الدفعة الثانية', labelEN: '2nd Payment', isAutoCalculated: false },
  { key: '3rd_month_starts', labelAR: 'بداية الشهر الثالث', labelEN: '3rd Month Starts', isAutoCalculated: true, daysOffset: 30, offsetFrom: '2nd_month_starts' },
  { key: '3rd_payment', labelAR: 'الدفعة الثالثة', labelEN: '3rd Payment', isAutoCalculated: false },
  { key: 'new_quarter_prep', labelAR: 'تحضيرات الربع الجديد', labelEN: 'New Quarter Preparations', isAutoCalculated: true, daysOffset: 14, offsetFrom: '3rd_month_starts' },
];

export const getRoleLabel = (role: string): string => {
  switch (role) {
    case 'CEO': return 'CEO';
    case 'ACCOUNT_MANAGER': return 'مدير حسابات';
    case 'TEAM_LEADER': return 'مسئول تيم';
    case 'TEAM_MANAGER': return 'مدير تيم';
    case 'TEAM_MEMBER': return 'عضو فريق';
    case 'CLIENT': return 'عميل';
    default: return role;
  }
};
