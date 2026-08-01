import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Send,
  Plus,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Link as LinkIcon,
  User,
  ChevronRight,
  ArrowRight,
  SendHorizontal,
  ChevronDown,
  AlertCircle,
  Eye,
  Check,
  CheckCheck,
  Smile,
  Paperclip,
  MoreVertical,
  Phone,
  Video,
  ArrowLeft,
  MessageCircle,
  Briefcase,
  Search
} from 'lucide-react';
import { apiService, ClientRequestData, RequestMessage, ClientData, CompanyData, saveTasksCache, TEAM_TASK_CHECKLIST_TEMPLATES, ChecklistTemplateItem } from '../services/api';
import { ClientRequestStatus, COMPANIES } from '../constants';
import { useLanguage } from '../context/LanguageContext';
import { useAlert } from '../context/AlertContext';
import { sanitizeHttpUrl } from '../utils/safeContent';

const renderTextWithLinks = (text: string) => {
  if (!text) return "";
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={index}
          href={sanitizeHttpUrl(part) || undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-500 hover:text-blue-400 hover:underline break-all inline-flex items-center gap-0.5 font-sans"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

const getSenderColorClass = (role: string) => {
  switch (role) {
    case 'CLIENT':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'CEO':
      return 'text-purple-600 dark:text-purple-400';
    case 'ACCOUNT_MANAGER':
      return 'text-blue-600 dark:text-blue-400';
    default:
      return 'text-rose-600 dark:text-rose-400';
  }
};

const getCompanyColorClasses = (companyId: string) => {
  if (companyId === 'adzonaa') {
    return {
      bg: 'bg-amber-500 hover:bg-amber-600 text-black font-black',
      text: 'text-amber-500',
      border: 'border-amber-500/20',
      focusBorder: 'focus:border-amber-500/40',
      bgLight: 'bg-amber-500/5',
      accentBorder: 'border-amber-500/30',
      shadow: 'shadow-amber-500/20',
      activeTab: 'bg-amber-500 text-black shadow-sm font-black',
    };
  }
  if (companyId === 'brinkaa') {
    return {
      bg: 'bg-blue-600 hover:bg-blue-700 text-white font-black',
      text: 'text-blue-500',
      border: 'border-blue-500/20',
      focusBorder: 'focus:border-blue-500/40',
      bgLight: 'bg-blue-500/5',
      accentBorder: 'border-blue-500/30',
      shadow: 'shadow-blue-600/20',
      activeTab: 'bg-blue-600 text-white shadow-sm font-black',
    };
  }
  // logfilm
  return {
    bg: 'bg-gray-500 hover:bg-gray-600 text-white font-black',
    text: 'text-gray-400',
    border: 'border-gray-500/20',
    focusBorder: 'focus:border-gray-500/40',
    bgLight: 'bg-gray-500/5',
    accentBorder: 'border-gray-500/30',
    shadow: 'shadow-gray-500/20',
    activeTab: 'bg-gray-500 text-white shadow-sm font-black',
  };
};

export const TEAM_TASK_TEMPLATES: Record<string, {ar: string; en: string}[]> = {
  studio: [
    { ar: "تصميم هوية بصرية كاملة", en: "Complete Visual Identity Design" },
    { ar: "تصميم بوستات سوشيال ميديا (حزمة)", en: "Social Media Posts Design (Bundle)" },
    { ar: "تصميم غلاف وبروفايل حسابات", en: "Cover & Profile Design for Accounts" },
    { ar: "تصميم بروشور وبروفايل الشركة (PDF)", en: "Brochure & Company Profile Design (PDF)" },
    { ar: "تصاميم إعلانية خاصة للمنصات", en: "Platform-Specific Ad Designs" }
  ],
  videos: [
    { ar: "مونتاج فيديو ريلز / تيك توك", en: "Reels / TikTok Video Editing" },
    { ar: "تصوير ومونتاج فيديو إعلاني ميداني", en: "Field Ad Video Shooting & Editing" },
    { ar: "إنتاج فيديو موشن جرافيك (30 ثانية)", en: "Motion Graphics Video Production (30 sec)" },
    { ar: "تعديل ومونتاج فيديو قصير مع ترجمة", en: "Short Video Editing with Subtitles" },
    { ar: "إنتاج فيديو تعريفي للشركة", en: "Company Introduction Video Production" }
  ],
  content: [
    { ar: "كتابة خطة محتوى سوشيال ميديا شهرية", en: "Monthly Social Media Content Plan Writing" },
    { ar: "كتابة سكريبت فيديو إعلاني / تيك توك", en: "Ad / TikTok Video Script Writing" },
    { ar: "كتابة محتوى لموقع إلكتروني / مدونة", en: "Website / Blog Content Writing" },
    { ar: "صياغة نصوص إعلانات المنصات المختلفة", en: "Multi-Platform Ad Copy Writing" },
    { ar: "كتابة بروفايل وتاريخ الشركة", en: "Company Profile & History Writing" }
  ],
  "media-buyers": [
    { ar: "إطلاق حملات إعلانية جديدة (Meta & TikTok)", en: "Launch New Ad Campaigns (Meta & TikTok)" },
    { ar: "إطلاق حملات بحث وإعلانات Google Ads", en: "Launch Google Ads Search Campaigns" },
    { ar: "تحسين وتحليل أداء الحملات الحالية", en: "Optimize & Analyze Current Campaign Performance" },
    { ar: "إعداد وتثبيت بكسل وأكواد التتبع", en: "Setup & Install Pixel & Tracking Codes" },
    { ar: "إعداد تقرير الأداء الإعلاني المفصل", en: "Detailed Ad Performance Report Preparation" }
  ]
};

interface ClientRequestsProps {
  currentUser: any;
  overrideClientId?: string;
  overrideCompanyId?: string;
  hideSelectors?: boolean;
}

export default function ClientRequests({ currentUser, overrideClientId, overrideCompanyId, hideSelectors }: ClientRequestsProps) {
  const { language, t } = useLanguage();
  const { showAlert } = useAlert();
  const isClient = currentUser?.role === 'CLIENT';
  const isManager = currentUser?.role === 'ACCOUNT_MANAGER' || currentUser?.role === 'CEO';
  const canForceCompleteTasks = currentUser?.role === 'CEO';

  // Navigation & filter state
  const [activeCompanyTab, setActiveCompanyTab] = useState(() => {
    const initialClients = apiService.getClientsSync();
    const initialClientId = (isClient ? currentUser?.id : overrideClientId) || '';
    return overrideCompanyId || initialClients.find(client => String(client.id) === String(initialClientId))?.companyId || initialClients[0]?.companyId || COMPANIES[0]?.id || '';
  });

  // State
  const [clients, setClients] = useState<ClientData[]>(() => apiService.getClientsSync());
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    if (isClient) return String(currentUser?.id || '');
    if (overrideClientId) return overrideClientId;
    const initialClients = apiService.getClientsSync().filter(client => !client.isArchived);
    return initialClients[0]?.id || '';
  });
  const [requests, setRequests] = useState<ClientRequestData[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<ClientRequestData | null>(null);
  
  // Navigation & filter state
  const [searchQuery, setSearchQuery] = useState('');

  const resolvedCompanyId = selectedRequest?.companyId || overrideCompanyId || activeCompanyTab || 'adzonaa';
  const companyColors = getCompanyColorClasses(resolvedCompanyId);

  // Chat message state
  const [chatMessage, setChatMessage] = useState('');
  const [chatLink, setChatLink] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [activeReactionPickerMsgId, setActiveReactionPickerMsgId] = useState<string | null>(null);

  const [allTasks, setAllTasks] = useState<any[]>(() => apiService.getTasksSync());

  const requestTasks = useMemo(() => {
    if (!selectedRequest) return [];
    return allTasks.filter(t => t.requestId === selectedRequest.id);
  }, [selectedRequest, allTasks]);

  const requestProgress = useMemo(() => {
    if (requestTasks.length === 0) return 0;
    let totalItems = 0;
    let completedItems = 0;
    
    requestTasks.forEach(task => {
      if (task.checklist && task.checklist.length > 0) {
        task.checklist.forEach(item => {
          if (item.isOptional && !item.included) return;
          if (item.subItems && item.subItems.length > 0) {
            item.subItems.forEach(sub => {
              totalItems++;
              if (sub.completed) completedItems++;
            });
          } else {
            totalItems++;
            if (item.completed) completedItems++;
          }
        });
      } else {
        totalItems++;
        if (task.status === 'completed' || task.status === 'Completed') {
          completedItems++;
        }
      }
    });
    
    return totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
  }, [requestTasks]);

  const handleCompleteAllRequestTasks = async () => {
    if (!canForceCompleteTasks) return;
    if (!selectedRequest) return;
    const tasks = apiService.getTasksSync();
    let changed = false;
    const updatedTasks = tasks.map(t => {
      if (t.requestId === selectedRequest.id) {
        changed = true;
        const updatedChecklist = t.checklist ? t.checklist.map(item => {
          const updatedSub = item.subItems ? item.subItems.map(sub => ({
            ...sub,
            completed: true,
            completedBy: sub.completedBy || { name: currentUser?.name || 'System', avatar: currentUser?.avatar || 'system' },
            completedAt: sub.completedAt || new Date().toISOString()
          })) : undefined;
          return {
            ...item,
            completed: true,
            completedBy: item.completedBy || { name: currentUser?.name || 'System', avatar: currentUser?.avatar || 'system' },
            completedAt: item.completedAt || new Date().toISOString(),
            subItems: updatedSub
          };
        }) : undefined;
        return {
          ...t,
          status: 'Completed',
          checklist: updatedChecklist
        };
      }
      return t;
    });
    
    if (changed) {
      saveTasksCache(updatedTasks);
      setAllTasks(updatedTasks);
      window.dispatchEvent(new Event('adzona_team_tasks_updated'));
      showAlert(language === 'en' ? "All tasks for this request marked as 100% completed!" : "تم تعيين جميع مهام هذا الطلب كمكتملة بنسبة 100%!");
    }
  };

  // Send to Team Modal state
  const [showSendToTeamModal, setShowSendToTeamModal] = useState(false);
  const [taskNotes, setTaskNotes] = useState<Record<string, string>>({});
  const [customTaskNote, setCustomTaskNote] = useState("");
  const [taskTeamId, setTaskTeamId] = useState('studio');
  const [taskPriority, setTaskPriority] = useState('P2');
  const [taskDeadline, setTaskDeadline] = useState('');
  // Task selection states
  const [selectedTaskIds, setSelectedTaskIds] = useState<Record<string, boolean>>({});
  const [taskQuantities, setTaskQuantities] = useState<Record<string, number>>({});
  const [customTaskChecked, setCustomTaskChecked] = useState(false);
  const [customTaskTitle, setCustomTaskTitle] = useState("");
  const [customTaskDetails, setCustomTaskDetails] = useState("");
  const [customTaskQuantity, setCustomTaskQuantity] = useState(1);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync selectedClientId if overrideClientId or currentUser changes
  useEffect(() => {
    if (isClient) {
      setSelectedClientId(currentUser.id);
    } else if (overrideClientId) {
      setSelectedClientId(overrideClientId);
      const overrideClient = clients.find(client => String(client.id) === String(overrideClientId));
      if (overrideClient) setActiveCompanyTab(overrideClient.companyId);
    } else if (clients.length > 0) {
      const activeClients = clients.filter(c => c.companyId === activeCompanyTab && !c.isDeleted && !c.isArchived);
      setSelectedClientId(activeClients[0]?.id || '');
    }
  }, [overrideClientId, currentUser, activeCompanyTab, clients, isClient]);

  // Load client requests
  useEffect(() => {
    if (!selectedClientId) {
      setRequests([]);
      setSelectedRequest(null);
      return;
    }
    const reqs = apiService.getClientRequestsSync(selectedClientId);
    setRequests(reqs);

    if (selectedRequest) {
      const updated = reqs.find(r => r.id === selectedRequest.id);
      setSelectedRequest(updated || null);
    }
  }, [selectedClientId, selectedRequest?.id]);

  // Periodic reload & read receipts marking
  useEffect(() => {
    const requestsKey = `adzona_cache_client_requests_${selectedClientId}`;
    let lastRequestsRaw: string | null | undefined;
    let lastTasksRaw: string | null | undefined;
    const reload = async () => {
      if (!selectedClientId) return;
      const requestsRaw = localStorage.getItem(requestsKey);
      if (requestsRaw !== lastRequestsRaw) {
        lastRequestsRaw = requestsRaw;
        const reqs = apiService.getClientRequestsSync(selectedClientId);
        setRequests(reqs);
        if (selectedRequest) {
          const updated = reqs.find(r => r.id === selectedRequest.id);
          if (updated) {
            let changed = false;
            const updatedMessages = updated.messages.map((msg: any) => {
              if (String(msg.senderId) !== String(currentUser?.id)) {
                msg.readBy = msg.readBy || [];
                if (!msg.readBy.some((r: any) => String(r.userId) === String(currentUser?.id))) {
                  msg.readBy.push({
                    userId: String(currentUser?.id),
                    userName: currentUser?.name || (language === 'en' ? 'User' : 'مستخدم'),
                    at: new Date().toLocaleTimeString(language === 'en' ? 'en-US' : 'ar-EG', { hour: '2-digit', minute: '2-digit' })
                  });
                  changed = true;
                }
              }
              return msg;
            });
            if (changed) {
              updated.messages = updatedMessages;
              await apiService.updateClientRequest(updated);
              lastRequestsRaw = localStorage.getItem(requestsKey);
            }
            if (JSON.stringify(updated.messages) !== JSON.stringify(selectedRequest.messages)) {
              setSelectedRequest(updated);
            }
          }
        }
      }

      const tasksRaw = localStorage.getItem('adzona_team_tasks');
      if (tasksRaw !== lastTasksRaw) {
        lastTasksRaw = tasksRaw;
        setAllTasks(apiService.getTasksSync());
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === requestsKey || event.key === 'adzona_team_tasks') reload();
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) reload();
    };
    reload();
    const interval = setInterval(() => {
      if (!document.hidden) reload();
    }, 10000);
    window.addEventListener('adzona_team_tasks_updated', reload);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('adzona_team_tasks_updated', reload);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [selectedClientId, selectedRequest?.id, currentUser?.id, currentUser?.name, language]);

  // Scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedRequest?.messages]);

  // Handle Reviewing state
  useEffect(() => {
    if (selectedRequest && isManager && selectedRequest.status === ClientRequestStatus.PENDING) {
      const markReviewing = async () => {
        const updated = {
          ...selectedRequest,
          status: ClientRequestStatus.AM_REVIEWING
        };
        const success = await apiService.updateClientRequest(updated);
        if (success) {
          const reqs = apiService.getClientRequestsSync(selectedClientId);
          setRequests(reqs);
          setSelectedRequest(updated);
        }
      };
      markReviewing();
    }
  }, [selectedRequest?.id, isManager, selectedClientId]);

  // Get dynamic dates
  const getInitialDeadline = () => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    d.setHours(18, 0, 0, 0);
    const tzoffset = d.getTimezoneOffset() * 60000;
    return (new Date(d.getTime() - tzoffset)).toISOString().slice(0, 16);
  };

  // Helper colors for status badges
  const getStatusDetails = (status: ClientRequestStatus) => {
    switch (status) {
      case ClientRequestStatus.PENDING:
        return { text: t('قيد المراجعة'), color: 'text-amber-400', bg: 'bg-amber-500/15', icon: <Clock className="h-3 w-3" /> };
      case ClientRequestStatus.AM_REVIEWING:
        return { text: t('جاري الفحص'), color: 'text-blue-400', bg: 'bg-blue-500/15', icon: <Eye className="h-3 w-3" /> };
      case ClientRequestStatus.AM_REPLIED:
        return { text: t('تم الرد'), color: 'text-emerald-400', bg: 'bg-emerald-500/15', icon: <CheckCheck className="h-3 w-3" /> };
      case ClientRequestStatus.CLIENT_REPLIED:
        return { text: t('رد العميل'), color: 'text-orange-400', bg: 'bg-orange-500/15', icon: <Check className="h-3 w-3" /> };
      case ClientRequestStatus.ACCEPTED:
        return { text: t('مكتمل'), color: 'text-emerald-400', bg: 'bg-emerald-500/15', icon: <CheckCircle2 className="h-3 w-3" /> };
      case ClientRequestStatus.REJECTED:
        return { text: t('مرفوض'), color: 'text-rose-400', bg: 'bg-rose-500/15', icon: <XCircle className="h-3 w-3" /> };
      case ClientRequestStatus.SENT_TO_TEAM:
        return { text: t('مرسل للتنفيذ'), color: 'text-teal-400', bg: 'bg-teal-500/15', icon: <Send className="h-3 w-3" /> };
      default:
        return { text: status, color: 'text-app-muted', bg: 'bg-app-border/20', icon: null };
    }
  };

  // Quick conversation creation
  const handleQuickNewRequest = async () => {
    const currentClient = clients.find(c => c.id === selectedClientId);
    if (!currentClient) return;

    const requestCount = requests.length + 1;
    const reqData = {
      clientId: selectedClientId,
      companyId: currentClient.companyId,
      title: language === 'en' ? `New Request #${requestCount}` : `طلب جديد #${requestCount}`,
      details: language === 'en' 
        ? 'Please write the details of your request in this chat and we will follow up and respond immediately.' 
        : 'يرجى كتابة تفاصيل طلبك في هذه الدردشة وسنقوم بمتابعة طلبك والرد عليك فوراً.',
      status: ClientRequestStatus.PENDING
    };

    const creator = isClient ? undefined : {
      id: String(currentUser.id),
      name: currentUser.name,
      role: currentUser.role
    };

    const newReq = await apiService.addClientRequest(reqData, creator);
    setRequests(prev => [newReq, ...prev]);
    setSelectedRequest(newReq);
    
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  // Send message
  const handleSendMessage = async (e: React.FormEvent, action?: 'REPLY' | 'ACCEPT' | 'REJECT' | 'SEND_TO_TEAM') => {
    e.preventDefault();
    if (!selectedRequest || (!chatMessage.trim() && !action)) return;

    const senderRole = isClient ? 'CLIENT' : (currentUser?.role || 'ACCOUNT_MANAGER');
    const senderName = currentUser?.name || (language === 'en' ? 'User' : 'مستخدم');
    const senderId = currentUser?.id || 'user';

    const msgContent = action === 'ACCEPT' 
      ? (language === 'en' ? '✓ Request approved and closed.' : '✓ تمت الموافقة على الطلب وإغلاقه.')
      : action === 'REJECT'
      ? (language === 'en' ? '✗ Request rejected with feedback.' : '✗ تم رفض الطلب مع التوضيح.')
      : action === 'SEND_TO_TEAM'
      ? (language === 'en' ? '🚀 Request forwarded to team for execution.' : '🚀 تم إرسال الطلب لفريق العمل للتنفيذ.')
      : chatMessage.trim();

    const messagePayload = {
      senderId: String(senderId),
      senderName,
      senderRole: senderRole as any,
      content: msgContent,
      link: chatLink.trim() || undefined,
      action
    };

    const success = await apiService.addRequestMessage(selectedRequest.clientId, selectedRequest.id, messagePayload);
    if (success) {
      // Reload
      const reqs = apiService.getClientRequestsSync(selectedRequest.clientId);
      setRequests(reqs);
      const updated = reqs.find(r => r.id === selectedRequest.id);
      if (updated) setSelectedRequest(updated);
      
      // Reset
      setChatMessage('');
      setChatLink('');
      setShowLinkInput(false);
    }
  };

  // React to a message with emoji
  const handleReactToMessage = async (msgId: string, emoji: string) => {
    if (!selectedRequest) return;
    const updatedMessages = selectedRequest.messages.map(msg => {
      if (msg.id === msgId) {
        const reactions = (msg as any).reactions || [];
        const existingIdx = reactions.findIndex((r: any) => String(r.userId) === String(currentUser?.id));
        if (existingIdx !== -1) {
          if (reactions[existingIdx].emoji === emoji) {
            reactions.splice(existingIdx, 1);
          } else {
            reactions[existingIdx].emoji = emoji;
          }
        } else {
          reactions.push({
            emoji,
            userId: String(currentUser?.id),
            userName: currentUser?.name || (language === 'en' ? 'User' : 'مستخدم')
          });
        }
        return { ...msg, reactions } as any;
      }
      return msg;
    });
    const updatedReq = { ...selectedRequest, messages: updatedMessages };
    await apiService.updateClientRequest(updatedReq);
    const reqs = apiService.getClientRequestsSync(selectedRequest.clientId);
    setRequests(reqs);
    const refreshed = reqs.find(r => r.id === selectedRequest.id);
    if (refreshed) setSelectedRequest(refreshed);
    setActiveReactionPickerMsgId(null);
  };

  // Lock/Unlock (Close/Reopen) Request
  const handleToggleRequestClose = async (requestId: string) => {
    if (!isManager) return;
    const req = requests.find(r => r.id === requestId);
    if (!req) return;

    const nextClosed = !req.isClosed;
    const updatedReq: ClientRequestData = {
      ...req,
      isClosed: nextClosed,
      status: nextClosed ? ClientRequestStatus.ACCEPTED : ClientRequestStatus.PENDING,
      updatedAt: new Date().toISOString()
    };

    // System message inside chat detailing lock/unlock
    const systemMsg: RequestMessage = {
      id: `sys_${Date.now()}`,
      senderId: String(currentUser?.id || 'sys'),
      senderName: currentUser?.name || 'System',
      senderRole: isClient ? 'CLIENT' : (currentUser?.role || 'ACCOUNT_MANAGER'),
      content: nextClosed 
        ? (language === 'en' ? '🔒 Request closed and locked.' : '🔒 تم إغلاق الطلب وقفل المحادثة.')
        : (language === 'en' ? '🔓 Request reopened and unlocked.' : '🔓 تم إعادة فتح الطلب وإلغاء قفل المحادثة.'),
      timestamp: new Date().toISOString()
    };
    updatedReq.messages = [...updatedReq.messages, systemMsg];

    await apiService.updateClientRequest(updatedReq);
    
    // Refresh requests list
    const reqs = apiService.getClientRequestsSync(selectedClientId);
    setRequests(reqs);
    
    const refreshed = reqs.find(r => r.id === requestId);
    if (refreshed) setSelectedRequest(refreshed);
    
    showAlert(nextClosed ? t("تم إغلاق وقفل الطلب بنجاح!") : t("تم إعادة فتح الطلب بنجاح!"));
  };

  // Send to Team Modal submit
  const handleCreateTeamTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;

    const availableTemplates = TEAM_TASK_CHECKLIST_TEMPLATES[taskTeamId] || [];
    const selectedTemplateTasks = availableTemplates.filter(t => selectedTaskIds[t.id]);
    const hasCustom = customTaskChecked && customTaskTitle.trim();

    if (selectedTemplateTasks.length === 0 && !hasCustom) {
      showAlert(t("يرجى اختيار مهمة واحدة على الأقل أو كتابة مهمة مخصصة."));
      return;
    }

    const teamLabel = taskTeamId === 'studio' ? 'Studio' :
                      taskTeamId === 'videos' ? 'Videos' :
                      taskTeamId === 'content' ? 'Content' : 'Media Buyers';

    const deadlineVal = taskDeadline || getInitialDeadline();
    const now = new Date().toISOString();

    const newlyCreatedTasks: any[] = [];

    // 1. Create templated tasks
    for (const template of selectedTemplateTasks) {
      const qty = taskQuantities[template.id] ?? 0;
      const checklist = template.subItems 
        ? template.subItems.map(sub => ({
            id: sub.id,
            name: language === 'en' ? sub.nameEN : sub.nameAR,
            duration: sub.duration,
            completed: false
          }))
        : [
            {
              id: `step_${template.id}`,
              name: language === 'en' ? template.nameEN : template.nameAR,
              duration: template.duration,
              completed: false
            }
          ];

      const taskTitleResolved = language === 'en' ? template.nameEN : template.nameAR;

      const newTask = await apiService.addTask({
        title: taskTitleResolved,
        companyId: selectedRequest.companyId,
        status: 'Pending',
        priority: taskPriority,
        team: teamLabel,
        teamId: taskTeamId,
        assignees: [],
        assigneeIds: [],
        comments: 0,
        links: 0,
        deadline: deadlineVal,
        clientId: selectedRequest.clientId,
        requestId: selectedRequest.id,
        originalDeadline: deadlineVal,
        postponedHours: 0,
        taskType: 'normal',
        quantity: qty,
        checklist: checklist,
        progressNote: taskNotes[template.id] || ""
      } as any);

      newlyCreatedTasks.push(newTask);
    }

    // 2. Create custom task
    if (hasCustom) {
      const qty = customTaskQuantity ?? 0;
      const checklist = customTaskDetails.trim()
        ? customTaskDetails.split(/\r?\n/).map((line, idx) => ({
            id: `cst_${idx}_${Date.now()}`,
            name: line.trim(),
            completed: false
          })).filter(item => item.name)
        : [
            {
              id: `cst_fb_${Date.now()}`,
              name: customTaskTitle.trim(),
              completed: false
            }
          ];

      const newTask = await apiService.addTask({
        title: customTaskTitle.trim(),
        companyId: selectedRequest.companyId,
        status: 'Pending',
        priority: taskPriority,
        team: teamLabel,
        teamId: taskTeamId,
        assignees: [],
        assigneeIds: [],
        comments: 0,
        links: customTaskDetails.trim() ? 1 : 0,
        deadline: deadlineVal,
        clientId: selectedRequest.clientId,
        requestId: selectedRequest.id,
        originalDeadline: deadlineVal,
        postponedHours: 0,
        taskType: 'custom',
        quantity: qty,
        checklist: checklist,
        progressNote: customTaskNote || customTaskDetails.trim() || undefined
      } as any);

      newlyCreatedTasks.push(newTask);
    }

    // Save Analysis Records for all newly created tasks
    const analysisKey = "adzona_analysis_records";
    const cachedRecords = localStorage.getItem(analysisKey);
    let records: any[] = [];
    if (cachedRecords) {
      try { records = JSON.parse(cachedRecords); } catch { records = []; }
    }

    for (const createdTask of newlyCreatedTasks) {
      const newRecord = {
        id: `ar_${Date.now()}_${createdTask.id}`,
        taskId: createdTask.id,
        title: createdTask.title,
        clientId: createdTask.clientId,
        companyId: createdTask.companyId,
        teamId: taskTeamId,
        accountManagerId: Number(currentUser?.id) || 3,
        createdAt: now,
        deadline: createdTask.deadline,
        assignedToIds: [],
        assigneesCount: 0,
        startTaskDate: "",
        receiveDate: "",
        amReceiveStatus: "Pending",
        version: 1,
        notes: language === 'en' 
          ? "Request forwarded from client requests to a team task" 
          : "تم تحويل الطلب من قسم طلبات العملاء إلى مهمة عمل للفريق",
        timestamp: now,
        quantity: createdTask.quantity ?? 1,
        assigneeProgress: []
      };
      records.push(newRecord);
    }
    localStorage.setItem(analysisKey, JSON.stringify(records));

    // Submit system action message inside chat
    await handleSendMessage(e, 'SEND_TO_TEAM');

    // Reset Form
    setSelectedTaskIds({});
    setTaskQuantities({});
    setCustomTaskChecked(false);
    setCustomTaskTitle("");
    setCustomTaskDetails("");
    setCustomTaskQuantity(0);
    setTaskPriority("P2");
    setTaskDeadline("");
    setShowSendToTeamModal(false);
    showAlert(t("تم تحويل الطلب للفريق وإنشاء مهمة عمل بنجاح!"));
  };

  const activeCompanyClients = clients.filter(c => c.companyId === activeCompanyTab && !c.isDeleted && !c.isArchived);
  const handleCompanyChange = (companyId: string) => {
    setActiveCompanyTab(companyId);
    const nextClient = clients.find(client => client.companyId === companyId && !client.isDeleted && !client.isArchived);
    setSelectedClientId(nextClient?.id || '');
    setSelectedRequest(null);
  };
  const handleClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    const client = clients.find(item => String(item.id) === String(clientId));
    if (client) setActiveCompanyTab(client.companyId);
    setSelectedRequest(null);
  };

  // Group messages by day
  const isSameDay = (d1Str: string, d2Str: string) => {
    const d1 = new Date(d1Str);
    const d2 = new Date(d2Str);
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  };

  const formatDateDivider = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (isSameDay(dateStr, today.toISOString())) return language === 'en' ? 'Today' : 'اليوم';
    if (isSameDay(dateStr, yesterday.toISOString())) return language === 'en' ? 'Yesterday' : 'أمس';
    return date.toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  };

  const buildChatMessages = () => {
    if (!selectedRequest) return [];
    const allMessages: { type: 'date' | 'message'; data: any; dateStr?: string }[] = [];
    
    const firstMsg = selectedRequest.messages[0];
    if (firstMsg) {
      allMessages.push({
        type: 'date',
        data: null,
        dateStr: formatDateDivider(firstMsg.timestamp)
      });
    }

    let lastDate = firstMsg?.timestamp || selectedRequest.createdAt;
    selectedRequest.messages.forEach((msg, idx) => {
      // HIDE SENT_TO_TEAM system action messages from client's chat history
      if (isClient && msg.action === 'SEND_TO_TEAM') {
        return;
      }

      if (idx > 0 && !isSameDay(lastDate, msg.timestamp)) {
        allMessages.push({
          type: 'date',
          data: null,
          dateStr: formatDateDivider(msg.timestamp)
        });
      }
      allMessages.push({
        type: 'message',
        data: msg
      });
      lastDate = msg.timestamp;
    });

    return allMessages;
  };

  const chatMessagesList = buildChatMessages();

  // Filter requests by search query
  const filteredRequests = requests.filter(r => 
    r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.details.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {!isClient && !hideSelectors && !overrideClientId && clients.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="flex items-center gap-3 rounded-2xl border border-app-border bg-app-card px-4 py-2.5 text-app-text">
            <span className="text-xs font-bold text-app-dim whitespace-nowrap">{language === 'en' ? 'Company:' : 'الشركة:'}</span>
            <div className="relative">
              <select value={activeCompanyTab} onChange={(event) => handleCompanyChange(event.target.value)} className="appearance-none bg-transparent py-1 pl-2 pr-8 text-sm font-black text-app-text outline-none cursor-pointer">
                {COMPANIES.map(company => <option key={company.id} value={company.id} className="bg-app-card text-app-text">{company.name}</option>)}
              </select>
              <ChevronDown className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 pointer-events-none text-app-muted" />
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-app-border bg-app-card px-4 py-2.5 text-app-text">
            <span className="text-xs font-bold text-app-dim whitespace-nowrap">{language === 'en' ? 'Client:' : 'العميل:'}</span>
            <div className="relative">
              <select value={selectedClientId} onChange={(event) => handleClientChange(event.target.value)} className="appearance-none bg-transparent py-1 pl-2 pr-8 text-sm font-black text-app-text outline-none cursor-pointer">
                {activeCompanyClients.map(client => <option key={client.id} value={client.id} className="bg-app-card text-app-text">{client.name}</option>)}
              </select>
              <ChevronDown className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 pointer-events-none text-app-muted" />
            </div>
          </div>
        </div>
      )}
      <div className="rounded-[2.5rem] border border-app-border bg-app-card overflow-hidden shadow-xl">
      {/* WhatsApp Chat Layout Container */}
      <div className="relative grid h-[calc(100dvh-8rem)] min-h-[420px] grid-cols-1 bg-[var(--wa-sidebar-bg)] font-sans md:h-[calc(100dvh-12rem)] md:min-h-[520px] md:max-h-[680px] md:grid-cols-12">
        
        {/* RIGHT/LEFT SIDEBAR: Conversations List (4/12 width) */}
        <div className={`md:col-span-4 ${selectedRequest ? 'hidden md:flex' : 'flex'} ${language === 'ar' ? 'border-l' : 'border-r'} border-[var(--wa-border)] flex-col h-full min-h-0 bg-[var(--wa-sidebar-bg)]`}>
          {/* Header */}
          <div className="sticky top-0 z-20 p-4 border-b border-[var(--wa-border)] bg-[var(--wa-sidebar-bg)] flex items-center justify-between gap-2">
            <h3 className="font-black text-sm text-[var(--wa-msg-recv-text)]">
              {t("محادثات العميل")}
            </h3>
            
            {/* Quick Create Button */}
            {(isClient || isManager) && (
              <button
                onClick={handleQuickNewRequest}
                className="h-8 px-3 rounded-xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover text-[10px] font-black transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{t("طلب جديد")}</span>
              </button>
            )}
          </div>

          {/* Search */}
          <div className="sticky top-[65px] z-20 p-3 border-b border-[var(--wa-border)] bg-[var(--wa-sidebar-bg)]">
            <div className="relative flex items-center bg-[var(--wa-sidebar-hover)] rounded-xl border border-[var(--wa-border)] px-3 py-2 text-xs">
              <Search className={`h-4 w-4 text-[var(--wa-msg-time-text)] shrink-0 ${language === 'ar' ? 'ml-2' : 'mr-2'}`} />
              <input
                type="text"
                placeholder={t("البحث في المحادثات...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full bg-transparent outline-none text-[var(--wa-msg-recv-text)] font-semibold placeholder-[var(--wa-msg-time-text)] ${language === 'ar' ? 'text-start' : 'text-left'}`}
              />
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--wa-border)] custom-scrollbar">
            {filteredRequests.map((req) => {
              const isSelected = selectedRequest?.id === req.id;
              const statusDetails = getStatusDetails(req.status);
              const lastMsg = req.messages[req.messages.length - 1];

              return (
                <div
                  key={req.id}
                  onClick={() => setSelectedRequest(req)}
                  className={`p-4 flex flex-col gap-1 cursor-pointer transition-all ${
                    isSelected ? 'bg-[var(--wa-sidebar-active)]' : 'hover:bg-[var(--wa-sidebar-hover)]'
                  } ${req.isClosed ? 'opacity-65' : ''}`}
                >
                  <div className="flex justify-between items-start gap-1">
                    <span className="font-extrabold text-xs text-[var(--wa-msg-recv-text)] line-clamp-1 flex-1 flex items-center gap-1.5">
                      {req.isClosed && <span title={t("طلب مغلق")} className="shrink-0">🔒</span>}
                      <span>{req.title}</span>
                    </span>
                    <span className="text-[9px] text-[var(--wa-msg-time-text)] shrink-0 font-mono">
                      {new Date(req.updatedAt).toLocaleTimeString(language === 'en' ? 'en-US' : 'ar-EG', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center mt-1">
                    <p className="text-[10px] text-[var(--wa-msg-time-text)] line-clamp-1 max-w-[70%] font-medium">
                      {lastMsg ? lastMsg.content : req.details}
                    </p>
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 border shrink-0 ${statusDetails.bg} ${statusDetails.color} border-current/10`}>
                      {statusDetails.icon}
                      {statusDetails.text}
                    </span>
                  </div>
                </div>
              );
            })}

            {filteredRequests.length === 0 && (
              <div className="text-center py-20 text-[var(--wa-msg-time-text)]">
                <MessageCircle className="h-8 w-8 mx-auto opacity-30 mb-2" />
                <p className="text-xs font-bold">{t("لا يوجد طلبات أو محادثات حالية.")}</p>
              </div>
            )}
          </div>
        </div>

        {/* LEFT CHAT PANEL: Main Message Thread (8/12 width) */}
        <div className={`md:col-span-8 ${selectedRequest ? 'flex' : 'hidden md:flex'} flex-col h-full min-h-0 bg-[var(--wa-chat-bg)] relative`}>
          
          {selectedRequest ? (
            <>
              {/* Chat Header */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--wa-border)] bg-[var(--wa-sidebar-bg)] p-2.5 shadow-sm z-10 sm:p-4">
                <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRequest(null)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--wa-border)] bg-[var(--wa-sidebar-hover)] text-[var(--wa-msg-recv-text)] md:hidden"
                    aria-label={language === 'en' ? 'Back to conversations' : 'العودة للمحادثات'}
                    title={language === 'en' ? 'Back to conversations' : 'العودة للمحادثات'}
                  >
                    <ArrowLeft className={`h-4 w-4 ${language === 'ar' ? 'rotate-180' : ''}`} />
                  </button>
                  <div className="hidden h-10 w-10 shrink-0 rounded-full bg-[var(--wa-sidebar-active)] items-center justify-center border border-[var(--wa-border)] shadow-sm sm:flex">
                    <Briefcase className="h-5 w-5 text-[var(--wa-msg-time-text)]" />
                  </div>
                  <div className={`${language === 'ar' ? 'text-start' : 'text-left'} min-w-0`}>
                    <h4 className="truncate font-extrabold text-xs text-[var(--wa-msg-recv-text)]">{selectedRequest.title}</h4>
                    <p className="text-[10px] text-[var(--wa-msg-time-text)] font-semibold mt-0.5">
                      {t("تاريخ البدء: ")}{new Date(selectedRequest.createdAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG')}
                    </p>
                  </div>
                </div>

                {/* Header Actions for Manager (Reply / Accept / Execute) */}
                <div className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
                  {isManager && (
                    <>
                      {!selectedRequest.isClosed && (
                        <button
                          onClick={() => {
                            setTaskTeamId('studio');
                            setSelectedTaskIds({});
                            setTaskQuantities({});
                            setCustomTaskChecked(true);
                            setCustomTaskTitle(selectedRequest.title);
                            setCustomTaskDetails(selectedRequest.details || '');
                            setCustomTaskQuantity(1);
                            setTaskPriority('P2');
                            setTaskDeadline(getInitialDeadline());
                            setShowSendToTeamModal(true);
                          }}
                          className={`h-8 px-3 rounded-lg text-[10px] transition-all flex items-center gap-1 cursor-pointer shadow ${companyColors.bg}`}
                          title={t("إرسال للتنفيذ")}
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">{t("تنفيذ")}</span>
                        </button>
                      )}

                      {/* Lock / Unlock Toggle Button for AM/GM/TL */}
                      <button
                        onClick={() => handleToggleRequestClose(selectedRequest.id)}
                        className={`h-8 px-3 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                          selectedRequest.isClosed 
                            ? 'bg-amber-600/10 border border-amber-500/20 text-amber-400 hover:bg-amber-500 hover:text-white' 
                            : 'bg-rose-600 hover:bg-rose-700 text-white shadow shadow-rose-600/20'
                        }`}
                        title={selectedRequest.isClosed ? t("فتح الطلب") : t("قفل الطلب")}
                      >
                        <span>{selectedRequest.isClosed ? '🔓' : '🔒'}</span>
                        <span className="hidden sm:inline">
                          {selectedRequest.isClosed ? t("فتح الطلب") : t("قفل الطلب")}
                        </span>
                      </button>
                    </>
                  )}
                  
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border ${
                    getStatusDetails(selectedRequest.status).bg
                  } ${getStatusDetails(selectedRequest.status).color}`}>
                    {getStatusDetails(selectedRequest.status).text}
                  </span>
                </div>
              </div>

              {/* Progress Bar for associated tasks */}
              {requestTasks.length > 0 && (
                <div className="px-6 py-2 bg-[var(--wa-sidebar-bg)] border-b border-[var(--wa-border)] flex items-center justify-between gap-4 z-10 shrink-0">
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1 text-[10px] font-black text-[var(--wa-msg-recv-text)]">
                      <span>{t("تقدم تنفيذ الطلب:")}</span>
                      <span className="font-mono">{requestProgress}%</span>
                    </div>
                    <div className="w-full bg-[var(--wa-border)] h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                        style={{ width: `${requestProgress}%` }}
                      />
                    </div>
                  </div>
                  {canForceCompleteTasks && requestProgress < 100 && (
                    <button
                      onClick={handleCompleteAllRequestTasks}
                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-bold transition-all shrink-0 flex items-center gap-1 cursor-pointer"
                      title={t("إنهاء كافة المهام بنسبة 100%")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t("إنهاء 100%")}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Chat messages viewport */}
              <div 
                className="flex-1 overflow-y-auto px-3 py-4 space-y-4 custom-scrollbar sm:px-6 sm:py-6" 
                style={{ 
                  backgroundImage: `radial-gradient(circle at 1px 1px, var(--wa-border) 1.5px, transparent 0)`,
                  backgroundSize: '16px 16px'
                }}
              >
                {chatMessagesList.map((item, idx) => {
                  if (item.type === 'date') {
                    return (
                      <div key={`date-${idx}`} className="flex justify-center my-3">
                        <span className="bg-app-card/65 backdrop-blur-sm border border-[var(--wa-border)] px-4 py-1 rounded-lg text-[10px] font-extrabold text-[var(--wa-msg-time-text)] shadow-sm">
                          {item.dateStr}
                        </span>
                      </div>
                    );
                  }

                  const msg = item.data as RequestMessage;
                  const isSenderMe = String(msg.senderId) === String(currentUser?.id);
                  const bubbleColor = isSenderMe ? 'bg-[var(--wa-msg-sent-bg)] text-[var(--wa-msg-sent-text)] border-[var(--wa-msg-sent-bg)]' : 'bg-[var(--wa-msg-recv-bg)] text-[var(--wa-msg-recv-text)] border-[var(--wa-border)]';
                  
                  const isRtl = language === 'ar';
                  const tailClass = isRtl 
                    ? (isSenderMe ? '-right-[7px] text-[var(--wa-msg-sent-bg)]' : '-left-[7px] text-[var(--wa-msg-recv-bg)]')
                    : (isSenderMe ? '-left-[7px] text-[var(--wa-msg-sent-bg)]' : '-right-[7px] text-[var(--wa-msg-recv-bg)]');

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isSenderMe ? 'justify-end' : 'justify-start'} mb-2 items-center gap-2 group/msg`}
                    >
                      <div className="relative max-w-[85%] sm:max-w-[70%] group/bubble">
                        {/* Bubble tail */}
                        <div className={`absolute top-0 w-2 h-4 overflow-hidden shrink-0 z-10 ${tailClass}`}>
                          <svg className="w-full h-full fill-current" viewBox="0 0 8 16">
                            {(isRtl ? !isSenderMe : isSenderMe) ? (
                              <path d="M8 0 L0 0 C4 3 1 7 0 12 Z" />
                            ) : (
                              <path d="M0 0 L8 0 C4 3 7 7 8 12 Z" />
                            )}
                          </svg>
                        </div>

                        {/* Bubble Card */}
                        <div className={`border rounded-2xl p-3 shadow-sm relative ${language === 'ar' ? 'text-start' : 'text-left'} ${bubbleColor} ${
                          isSenderMe ? (isRtl ? 'rounded-tr-none' : 'rounded-tl-none') : (isRtl ? 'rounded-tl-none' : 'rounded-tr-none')
                        }`}>
                          {/* Sender Name (Only for other sender or in group discussions) */}
                          <p className={`text-[10px] font-black mb-1 ${getSenderColorClass(msg.senderRole)}`}>
                            {msg.senderName}
                          </p>

                          {/* Message Content */}
                          <div className="text-xs font-bold leading-relaxed whitespace-pre-wrap">
                            {renderTextWithLinks(msg.content)}
                          </div>

                          {/* Attachment Link */}
                          {msg.link && sanitizeHttpUrl(msg.link) && (
                            <div className="mt-2 pt-2 border-t border-[var(--wa-border)]/50 flex items-center justify-between gap-2">
                              <a
                                href={sanitizeHttpUrl(msg.link) || undefined}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] text-blue-500 hover:underline flex items-center gap-1 font-sans break-all max-w-[90%]"
                              >
                                <LinkIcon className="h-3 w-3 shrink-0" />
                                <span>{msg.link}</span>
                              </a>
                            </div>
                          )}

                          {/* Metadata row */}
                          <div className="flex justify-end items-center gap-1 mt-1 text-[9px] text-[var(--wa-msg-time-text)]">
                            <span className="font-mono">
                              {new Date(msg.timestamp).toLocaleTimeString(language === 'en' ? 'en-US' : 'ar-EG', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {isSenderMe && (
                              <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
                            )}
                          </div>

                          {/* Hover Reaction Button */}
                          <button
                            type="button"
                            onClick={() => setActiveReactionPickerMsgId(activeReactionPickerMsgId === msg.id ? null : msg.id)}
                            className="absolute -top-2 left-2 opacity-0 group-hover/bubble:opacity-100 transition-all p-1 rounded-full bg-app-surface border border-app-border text-[10px] hover:bg-app-card cursor-pointer z-20 shadow-md"
                            title={t("تفاعل")}
                          >
                            😊
                          </button>

                          {/* Emoji Picker Overlay */}
                          {activeReactionPickerMsgId === msg.id && (
                            <div className="absolute -top-9 left-0 z-30 bg-app-card border border-app-border rounded-xl p-1.5 shadow-xl flex gap-1.5 backdrop-blur-md">
                              {["👍", "❤️", "😂", "😮", "😢", "🙏"].map(emoji => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => handleReactToMessage(msg.id, emoji)}
                                  className="hover:scale-125 transition-transform text-sm p-0.5 cursor-pointer"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Reactions row */}
                        {(msg as any).reactions && (msg as any).reactions.length > 0 && (
                          <div className={`flex flex-wrap gap-1 mt-1 ${isSenderMe ? 'justify-start' : 'justify-end'}`}>
                            {Object.entries(
                              ((msg as any).reactions || []).reduce((acc: Record<string, string[]>, curr: any) => {
                                acc[curr.emoji] = acc[curr.emoji] || [];
                                acc[curr.emoji].push(curr.userName);
                                return acc;
                               }, {})
                            ).map(([emoji, users]: [string, any]) => (
                              <button
                                key={emoji}
                                onClick={() => handleReactToMessage(msg.id, emoji)}
                                title={`${users.join(', ')}`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-app-surface/90 border border-app-border text-[10px] font-bold hover:bg-app-card"
                              >
                                <span>{emoji}</span>
                                <span className="text-[8px] text-app-muted">{users.length}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Execute Button for incoming message (visible to managers on hover) */}
                      {!isSenderMe && isManager && !msg.action && (
                        <button
                          type="button"
                          onClick={() => {
                            let defaultTeam = 'studio';
                            const lowerContent = msg.content.toLowerCase();
                            if (lowerContent.includes('فيديو') || lowerContent.includes('ريلز') || lowerContent.includes('video') || lowerContent.includes('reel') || lowerContent.includes('مونتاج') || lowerContent.includes('تصوير')) {
                              defaultTeam = 'videos';
                            } else if (lowerContent.includes('كتابة') || lowerContent.includes('محتوى') || lowerContent.includes('نص') || lowerContent.includes('content') || lowerContent.includes('سكريبت') || lowerContent.includes('كابشن')) {
                              defaultTeam = 'content';
                            } else if (lowerContent.includes('إعلان') || lowerContent.includes('حملة') || lowerContent.includes('ads') || lowerContent.includes('buyer') || lowerContent.includes('ميديا')) {
                              defaultTeam = 'media-buyers';
                            }

                            setTaskTeamId(defaultTeam);
                            setSelectedTaskIds({});
                            setTaskQuantities({});
                            setCustomTaskChecked(true);
                            setCustomTaskTitle(msg.content.slice(0, 40) + (msg.content.length > 40 ? '...' : ''));
                            setCustomTaskDetails(msg.content);
                            setCustomTaskQuantity(0);
                            setTaskPriority('P2');
                            setTaskDeadline(getInitialDeadline());
                            setShowSendToTeamModal(true);
                          }}
                          className="opacity-0 group-hover/msg:opacity-100 transition-opacity p-2 rounded-xl bg-teal-600/10 hover:bg-teal-600 hover:text-white text-teal-600 dark:text-teal-400 dark:hover:text-white text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0 border border-teal-600/20"
                          title={t("تحويل هذه الرسالة لمهمة عمل")}
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>{t("تنفيذ")}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input Footer */}
              {selectedRequest.isClosed ? (
                <div className="p-4 border-t border-[var(--wa-border)] bg-[var(--wa-sidebar-bg)]/80 flex items-center justify-center gap-2 text-rose-400 font-extrabold text-xs select-none shadow-inner shrink-0 z-10">
                  <span>🔒</span>
                  <span>{t("هذه المحادثة مغلقة حالياً ولا يمكن إرسال رسائل بها لأن الطلب منتهي.")}</span>
                </div>
              ) : (
                <form onSubmit={(e) => handleSendMessage(e)} className="p-3 border-t border-[var(--wa-border)] bg-[var(--wa-sidebar-bg)] flex flex-col gap-2 shrink-0 z-10 shadow-inner">
                  {showLinkInput && (
                    <div className="flex items-center bg-[var(--wa-sidebar-hover)] border border-[var(--wa-border)] rounded-xl px-3 py-1.5 text-xs">
                      <LinkIcon className={`h-4 w-4 text-[var(--wa-msg-time-text)] shrink-0 ${language === 'ar' ? 'ml-2' : 'mr-2'}`} />
                      <input
                        type="url"
                        placeholder={t("أضف رابط مرفق أو ملف (Drive, WeTransfer...)...")}
                        value={chatLink}
                        onChange={(e) => setChatLink(e.target.value)}
                        className={`w-full bg-transparent outline-none text-[var(--wa-msg-recv-text)] font-semibold ${language === 'ar' ? 'text-start' : 'text-left'}`}
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLinkInput(!showLinkInput)}
                      className={`h-10 w-10 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                        showLinkInput 
                          ? 'bg-blue-600/10 border-blue-500/30 text-blue-500' 
                          : 'bg-[var(--wa-sidebar-hover)] border-[var(--wa-border)] text-[var(--wa-msg-time-text)] hover:text-[var(--wa-msg-recv-text)]'
                      }`}
                      title={t("إرفاق رابط")}
                    >
                      <Paperclip className="h-4.5 w-4.5" />
                    </button>

                    <input
                      ref={inputRef}
                      type="text"
                      required
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      placeholder={t("اكتب رسالتك أو استفسارك هنا...")}
                      className={`flex-1 h-10 bg-[var(--wa-sidebar-hover)] border border-[var(--wa-border)] rounded-xl px-4 text-xs font-bold outline-none text-[var(--wa-msg-recv-text)] placeholder-[var(--wa-msg-time-text)] focus:border-blue-500/20 ${language === 'ar' ? 'text-start' : 'text-left'}`}
                    />

                    <button
                      type="submit"
                      className="h-10 w-10 rounded-xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover flex items-center justify-center shadow-lg transition-all cursor-pointer"
                    >
                      <Send className="h-4.5 w-4.5" />
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-[var(--wa-msg-time-text)] p-8">
              <div className="h-20 w-20 rounded-full bg-[var(--wa-sidebar-hover)] flex items-center justify-center border border-[var(--wa-border)] shadow-inner mb-4">
                <MessageCircle className="h-10 w-10 opacity-30" />
              </div>
              <h4 className="font-extrabold text-sm text-[var(--wa-msg-recv-text)]">{t("مرحباً بك في لوحة دردشة ومحادثات العميل")}</h4>
              <p className="text-[11px] font-semibold mt-1 max-w-sm text-center leading-relaxed">
                {t("اختر طلباً من القائمة الجانبية لبدء المحادثة، أو اضغط على زر \"طلب جديد\" لإنشاء موضوع جديد ومتابعته مع طاقم العمل.")}
              </p>
            </div>
          )}
        </div>
      </div>
      </div>

            {/* Send to Team / Execution Modal */}
      <AnimatePresence>
        {showSendToTeamModal && selectedRequest && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm" dir={language === 'ar' ? 'rtl' : 'ltr'}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`bg-app-card border rounded-[2rem] p-5 sm:rounded-[2.5rem] sm:p-8 max-w-md w-full max-h-[calc(100dvh-1.5rem)] shadow-2xl space-y-5 text-app-text relative overflow-y-auto custom-scrollbar ${companyColors.border}`}
            >
              <div className={`absolute top-0 right-0 h-1.5 w-full bg-${resolvedCompanyId === 'adzonaa' ? 'amber-500' : resolvedCompanyId === 'brinkaa' ? 'blue-600' : 'gray-500'} opacity-80`} />
              
              <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2 flex items-center gap-2">
                <span>{t("➕ إنشاء طلب عمل جديد")}</span>
              </h4>

              <form onSubmit={handleCreateTeamTask} className="space-y-4">
                {/* Team & Priority Selection */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-app-dim px-1">{t("الفريق المستهدف")}</label>
                    <select
                      value={taskTeamId}
                      onChange={(e) => {
                        setTaskTeamId(e.target.value);
                        setSelectedTaskIds({});
                        setTaskQuantities({});
                      }}
                      className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all cursor-pointer ${companyColors.focusBorder}`}
                    >
                      <option value="studio" className="bg-app-card text-app-text">{language === 'en' ? 'Studio (Design)' : 'Studio (التصاميم)'}</option>
                      <option value="videos" className="bg-app-card text-app-text">{language === 'en' ? 'Videos (Reels)' : 'Videos (الفيديو والريلز)'}</option>
                      <option value="content" className="bg-app-card text-app-text">{language === 'en' ? 'Content (Writing)' : 'Content (المحتوى والكتابة)'}</option>
                      <option value="media-buyers" className="bg-app-card text-app-text">{language === 'en' ? 'Media Buyers (Ads)' : 'Media Buyers (الإعلانات)'}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-app-dim px-1">{t("درجة الأولوية")}</label>
                    <select
                      value={taskPriority}
                      onChange={(e) => setTaskPriority(e.target.value)}
                      className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all cursor-pointer ${companyColors.focusBorder}`}
                    >
                      <option value="P1" className="bg-app-card text-app-text">P1</option>
                      <option value="P2" className="bg-app-card text-app-text">P2</option>
                      <option value="P3" className="bg-app-card text-app-text">P3</option>
                    </select>
                  </div>
                </div>

                {/* Deadline */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-app-dim px-1">{t("موعد التسليم (الديدلاين)")}</label>
                  <input
                    type="datetime-local"
                    required
                    value={taskDeadline}
                    onChange={(e) => setTaskDeadline(e.target.value)}
                    className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none transition-all cursor-pointer ${companyColors.focusBorder}`}
                  />
                </div>

                {/* Task Selection Checklist */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Select Tasks' : 'اختر المهام المطلوبة'} *</label>
                  <div className="bg-app-surface/50 border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[220px] overflow-y-auto custom-scrollbar">
                    {(TEAM_TASK_CHECKLIST_TEMPLATES[taskTeamId] || []).map((tmpl) => {
                      const isChecked = !!selectedTaskIds[tmpl.id];
                      const qty = taskQuantities[tmpl.id] ?? 0;
                      return (
                        <div key={tmpl.id} className={`flex flex-col gap-2 p-2 rounded-xl transition-all border ${isChecked ? 'bg-emerald-500/10 border-emerald-500/20' : 'hover:bg-app-surface border-transparent'}`}>
                          <div className="flex items-center gap-3 w-full">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => setSelectedTaskIds(prev => ({ ...prev, [tmpl.id]: !prev[tmpl.id] }))}
                              className="h-4 w-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-xs font-bold text-app-text block truncate">{language === 'en' ? tmpl.nameEN : tmpl.nameAR}</span>
                              <span className="text-[10px] text-app-dim font-mono">{tmpl.duration}</span>
                            </div>
                            {isChecked && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Qty:' : 'العدد:'}</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={qty}
                                  onChange={(e) => setTaskQuantities(prev => ({ ...prev, [tmpl.id]: Math.max(0, parseInt(e.target.value) || 0) }))}
                                  className="w-12 h-6 rounded bg-app-card border border-app-border text-center text-xs font-bold text-app-text outline-none"
                                />
                              </div>
                            )}
                          </div>
                          {isChecked && (
                            <div className="pl-7">
                              <textarea
                                rows={2}
                                placeholder={language === 'en' ? 'Add note / requirements for this task...' : 'أضف ملاحظة / تفاصيل لهذه المهمة...'}
                                value={taskNotes[tmpl.id] || ''}
                                onChange={(e) => setTaskNotes(prev => ({ ...prev, [tmpl.id]: e.target.value }))}
                                className="w-full resize-none rounded-lg bg-app-card border border-app-border px-3 py-2 text-[10px] font-bold text-app-text outline-none focus:border-emerald-500/30"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* Custom Task Option */}
                    <div className={`flex flex-col gap-2 p-2 rounded-xl transition-all border-t border-app-border/30 mt-2 pt-3 ${customTaskChecked ? 'bg-blue-500/10 border border-blue-500/20' : 'border border-transparent'}`}>
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={customTaskChecked}
                          onChange={() => setCustomTaskChecked(!customTaskChecked)}
                          className="h-4 w-4 rounded accent-blue-500 cursor-pointer shrink-0"
                        />
                        <span className="text-xs font-bold text-app-text">{language === 'en' ? '✏️ Custom Task' : '✏️ مهمة مخصصة'}</span>
                        {customTaskChecked && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Qty:' : 'العدد:'}</span>
                            <input
                              type="number"
                              min={0}
                              value={customTaskQuantity}
                              onChange={(e) => setCustomTaskQuantity(Math.max(0, parseInt(e.target.value) || 0))}
                              className="w-12 h-6 rounded bg-app-card border border-app-border text-center text-xs font-bold text-app-text outline-none"
                            />
                          </div>
                        )}
                      </div>
                      {customTaskChecked && (
                        <div className="space-y-2 pl-7">
                          <input
                            type="text"
                            placeholder={language === 'en' ? 'Custom task title...' : 'عنوان المهمة المخصصة...'}
                            value={customTaskTitle}
                            onChange={(e) => setCustomTaskTitle(e.target.value)}
                            className={`w-full h-8 rounded-lg bg-app-card border border-app-border px-3 text-xs font-bold text-app-text outline-none ${companyColors.focusBorder}`}
                          />
                          <textarea
                            rows={2}
                            placeholder={language === 'en' ? 'Steps/details (one per line)...' : 'خطوات/تفاصيل (كل سطر خطوة)...'}
                            value={customTaskDetails}
                            onChange={(e) => setCustomTaskDetails(e.target.value)}
                            className={`w-full rounded-lg bg-app-card border border-app-border px-3 py-1.5 text-xs font-bold text-app-text outline-none resize-none ${companyColors.focusBorder}`}
                          />
                          <input
                            type="text"
                            placeholder={language === 'en' ? 'Add note / requirements for this custom task...' : 'أضف ملاحظة / تفاصيل لهذه المهمة المخصصة...'}
                            value={customTaskNote}
                            onChange={(e) => setCustomTaskNote(e.target.value)}
                            className={`w-full h-8 rounded-lg bg-app-card border border-app-border px-3 text-[10px] font-bold text-app-text outline-none focus:border-blue-500/30`}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className={`flex-1 h-11 rounded-xl font-bold text-xs shadow-lg transition-all cursor-pointer ${companyColors.bg} ${companyColors.shadow}`}
                  >
                    {t("إرسال طلبات العمل وإسناد المهام")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSendToTeamModal(false);
                      setSelectedTaskIds({});
                      setTaskQuantities({});
                      setCustomTaskChecked(false);
                      setCustomTaskTitle("");
                      setCustomTaskDetails("");
                    }}
                    className="flex-1 h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all cursor-pointer text-xs"
                  >
                    {t("إلغاء")}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
