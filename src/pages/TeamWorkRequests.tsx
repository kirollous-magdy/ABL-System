import React, { useState, useEffect } from 'react';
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
  Check,
  CheckCheck,
  Search,
  Smile,
  Paperclip,
  MoreVertical,
  Phone,
  Video,
  ArrowLeft,
  MessageCircle,
  Briefcase
} from 'lucide-react';
import { apiService, ClientData, CompanyData, TaskData, MemberData, saveTasksCache, TEAM_TASK_CHECKLIST_TEMPLATES, ChecklistTemplateItem } from '../services/api';
import { COMPANIES, CLIENTS } from '../constants';
import { CustomAlert, CustomPrompt } from '../components/CustomDialog';
import { useLanguage } from '../context/LanguageContext';
import { useAlert } from '../context/AlertContext';

const renderTextWithLinks = (text: string) => {
  if (!text) return "";
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={index}
          href={part}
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

const displayTaskText = (value: string, language: string, fallback: string) => {
  if (language !== 'en') return value;
  const known: Record<string, string> = {
    'تصميم هوية بصرية كاملة': 'Complete Visual Identity Design',
    'تصميم بوستات سوشيال ميديا (حزمة)': 'Social Media Posts Design Bundle',
    'تصميم غلاف وبروفايل حسابات': 'Account Cover and Profile Design',
    'تصميم بروشور وبروفايل الشركة (PDF)': 'Brochure and Company Profile Design',
    'تصاميم إعلانية خاصة للمنصات': 'Platform-Specific Ad Designs',
    'كتابة خطة محتوى سوشيال ميديا شهرية': 'Monthly Social Media Content Plan',
    'كتابة سكريبت فيديو إعلاني / تيك توك': 'Ad and TikTok Video Script',
    'كتابة محتوى لموقع إلكتروني / مدونة': 'Website and Blog Content Writing',
    'كتابة بروفايل وتاريخ الشركة': 'Company Profile and History Writing',
    'تصميم الهوية البصرية وشعار جديد': 'Visual Identity Design and New Logo',
    'تحليل أداء الحملات الإعلانية للربع الأول': 'Q1 Advertising Campaign Performance Analysis',
    'تصميم منشورات منصة إكس والإنستغرام': 'X and Instagram Posts Design',
    'كتابة مقالات تسويقية للمدونة': 'Marketing Blog Articles Writing'
  };
  if (known[value]) return known[value];
  const cleaned = String(value || '').replace(/\s*\([^)]*[\u0600-\u06FF][^)]*\)/g, '').trim();
  if (!/[\u0600-\u06FF]/.test(cleaned)) return cleaned || fallback;
  return cleaned.match(/[A-Za-z0-9][A-Za-z0-9\s/&+.,:'-]*/)?.[0]?.trim() || fallback;
};

const getChecklistStats = (checklist: any[]) => {
  const items = checklist || [];
  const total = items.length;
  const completed = items.filter(item => item.completed).length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percentage };
};

const getCurrentStepName = (task: any, language: string) => {
  if (!task.checklist || task.checklist.length === 0) return language === 'en' ? 'Pending' : 'قيد الانتظار';
  const incomplete = task.checklist.find((item: any) => !item.completed);
  return incomplete ? displayTaskText(incomplete.name, language, 'Checklist step') : language === 'en' ? 'Fully completed' : 'مكتمل بالكامل';
};

const getDeliveryStatus = (task: any, language: string) => {
  if (task.status === "completed" || task.status === "Completed") {
    return { label: language === 'en' ? 'Completed' : '✅ مكتملة', isLate: false };
  }
  if (!task.deadline) return null;
  const now = new Date();
  const deadline = new Date(task.deadline);
  if (now > deadline) {
    const diffMs = now.getTime() - deadline.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    return { label: language === 'en' ? `Late by ${diffHours}h` : `⚠️ متأخرة ${diffHours} ساعة`, isLate: true };
  }
  return { label: language === 'en' ? 'On schedule' : '⏱️ في الوقت المحدد', isLate: false };
};

const getAvatarUrl = (avatar: string | undefined) => {
  if (!avatar) return 'https://api.dicebear.com/7.x/avataaars/svg?seed=mina';
  if (avatar.startsWith('http') || avatar.startsWith('/') || avatar.startsWith('data:')) {
    return avatar;
  }
  if (avatar.includes(':')) {
    const [style, seed] = avatar.split(':');
    return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`;
  }
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${avatar}`;
};

export const TEAM_TASK_TEMPLATES: Record<string, string[]> = {
  studio: [
    "تصميم هوية بصرية كاملة",
    "تصميم بوستات سوشيال ميديا (حزمة)",
    "تصميم غلاف وبروفايل حسابات",
    "تصميم بروشور وبروفايل الشركة (PDF)",
    "تصاميم إعلانية خاصة للمنصات"
  ],
  videos: [
    "مونتاج فيديو ريلز / تيك توك",
    "تصوير ومونتاج فيديو إعلاني ميداني",
    "إنتاج فيديو موشن جرافيك (30 ثانية)",
    "تعديل ومونتاج فيديو قصير مع ترجمة",
    "إنتاج فيديو تعريفي للشركة"
  ],
  content: [
    "كتابة خطة محتوى سوشيال ميديا شهرية",
    "كتابة سكريبت فيديو إعلاني / تيك توك",
    "كتابة محتوى لموقع إلكتروني / مدونة",
    "صياغة نصوص إعلانات المنصات المختلفة",
    "كتابة بروفايل وتاريخ الشركة"
  ],
  "media-buyers": [
    "إطلاق حملات إعلانية جديدة (Meta & TikTok)",
    "إطلاق حملات بحث وإعلانات Google Ads",
    "تحسين وتحليل أداء الحملات الحالية",
    "إعداد وتثبيت بكسل وأكواد التتبع",
    "إعداد تقرير الأداء الإعلاني المفصل"
  ]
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

interface TeamWorkRequestsProps {
  currentUser: any;
  overrideClientId?: string;
  overrideCompanyId?: string;
  hideSelectors?: boolean;
  mode?: 'all' | 'form' | 'list';
  editSourceTask?: any;
  onCreated?: () => void;
}

export default function TeamWorkRequests({ currentUser, overrideClientId, overrideCompanyId, hideSelectors, mode = 'all', editSourceTask, onCreated }: TeamWorkRequestsProps) {
  const { language, t } = useLanguage();
  const { showAlert } = useAlert();
  const [alertConfig, setAlertConfig] = useState<{ open: boolean; message: string; title?: string } | null>(null);
  const [promptConfig, setPromptConfig] = useState<{ open: boolean; message: string; taskId: string } | null>(null);
  const [revisionSourceTask, setRevisionSourceTask] = useState<any | null>(null);
  const alert = (msg: string) => setAlertConfig({ open: true, message: msg });

  const isClient = currentUser?.role === 'CLIENT';
  const isManager = currentUser?.role === 'ACCOUNT_MANAGER' || currentUser?.role === 'CEO';
  const isReviewOnlyManager = currentUser?.role === 'ACCOUNT_MANAGER' || (currentUser?.teamId === 'account-manager' && currentUser?.role !== 'CEO');
  const canEditTaskDates = isManager && !isClient;
  const canEditTaskDistribution = currentUser?.role === 'CEO';

  const notifyTasksChanged = () => {
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
  };

  // Active Company and Client selection state
  const [activeCompanyTab, setActiveCompanyTab] = useState("adzonaa");
  const [selectedClientId, setSelectedClientId] = useState("all");

  // Load clients & members synchronously
  const [clients, setClients] = useState<ClientData[]>(() => apiService.getClientsSync());
  const [allMembers, setAllMembers] = useState<any[]>(() => apiService.getMembersSync());
  const [teamTasks, setTeamTasks] = useState<any[]>([]);

  // Postpone deadline modal state
  const [isPostponeModalOpen, setIsPostponeModalOpen] = useState(false);
  const [postponeTaskId, setPostponeTaskId] = useState<string | null>(null);
  const [postponeDeadline, setPostponeDeadline] = useState("");

  // Task selection states
  const [selectedTaskIds, setSelectedTaskIds] = useState<Record<string, boolean>>({});
  const [taskQuantities, setTaskQuantities] = useState<Record<string, number>>({});
  const [taskNotes, setTaskNotes] = useState<Record<string, string>>({});
  const [customTaskChecked, setCustomTaskChecked] = useState(false);
  const [customTaskTitle, setCustomTaskTitle] = useState("");
  const [customTaskDetails, setCustomTaskDetails] = useState("");
  const [customTaskQuantity, setCustomTaskQuantity] = useState(1);
  const [customTaskNote, setCustomTaskNote] = useState("");

  const [newTaskClientId, setNewTaskClientId] = useState("");
  const [newTaskTeamId, setNewTaskTeamId] = useState("studio");
  const [newTaskPriority, setNewTaskPriority] = useState("P2");
  const [newTaskDeadline, setNewTaskDeadline] = useState("");

  useEffect(() => {
    if (!editSourceTask) return;
    setNewTaskTeamId(editSourceTask.teamId || 'studio');
    setNewTaskPriority(editSourceTask.priority || 'P2');
    setNewTaskClientId(editSourceTask.clientId || '');
    setNewTaskDeadline('');
    setSelectedTaskIds({});
    setTaskQuantities({});
    setTaskNotes({});
    setCustomTaskChecked(false);
    setCustomTaskTitle('');
    setCustomTaskDetails('');
    setCustomTaskNote('');
  }, [editSourceTask]);

  // Determine active clientId & companyId context based on props/role
  const getActiveContext = () => {
    if (overrideClientId !== undefined) {
      const isLocked = overrideClientId !== "all";
      const resolvedClientId = overrideClientId;
      const resolvedCompanyId = overrideCompanyId || (isLocked ? (clients.find(c => c.id === overrideClientId)?.companyId || "adzonaa") : "adzonaa");
      return {
        clientId: resolvedClientId,
        companyId: resolvedCompanyId,
        isLocked: isLocked
      };
    }
    if (isClient) {
      const clientUserCompanyId = (currentUser as any).companyId;
      return {
        clientId: currentUser?.id || "",
        companyId: clientUserCompanyId || "adzonaa",
        isLocked: true
      };
    }
    return {
      clientId: selectedClientId,
      companyId: activeCompanyTab,
      isLocked: false
    };
  };

  const context = getActiveContext();
  const companyColors = getCompanyColorClasses(context.companyId);

  // Load tasks list (specifically filtered for the active context)
  useEffect(() => {
    let lastTasksRaw: string | null | undefined;
    const loadTasks = () => {
      const raw = localStorage.getItem("adzona_team_tasks");
      if (raw === lastTasksRaw) return;
      lastTasksRaw = raw;
      const allTasks = apiService.getTasksSync();
      let filtered = allTasks;

      if (context.isLocked) {
        filtered = allTasks.filter(t => t.clientId === context.clientId);
      } else {
        // Manager view with selector
        filtered = allTasks.filter(t => t.companyId === context.companyId);
        if (context.clientId !== "all") {
          filtered = filtered.filter(t => t.clientId === context.clientId);
        }
      }
      setTeamTasks(filtered);
    };

    loadTasks();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'adzona_team_tasks') loadTasks();
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) loadTasks();
    };
    const interval = setInterval(() => {
      if (!document.hidden) loadTasks();
    }, 10000);
    window.addEventListener('adzona_team_tasks_updated', loadTasks);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('adzona_team_tasks_updated', loadTasks);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [context.clientId, context.companyId, context.isLocked]);

  useEffect(() => {
    const syncAccounts = () => {
      setClients(apiService.getClientsSync());
      setAllMembers(apiService.getMembersSync());
    };
    window.addEventListener('adzona_clients_updated', syncAccounts);
    window.addEventListener('adzona_members_updated', syncAccounts);
    return () => {
      window.removeEventListener('adzona_clients_updated', syncAccounts);
      window.removeEventListener('adzona_members_updated', syncAccounts);
    };
  }, []);

  // Clients belonging to the active company tab
  const activeCompanyClients = clients.filter(c => c.companyId === context.companyId && !c.isDeleted && !c.isArchived);

  // Form submit handler
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) return;
    
    // Determine the target client
    let targetClientId = context.clientId;
    if (!context.isLocked) {
      if (context.clientId === "all") {
        targetClientId = newTaskClientId || (activeCompanyClients.length > 0 ? activeCompanyClients[0].id : "");
      }
    }

    if (!targetClientId) {
      showAlert(t("يرجى اختيار العميل أولاً."));
      return;
    }

    const availableTemplates = TEAM_TASK_CHECKLIST_TEMPLATES[newTaskTeamId] || [];
    const selectedTemplateTasks = availableTemplates.filter(t => selectedTaskIds[t.id]);
    const hasCustom = customTaskChecked && customTaskTitle.trim();

    if (selectedTemplateTasks.length === 0 && !hasCustom) {
      showAlert(t("يرجى اختيار مهمة واحدة على الأقل أو كتابة مهمة مخصصة."));
      return;
    }

    const client = clients.find(c => c.id === targetClientId);
    const companyId = client ? client.companyId : context.companyId;

    const teamLabel = newTaskTeamId === 'studio' ? 'Studio' :
                      newTaskTeamId === 'videos' ? 'Videos' :
                      newTaskTeamId === 'content' ? 'Content' : 'Media Buyers';

    const deadlineVal = newTaskDeadline || new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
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

      const taskTitle = language === 'en' ? template.nameEN : template.nameAR;

      const newTask = await apiService.addTask({
        title: taskTitle,
        companyId: companyId,
        status: 'Pending',
        priority: newTaskPriority,
        team: teamLabel,
        teamId: newTaskTeamId,
        assignees: [],
        assigneeIds: [],
        comments: 0,
        links: 0,
        deadline: deadlineVal,
        clientId: targetClientId,
        originalDeadline: deadlineVal,
        postponedHours: 0,
        taskType: 'normal',
        quantity: qty,
        requestNumber: `REQ-${Date.now().toString().slice(-8)}-${template.id}`,
        checklist: checklist,
        progressNote: taskNotes[template.id]?.trim() || undefined,
        revisionOfTaskId: editSourceTask?.id,
        accountManagerId: currentUser?.id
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
        companyId: companyId,
        status: 'Pending',
        priority: newTaskPriority,
        team: teamLabel,
        teamId: newTaskTeamId,
        assignees: [],
        assigneeIds: [],
        comments: 0,
        links: customTaskDetails.trim() ? 1 : 0,
        deadline: deadlineVal,
        clientId: targetClientId,
        originalDeadline: deadlineVal,
        postponedHours: 0,
        taskType: 'custom',
        quantity: qty,
        requestNumber: `REQ-${Date.now().toString().slice(-8)}-CUSTOM`,
        checklist: checklist,
        progressNote: customTaskNote.trim() || customTaskDetails.trim() || undefined,
        revisionOfTaskId: editSourceTask?.id,
        accountManagerId: currentUser?.id
      } as any);

      newlyCreatedTasks.push(newTask);
    }

    setTeamTasks(prev => [...newlyCreatedTasks, ...prev]);

    // Reset task form
    setSelectedTaskIds({});
    setTaskQuantities({});
    setTaskNotes({});
    setCustomTaskChecked(false);
    setCustomTaskTitle("");
    setCustomTaskDetails("");
    setCustomTaskQuantity(0);
    setCustomTaskNote("");
    setNewTaskPriority("P2");
    setNewTaskDeadline("");
    setNewTaskClientId("");
    notifyTasksChanged();
    showAlert(t("تم إنشاء طلبات العمل بنجاح!"));
    onCreated?.();
  };

  // AM verification and postponement helpers
  const handleAcceptTask = (taskId: string) => {
    if (!isManager || isClient) return;
    const updated = teamTasks.map(t => {
      if (t.id === taskId) {
        return { ...t, amApproved: true, needsEdit: false, amReceiveStatus: 'Approved', reviewAction: 'Approved', reviewedAt: new Date().toISOString() };
      }
      return t;
    });
    const updatedAllTasks = apiService.getTasksSync().map(t => {
      if (t.id === taskId) {
        return { ...t, amApproved: true, needsEdit: false, amReceiveStatus: 'Approved', reviewAction: 'Approved', reviewedAt: new Date().toISOString() };
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updatedAllTasks);
    notifyTasksChanged();
    showAlert(t("تم قبول واعتماد المهمة بنجاح!"));
  };

  const handleUndoApproveTask = (taskId: string) => {
    if (!isManager || isClient) return;
    const updatedAllTasks = apiService.getTasksSync().map(task => task.id === taskId ? { ...task, amApproved: false, amReceiveStatus: 'Pending', reviewAction: undefined, reviewedAt: undefined } : task);
    saveTasksCache(updatedAllTasks);
    setTeamTasks(current => current.map(task => task.id === taskId ? { ...task, amApproved: false, amReceiveStatus: 'Pending', reviewAction: undefined, reviewedAt: undefined } : task));
    notifyTasksChanged();
    showAlert(language === 'en' ? 'Approval was undone.' : 'تم إلغاء الاعتماد.');
  };

  const handleUpdateTaskMetadata = (taskId: string, changes: { quantity?: number; deadline?: string }) => {
    if (changes.deadline !== undefined && !canEditTaskDates) return;
    if (changes.quantity !== undefined && !canEditTaskDistribution) return;
    const updatedAllTasks = apiService.getTasksSync().map(task => {
      if (task.id !== taskId) return task;
      const quantity = changes.quantity ?? task.quantity ?? 0;
      const assigneeIds = (task as any).assigneeIds || [];
      const share = Math.ceil(quantity / Math.max(assigneeIds.length, 1));
      return {
        ...task,
        ...changes,
        assigneeProgress: changes.quantity === undefined ? (task as any).assigneeProgress : assigneeIds.map((memberId: number) => {
          const existing = ((task as any).assigneeProgress || []).find((item: any) => item.memberId === memberId);
          return { ...existing, memberId, quantity: share, completedCount: existing?.completedCount || 0, isFinished: existing?.isFinished || false };
        })
      };
    });
    saveTasksCache(updatedAllTasks);
    setTeamTasks(current => current.map(task => task.id === taskId ? { ...task, ...changes } : task));
    notifyTasksChanged();
  };

  const handleRequestEdit = (taskId: string) => {
    if (!isManager || isClient) return;
    const task = teamTasks.find(item => item.id === taskId);
    if (!task) return;
    const reviewedAt = new Date().toISOString();
    const updatedAllTasks = apiService.getTasksSync().map(item => item.id === taskId ? {
      ...item,
      status: 'completed',
      needsEdit: true,
      amApproved: false,
      amReceiveStatus: 'Edit',
      reviewAction: 'Edit',
      reviewedAt
    } : item);
    saveTasksCache(updatedAllTasks);
    setTeamTasks(current => current.map(item => item.id === taskId ? { ...item, status: 'completed', needsEdit: true, amApproved: false, amReceiveStatus: 'Edit', reviewAction: 'Edit', reviewedAt } : item));
    notifyTasksChanged();
    setRevisionSourceTask({ ...task, status: 'completed', amReceiveStatus: 'Edit', reviewAction: 'Edit', reviewedAt });
  };

  const handleConfirmPrompt = async (details: string) => {
    if (!isManager || isClient) return;
    if (!promptConfig) return;
    const { taskId } = promptConfig;
    const sourceTask = teamTasks.find(t => t.id === taskId);
    if (!sourceTask) {
      setPromptConfig(null);
      return;
    }

    const revisionDetails = details || t("يرجى تعديل المهمة حسب الملاحظات");
    const revisionChecklist = revisionDetails
      .split(/\r?\n/)
      .map((line, idx) => ({
        id: `revision_${Date.now()}_${idx}`,
        name: line.trim(),
        completed: false
      }))
      .filter(item => item.name);

    const revisionTask = await apiService.addTask({
      title: sourceTask.title,
      companyId: sourceTask.companyId,
      status: 'Pending',
      priority: sourceTask.priority || 'P2',
      team: sourceTask.team,
      teamId: sourceTask.teamId,
      assignees: sourceTask.assignees || [],
      assigneeIds: sourceTask.assigneeIds || [],
      comments: 0,
      links: 0,
      deadline: sourceTask.deadline,
      clientId: sourceTask.clientId,
      originalDeadline: sourceTask.deadline || sourceTask.originalDeadline,
      postponedHours: 0,
      taskType: 'custom',
      quantity: sourceTask.quantity || 1,
      progressNote: revisionDetails,
      checklist: revisionChecklist.length > 0
        ? revisionChecklist
        : [{ id: `revision_${Date.now()}`, name: revisionDetails, completed: false }],
      revisionOfTaskId: sourceTask.id,
      requestNumber: `REQ-${Date.now().toString().slice(-8)}`,
      accountManagerId: currentUser?.id,
      amReceiveStatus: 'Needs Review'
    } as any);
    const updated = teamTasks.map(t => {
      if (t.id === taskId) {
        return { ...t, needsEdit: true, editDetails: revisionDetails, amApproved: false };
      }
      return t;
    });
    const storedTasks = apiService.getTasksSync().filter(t => t.id !== revisionTask.id);
    const nextAllTasks = [
      revisionTask,
      ...storedTasks.map(t => {
        if (t.id === taskId) {
          return { ...t, needsEdit: true, editDetails: revisionDetails, amApproved: false };
        }
        return t;
      })
    ];
    const nextTasks = [revisionTask, ...updated];
    setTeamTasks(nextTasks);
    saveTasksCache(nextAllTasks);
    notifyTasksChanged();
    setPromptConfig(null);
    showAlert(t("تم إرسال طلب التعديل للفريق بنجاح!"));
  };

  const handleCreateRevision = async (data: any) => {
    const sourceTask = revisionSourceTask;
    if (!sourceTask) return;
    const revisionDetails = data.details || (language === 'en' ? 'Please revise the work according to the review notes.' : 'يرجى تعديل العمل حسب ملاحظات المراجعة.');
    const checklist = revisionDetails.split(/\r?\n/).filter(Boolean).map((name, index) => ({ id: `revision_${Date.now()}_${index}`, name, completed: false }));
    const revisionTask = await apiService.addTask({
      title: data.title,
      companyId: sourceTask.companyId,
      status: 'Pending',
      priority: sourceTask.priority || 'P2',
      team: sourceTask.team,
      teamId: sourceTask.teamId,
      assignees: sourceTask.assignees || [],
      assigneeIds: data.assigneeIds,
      comments: 0,
      links: 0,
      deadline: data.deadline,
      clientId: sourceTask.clientId,
      originalDeadline: sourceTask.originalDeadline || sourceTask.deadline,
      postponedHours: 0,
      taskType: 'custom',
      quantity: data.quantity,
      assigneeProgress: data.assigneeIds.map((memberId: number) => ({ memberId, quantity: data.assigneeQuantities[String(memberId)] || 0, completedCount: 0, isFinished: false })),
      progressNote: revisionDetails,
      checklist,
      revisionOfTaskId: sourceTask.id,
      accountManagerId: currentUser?.id,
      amReceiveStatus: 'Needs Review'
    } as any);
    const storedTasks = apiService.getTasksSync().filter(task => task.id !== revisionTask.id);
    const reviewedAt = new Date().toISOString();
    const updatedTasks = [revisionTask, ...storedTasks.map(task => task.id === sourceTask.id ? { ...task, needsEdit: true, editDetails: revisionDetails, amApproved: false, amReceiveStatus: 'Edit', reviewAction: 'Edit', reviewedAt } : task)];
    saveTasksCache(updatedTasks);
    setTeamTasks(current => [revisionTask, ...current.map(task => task.id === sourceTask.id ? { ...task, needsEdit: true, editDetails: revisionDetails, amApproved: false, amReceiveStatus: 'Edit', reviewAction: 'Edit', reviewedAt } : task)]);
    setRevisionSourceTask(null);
    notifyTasksChanged();
    showAlert(language === 'en' ? 'A new job request was created.' : 'تم إنشاء طلب عمل جديد للفريق.');
  };

  const openPostponeModal = (taskId: string, currentDeadline: string) => {
    if (!canEditTaskDates) return;
    setPostponeTaskId(taskId);
    setPostponeDeadline(currentDeadline || "");
    setIsPostponeModalOpen(true);
  };

  const confirmPostpone = () => {
    if (!canEditTaskDates) return;
    if (!postponeTaskId) return;
    let limitExceeded = false;
    let isP3Task = false;
    const updated = teamTasks.map((t) => {
      if (t.id === postponeTaskId) {
        const original = t.originalDeadline || t.deadline || postponeDeadline;
        let pVal = t.postponedHours || 0;
        let pBy = t.postponedBy;
        const priority = t.priority || "P2";

        if (postponeDeadline && original && postponeDeadline !== original) {
          const tOrig = new Date(original);
          const tNew = new Date(postponeDeadline);
          if (tNew.getTime() > tOrig.getTime()) {
            if (priority === "P3") {
              isP3Task = true;
              return t;
            }
            const diffHours = (tNew.getTime() - tOrig.getTime()) / (1000 * 60 * 60);
            if (diffHours > 6) {
              limitExceeded = true;
              return t;
            }
            pVal = Math.round(diffHours);
            pBy = currentUser?.name || t("مدير");
          }
        }
        return {
          ...t,
          deadline: postponeDeadline,
          originalDeadline: original,
          postponedHours: pVal,
          postponedBy: pBy
        };
      }
      return t;
    });

    if (isP3Task) {
      showAlert(t("غير مسموح بتأجيل هذه المهمة لأن أولويتها P3."));
      return;
    }

    if (limitExceeded) {
      showAlert(t("تنبيه: الحد الأقصى المسموح به للتأجيل هو 6 ساعات فقط للمهام P1 و P2."));
      return;
    }

    const updatedAllTasks = apiService.getTasksSync().map(t => {
      if (t.id === postponeTaskId) {
        const original = t.originalDeadline || t.deadline || postponeDeadline;
        let pVal = t.postponedHours || 0;
        let pBy = t.postponedBy;
        if (postponeDeadline && original && postponeDeadline !== original) {
          const tOrig = new Date(original);
          const tNew = new Date(postponeDeadline);
          if (tNew.getTime() > tOrig.getTime()) {
            pVal = Math.round((tNew.getTime() - tOrig.getTime()) / (1000 * 60 * 60));
            pBy = currentUser?.name || "Manager";
          }
        }
        return {
          ...t,
          deadline: postponeDeadline,
          originalDeadline: original,
          postponedHours: pVal,
          postponedBy: pBy
        };
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updatedAllTasks);
    notifyTasksChanged();
    setIsPostponeModalOpen(false);
    setPostponeTaskId(null);
    showAlert(t("تم تأجيل موعد تسليم المهمة بنجاح!"));
  };

  // Render Form Mode
  if (mode === 'form') {
    return (
      <form onSubmit={handleCreateTask} className={`bg-app-card border rounded-[2.5rem] p-8 shadow-2xl space-y-6 ${language === 'en' ? 'text-left' : 'text-start'} font-sans ${companyColors.border}`} dir={language === 'en' ? 'ltr' : 'rtl'}>
        <h4 className="font-extrabold text-base text-app-text border-b border-app-border/40 pb-3 flex items-center gap-2">
          <span>➕</span> {t('إنشاء طلب عمل جديد')}
        </h4>
        
        {/* Select Client dropdown */}
        {!context.isLocked && selectedClientId === "all" && (
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-app-dim px-1">{t('اختر العميل المستهدف')} *</label>
            <select
              value={newTaskClientId}
              onChange={(e) => setNewTaskClientId(e.target.value)}
              className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
            >
              <option value="">-- {t('اختر العميل')} --</option>
              {activeCompanyClients.map(c => (
                <option key={c.id} value={c.id} className="bg-app-card text-app-text">{c.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Team & Priority Selection */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-app-dim px-1">{t('الفريق المستهدف')}</label>
            <select
              value={newTaskTeamId}
              onChange={(e) => {
                setNewTaskTeamId(e.target.value);
                setSelectedTaskIds({});
                setTaskQuantities({});
                setTaskNotes({});
              }}
              className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
            >
              <option value="studio">{language === 'en' ? 'Studio' : 'الاستوديو'}</option>
              <option value="videos">{language === 'en' ? 'Videos' : 'الفيديو'}</option>
              <option value="content">{language === 'en' ? 'Content' : 'المحتوى'}</option>
              <option value="media-buyers">{language === 'en' ? 'Media Buyers' : 'ميديا باير'}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-app-dim px-1">{t('درجة الأولوية')}</label>
            <select
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value)}
              className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
            >
              <option value="P1">P1</option>
              <option value="P2">P2</option>
              <option value="P3">P3</option>
            </select>
          </div>
        </div>

        {/* Deadline */}
        <div className="space-y-1.5">
          <label className="text-[10px] font-bold text-app-dim px-1">{t('موعد التسليم (الديدلاين)')}</label>
          <input
            type="datetime-local"
            required
            value={newTaskDeadline}
            onChange={(e) => setNewTaskDeadline(e.target.value)}
            className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
          />
        </div>

        {/* Task Selection Checklist */}
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Select Tasks' : 'اختر المهام المطلوبة'} *</label>
          <div className="bg-app-surface/50 border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[280px] overflow-y-auto custom-scrollbar">
            {(TEAM_TASK_CHECKLIST_TEMPLATES[newTaskTeamId] || []).map((tmpl) => {
              const isChecked = !!selectedTaskIds[tmpl.id];
              const qty = taskQuantities[tmpl.id] ?? 0;
              return (
                <div key={tmpl.id} className={`flex flex-col gap-2 p-2.5 rounded-xl transition-all ${isChecked ? 'bg-emerald-500/10 border border-emerald-500/20' : 'hover:bg-app-surface border border-transparent'}`}>
                  <div className="flex items-center gap-3">
                    <input type="checkbox" checked={isChecked} onChange={() => setSelectedTaskIds(prev => ({ ...prev, [tmpl.id]: !prev[tmpl.id] }))} className="h-4 w-4 rounded accent-emerald-500 cursor-pointer shrink-0" />
                    <div className="flex-1 min-w-0"><span className="text-xs font-bold text-app-text block truncate">{language === 'en' ? tmpl.nameEN : tmpl.nameAR}</span><span className="text-[10px] text-app-dim font-mono">{tmpl.duration}</span></div>
                    {isChecked && <div className="flex items-center gap-1.5 shrink-0"><span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Qty:' : 'العدد:'}</span><input type="number" min={0} value={qty} onChange={(e) => setTaskQuantities(prev => ({ ...prev, [tmpl.id]: Math.max(0, parseInt(e.target.value) || 0) }))} className="w-14 h-7 rounded-lg bg-app-card border border-app-border text-center text-xs font-bold text-app-text outline-none" /></div>}
                  </div>
                  {isChecked && (
                    <label className="ms-7 block space-y-1">
                      <span className="block text-[9px] font-black text-app-dim">{language === 'en' ? 'Task note' : 'ملاحظة المهمة'}</span>
                      <textarea rows={2} value={taskNotes[tmpl.id] || ''} onChange={(e) => setTaskNotes(prev => ({ ...prev, [tmpl.id]: e.target.value }))} placeholder={language === 'en' ? 'Write the note that should appear on the task card...' : 'اكتب الملاحظة التي ستظهر داخل كارت المهمة...'} className="w-full resize-none rounded-lg border border-app-border bg-app-card px-3 py-2 text-[10px] font-bold text-app-text outline-none focus:border-emerald-500/40" />
                    </label>
                  )}
                </div>
              );
            })}

            {/* Custom Task Option */}
            <div className={`flex flex-col gap-2 p-2.5 rounded-xl transition-all border-t border-app-border/30 mt-2 pt-3 ${customTaskChecked ? 'bg-blue-500/10 border border-blue-500/20' : 'border border-transparent'}`}>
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
                      className="w-14 h-7 rounded-lg bg-app-card border border-app-border text-center text-xs font-bold text-app-text outline-none"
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
                    className={`w-full h-9 rounded-lg bg-app-card border border-app-border px-3 text-xs font-bold text-app-text outline-none ${companyColors.focusBorder}`}
                  />
                  <textarea
                    rows={2}
                    placeholder={language === 'en' ? 'Steps/details (one per line)...' : 'خطوات/تفاصيل (كل سطر خطوة)...'}
                    value={customTaskDetails}
                    onChange={(e) => setCustomTaskDetails(e.target.value)}
                    className={`w-full rounded-lg bg-app-card border border-app-border px-3 py-2 text-xs font-bold text-app-text outline-none resize-none ${companyColors.focusBorder}`}
                  />
                  <label className="block space-y-1">
                    <span className="block text-[9px] font-black text-app-dim">{language === 'en' ? 'Task note' : 'ملاحظة المهمة'}</span>
                    <textarea rows={2} value={customTaskNote} onChange={(e) => setCustomTaskNote(e.target.value)} placeholder={language === 'en' ? 'Write the note that should appear on the task card...' : 'اكتب الملاحظة التي ستظهر داخل كارت المهمة...'} className={`w-full resize-none rounded-lg bg-app-card border border-app-border px-3 py-2 text-xs font-bold text-app-text outline-none ${companyColors.focusBorder}`} />
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>

        <button
          type="submit"
          className={`w-full h-12 rounded-xl font-black text-xs transition-all shadow-md mt-2 cursor-pointer ${companyColors.bg} ${companyColors.shadow}`}
        >
          {t('إرسال طلبات العمل وإسناد المهام')}
        </button>
      </form>
    );
  }

  // Render List Mode
  if (mode === 'list') {
    return (
      <div className={`space-y-6 ${language === 'en' ? 'text-left' : 'text-start'} font-sans`} dir={language === 'en' ? 'ltr' : 'rtl'}>
        <h4 className="font-extrabold text-base text-app-text border-b border-app-border/40 pb-3 flex items-center gap-2">
          <span>📋</span> {t('حالة طلبات العمل المرسلة للفرق')}
        </h4>
        <div className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
          isClient
            ? 'border-blue-500/20 bg-blue-500/10 text-blue-500'
            : 'border-amber-500/20 bg-amber-500/10 text-amber-500'
        }`}>
          {isClient
            ? (language === 'en' ? 'Live view: this is the same team progress visible to the Account Manager and CEO.' : 'متابعة مباشرة: هذه نفس حالة تنفيذ الفريق الظاهرة للأكونت مانجر والـ CEO.')
            : (language === 'en' ? 'Review mode: monitor the same task progress shown to the client. At 100%, approve it or create a separate revision task.' : 'وضع المراجعة: تتابع نفس تقدم المهمة الظاهر للعميل. عند 100% تعتمدها أو تنشئ تاسك تعديل مستقلة.')}
        </div>
        <div className="space-y-4 max-h-[700px] overflow-y-auto pr-1 custom-scrollbar">
          {teamTasks.map((task) => {
            const stats = getChecklistStats(task.checklist || []);
            const currentStep = getCurrentStepName(task, language);
            const delivery = getDeliveryStatus(task, language);
            const assigneesList = task.assignees || task.assigneeIds || [];
            const isCustom = task.taskType === 'custom';
               const client = clients.find(cl => cl.id === task.clientId);

            return (
              <div
                key={task.id}
                className="p-6 rounded-[2rem] border border-app-border bg-app-surface/20 space-y-4 relative text-start hover:bg-app-surface/40 transition-all"
              >
                {/* Header row */}
                <div className="flex justify-between items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-x-3 gap-y-2 mb-1.5 flex-wrap">
                      {client && (
                        <span className="bg-app-surface border border-app-border text-[9px] font-black uppercase px-2 py-0.5 rounded text-app-dim">
                          {client.name}
                        </span>
                      )}
                      {isCustom && (
                        <span className="text-[9px] px-2 py-0.5 rounded-md font-bold border bg-purple-500/10 border-purple-500/20 text-purple-400">
                          ✏️ {t('مخصص')}
                        </span>
                      )}
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border ${
                        task.status === 'completed' || task.status === 'Completed'
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                          : "bg-blue-500/10 border-blue-500/20 text-blue-400"
                      }`}>
                        {task.status === 'completed' || task.status === 'Completed' ? `✅ ${t('مكتمل')}` : `⏳ ${t('قيد التنفيذ')}`}
                      </span>
                      {task.quantity && task.quantity > 0 ? (
                        <span className="bg-purple-500/10 border border-purple-500/20 text-purple-500 text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md font-sans">
                          📦 {t('العدد')}: {task.quantity}
                        </span>
                      ) : null}
                      {task.postponedHours ? (
                        <span className="bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                          ⏰ {t('مؤجل')} (+{task.postponedHours}{language === 'en' ? 'h' : 'س'}) {task.postponedBy ? `${t('بواسطة')} ${task.postponedBy}` : ''}
                        </span>
                      ) : null}
                    </div>
                    <h5 className="font-extrabold text-sm text-app-text line-clamp-2">{displayTaskText(task.title, language, 'Task')}</h5>
                    <div className="mt-2 rounded-xl border border-app-border/40 bg-app-surface/40 px-3 py-2 text-[10px] text-app-dim leading-relaxed">
                      <span className="block mb-0.5 font-black text-app-muted">{t('ما تم إنجازه وحالة العمل')}:</span>
                      {renderTextWithLinks(String(task.progressNote || (language === 'en' ? 'No progress note added.' : 'لا توجد ملاحظات عمل مضافة لهذه المهمة حالياً.')))}
                    </div>
                    {task.needsEdit && (
                      <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl text-[10px] font-bold text-rose-400 mt-2.5 text-start">
                        <span className="font-black text-[9px] uppercase text-rose-500 block">⚠️ {t('طلب تعديل من مدير الحسابات (AM):')}</span>
                        <p className="leading-relaxed font-sans">{task.editDetails || t("يرجى مراجعة المهمة وتعديلها وفقاً للتوجيهات.")}</p>
                      </div>
                    )}
                    {task.amApproved && (
                      <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl text-[10px] font-bold text-emerald-400 flex items-center gap-1.5 mt-2.5 text-start">
                        <span className="text-xs">🟢</span>
                        <div>
                          <span className="font-black block text-[9px] uppercase text-emerald-500">{t('تم القبول والاعتماد النهائي')}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                {stats.total > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] font-bold">
                      <span className="text-app-muted">{t('الإنجاز')}: {stats.completed}/{stats.total}</span>
                      <span className={`font-black ${
                        stats.percentage === 100 ? 'text-emerald-400' : stats.percentage >= 50 ? companyColors.text : 'text-amber-400'
                      }`}>{stats.percentage}%</span>
                    </div>
                    <div className="w-full h-2 bg-app-border/50 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          stats.percentage === 100 
                            ? 'bg-emerald-500' 
                            : stats.percentage >= 50 
                              ? (context.companyId === 'adzonaa' ? 'bg-amber-500' : context.companyId === 'brinkaa' ? 'bg-blue-500' : 'bg-gray-500')
                              : 'bg-amber-500'
                        }`}
                        style={{ width: `${stats.percentage}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-app-dim font-bold">
                      📍 {t('الخطوة الحالية')}: <span className="text-app-text">{currentStep}</span>
                    </div>
                  </div>
                )}

                {/* Meta row */}
                <div className="flex flex-wrap gap-2 text-[10px] text-app-muted font-bold">
                  <span className="bg-app-surface px-2 py-0.5 rounded border border-app-border">
                    {t('القسم')}: {task.team}
                  </span>
                  <span className={`px-2 py-0.5 rounded border ${
                    task.priority === 'P1' || task.priority === 'High'
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                      : task.priority === 'P3' || task.priority === 'Low'
                        ? "bg-rose-500/10 border-rose-500/20 text-rose-400"
                        : "bg-blue-500/10 border-blue-500/20 text-blue-400"
                  }`}>
                    {task.priority === 'P1' || task.priority === 'High' ? 'P1' : task.priority === 'P3' || task.priority === 'Low' ? 'P3' : 'P2'}
                  </span>
                </div>

                {/* Assigned staff */}
                {assigneesList.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-app-border/30 pt-2.5">
                    <span className="text-[10px] text-app-dim font-black">👥 {t('فريق العمل المنفذ')}:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {assigneesList.map((assigneeId: any, aIdx: number) => {
                        const member = allMembers.find(m => String(m.id) === String(assigneeId));
                        if (!member) return null;
                        return (
                          <div
                            key={aIdx}
                            className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full pl-3.5 pr-2 py-1 text-[10px] font-extrabold shadow-sm transition-all"
                          >
                            <div className="h-5 w-5 rounded-full overflow-hidden bg-app-card border border-app-border shrink-0">
                              <img
                                src={getAvatarUrl(member.avatar)}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <span>{member.name}</span>
                            <span className="text-[8px] opacity-60 font-medium">({member.role})</span>
                            <span className="text-[8px] font-black text-purple-500">Qty: {(task.assigneeProgress || []).find((item: any) => Number(item.memberId) === Number(member.id))?.quantity ?? Math.ceil((task.quantity ?? 0) / Math.max(assigneesList.length, 1))}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 border-t border-app-border/30 pt-2.5">
                    <span className="text-[10px] text-app-dim font-black">👥 {t('فريق العمل المنفذ')}:</span>
                    <span className="text-[10px] text-amber-500 font-bold bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
                      ⚠️ {t('لم يتم إسناد طاقم عمل بعد')}
                    </span>
                  </div>
                )}

                {/* Dates row */}
                <div className="flex flex-wrap gap-3 text-[10px] text-app-dim font-bold border-t border-app-border/30 pt-2">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{t('الديدلاين')}: {task.deadline ? new Date(task.deadline).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : t('غير محدد')}</span>
                  </div>
                  {task.receiveDate && (
                    <div className="flex items-center gap-1">
                      <span>📅 {t('تم الإرسال')}: {new Date(task.receiveDate).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG', { month: 'short', day: 'numeric' })}</span>
                    </div>
                  )}
                  {delivery && (
                    <span className={`px-2 py-0.5 rounded border font-black ${
                      delivery.isLate
                        ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                        : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    }`}>
                      {delivery.label}
                    </span>
                  )}
                </div>

                {/* Action buttons for AM */}
                {isManager && (
                  <div className="flex flex-wrap gap-2 pt-3 border-t border-app-border/20">
                    {canEditTaskDistribution && <label className="flex items-center gap-1.5 rounded-xl border border-app-border bg-app-surface px-2 text-[9px] font-black text-app-dim">
                      Qty
                      <input
                        type="number"
                        min="0"
                        value={task.quantity ?? 0}
                        onChange={(event) => handleUpdateTaskMetadata(task.id, { quantity: Math.max(0, Number(event.target.value) || 0) })}
                        className="h-8 w-14 bg-transparent text-center text-[10px] font-bold text-app-text outline-none"
                      />
                    </label>}
                    <label className="flex items-center gap-1.5 rounded-xl border border-app-border bg-app-surface px-2 text-[9px] font-black text-app-dim">
                      {language === 'en' ? 'Deadline' : 'الديدلاين'}
                      <input
                        type="datetime-local"
                        value={task.deadline ? task.deadline.substring(0, 16) : ''}
                        onChange={(event) => handleUpdateTaskMetadata(task.id, { deadline: event.target.value })}
                        className="h-8 bg-transparent text-[9px] font-bold text-app-text outline-none"
                      />
                    </label>
                    {canEditTaskDates && (
                      <button
                        onClick={() => openPostponeModal(task.id, task.deadline)}
                        className="h-8 px-4 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-amber-500 font-black text-[10px] transition-all flex items-center gap-1 cursor-pointer"
                      >
                        ⏰ {t('تأجيل الموعد')}
                      </button>
                    )}

                    {!task.amApproved && (task.status === 'completed' || task.status === 'Completed' || stats.percentage === 100) && (
                      <>
                        <button
                          onClick={() => handleAcceptTask(task.id)}
                          className="h-8 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] transition-all flex items-center gap-1 cursor-pointer"
                        >
                          🟢 {language === 'en' ? 'Approve' : 'Approve - اعتماد'}
                        </button>
                        <button
                          onClick={() => handleRequestEdit(task.id)}
                          className="h-8 px-4 rounded-xl bg-amber-500/15 border border-amber-500/25 hover:bg-amber-500/25 text-amber-500 font-black text-[10px] transition-all flex items-center gap-1 cursor-pointer"
                        >
                          ⚠️ {language === 'en' ? 'Edit' : 'Edit - تاسك جديدة'}
                        </button>
                      </>
                    )}
                    {task.amApproved && (
                      <button onClick={() => handleUndoApproveTask(task.id)} className="h-8 px-4 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-500 font-black text-[10px] hover:bg-rose-500/20">{language === 'en' ? 'Undo Approve' : 'إلغاء الاعتماد'}</button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {teamTasks.length === 0 && (
            <div className="text-center py-16 text-app-muted bg-app-surface/5 border border-dashed border-app-border rounded-3xl">
              <Briefcase className="h-10 w-10 mx-auto text-app-dim opacity-30 mb-2" />
              <p className="text-xs font-bold">{t('لم يتم إسناد مهام لهذا العميل للفرق بعد.')}</p>
            </div>
          )}
        </div>

        {/* MODAL: Postpone Deadline Modal for AM */}
        <AnimatePresence>
          {isPostponeModalOpen && postponeTaskId && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => { setIsPostponeModalOpen(false); setPostponeTaskId(null); }}
                className="absolute inset-0 bg-black/80 backdrop-blur-md"
              />
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="relative w-full max-w-md bg-app-card border border-app-border rounded-[2.5rem] p-8 shadow-2xl space-y-6 font-sans"
                dir={language === 'en' ? 'ltr' : 'rtl'}
              >
                <div>
                  <h3 className="font-extrabold text-lg text-app-text flex items-center gap-2">
                    <span className="p-2 bg-amber-500/10 rounded-xl text-amber-500">⏰</span>
                    {t('تأجيل موعد تسليم المهمة (AM)')}
                  </h3>
                  <p className="text-xs text-app-muted mt-2 leading-relaxed">
                    {t('تحديد ديدلاين جديد للمهمة. سيقوم النظام بحساب الساعات الإضافية المؤجلة وتوثيق من قام بالإجراء.')}
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-app-dim block">{t('الموعد النهائي الجديد')}:</label>
                  <input
                    type="datetime-local"
                    value={postponeDeadline}
                    onChange={(e) => setPostponeDeadline(e.target.value)}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-amber-500/50 transition-all cursor-pointer"
                  />
                </div>

                <div className="flex gap-3 pt-4 border-t border-app-border/30">
                  <button
                    type="button"
                    onClick={() => { setIsPostponeModalOpen(false); setPostponeTaskId(null); }}
                    className="flex-1 h-11 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all cursor-pointer text-xs"
                  >
                    {t('إلغاء')}
                  </button>
                  <button
                    type="button"
                    onClick={confirmPostpone}
                    className="flex-1 h-11 rounded-xl bg-amber-500 text-black font-black hover:bg-amber-600 transition-all shadow-md cursor-pointer text-xs"
                  >
                    {t('تأكيد التأجيل')}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Render Full Mode (Default)
  return (
    <div className={`space-y-8 ${language === 'en' ? 'text-left' : 'text-start'} font-sans`} dir={language === 'en' ? 'ltr' : 'rtl'}>
      <div>
        <h3 className="text-xl font-black text-app-text">{t('طلبات العمل للفرق (Team Work Requests)')}</h3>
        <p className="text-xs text-app-muted mt-1 leading-relaxed">
          {t('يمكنك إسناد مهام جديدة للفرق (Studio, Videos, Content, Media Buyers) مع اختيار درجة الأهمية وتحديد ديدلاين.')}
        </p>
      </div>

      {/* Selector Section: Only when not locked by overrideClientId or Client role */}
      {!context.isLocked && !hideSelectors && (
        <div className="mb-6 flex flex-col gap-4 p-5 rounded-3xl border border-app-border bg-app-surface/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-black text-app-text flex items-center gap-1.5">
              🏢 {t('الشركة')} (Company):
            </span>
            <div className="flex p-1 bg-app-card rounded-xl border border-app-border/50 shrink-0 self-start sm:self-auto font-sans">
              {COMPANIES.map((c) => {
                const isActive = activeCompanyTab === c.id;
                const tabColors = getCompanyColorClasses(c.id);
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setActiveCompanyTab(c.id);
                      setSelectedClientId("all");
                    }}
                    className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                      isActive
                        ? tabColors.activeTab
                        : "text-app-muted hover:text-app-text"
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-app-border/40 pt-4">
            <span className="text-[10px] font-black uppercase text-app-dim tracking-wider block mb-2.5">
              👥 {t('العميل')} (Client):
            </span>
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none font-sans">
              <button
                onClick={() => setSelectedClientId("all")}
                className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                  selectedClientId === "all"
                    ? `${companyColors.bg} border-transparent shadow-sm`
                    : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                }`}
              >
                {t('كل العملاء')}
              </button>
              {activeCompanyClients.map((client) => {
                const isSelected = selectedClientId === client.id;
                return (
                  <button
                    key={client.id}
                    onClick={() => setSelectedClientId(client.id)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                      isSelected
                        ? `${companyColors.bg} border-transparent shadow-sm`
                        : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                    }`}
                  >
                    {client.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Grid: Create form & Active requests list */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start border-t border-app-border/40 pt-6">
        
        {/* Form Column (5/12 width) */}
        <form onSubmit={handleCreateTask} className={`xl:col-span-5 bg-app-surface/30 border rounded-2xl p-6 space-y-4 ${companyColors.border}`}>
          <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2">➕ {t('إنشاء طلب عمل جديد')}</h4>

          {/* Select Client dropdown */}
          {!context.isLocked && selectedClientId === "all" && (
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-app-dim px-1">{t('اختر العميل المستهدف')} *</label>
              <select
                value={newTaskClientId}
                onChange={(e) => setNewTaskClientId(e.target.value)}
                className={`w-full h-11 rounded-xl bg-app-card border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
              >
                <option value="">-- {t('اختر العميل')} --</option>
                {activeCompanyClients.map(c => (
                  <option key={c.id} value={c.id} className="bg-app-card text-app-text">{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Team & Priority Selection */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-app-dim px-1">{t('الفريق المستهدف')}</label>
              <select
                value={newTaskTeamId}
                onChange={(e) => {
                  setNewTaskTeamId(e.target.value);
                  setSelectedTaskIds({});
                  setTaskQuantities({});
                  setTaskNotes({});
                }}
                className={`w-full h-11 rounded-xl bg-app-card border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
              >
                <option value="studio">{language === 'en' ? 'Studio' : 'الاستوديو'}</option>
                <option value="videos">{language === 'en' ? 'Videos' : 'الفيديو'}</option>
                <option value="content">{language === 'en' ? 'Content' : 'المحتوى'}</option>
                <option value="media-buyers">{language === 'en' ? 'Media Buyers' : 'ميديا باير'}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-app-dim px-1">{t('درجة الأولوية')}</label>
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value)}
                className={`w-full h-11 rounded-xl bg-app-card border border-app-border px-3 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
              >
                <option value="P1">P1</option>
                <option value="P2">P2</option>
                <option value="P3">P3</option>
              </select>
            </div>
          </div>

          {/* Deadline */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-app-dim px-1">{t('موعد التسليم (الديدلاين)')}</label>
            <input
              type="datetime-local"
              required
              value={newTaskDeadline}
              onChange={(e) => setNewTaskDeadline(e.target.value)}
              className={`w-full h-11 rounded-xl bg-app-card border border-app-border px-4 text-xs font-bold text-app-text outline-none transition-all ${companyColors.focusBorder} cursor-pointer`}
            />
          </div>

          {/* Task Selection Checklist */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Select Tasks' : 'اختر المهام المطلوبة'} *</label>
            <div className="bg-app-card border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[280px] overflow-y-auto custom-scrollbar">
              {(TEAM_TASK_CHECKLIST_TEMPLATES[newTaskTeamId] || []).map((tmpl) => {
                const isChecked = !!selectedTaskIds[tmpl.id];
                const qty = taskQuantities[tmpl.id] ?? 0;
                return (
                  <div key={tmpl.id} className={`flex flex-col gap-2 p-2.5 rounded-xl transition-all ${isChecked ? 'bg-emerald-500/10 border border-emerald-500/20' : 'hover:bg-app-surface border border-transparent'}`}>
                    <div className="flex items-center gap-3">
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
                          className="w-14 h-7 rounded-lg bg-app-card border border-app-border text-center text-xs font-bold text-app-text outline-none"
                        />
                      </div>
                    )}
                    </div>
                    {isChecked && (
                      <label className="ms-7 block space-y-1">
                        <span className="block text-[9px] font-black text-app-dim">{language === 'en' ? 'Task note' : 'ملاحظة المهمة'}</span>
                        <textarea rows={2} value={taskNotes[tmpl.id] || ''} onChange={(e) => setTaskNotes(prev => ({ ...prev, [tmpl.id]: e.target.value }))} placeholder={language === 'en' ? 'Write the note that should appear on the task card...' : 'اكتب الملاحظة التي ستظهر داخل كارت المهمة...'} className="w-full resize-none rounded-lg border border-app-border bg-app-card px-3 py-2 text-[10px] font-bold text-app-text outline-none focus:border-emerald-500/40" />
                      </label>
                    )}
                  </div>
                );
              })}

              {/* Custom Task Option */}
              <div className={`flex flex-col gap-2 p-2.5 rounded-xl transition-all border-t border-app-border/30 mt-2 pt-3 ${customTaskChecked ? 'bg-blue-500/10 border border-blue-500/20' : 'border border-transparent'}`}>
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
                        className="w-14 h-7 rounded-lg bg-app-card border border-app-border text-center text-xs font-bold text-app-text outline-none"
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
                      className={`w-full h-9 rounded-lg bg-app-card border border-app-border px-3 text-xs font-bold text-app-text outline-none ${companyColors.focusBorder}`}
                    />
                    <textarea
                      rows={2}
                      placeholder={language === 'en' ? 'Steps/details (one per line)...' : 'خطوات/تفاصيل (كل سطر خطوة)...'}
                      value={customTaskDetails}
                      onChange={(e) => setCustomTaskDetails(e.target.value)}
                      className={`w-full rounded-lg bg-app-card border border-app-border px-3 py-2 text-xs font-bold text-app-text outline-none resize-none ${companyColors.focusBorder}`}
                    />
                    <label className="block space-y-1">
                      <span className="block text-[9px] font-black text-app-dim">{language === 'en' ? 'Task note' : 'ملاحظة المهمة'}</span>
                      <textarea rows={2} value={customTaskNote} onChange={(e) => setCustomTaskNote(e.target.value)} placeholder={language === 'en' ? 'Write the note that should appear on the task card...' : 'اكتب الملاحظة التي ستظهر داخل كارت المهمة...'} className={`w-full resize-none rounded-lg bg-app-card border border-app-border px-3 py-2 text-xs font-bold text-app-text outline-none ${companyColors.focusBorder}`} />
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className={`w-full h-12 rounded-xl font-black text-xs transition-all shadow-md mt-2 cursor-pointer ${companyColors.bg} ${companyColors.shadow}`}
          >
            {t('إرسال طلبات العمل وإسناد المهام')}
          </button>
        </form>

        {/* List Column (7/12 width) */}
        <div className="xl:col-span-7 space-y-4">
          <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2">📋 {t('حالة طلبات العمل المرسلة للفرق')}</h4>
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {teamTasks.map((task) => {
              const stats = getChecklistStats(task.checklist || []);
              const currentStep = getCurrentStepName(task, language);
              const delivery = getDeliveryStatus(task, language);
              const assigneesList = task.assigneeIds || [];
              const isCustom = task.taskType === 'custom';
               const client = clients.find(cl => cl.id === task.clientId);

              return (
                <div
                  key={task.id}
                  className="p-5 rounded-2xl border border-app-border bg-app-surface/20 space-y-3 relative text-start"
                >
                  {/* Header row */}
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex-1 min-w-0">
                     <div className="flex items-center gap-x-3 gap-y-2 mb-1 flex-wrap min-w-0">
                        {client && (
                          <span className="bg-app-surface border border-app-border text-[9px] font-black uppercase px-2 py-0.5 rounded text-app-dim">
                            {client.name}
                          </span>
                        )}
                        {isCustom && (
                          <span className="text-[9px] px-2 py-0.5 rounded-md font-bold border bg-purple-500/10 border-purple-500/20 text-purple-400">
                            ✏️ {t('مخصص')}
                          </span>
                        )}
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border ${
                          task.status === 'completed' || task.status === 'Completed'
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                            : "bg-blue-500/10 border-blue-500/20 text-blue-400"
                        }`}>
                         {task.status === 'completed' || task.status === 'Completed' ? `✅ ${t('مكتمل')}` : `⏳ ${t('قيد التنفيذ')}`}
                        </span>
                        {task.quantity && task.quantity > 0 ? (
                          <span className="bg-purple-500/10 border border-purple-500/20 text-purple-500 text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md font-sans">
                            📦 {t('العدد')}: {task.quantity}
                          </span>
                        ) : null}
                        {task.postponedHours ? (
                          <span className="bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                            ⏰ {t('مؤجل')} (+{task.postponedHours}{language === 'en' ? 'h' : 'س'}) {task.postponedBy ? `${t('بواسطة')} ${task.postponedBy}` : ''}
                          </span>
                        ) : null}
                      </div>
                      <h5 className="font-extrabold text-sm text-app-text line-clamp-2">{displayTaskText(task.title, language, 'Task')}</h5>
                       <div className="mt-2 rounded-xl border border-app-border/40 bg-app-surface/40 px-3 py-2 text-[10px] text-app-dim leading-relaxed">
                         <span className="block mb-0.5 font-black text-app-muted">{t('ما تم إنجازه وحالة العمل')}:</span>
                         {renderTextWithLinks(String(task.progressNote || (language === 'en' ? 'No progress note added.' : 'لا توجد ملاحظات عمل مضافة لهذه المهمة حالياً.')))}
                       </div>
                      {task.needsEdit && (
                        <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl text-[10px] font-bold text-rose-400 mt-2 text-start">
                          <span className="font-black text-[9px] uppercase text-rose-500 block">⚠️ {t('طلب تعديل من مدير الحسابات (AM):')}</span>
                          <p className="leading-relaxed font-sans">{task.editDetails || t("يرجى مراجعة المهمة وتعديلها وفقاً للتوجيهات.")}</p>
                        </div>
                      )}
                      {task.amApproved && (
                        <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl text-[10px] font-bold text-emerald-400 flex items-center gap-1.5 mt-2 text-start">
                          <span className="text-xs">🟢</span>
                          <div>
                            <span className="font-black block text-[9px] uppercase text-emerald-500">{t('تم القبول والاعتماد النهائي')}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  {stats.total > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-[10px] font-bold">
                        <span className="text-app-muted">{t('الإنجاز')}: {stats.completed}/{stats.total}</span>
                        <span className={`font-black ${
                          stats.percentage === 100 ? 'text-emerald-400' : stats.percentage >= 50 ? companyColors.text : 'text-amber-400'
                        }`}>{stats.percentage}%</span>
                      </div>
                      <div className="w-full h-2 bg-app-border/50 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            stats.percentage === 100 
                              ? 'bg-emerald-500' 
                              : stats.percentage >= 50 
                                ? (context.companyId === 'adzonaa' ? 'bg-amber-500' : context.companyId === 'brinkaa' ? 'bg-blue-500' : 'bg-gray-500')
                                : 'bg-amber-500'
                          }`}
                          style={{ width: `${stats.percentage}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-app-dim font-bold">
                        📍 {t('الخطوة الحالية')}: <span className="text-app-text">{currentStep}</span>
                      </div>
                    </div>
                  )}

                  {/* Meta row */}
                  <div className="flex flex-wrap gap-2 text-[10px] text-app-muted font-bold">
                    <span className="bg-app-surface px-2 py-0.5 rounded border border-app-border">
                      {t('القسم')}: {task.team}
                    </span>
                    <span className={`px-2 py-0.5 rounded border ${
                      task.priority === 'P1' || task.priority === 'High'
                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                        : task.priority === 'P3' || task.priority === 'Low' ? "bg-rose-500/10 border-rose-500/20 text-rose-400" : "bg-blue-500/10 border-blue-500/20 text-blue-400"
                    }`}>
                      {task.priority === 'P1' || task.priority === 'High' ? 'P1' : task.priority === 'P3' || task.priority === 'Low' ? 'P3' : 'P2'}
                    </span>
                  </div>

                  {/* Assigned staff */}
                  {assigneesList.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-app-border/30 pt-2.5">
                      <span className="text-[10px] text-app-dim font-black">👥 {t('فريق العمل المنفذ')}:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {assigneesList.map((assigneeId: any, aIdx: number) => {
                          const member = allMembers.find(m => String(m.id) === String(assigneeId));
                          if (!member) return null;
                          return (
                            <div
                              key={aIdx}
                              className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full pl-3.5 pr-2 py-1 text-[10px] font-extrabold shadow-sm transition-all"
                            >
                              <div className="h-5 w-5 rounded-full overflow-hidden bg-app-card border border-app-border shrink-0">
                                <img
                                  src={getAvatarUrl(member.avatar)}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <span>{member.name}</span>
                              <span className="text-[8px] opacity-60 font-medium">({member.role})</span>
                              <span className="text-[8px] font-black text-purple-500">Qty: {(task.assigneeProgress || []).find((item: any) => Number(item.memberId) === Number(member.id))?.quantity ?? Math.ceil((task.quantity ?? 0) / Math.max(assigneesList.length, 1))}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 border-t border-app-border/30 pt-2.5">
                      <span className="text-[10px] text-app-dim font-black">👥 {t('فريق العمل المنفذ')}:</span>
                      <span className="text-[10px] text-amber-500 font-bold bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
                        ⚠️ {t('لم يتم إسناد طاقم عمل بعد')}
                      </span>
                    </div>
                  )}

                  {/* Dates row */}
                  <div className="flex flex-wrap gap-3 text-[10px] text-app-dim font-bold border-t border-app-border/30 pt-2">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>{t('الديدلاين')}: {task.deadline ? new Date(task.deadline).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : t('غير محدد')}</span>
                    </div>
                    {task.receiveDate && (
                      <div className="flex items-center gap-1">
                        <span>📅 {t('تم الإرسال')}: {new Date(task.receiveDate).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG', { month: 'short', day: 'numeric' })}</span>
                      </div>
                    )}
                    {delivery && (
                      <span className={`px-2 py-0.5 rounded border font-black ${
                        delivery.isLate
                          ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                          : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                      }`}>
                        {delivery.label}
                      </span>
                    )}
                  </div>

                  {/* Action buttons for AM */}
                  {isManager && (
                     <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 pt-2 border-t border-app-border/30">
                       {canEditTaskDistribution && <label className="flex w-full sm:w-auto items-center gap-1.5 rounded-xl border border-app-border bg-app-surface px-2 text-[9px] font-black text-app-dim">
                        Qty
                        <input
                          type="number"
                          min="0"
                          value={task.quantity ?? 0}
                          onChange={(event) => handleUpdateTaskMetadata(task.id, { quantity: Math.max(0, Number(event.target.value) || 0) })}
                          className="h-8 w-14 bg-transparent text-center text-[10px] font-bold text-app-text outline-none"
                        />
                      </label>}
                       <label className="flex w-full sm:w-auto min-w-0 items-center gap-1.5 rounded-xl border border-app-border bg-app-surface px-2 text-[9px] font-black text-app-dim">
                        {language === 'en' ? 'Deadline' : 'الديدلاين'}
                        <input
                          type="datetime-local"
                          value={task.deadline ? task.deadline.substring(0, 16) : ''}
                          onChange={(event) => handleUpdateTaskMetadata(task.id, { deadline: event.target.value })}
                           className="h-8 w-full min-w-0 max-w-full bg-transparent text-[9px] font-bold text-app-text outline-none"
                        />
                      </label>
                      {canEditTaskDates && (
                        <button
                          onClick={() => openPostponeModal(task.id, task.deadline)}
                          className="h-8 px-4 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-amber-500 font-black text-[10px] transition-all flex items-center gap-1 cursor-pointer"
                        >
                          ⏰ {t('تأجيل الموعد')}
                        </button>
                      )}

                      {!task.amApproved && (task.status === 'completed' || task.status === 'Completed' || stats.percentage === 100) && (
                        <>
                          <button
                            onClick={() => handleAcceptTask(task.id)}
                            className="h-8 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] transition-all flex items-center gap-1 cursor-pointer"
                          >
                            🟢 {language === 'en' ? 'Approve' : 'Approve - اعتماد'}
                          </button>
                          <button
                            onClick={() => handleRequestEdit(task.id)}
                            className="h-8 px-4 rounded-xl bg-amber-500/15 border border-amber-500/25 hover:bg-amber-500/25 text-amber-500 font-black text-[10px] transition-all flex items-center gap-1 cursor-pointer"
                          >
                            ⚠️ {language === 'en' ? 'Edit' : 'Edit - تاسك جديدة'}
                          </button>
                        </>
                      )}
                      {task.amApproved && (
                        <button onClick={() => handleUndoApproveTask(task.id)} className="h-8 px-4 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-500 font-black text-[10px] hover:bg-rose-500/20">{language === 'en' ? 'Undo Approve' : 'إلغاء الاعتماد'}</button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {teamTasks.length === 0 && (
              <div className="text-center py-16 text-app-muted">
                <Briefcase className="h-10 w-10 mx-auto text-app-dim opacity-30 mb-2" />
                <p className="text-xs font-bold">{t('لم يتم إسناد مهام لهذا العميل للفرق بعد.')}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL: Postpone Deadline Modal for AM */}
      <AnimatePresence>
        {isPostponeModalOpen && postponeTaskId && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsPostponeModalOpen(false); setPostponeTaskId(null); }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-app-card border border-app-border rounded-[2.5rem] p-8 shadow-2xl space-y-6 font-sans"
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <div>
                <h3 className="font-extrabold text-lg text-app-text flex items-center gap-2">
                  <span className="p-2 bg-amber-500/10 rounded-xl text-amber-500">⏰</span>
                  {t('تأجيل موعد تسليم المهمة (AM)')}
                </h3>
                <p className="text-xs text-app-muted mt-2 leading-relaxed">
                  {t('تحديد ديدلاين جديد للمهمة. سيقوم النظام بحساب الساعات الإضافية المؤجلة وتوثيق من قام بالإجراء.')}
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-app-dim block">{t('الموعد النهائي الجديد')}:</label>
                <input
                  type="datetime-local"
                  value={postponeDeadline}
                  onChange={(e) => setPostponeDeadline(e.target.value)}
                  className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-amber-500/50 transition-all cursor-pointer"
                />
              </div>

              <div className="flex gap-3 pt-4 border-t border-app-border/30">
                <button
                  type="button"
                  onClick={() => { setIsPostponeModalOpen(false); setPostponeTaskId(null); }}
                  className="flex-1 h-11 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all cursor-pointer text-xs"
                >
                  {t('إلغاء')}
                </button>
                <button
                  type="button"
                  onClick={confirmPostpone}
                  className="flex-1 h-11 rounded-xl bg-amber-500 text-black font-black hover:bg-amber-600 transition-all shadow-md cursor-pointer text-xs"
                >
                  {t('تأكيد التأجيل')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom dialog overlays */}
      <CustomAlert
        open={!!alertConfig?.open}
        message={alertConfig?.message || ""}
        title={alertConfig?.title}
        onClose={() => setAlertConfig(null)}
      />
      <CustomPrompt
        open={!!promptConfig?.open}
        message={promptConfig?.message || ""}
        placeholder={t("اكتب التفاصيل هنا...")}
        onConfirm={handleConfirmPrompt}
        onCancel={() => setPromptConfig(null)}
      />
      {revisionSourceTask && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md" dir={language === 'en' ? 'ltr' : 'rtl'}>
          <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[2rem] custom-scrollbar">
            <button type="button" onClick={() => setRevisionSourceTask(null)} className="absolute end-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-app-border bg-app-card text-app-text"><XCircle className="h-4 w-4" /></button>
            <TeamWorkRequests currentUser={currentUser} overrideClientId={revisionSourceTask.clientId} overrideCompanyId={revisionSourceTask.companyId} hideSelectors mode="form" editSourceTask={revisionSourceTask} onCreated={() => setRevisionSourceTask(null)} />
          </div>
        </div>
      )}
    </div>
  );
}
