import React, { useState, useEffect } from "react";
import { useAlert } from '../context/AlertContext';
import { motion, AnimatePresence } from "motion/react";
import {
  CheckCircle2,
  Clock,
  Search,
  Users,
  Palette,
  Video,
  FileText,
  BarChart,
  PieChart,
  ShieldCheck,
  Bookmark,
  ChevronDown,
  Check,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
  ExternalLink,
  Plus,
  Trash2,
  X
} from "lucide-react";
import { COMPANIES, TEAMS, CLIENTS, UserRole } from "@/src/constants";
import { apiService, MemberData, TaskData, getCachedLocalStorage, TEAM_TASK_CHECKLIST_TEMPLATES } from "@/src/services/api";
import { useLanguage } from "../context/LanguageContext";
import TeamWorkRequests from "./TeamWorkRequests";

const TEAM_ICONS: Record<string, any> = {
  Palette,
  Video,
  FileText,
  BarChart,
  PieChart,
  Users,
  ShieldCheck,
};

interface MyTasksProps {
  currentUser: MemberData | null;
}

// Checklist Sub-item interface
interface ChecklistSubItem {
  id: string;
  name: string;
  duration: string;
  completed: boolean;
  completedBy?: { name: string; avatar: string };
  completedAt?: string;
}

// Checklist Main Item interface
interface ChecklistItem {
  id: string;
  name: string;
  duration: string;
  isOptional?: boolean;
  included?: boolean; // relevant if isOptional is true
  completed: boolean;
  completedBy?: { name: string; avatar: string };
  completedAt?: string;
  subItems?: ChecklistSubItem[];
}

// Helper to get beautiful, dynamic avatar URLs
const getAvatarUrl = (avatar: string) => {
  if (!avatar) return "https://api.dicebear.com/7.x/avataaars/svg?seed=user";
  if (avatar.includes(':')) {
    const [style, seed] = avatar.split(':');
    return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`;
  }
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${avatar}`;
};

// Helper to calculate required checklist steps statistics
const getChecklistStats = (checklist?: ChecklistItem[]) => {
  if (!checklist) return { total: 0, completed: 0, percentage: 0 };
  let total = 0;
  let completed = 0;
  checklist.forEach(step => {
    if (step.isOptional && !step.included) return; // Skip if optional and excluded
    if (step.subItems && step.subItems.length > 0) {
      step.subItems.forEach(sub => {
        total++;
        if (sub.completed) completed++;
      });
    } else {
      total++;
      if (step.completed) completed++;
    }
  });
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percentage };
};

// Helper to extract and render clickable URLs in texts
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
          onClick={(e) => e.stopPropagation()} // Prevent event bubbling
        >
          {part} <ExternalLink className="h-3 w-3 shrink-0 inline" />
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
  const cleaned = String(value || '')
    .replace(/\s*\([^)]*[\u0600-\u06FF][^)]*\)/g, '')
    .trim();
  if (!/[\u0600-\u06FF]/.test(cleaned)) return cleaned || fallback;
  return cleaned.match(/[A-Za-z0-9][A-Za-z0-9\s/&+.,:'-]*/)?.[0]?.trim() || fallback;
};

export default function MyTasks({ currentUser }: MyTasksProps) {
  const { language } = useLanguage();
  const { showAlert, showConfirm } = useAlert();
  // Primary Tabs: Companies (adzonaa, brinkaa, logfilm)
  const [activeCompanyTab, setActiveCompanyTab] = useState("adzonaa");
  
  // Secondary Filters
  const [activeStatusTab, setActiveStatusTab] = useState("ongoing"); // all, ongoing, done
  const [selectedClientId, setSelectedClientId] = useState("all");

  const [searchQuery, setSearchQuery] = useState("");

  const [tasksList, setTasksList] = useState<any[]>(() => getCachedLocalStorage("adzona_team_tasks", []));
  const [shootingDays, setShootingDays] = useState<any[]>(() => getCachedLocalStorage("adzona_shooting_days", []));
  const [allMembers, setAllMembers] = useState<MemberData[]>(() => apiService.getMembersSync());

  // Task creation states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newTaskClientId, setNewTaskClientId] = useState("");
  const [newTaskTeamId, setNewTaskTeamId] = useState("studio");
  const [newTaskPriority, setNewTaskPriority] = useState("P2");
  const [newTaskDeadline, setNewTaskDeadline] = useState("");
  
  const [selectedTaskIds, setSelectedTaskIds] = useState<Record<string, boolean>>({});
  const [taskQuantities, setTaskQuantities] = useState<Record<string, number>>({});
  const [taskNotes, setTaskNotes] = useState<Record<string, string>>({});
  const [customTaskChecked, setCustomTaskChecked] = useState(false);
  const [customTaskTitle, setCustomTaskTitle] = useState("");
  const [customTaskDetails, setCustomTaskDetails] = useState("");
  const [customTaskQuantity, setCustomTaskQuantity] = useState(1);
  const [customTaskNote, setCustomTaskNote] = useState("");

  // Checklist Modal State
  const [isChecklistModalOpen, setIsChecklistModalOpen] = useState(false);
  const [checklistTaskId, setChecklistTaskId] = useState<string | null>(null);
  const [expandedStepId, setExpandedStepId] = useState<string | null>("step1");
  const [revisionSourceTask, setRevisionSourceTask] = useState<any | null>(null);



  const lastTasksStrRef = React.useRef<string | null>(localStorage.getItem("adzona_team_tasks"));
  const lastShootingStrRef = React.useRef<string | null>(localStorage.getItem("adzona_shooting_days"));

  // Load and sync tasks from localStorage
  useEffect(() => {
    const syncTasks = () => {
      const cached = localStorage.getItem("adzona_team_tasks");
      if (cached !== lastTasksStrRef.current) {
        setTasksList(getCachedLocalStorage("adzona_team_tasks", []));
        lastTasksStrRef.current = cached;
      }
      
      const cachedShooting = localStorage.getItem("adzona_shooting_days");
      if (cachedShooting !== lastShootingStrRef.current) {
        setShootingDays(getCachedLocalStorage("adzona_shooting_days", []));
        lastShootingStrRef.current = cachedShooting;
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'adzona_team_tasks' || event.key === 'adzona_shooting_days') syncTasks();
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) syncTasks();
    };
    const interval = setInterval(() => {
      if (!document.hidden) syncTasks();
    }, 10000);
    window.addEventListener('adzona_team_tasks_updated', syncTasks);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('adzona_team_tasks_updated', syncTasks);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const isCEOOrAdmin = currentUser?.role === UserRole.CEO;
  const isAMOrCEOOrAdmin = currentUser?.role === UserRole.ACCOUNT_MANAGER || currentUser?.role === UserRole.CEO;
  const isReviewOnlyRole =
    currentUser?.role === UserRole.ACCOUNT_MANAGER ||
    currentUser?.role === UserRole.CEO ||
    currentUser?.teamId === 'account-manager' ||
    currentUser?.teamId === 'gm';
  const canEditTaskDates = isAMOrCEOOrAdmin;
  const canEditTaskDistribution = currentUser?.role === UserRole.CEO;

  // Filter tasks based on company, status, client, role, and assignees
  const filteredTasks = tasksList.filter((task) => {
    // 1. Filter by Company Tab
    if (task.companyId !== activeCompanyTab) return false;

    // 2. Filter by Search Query
    const matchesSearch = displayTaskText(task.title, language, 'Task').toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    // 3. Filter by Status (ongoing, completed, all)
    if (activeStatusTab === "ongoing" && task.status === "completed") return false;
    if (activeStatusTab === "done" && task.status !== "completed") return false;

    // 4. Filter by Client
    if (selectedClientId !== "all" && task.clientId !== selectedClientId) return false;

    // 5. Filter by Member (only show tasks assigned to the current user, or allow AM/CEO/Admin to see all)
    if (!isAMOrCEOOrAdmin) {
      const isAssigned = task.assigneeIds && task.assigneeIds.includes(currentUser?.id);
      if (!isAssigned) return false;
    }

    return true;
  });

  // Filter shooting days based on company and assignee filters
  const filteredShootingDays = shootingDays.filter((sd) => {
    // Look up client to check company
    const client = CLIENTS.find((c) => c.id === sd.clientId);
    if (!client || client.companyId !== activeCompanyTab) return false;

    // Filter by client
    if (selectedClientId !== "all" && sd.clientId !== selectedClientId) return false;

    // Check assignees
    if (!currentUser) return false;
    if (isCEOOrAdmin) {
      return true;
    }
    return sd.assigneeIds && sd.assigneeIds.includes(currentUser.id);
  });

  // Get active company clients for dropdown list
  const activeCompanyClients = CLIENTS.filter((c) => c.companyId === activeCompanyTab);

  // Resolve styling tokens based on active company tab
  const getThemeColors = (companyId: string) => {
    switch (companyId) {
      case "adzonaa":
        return {
          primary: "amber-500",
          text: "text-amber-500",
          bg: "bg-amber-500",
          border: "border-amber-500",
          hoverBg: "hover:bg-amber-600",
          bgLight: "bg-amber-500/10",
          borderLight: "border-amber-500/20",
          focusRing: "focus-within:ring-amber-500/10",
          gradient: "from-amber-500 to-amber-400",
          textOnPrimary: "text-black",
          accentShadow: "shadow-amber-500/10",
        };
      case "brinkaa":
        return {
          primary: "blue-500",
          text: "text-blue-500",
          bg: "bg-blue-500",
          border: "border-blue-500",
          hoverBg: "hover:bg-blue-600",
          bgLight: "bg-blue-500/10",
          borderLight: "border-blue-500/20",
          focusRing: "focus-within:ring-blue-500/10",
          gradient: "from-blue-500 to-blue-400",
          textOnPrimary: "text-white",
          accentShadow: "shadow-blue-500/10",
        };
      case "logfilm":
        return {
          primary: "gray-500",
          text: "text-gray-500",
          bg: "bg-gray-500",
          border: "border-gray-500",
          hoverBg: "hover:bg-gray-600",
          bgLight: "bg-gray-500/10",
          borderLight: "border-gray-500/20",
          focusRing: "focus-within:ring-gray-500/10",
          gradient: "from-gray-500 to-gray-400",
          textOnPrimary: "text-white",
          accentShadow: "shadow-gray-500/10",
        };
      default:
        return {
          primary: "blue-600",
          text: "text-blue-600",
          bg: "bg-blue-600",
          border: "border-blue-600",
          hoverBg: "hover:bg-blue-700",
          bgLight: "bg-blue-600/10",
          borderLight: "border-blue-600/20",
          focusRing: "focus-within:ring-blue-600/10",
          gradient: "from-blue-600 to-indigo-600",
          textOnPrimary: "text-white",
          accentShadow: "shadow-blue-600/10",
        };
    }
  };

  const theme = getThemeColors(activeCompanyTab);

  // Toggle checklist sub-item completion from My Tasks view
  const persistTaskChanges = async (
    taskId: string,
    changes: Partial<TaskData> & { clearReview?: boolean; clearCompletedAt?: boolean },
  ) => {
    try {
      const updated = await apiService.updateTask(taskId, changes);
      setTasksList(prev => prev.map(task => task.id === updated.id ? updated : task));
      return updated;
    } catch (error) {
      console.error('Failed to update task', error);
      showAlert(language === 'en' ? 'Could not update the task. Please try again.' : 'تعذر تحديث المهمة. يرجى المحاولة مرة أخرى.');
      return null;
    }
  };

  const handleToggleSubItem = async (stepId: string, subId: string) => {
    if (!checklistTaskId || !currentUser || isReviewOnlyRole) return;
    const task = tasksList.find(item => item.id === checklistTaskId);
    if (!task) return;
    const checklist = (task.checklist || []).map((step: any) => step.id === stepId
      ? { ...step, subItems: (step.subItems || []).map((sub: any) => sub.id === subId ? { ...sub, completed: !sub.completed } : sub) }
      : step);
    const stats = getChecklistStats(checklist);
    await persistTaskChanges(task.id, {
      checklist,
      status: stats.percentage === 100 && stats.total > 0 ? 'completed' : 'in-progress',
      completedAt: stats.percentage === 100 ? new Date().toISOString() : undefined,
      clearCompletedAt: stats.percentage !== 100,
    });
  };

  // Toggle main checklist item
  const handleToggleMainItem = async (stepId: string) => {
    if (!checklistTaskId || !currentUser || isReviewOnlyRole) return;
    const task = tasksList.find(item => item.id === checklistTaskId);
    if (!task) return;
    const checklist = (task.checklist || []).map((step: any) => step.id === stepId ? { ...step, completed: !step.completed } : step);
    const stats = getChecklistStats(checklist);
    await persistTaskChanges(task.id, {
      checklist,
      status: stats.percentage === 100 && stats.total > 0 ? 'completed' : 'in-progress',
      completedAt: stats.percentage === 100 ? new Date().toISOString() : undefined,
      clearCompletedAt: stats.percentage !== 100,
    });
  };

  const openChecklistModal = (taskId: string) => {
    setChecklistTaskId(taskId);
    setIsChecklistModalOpen(true);
  };



  const handleMarkCustomTaskCompleted = async (taskId: string) => {
    if (isReviewOnlyRole) return;
    try {
      await apiService.updateTaskStatus(taskId, "completed");
      setTasksList(prev => prev.map(task => task.id === taskId ? { ...task, status: "completed" } : task));
    } catch (error) {
      console.error('Failed to complete task', error);
      showAlert(language === 'en' ? 'Could not complete the task. Please try again.' : 'تعذر إنجاز المهمة. يرجى المحاولة مرة أخرى.');
    }
  };

  const handleApproveTask = async (taskId: string) => {
    if (!isReviewOnlyRole) return;
    const updated = await persistTaskChanges(taskId, {
      amApproved: true, needsEdit: false, amReceiveStatus: 'Approved', reviewAction: 'Approved', reviewedAt: new Date().toISOString(),
    });
    if (updated) showAlert(language === 'en' ? 'Task approved successfully.' : 'تم اعتماد المهمة بنجاح.');
  };

  const handleUndoApproveTask = async (taskId: string) => {
    if (!isReviewOnlyRole) return;
    const updated = await persistTaskChanges(taskId, {
      amApproved: false, amReceiveStatus: 'Pending', clearReview: true,
    });
    if (updated) showAlert(language === 'en' ? 'Approval was undone.' : 'تم إلغاء الاعتماد.');
  };

  const handleUpdateTaskMetadata = async (taskId: string, changes: { quantity?: number; deadline?: string }) => {
    if (changes.deadline !== undefined && !canEditTaskDates) return;
    if (changes.quantity !== undefined && !canEditTaskDistribution) return;
    await persistTaskChanges(taskId, changes);
  };

  const handleRequestRevision = (taskId: string) => {
    if (!isReviewOnlyRole) return;
    const sourceTask = tasksList.find(task => task.id === taskId);
    if (!sourceTask) return;
    setRevisionSourceTask(sourceTask);
  };

  const handleCreateRevision = async (data: any) => {
    const sourceTask = revisionSourceTask;
    if (!sourceTask) return;
    const revisionDetails = data.details || (language === 'en' ? 'Please revise the work according to the review notes.' : 'يرجى تعديل العمل حسب ملاحظات المراجعة.');
    const checklist = revisionDetails.split(/\r?\n/).filter(Boolean).map((name, index) => ({
      id: `revision_${Date.now()}_${index}`,
      name,
      completed: false
    }));
    try {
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
      requestNumber: `REQ-${Date.now().toString().slice(-8)}`,
      accountManagerId: currentUser?.id,
      amReceiveStatus: 'Needs Review'
      } as any);
      await persistTaskChanges(sourceTask.id, {
        needsEdit: true,
        editDetails: revisionDetails,
        amApproved: false,
        amReceiveStatus: 'Edit',
        reviewAction: 'Edit',
        reviewedAt: new Date().toISOString(),
      });
      const updatedTasks = apiService.getTasksSync();
      setTasksList(updatedTasks.some(task => task.id === revisionTask.id) ? updatedTasks : [revisionTask, ...updatedTasks]);
      setRevisionSourceTask(null);
      showAlert(language === 'en' ? 'A new revision task was created.' : 'تم إنشاء مهمة التعديل.');
    } catch (error) {
      console.error('Failed to create revision task', error);
      showAlert(language === 'en' ? 'Could not create the revision task. Please try again.' : 'تعذر إنشاء مهمة التعديل. يرجى المحاولة مرة أخرى.');
    }
  };

  // Helper: Get step name currently in progress
  const getCurrentStepName = (task: any) => {
    if (!task.checklist || task.checklist.length === 0) {
      return task.status === "completed" 
        ? (language === "en" ? "Fully Completed" : "مكتمل بالكامل")
        : (language === "en" ? "Ongoing" : "قيد التنفيذ");
    }
    const currentStep = task.checklist.find((step: any) => {
      if (step.isOptional && !step.included) return false;
      return !step.completed;
    });
    return currentStep 
      ? currentStep.name 
      : (language === "en" ? "Fully Completed" : "مكتمل بالكامل");
  };

  // Helper: Format date nicely
  const handleDeleteTask = (taskId: string) => {
    if (!isCEOOrAdmin) return;
    showConfirm(language === 'en' ? "Are you sure you want to delete this task?" : "هل أنت متأكد من حذف هذه المهمة؟", async () => {
      try {
        await apiService.deleteTask(taskId);
        setTasksList(prev => prev.filter(task => task.id !== taskId));
        showAlert(language === 'en' ? 'Task deleted successfully.' : 'تم حذف المهمة بنجاح.');
      } catch (error) {
        console.error('Failed to delete task', error);
        showAlert(language === 'en' ? 'Could not delete the task.' : 'تعذر حذف المهمة.');
      }
    });
  };

  const pushNotifications = (recipientIds: number[], title: string, body: string, meta: Record<string, any> = {}) => {
    const uniqueRecipients = Array.from(new Set(recipientIds))
      .filter((id) => Number.isFinite(id) && String(id) !== String(currentUser?.id));
    if (uniqueRecipients.length === 0) return;

    const createdAt = new Date().toISOString();
    const currentNotifications = getCachedLocalStorage("adzona_notifications", []);
    const newNotifications = uniqueRecipients.map((recipientId) => ({
      id: `notif_${Date.now()}_${recipientId}_${Math.random().toString(36).slice(2, 7)}`,
      recipientId,
      title,
      body,
      meta,
      createdAt,
      isRead: false
    }));
    localStorage.setItem("adzona_notifications", JSON.stringify([...newNotifications, ...currentNotifications].slice(0, 100)));
    window.dispatchEvent(new Event("adzona_notifications_update"));
  };

  const notifyTeamLeadersForTask = (task: any) => {
    const leaderIds = allMembers
      .filter((member) => member.teamId === task.teamId && member.role === UserRole.TEAM_LEADER)
      .map((member) => member.id);
    pushNotifications(
      leaderIds,
      "New team task",
      `${currentUser?.name || "Account Manager"} created a task for ${task.team || task.teamId}: ${task.title}`,
      { type: "task", taskId: task.id, teamId: task.teamId }
    );
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskClientId) {
      showAlert(language === 'en' ? "Please choose client first." : "يرجى اختيار العميل أولاً.");
      return;
    }

    const availableTemplates = TEAM_TASK_CHECKLIST_TEMPLATES[newTaskTeamId] || [];
    const selectedTemplateTasks = availableTemplates.filter(t => selectedTaskIds[t.id]);
    const hasCustom = customTaskChecked && customTaskTitle.trim();

    if (selectedTemplateTasks.length === 0 && !hasCustom) {
      showAlert(language === 'en' ? "Please select at least one task or write a custom task." : "يرجى اختيار مهمة واحدة على الأقل أو كتابة مهمة مخصصة.");
      return;
    }

    const client = CLIENTS.find(c => c.id === newTaskClientId);
    const companyId = client ? client.companyId : activeCompanyTab;

    const teamLabel = newTaskTeamId === 'studio' ? 'Studio' :
                      newTaskTeamId === 'videos' ? 'Videos' :
                      newTaskTeamId === 'content' ? 'Content' : 'Media Buyers';

    const getInitialDeadline = () => {
      const d = new Date();
      d.setDate(d.getDate() + 5);
      d.setHours(18, 0, 0, 0);
      return d.toISOString().slice(0, 16);
    };

    const deadlineVal = newTaskDeadline || getInitialDeadline();
    const newlyCreatedTasks: any[] = [];
    const now = new Date().toISOString();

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
        clientId: newTaskClientId,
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
        clientId: newTaskClientId,
        originalDeadline: deadlineVal,
        postponedHours: 0,
        taskType: 'custom',
        quantity: qty,
        checklist: checklist,
        progressNote: customTaskNote || customTaskDetails.trim() || undefined
      } as any);

      newlyCreatedTasks.push(newTask);
    }

    // Save Analysis Records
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
        teamId: newTaskTeamId,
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
          ? "Task created from Account Manager dashboard" 
          : "تم إنشاء المهمة من لوحة تحكم مدير الحسابات",
        timestamp: now,
        quantity: createdTask.quantity ?? 1,
        assigneeProgress: []
      };
      records.push(newRecord);
    }
    localStorage.setItem(analysisKey, JSON.stringify(records));

    newlyCreatedTasks.forEach((createdTask) => notifyTeamLeadersForTask(createdTask));

    // Update state & close modal
    const updatedTasksList = apiService.getTasksSync();
    setTasksList(updatedTasksList);
    
    // Reset Form
    setSelectedTaskIds({});
    setTaskQuantities({});
    setTaskNotes({});
    setCustomTaskChecked(false);
    setCustomTaskTitle("");
    setCustomTaskDetails("");
    setCustomTaskQuantity(1);
    setCustomTaskNote("");
    setNewTaskPriority("P2");
    setNewTaskDeadline("");
    setNewTaskClientId("");
    setIsCreateModalOpen(false);

    showAlert(language === 'en' ? "Task created successfully!" : "تم إنشاء مهمة العمل بنجاح!");
  };

  // Group tasks by client for AM/CEO dashboard
  const groupedTasks = React.useMemo(() => {
    if (!isAMOrCEOOrAdmin || selectedClientId !== "all") return null;
    
    // Group tasks
    const groups: Record<string, any[]> = {};
    filteredTasks.forEach(task => {
      groups[task.clientId] = groups[task.clientId] || [];
      groups[task.clientId].push(task);
    });
    return groups;
  }, [filteredTasks, isAMOrCEOOrAdmin, selectedClientId]);

  const renderTaskCard = (task: any) => {
    const client = CLIENTS.find((cl) => cl.id === task.clientId);
    const team = TEAMS.find((t) => t.id === task.teamId);
    
    const hasChecklist = (task.teamId === "studio" || task.teamId === "videos" || task.teamId === "content" || task.teamId === "media-buyers") && task.checklist && task.taskType !== 'custom';
    const stats = hasChecklist ? getChecklistStats(task.checklist) : { total: 0, completed: 0, percentage: 0 };
    
    // Get workers
    const workers = task.assigneeIds && allMembers.length > 0
      ? allMembers.filter(m => task.assigneeIds.includes(m.id))
      : [];

    // Completion details
    const delivery = getDeliveryStatus(task);
    const currentStepName = getCurrentStepName(task);

    return (
      <motion.div
        key={task.id}
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98 }}
        className={`group relative flex flex-col gap-6 rounded-[2rem] border border-app-border bg-app-card p-6 md:p-8 transition-all hover:bg-app-card2 shadow-md hover:shadow-xl hover:border-${theme.primary}/30`}
      >
        {/* Accent glow line based on active company */}
        <div className={`absolute top-0 right-0 h-1.5 w-full bg-${theme.primary} rounded-t-[2rem] opacity-70`} />

        <div className="flex flex-col md:flex-row md:items-center gap-6">
          {/* Company Logo / Label */}
          <div
            className="h-16 w-16 rounded-2xl flex items-center justify-center shrink-0 bg-app-surface overflow-hidden p-2 shadow-sm border border-app-border/40"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 border border-slate-800 p-1 shadow-md overflow-hidden"><img src={COMPANIES.find(c => c.id === task.companyId)?.logo} alt="" className="h-full w-full object-contain scale-125" /></div>
          </div>

          {/* Task Metadata & Title */}
          <div className="flex-1 space-y-2 text-start">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span
                className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg border bg-${theme.primary}/10 text-${theme.primary} border-${theme.primary}/20`}
              >
                @${task.companyId}
              </span>
              {client && (
                <span className="bg-app-surface border border-app-border text-[9px] font-black px-2.5 py-0.5 rounded-lg text-app-dim flex items-center gap-1 font-sans">
                  <Bookmark className="h-3.5 w-3.5 text-app-dim" />
                  {client.name}
                </span>
              )}
              <span
                className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg border ${
                  task.priority === "High" || task.priority === "P1"
                    ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                    : task.priority === "Low" || task.priority === "P3"
                      ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                      : "bg-blue-500/10 text-blue-500 border-blue-500/20"
                }`}
              >
                {task.priority === "High" || task.priority === "P1"
                  ? "P1"
                  : task.priority === "Low" || task.priority === "P3"
                    ? "P3"
                    : "P2"}
              </span>
              <span
                className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg border ${
                  task.status === "completed"
                    ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                    : "bg-cyan-500/10 text-cyan-500 border-cyan-500/20"
                }`}
              >
                {task.status === "completed" 
                  ? (language === "en" ? "Completed" : "مكتملة") 
                  : (language === "en" ? "Ongoing" : "قيد التنفيذ")}
              </span>
              {task.quantity && task.quantity > 0 ? (
                <span className="bg-purple-500/10 text-purple-500 border border-purple-500/20 text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg">
                  📦 {language === 'en' ? 'Qty' : 'العدد'}: {task.quantity}
                </span>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-4">
              <h3 className={`text-lg md:text-xl font-bold transition-colors text-app-text group-hover:text-${theme.primary}`}>
                {displayTaskText(task.title, language, language === 'en' ? 'Task' : task.title)}
              </h3>
              
              {/* Deletion is reserved for the system administrator. */}
              {isCEOOrAdmin && !isReviewOnlyRole && (
                <button
                  onClick={() => handleDeleteTask(task.id)}
                  className="text-rose-500 bg-rose-500/5 hover:bg-rose-500 hover:text-white p-2 rounded-xl border border-rose-500/25 transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
                  title={language === 'en' ? 'Delete Task' : 'حذف المهمة'}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {task.progressNote && (
              <p className="text-xs text-app-muted leading-relaxed max-w-2xl">
                {renderTextWithLinks(displayTaskText(task.progressNote, language, language === 'en' ? 'No progress note added.' : task.progressNote))}
              </p>
            )}

            {/* Meta information grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-t border-app-border/40 pt-4 mt-3 text-xs text-app-muted font-bold font-sans">
              <div className="flex items-center gap-2">
                <span className="text-app-dim font-bold">{language === "en" ? "Sent Date:" : "موعد الإرسال:"}</span>
                <span className="text-app-text">{formatArabicDate(task.createdAt || task.startDate)}</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-app-dim font-bold">{language === "en" ? "Deadline Date:" : "موعد الديدلاين:"}</span>
                <span className="text-app-text flex items-center gap-1.5 font-sans">
                  {task.deadline || (language === "en" ? "Not set" : "غير محدد")}
                  {task.postponedHours && task.postponedHours > 0 && (
                    <span className="text-[9px] font-black bg-amber-500/15 text-amber-500 px-2 py-0.5 rounded-lg border border-amber-500/20" title={task.postponedBy ? (language === "en" ? `By: ${task.postponedBy}` : `بواسطة: ${task.postponedBy}`) : undefined}>
                      {language === "en" ? `Postponed (+${task.postponedHours}h) by ${task.postponedBy || ""}` : `مؤجل (+${task.postponedHours}س) ${task.postponedBy ? `بواسطة ${task.postponedBy}` : ""}`}
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-app-dim font-bold">{language === "en" ? "Team:" : "القسم:"}</span>
                <span className="text-app-text">{team?.name || "Studio"}</span>
              </div>

              <div className="flex items-center gap-2 col-span-1 sm:col-span-2 lg:col-span-3 border-t border-app-border/10 pt-2">
                <span className="text-app-dim font-bold">{language === "en" ? "Current Task Step:" : "الخطوة الحالية في المهمة:"}</span>
                <span className={`font-black ${task.status === "completed" ? "text-emerald-500" : `text-${theme.primary}`}`}>
                  {displayTaskText(currentStepName, language, language === 'en' ? 'In progress' : currentStepName)}
                </span>
              </div>
            </div>
          </div>

          {/* Actions Area */}
          <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch md:items-end lg:items-center gap-2.5 shrink-0 self-stretch md:self-center">
            {(canEditTaskDates || canEditTaskDistribution) && (
              <div className="grid w-full grid-cols-1 sm:w-auto sm:grid-cols-2 gap-2 rounded-2xl border border-app-border bg-app-surface/60 p-3">
                {canEditTaskDistribution && (
                <label className="space-y-1 text-[9px] font-black uppercase text-app-dim">
                  <span className="block">Qty</span>
                  <input
                    type="number"
                    min="0"
                    value={task.quantity ?? 0}
                    onChange={(event) => handleUpdateTaskMetadata(task.id, { quantity: Math.max(0, Number(event.target.value) || 0) })}
                    className="h-9 w-20 rounded-xl border border-app-border bg-app-card px-3 text-xs font-bold text-app-text outline-none focus:border-purple-500/40"
                  />
                </label>
                )}
                {canEditTaskDates && (
                <label className="space-y-1 text-[9px] font-black uppercase text-app-dim">
                  <span className="block">{language === 'en' ? 'Deadline' : 'الديدلاين'}</span>
                  <input
                    type="datetime-local"
                    value={task.deadline ? task.deadline.substring(0, 16) : ''}
                    onChange={(event) => handleUpdateTaskMetadata(task.id, { deadline: event.target.value })}
                    className="h-9 w-full min-w-0 rounded-xl border border-app-border bg-app-card px-3 text-[10px] font-bold text-app-text outline-none focus:border-amber-500/40"
                  />
                </label>
                )}
              </div>
            )}

            {delivery && (
              <div className={`px-4 py-2.5 rounded-xl text-[10px] font-black border text-center ${
                delivery.isLate
                  ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                  : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
              }`}>
                {delivery.label}
              </div>
            )}

            {task.priority === "High" && task.status !== "completed" && (
              <span className="text-[9px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/20 px-3 py-2.5 rounded-xl font-sans text-center">
                {language === "en" ? "Urgent - Cannot be postponed" : "ضروري - غير قابل للتأجيل"}
              </span>
            )}

            {task.postponedHours && task.postponedHours > 0 && (
              <span className="text-[9px] font-black bg-amber-500/10 text-amber-500 border border-amber-500/20 px-3 py-2.5 rounded-xl font-sans text-center" title={task.postponedBy ? (language === "en" ? `By: ${task.postponedBy}` : `بواسطة: ${task.postponedBy}`) : undefined}>
                {language === "en" ? `Postponed (+${task.postponedHours}h) by ${task.postponedBy || ""}` : `مؤجل (+${task.postponedHours}س) ${task.postponedBy ? `بواسطة ${task.postponedBy}` : ""}`}
              </span>
            )}

            {hasChecklist && (
              <button
                onClick={() => openChecklistModal(task.id)}
                className={`h-10 px-4 rounded-xl ${theme.bg} hover:${theme.hoverBg} text-white font-black text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 font-sans cursor-pointer`}
              >
                <CheckCircle2 className="h-4.5 w-4.5" />
                {language === "en" ? "Checklist & Audit" : "بند وتدقيق المهام"}
              </button>
            )}

            {!hasChecklist && !isReviewOnlyRole && task.status !== "completed" && (
              <button
                onClick={() => handleMarkCustomTaskCompleted(task.id)}
                className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 font-sans cursor-pointer"
              >
                <CheckCircle2 className="h-4.5 w-4.5" />
                {language === "en" ? "Complete Task" : "إنجاز المهمة"}
              </button>
            )}

            {isReviewOnlyRole && !task.amApproved && (task.status === "completed" || (hasChecklist && stats.percentage === 100)) && (
              <>
                <button
                  onClick={() => handleApproveTask(task.id)}
                  className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  {language === 'en' ? 'Approve' : 'Approve - اعتماد'}
                </button>
                <button
                  onClick={() => handleRequestRevision(task.id)}
                  className="h-10 px-4 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-amber-500 font-black text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {language === 'en' ? 'Edit' : 'Edit - تاسك جديدة'}
                </button>
              </>
            )}
            {isReviewOnlyRole && task.amApproved && (
              <button onClick={() => handleUndoApproveTask(task.id)} className="h-10 px-4 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-500 font-black text-xs hover:bg-rose-500/20">{language === 'en' ? 'Undo Approve' : 'إلغاء الاعتماد'}</button>
            )}
          </div>
        </div>

        {/* Crew individual progress details list (visible to AM, CEO, Admin) */}
        {task.assigneeIds && task.assigneeIds.length > 0 && (
          <div className="w-full border-t border-app-border/40 pt-4 space-y-2">
            <span className="text-[10px] font-black uppercase text-app-dim block mb-1">
              {language === 'en' ? 'Crew Progress & Completion Details:' : 'تفاصيل إنجاز وتاريخ انتهاء المكلفين بالتنفيذ:'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {workers.map((m) => {
                const prog = (task.assigneeProgress || []).find((p: any) => p.memberId === m.id) || { quantity: Math.ceil((task.quantity ?? 0) / Math.max(workers.length, 1)), completedCount: 0, isFinished: false };
                return (
                  <div key={m.id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-app-surface/60 border border-app-border/50 text-xs font-bold text-app-text">
                    <div className="flex items-center gap-2">
                      <img src={getAvatarUrl(m.avatar)} className="h-6 w-6 rounded-full object-cover border border-app-border" alt="" />
                      <div className="text-start">
                        <span className="font-extrabold text-xs block">{m.name}</span>
                        <span className="text-[9px] text-app-muted">{m.role}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[10px] text-app-muted font-bold">Qty: {prog.quantity ?? 0} | {language === 'en' ? 'Done' : 'المنجز'}: {prog.completedCount || 0}</span>
                      <span className={`px-2.5 py-1 rounded-xl text-[9px] font-black ${
                        prog.isFinished 
                          ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' 
                          : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                      }`}>
                        {prog.isFinished ? (language === 'en' ? '✓ Finished' : 'مكتمل ✓') : (language === 'en' ? 'Working' : 'قيد العمل')}
                      </span>
                      {prog.isFinished && prog.finishedAt && (
                        <span className="text-[9px] text-app-dim font-mono">({prog.finishedAt})</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Worker avatars & progress details */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-app-border/40 pt-4 mt-2">
          {/* Checklist progress bar */}
          {hasChecklist ? (
            <div className="flex-1 space-y-2">
              <div className="flex justify-between items-center text-xs font-bold">
                <span className="text-app-text flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  {language === "en" ? "Audit progress rate:" : "نسبة إنجاز خطوات التدقيق:"}
                </span>
                <span className="text-app-muted font-mono">
                  {language === "en" 
                    ? `${stats.completed} of ${stats.total} steps completed (${stats.percentage}%)`
                    : `${stats.completed} من ${stats.total} خطوة مكتملة (${stats.percentage}%)`}
                </span>
              </div>
              <div className="h-2 w-full bg-app-surface rounded-full overflow-hidden border border-app-border/10">
                <div 
                  className="h-full bg-gradient-to-l from-emerald-500 to-teal-400 rounded-full transition-all duration-300"
                  style={{ width: `${stats.percentage}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center gap-2 text-xs font-bold text-app-muted">
              <span>{language === "en" ? "General Task Status:" : "الحالة العامة للمهمة:"}</span>
              <span className={task.status === "completed" ? "text-emerald-500" : "text-cyan-500"}>
                {task.status === "completed" 
                  ? (language === "en" ? "Finished & Completed" : "منتهية ومكتملة") 
                  : (language === "en" ? "Ongoing" : "قيد التنفيذ")}
              </span>
            </div>
          )}

          {/* Worker avatars */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-auto">
            <span className="text-[10px] font-black text-app-dim">{language === "en" ? "Assigned Crew:" : "الأشخاص العاملون:"}</span>
            {workers.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {workers.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full pl-3.5 pr-2 py-1 text-[10px] font-extrabold shadow-sm transition-all"
                  >
                    <div className="h-5 w-5 rounded-full overflow-hidden bg-app-card border border-app-border shrink-0">
                      <img
                        src={getAvatarUrl(m.avatar)}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span>{m.name}</span>
                    <span className="text-[8px] opacity-60 font-medium">({m.role})</span>
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-[10px] text-amber-500 font-bold bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
                {language === "en" ? "⚠️ No crew assigned" : "⚠️ لم يتم إسناد طاقم عمل"}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    );
  };

  const formatArabicDate = (dateStr?: string) => {
    if (!dateStr) return language === "en" ? "Not set" : "غير محدد";
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString(language === "en" ? "en-US" : "ar-EG", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Helper: Calculate if task was completed on time or late
  const getDeliveryStatus = (task: any) => {
    if (task.status !== "completed") return null;
    const deadlineDateStr = task.originalDeadline || task.deadline;
    const completionDateStr = task.completedAt || task.receiveDate || new Date().toISOString();
    
    const deadlineDate = new Date(deadlineDateStr);
    const completionDate = new Date(completionDateStr);
    
    if (isNaN(deadlineDate.getTime()) || isNaN(completionDate.getTime())) {
      return { isLate: false, label: language === "en" ? "Delivered" : "تم التسليم" };
    }
    
    const diffMs = completionDate.getTime() - deadlineDate.getTime();
    if (diffMs > 0) {
      const diffHours = Math.round(diffMs / (1000 * 60 * 60));
      return {
        isLate: true,
        label: language === "en" ? `Delivered late by ${diffHours} hrs` : `تم التسليم متأخراً بـ ${diffHours} ساعة`
      };
    } else {
      return {
        isLate: false,
        label: language === "en" ? "Delivered on time" : "تم التسليم في الموعد المحدد"
      };
    }
  };

  const activeChecklistTask = tasksList.find(t => t.id === checklistTaskId);
  const activeChecklistStats = activeChecklistTask ? getChecklistStats(activeChecklistTask.checklist) : { total: 0, completed: 0, percentage: 0 };
  const activeCompany = activeChecklistTask ? COMPANIES.find(c => c.id === activeChecklistTask.companyId) : null;

  return (
    <div className="space-y-8" dir={language === "en" ? "ltr" : "rtl"}>
      {/* Header */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-app-text italic">
            {language === "en" ? "My Tasks" : "مهامي (لوحة المهام)"}
          </h1>
          <p className="mt-2 text-base text-app-muted">
            {language === "en" ? (
              <>
                Welcome <span className="font-extrabold text-app-text">{currentUser?.name}</span>, browse and track your assigned tasks and update your progress in real-time.
              </>
            ) : (
              <>
                أهلاً بك <span className="font-extrabold text-app-text">{currentUser?.name}</span>، تصفّح وتابع المهام المسندة إليك وسجل تقدمك لحظياً.
              </>
            )}
          </p>
        </div>

        <div className="flex w-full sm:w-auto items-center gap-3">
          <div className={`flex h-12 w-full sm:w-64 items-center gap-3 rounded-2xl border border-app-border bg-app-card px-4 focus-within:ring-2 ${theme.focusRing} transition-all`}>
            <Search className="h-4 w-4 text-app-dim" />
            <input
              type="text"
              placeholder={language === "en" ? "Search in your tasks..." : "ابحث في مهامك..."}
              className={`bg-transparent text-sm font-bold outline-none text-app-text placeholder:text-app-dim w-full ${language === "en" ? "text-left" : "text-start"}`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* 3 Companies Primary Tabs */}
      {isReviewOnlyRole && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-5 py-4 text-sm font-bold text-amber-500">
          {language === 'en'
            ? 'Review mode: progress is read-only. Approval and creating a separate revision task become available when team execution reaches 100%.'
            : 'وضع المراجعة: تقدم التنفيذ للمتابعة فقط. عند وصول الفريق إلى 100% يمكنك اعتماد المهمة أو إنشاء طلب عمل جديد مستقل.'}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 border-b border-app-border pb-6 sm:grid-cols-3">
        {COMPANIES.map((company) => {
          const isSelected = activeCompanyTab === company.id;
          const companyTheme = getThemeColors(company.id);
          
          return (
            <button
              key={company.id}
              onClick={() => {
                setActiveCompanyTab(company.id);
                setSelectedClientId("all"); // reset client filter on tab change
              }}
              className={`py-4 rounded-2xl font-black text-sm uppercase tracking-wider transition-all flex flex-col items-center justify-center gap-2 border ${
                isSelected
                  ? `${companyTheme.bg} ${companyTheme.textOnPrimary} ${companyTheme.border} ${companyTheme.accentShadow} shadow-lg scale-[1.02]`
                  : "bg-app-card text-app-muted border-app-border hover:text-app-text hover:bg-app-card2"
              }`}
            >
              <div className="flex items-center gap-2">
                <img src={company.logo} alt={company.name} className="h-8 w-8 object-contain rounded scale-125" />
                <span>{company.name}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Secondary Filters Bar */}
      <div className="flex flex-wrap items-center gap-4 bg-app-card border border-app-border p-4 rounded-[2rem] shadow-sm">
        {/* Status Pills */}
        <div className="flex items-center gap-2 bg-app-surface border border-app-border/40 p-1.5 rounded-xl">
          <button
            onClick={() => setActiveStatusTab("ongoing")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeStatusTab === "ongoing"
                ? `${theme.bg} ${theme.textOnPrimary} shadow-sm`
                : "text-app-muted hover:text-app-text"
            }`}
          >
            {language === "en" ? "Ongoing" : "قيد التنفيذ"}
          </button>
          <button
            onClick={() => setActiveStatusTab("done")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeStatusTab === "done"
                ? `${theme.bg} ${theme.textOnPrimary} shadow-sm`
                : "text-app-muted hover:text-app-text"
            }`}
          >
            {language === "en" ? "Completed" : "مكتمل"}
          </button>
          <button
            onClick={() => setActiveStatusTab("all")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeStatusTab === "all"
                ? `${theme.bg} ${theme.textOnPrimary} shadow-sm`
                : "text-app-muted hover:text-app-text"
            }`}
          >
            {language === "en" ? "All" : "الكل"}
          </button>
        </div>

        {/* Client Filter Dropdown */}
        <div className="flex flex-col gap-1 min-w-[150px]">
          <select
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            className="h-10 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none cursor-pointer"
          >
            <option value="all">{language === "en" ? "All Clients" : "كل العملاء"}</option>
            {activeCompanyClients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Create Task Button (visible to AM, CEO, Admin) */}
        {isAMOrCEOOrAdmin && (
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className={`mr-auto h-10 px-5 rounded-xl bg-${theme.primary} hover:bg-${theme.primary}/90 text-${theme.textOnPrimary} text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm`}
          >
            <Plus className="h-4.5 w-4.5" />
            <span>{language === 'en' ? 'Create Task' : 'إنشاء مهمة عمل'}</span>
          </button>
        )}


      </div>

      {/* Shooting Days Section */}
      {filteredShootingDays.length > 0 && (
        <div className="space-y-6">
          <h2 className="text-xl font-black text-app-text flex items-center gap-2">
            <span className="p-2 bg-rose-500/10 rounded-xl text-rose-500 text-sm">🎬</span>
            {language === "en" ? "Upcoming Shooting Days" : "أيام التصوير القادمة (Shooting Days)"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredShootingDays.map((sd) => {
              const client = CLIENTS.find((c) => c.id === sd.clientId);
              const isSingleDay = sd.dates ? sd.dates.length <= 1 : true;
              const assignedCrew = sd.assigneeIds && allMembers.length > 0
                ? allMembers.filter(m => sd.assigneeIds.includes(m.id))
                : [];

              return (
                <motion.div
                  key={sd.id}
                  className="rounded-[2rem] border border-app-border bg-app-card p-6 flex flex-col justify-between gap-4 shadow-lg relative overflow-hidden"
                  whileHover={{ y: -3 }}
                >
                  <div className="absolute top-0 right-0 h-1 w-full bg-gradient-to-l from-rose-500 to-amber-500" />
                  
                  <div className="space-y-1">
                    <span className="inline-block text-[9px] font-black uppercase bg-rose-500/10 text-rose-500 border border-rose-500/20 px-2.5 py-0.5 rounded-lg font-sans">
                      {client ? client.name : (language === "en" ? "Unknown" : "غير معروف")}
                    </span>
                    <h4 className="font-bold text-sm text-app-text mt-1">
                      {sd.title || (language === "en" ? "Shooting Session" : "جلسة تصوير")}
                    </h4>
                  </div>

                  <div className="space-y-2 border-t border-b border-app-border/45 py-3 text-xs text-app-muted font-bold font-sans">
                    <div className="flex items-center gap-2">
                      <span className="text-rose-500">📅</span>
                      <span>
                        {isSingleDay
                          ? (sd.dates && sd.dates[0]) || sd.startDate || (language === "en" ? "Not set" : "غير محدد")
                          : `${sd.dates?.[0] || ""} ${language === "en" ? "to" : "إلى"} ${sd.dates?.[sd.dates.length - 1] || ""}`}
                      </span>
                    </div>
                    {sd.locations && Object.values(sd.locations).some((v: string) => v) ? (
                      <div className="space-y-1">
                        {sd.dates?.map((dateStr: string) => {
                          const loc = sd.locations?.[dateStr];
                          if (!loc) return null;
                          return (
                            <div key={dateStr} className="flex items-center gap-2">
                              <span className="text-amber-500">📍</span>
                              <span className="text-[10px] text-rose-500 font-sans">{dateStr}:</span>
                              <span className="text-app-text truncate" title={loc}>{loc}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : sd.location ? (
                      <div className="flex items-center gap-2">
                        <span className="text-amber-500">📍</span>
                        <span className="text-app-text truncate" title={sd.location}>{sd.location}</span>
                      </div>
                    ) : null}
                    {sd.notes && (
                      <div className="text-[10px] text-app-dim border-t border-app-border/20 pt-2 mt-1 leading-relaxed">
                        {language === "en" ? "Notes:" : "ملاحظات:"} {renderTextWithLinks(sd.notes)}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[9px] font-black text-app-dim">{language === "en" ? "Crew:" : "طاقم العمل:"}</span>
                    {assignedCrew.length > 0 ? (
                      <div className="flex items-center -space-x-1.5 rtl:space-x-reverse">
                        {assignedCrew.map((m) => (
                          <img
                            key={m.id}
                            src={getAvatarUrl(m.avatar)}
                            className="h-6 w-6 rounded-full border border-app-card bg-app-surface object-cover shadow-sm"
                            alt={m.name}
                            title={m.name}
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="text-[9px] font-bold text-amber-500 italic">
                        {language === "en" ? "No crew assigned" : "لم يتم تحديد طاقم"}
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Task list container */}
      <div className="space-y-12">
        <AnimatePresence mode="popLayout">
          {groupedTasks ? (
            Object.entries(groupedTasks).map(([clientId, clientTasks]) => {
              const client = CLIENTS.find(c => c.id === clientId);
              const tasksArray = clientTasks as any[];
              const totalTasks = tasksArray.length;
              const completedTasks = tasksArray.filter((t: any) => t.status === 'completed' || t.status === 'Completed').length;
              const clientPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
              
              return (
                <div key={clientId} className="space-y-6">
                  {/* Client Header bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-[2rem] bg-app-card border border-app-border shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-app-surface border border-app-border flex items-center justify-center">
                        <Bookmark className={`h-5 w-5 text-${theme.primary}`} />
                      </div>
                      <div className={language === 'en' ? 'text-left' : 'text-start'}>
                        <h3 className="font-extrabold text-sm text-app-text">{client ? client.name : clientId}</h3>
                        <span className="text-[10px] text-app-muted font-bold font-mono">
                          {language === 'en'
                            ? `${completedTasks} of ${totalTasks} tasks completed (${clientPercentage}%)`
                            : `${completedTasks} من ${totalTasks} مهمة مكتملة (${clientPercentage}%)`}
                        </span>
                      </div>
                    </div>
                    
                    <div className="w-full sm:w-48 bg-app-surface h-2 rounded-full overflow-hidden border border-app-border/40 shrink-0">
                      <div 
                        className={`h-full bg-${theme.primary} rounded-full transition-all`} 
                        style={{ width: `${clientPercentage}%` }}
                      />
                    </div>
                  </div>
                  
                  {/* Client tasks list */}
                  <div className="grid grid-cols-1 gap-6 pl-4 border-r border-app-border/20 mr-4">
                    {tasksArray.map((task) => renderTaskCard(task))}
                  </div>
                </div>
              );
            })
          ) : (
            filteredTasks.map((task) => renderTaskCard(task))
          )}
        </AnimatePresence>

        {filteredTasks.length === 0 && (
          <div className="py-32 text-center rounded-[2rem] border-2 border-dashed border-app-border opacity-50 bg-app-card/30">
            <CheckCircle2 className="h-14 w-14 mx-auto mb-4 text-app-dim" />
            <p className="text-lg font-black text-app-muted uppercase tracking-[3px]">
              {language === "en" ? "No tasks match the search or filter query" : "لا توجد مهام مطابقة للبحث أو الفلترة المحددة"}
            </p>
          </div>
        )}
      </div>

      {/* 5. CHECKLIST MODAL */}
      <AnimatePresence>
        {isChecklistModalOpen && checklistTaskId && activeChecklistTask && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsChecklistModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.97, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.97, y: 10 }}
              className="relative w-full max-w-4xl rounded-[2rem] border border-app-border bg-app-card p-6 md:p-8 shadow-2xl text-app-text overflow-y-auto max-h-[90vh] flex flex-col justify-between"
              dir={language === "en" ? "ltr" : "rtl"}
            >
              <div className={language === "en" ? "text-left" : "text-start"}>
                <div className={`absolute top-0 right-0 h-2 w-full bg-${theme.primary} opacity-80`} />
                
                {/* Header metadata */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-app-border/40 pb-6 mb-6">
                  <div>
                    <div className="flex items-center gap-2">
                       {activeChecklistTask.teamId === "studio" ? (
                        <Palette className="h-6 w-6 text-amber-500" />
                      ) : activeChecklistTask.teamId === "videos" ? (
                        <Video className="h-6 w-6 text-blue-500" />
                      ) : activeChecklistTask.teamId === "content" ? (
                        <FileText className="h-6 w-6 text-emerald-500" />
                      ) : (
                        <BarChart className="h-6 w-6 text-indigo-500" />
                      )}
                      <h2 className="text-xl md:text-2xl font-black text-app-text">
                        {activeChecklistTask.teamId === "studio" 
                          ? (language === "en" ? "Studio Checklist" : "خطوات الاستوديو والتصاميم (Studio Checklist)")
                          : activeChecklistTask.teamId === "videos"
                            ? (language === "en" ? "Videos Checklist" : "خطوات إنتاج ومونتاج الفيديو (Videos Checklist)")
                            : activeChecklistTask.teamId === "content"
                              ? (language === "en" ? "Content Checklist" : "خطوات كتابة وتخطيط المحتوى (Content Checklist)")
                              : (language === "en" ? "Media Buyers Checklist" : "خطوات الميديا باير والإعلانات (Media Buyers Checklist)")}
                      </h2>
                    </div>
                    <p className="text-xs text-app-muted mt-1 font-bold">
                      {language === "en" ? (
                        <>
                          Track and complete project tasks: <span className={`text-${theme.primary}`}>{(CLIENTS.find(cl => cl.id === activeChecklistTask.clientId)?.name || "Al Marai")}</span> (Company: {activeCompany?.name})
                        </>
                      ) : (
                        <>
                          متابعة وإنجاز العمل للمشروع: <span className={`text-${theme.primary}`}>{(CLIENTS.find(cl => cl.id === activeChecklistTask.clientId)?.name || "Al Marai")}</span> (شركة: {activeCompany?.name})
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Progress bar info */}
                <div className="bg-app-surface/50 border border-app-border/40 rounded-2xl p-4 mb-6 relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-3">
                    <div>
                      <span className="text-[10px] font-black uppercase text-app-dim tracking-widest block">{language === "en" ? "Progress Indicator:" : "مؤشر الإنجاز:"}</span>
                      <strong className="text-xl font-black text-app-text block mt-1 font-mono">
                        {language === "en"
                          ? `${activeChecklistStats.completed} of ${activeChecklistStats.total} steps completed (${activeChecklistStats.percentage}%)`
                          : `${activeChecklistStats.completed} من ${activeChecklistStats.total} خطوة مكتملة (${activeChecklistStats.percentage}%)`}
                      </strong>
                    </div>

                    {activeChecklistStats.percentage === 100 && (
                      <div className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-xl px-4 py-2 font-black text-xs animate-bounce font-sans shrink-0 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4.5 w-4.5" />
                        {language === "en" ? "🎉 Task completed successfully!" : "🎉 تم إنجاز المهمة بالكامل بنجاح!"}
                      </div>
                    )}
                  </div>
                  
                  <div className="h-2.5 w-full bg-app-surface rounded-full overflow-hidden border border-app-border/20">
                    <div 
                      className="h-full bg-gradient-to-l from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                      style={{ width: `${activeChecklistStats.percentage}%` }}
                    />
                  </div>
                </div>

                {isReviewOnlyRole && (
                  <div className="mb-5 rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs font-bold text-amber-500">
                    {language === 'en'
                      ? 'Review mode: track progress only, then approve the completed task or create a separate revision task.'
                      : 'وضع المراجعة: يمكنك متابعة التقدم فقط، ثم اعتماد المهمة المكتملة أو إنشاء طلب عمل جديد مستقل.'}
                  </div>
                )}

                {/* Step Lists */}
                <div className="space-y-4 max-h-[45vh] overflow-y-auto pr-1 custom-scrollbar">
                  {activeChecklistTask.checklist.map((step: ChecklistItem) => {
                    const isLogoStep = step.id === "step2";
                    const isStepExcluded = isLogoStep && step.included === false;
                    const hasSubItems = step.subItems && step.subItems.length > 0;
                    const isExpanded = expandedStepId === step.id;

                    return (
                      <div 
                        key={step.id}
                        className={`rounded-2xl border transition-all ${
                          isStepExcluded
                            ? "border-app-border bg-app-surface/20 opacity-40 select-none"
                            : step.completed
                              ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                              : "border-app-border bg-app-surface/30 hover:border-app-muted/30"
                        }`}
                      >
                        {/* Step Card Header */}
                        <div 
                          onClick={() => {
                            if (isStepExcluded) return;
                            setExpandedStepId(isExpanded ? null : step.id);
                          }}
                          className={`p-4 flex items-center justify-between gap-4 ${isStepExcluded ? "cursor-not-allowed" : "cursor-pointer"}`}
                        >
                          <div className="flex items-center gap-3">
                            <div 
                              onClick={(e) => {
                                if (isReviewOnlyRole || isStepExcluded || hasSubItems) return;
                                e.stopPropagation();
                                handleToggleMainItem(step.id);
                              }}
                              className={`h-5 w-5 rounded-full flex items-center justify-center border transition-all ${
                                isStepExcluded
                                  ? "border-app-border text-transparent"
                                  : step.completed
                                    ? "bg-emerald-500 border-emerald-500 text-white"
                                    : hasSubItems
                                      ? "border-blue-500/30 bg-blue-500/5 text-transparent"
                                      : `border-app-border bg-app-surface text-transparent ${isReviewOnlyRole ? "" : "hover:border-blue-500 cursor-pointer"}`
                              }`}
                            >
                              <Check className="h-3 w-3" />
                            </div>

                            <div className={language === "en" ? "text-left" : "text-start"}>
                              <h3 className="font-bold text-xs md:text-sm text-app-text flex items-center gap-2">
                                {renderTextWithLinks(displayTaskText(step.name, language, language === 'en' ? 'Checklist step' : step.name))}
                                {isStepExcluded && (
                                  <span className="text-[9px] font-black bg-app-surface border border-app-border text-app-dim px-2 py-0.5 rounded-lg font-sans">
                                    {language === "en" ? "Not Required" : "غير مطلوب"}
                                  </span>
                                )}
                              </h3>
                              <span className="text-[10px] text-app-dim font-bold font-mono">{language === "en" ? "Estimated Duration: " : "المدة المقررة: "}{step.duration}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            {step.completed && step.completedBy && (
                              <div className="hidden sm:flex items-center gap-2 bg-emerald-500/5 border border-emerald-500/20 px-3 py-1 rounded-xl text-[9px] font-black text-emerald-500 shrink-0 font-sans">
                                <img
                                  src={getAvatarUrl(step.completedBy.avatar)}
                                  className="h-4 w-4 rounded-full object-cover border border-emerald-500/20"
                                  alt=""
                                />
                                <span>{language === "en" ? `Completed by ${step.completedBy.name}` : `أنجزها ${step.completedBy.name}`}</span>
                              </div>
                            )}
                            
                            {hasSubItems && (
                              <ChevronDown className={`h-4 w-4 text-app-muted transition-transform duration-200 ${isExpanded ? "rotate-180 text-blue-500" : ""}`} />
                            )}
                          </div>
                        </div>

                        {/* Collapsible Sub-checklists */}
                        {hasSubItems && isExpanded && !isStepExcluded && (
                          <div className="border-t border-app-border/30 bg-app-surface/20 p-4 space-y-3 rounded-b-2xl">
                            <span className="text-[9px] font-black uppercase text-app-dim tracking-wider block mb-2 font-mono">{language === "en" ? "Detailed Steps:" : "الخطوات التفصيلية:"}</span>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {step.subItems?.map((sub) => (
                                <div 
                                  key={sub.id}
                                  onClick={() => {
                                    if (!isReviewOnlyRole) handleToggleSubItem(step.id, sub.id);
                                  }}
                                  className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-4 select-none ${isReviewOnlyRole ? "cursor-default" : "cursor-pointer"} ${
                                    sub.completed
                                      ? "bg-emerald-500/[0.04] border-emerald-500/30"
                                      : `bg-app-card border-app-border ${isReviewOnlyRole ? "" : "hover:bg-app-card2"}`
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={`h-4.5 w-4.5 rounded-full flex items-center justify-center border transition-all ${
                                      sub.completed 
                                        ? "bg-emerald-500 border-emerald-500 text-white" 
                                        : `border-app-border bg-app-surface text-transparent ${isReviewOnlyRole ? "" : "hover:border-emerald-500"}`
                                    }`}>
                                      <Check className="h-2.5 w-2.5" />
                                    </div>
                                    <div className={language === "en" ? "text-left" : "text-start"}>
                                      <p className="font-bold text-xs text-app-text">{renderTextWithLinks(displayTaskText(sub.name, language, language === 'en' ? 'Checklist step' : sub.name))}</p>
                                      <span className="text-[9px] text-app-dim font-bold font-mono">{language === "en" ? "Duration: " : "المدة: "}{sub.duration}</span>
                                    </div>
                                  </div>

                                  {sub.completed && sub.completedBy && (
                                    <div className="flex flex-col items-end text-left shrink-0">
                                      <div className="flex items-center gap-1">
                                        <img
                                          src={getAvatarUrl(sub.completedBy.avatar)}
                                          className="h-4 w-4 rounded-full object-cover border border-emerald-500/20 bg-app-surface"
                                          alt=""
                                        />
                                        <span className="text-[9px] font-black text-app-text">{sub.completedBy.name}</span>
                                      </div>
                                      <span className="text-[8px] text-app-dim mt-0.5 font-mono">{sub.completedAt}</span>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-6 flex gap-3 border-t border-app-border/40 pt-4">
                <button
                  onClick={() => setIsChecklistModalOpen(false)}
                  className="w-full h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {language === "en" ? "Close" : "إغلاق"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {revisionSourceTask && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md" dir={language === 'en' ? 'ltr' : 'rtl'}>
          <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[2rem] custom-scrollbar">
            <button type="button" onClick={() => setRevisionSourceTask(null)} className="absolute end-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-app-border bg-app-card text-app-text"><X className="h-4 w-4" /></button>
            <TeamWorkRequests currentUser={currentUser} overrideClientId={revisionSourceTask.clientId} overrideCompanyId={revisionSourceTask.companyId} hideSelectors mode="form" editSourceTask={revisionSourceTask} onCreated={() => setRevisionSourceTask(null)} />
          </div>
        </div>
      )}


      {/* 6. CREATE TASK MODAL (AM / CEO / Admin Only) */}
      <AnimatePresence>
        {isCreateModalOpen && isAMOrCEOOrAdmin && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`bg-app-card border border-app-border rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-5 text-app-text relative max-h-[90vh] overflow-y-auto custom-scrollbar`}
            >
              <div className={`absolute top-0 right-0 h-1.5 w-full bg-${theme.primary} opacity-80`} />
              
              <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2 flex items-center gap-2">
                <span>➕ {language === 'en' ? 'Create New Task' : 'إنشاء مهمة عمل جديدة'}</span>
              </h4>

              <form onSubmit={handleCreateTask} className="space-y-4">
                {/* Client dropdown */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Target Client' : 'العميل المستهدف'} *</label>
                  <select
                    required
                    value={newTaskClientId}
                    onChange={(e) => setNewTaskClientId(e.target.value)}
                    className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-${theme.primary}/40 transition-all cursor-pointer`}
                  >
                    <option value="">-- {language === 'en' ? 'Select Client' : 'اختر العميل'} --</option>
                    {activeCompanyClients.map(c => (
                      <option key={c.id} value={c.id} className="bg-app-card text-app-text">{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Team & Priority Selection */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Target Team' : 'الفريق المستهدف'}</label>
                    <select
                      value={newTaskTeamId}
                      onChange={(e) => {
                        setNewTaskTeamId(e.target.value);
                        setSelectedTaskIds({});
                        setTaskQuantities({});
                        setTaskNotes({});
                      }}
                      className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-${theme.primary}/40 transition-all cursor-pointer`}
                    >
                      <option value="studio" className="bg-app-card text-app-text">{language === 'en' ? 'Studio (Design)' : 'Studio (التصاميم)'}</option>
                      <option value="videos" className="bg-app-card text-app-text">{language === 'en' ? 'Videos (Reels)' : 'Videos (الفيديو والريلز)'}</option>
                      <option value="content" className="bg-app-card text-app-text">{language === 'en' ? 'Content (Writing)' : 'Content (المحتوى والكتابة)'}</option>
                      <option value="media-buyers" className="bg-app-card text-app-text">{language === 'en' ? 'Media Buyers (Ads)' : 'Media Buyers (الإعلانات)'}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Priority' : 'الأولوية'}</label>
                    <select
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value)}
                      className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-${theme.primary}/40 transition-all cursor-pointer`}
                    >
                      <option value="P1" className="bg-app-card text-app-text">P1</option>
                      <option value="P2" className="bg-app-card text-app-text">P2</option>
                      <option value="P3" className="bg-app-card text-app-text">P3</option>
                    </select>
                  </div>
                </div>

                {/* Deadline */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Deadline' : 'موعد التسليم'}</label>
                  <input
                    type="datetime-local"
                    required
                    value={newTaskDeadline}
                    onChange={(e) => setNewTaskDeadline(e.target.value)}
                    className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-${theme.primary}/40 transition-all cursor-pointer`}
                  />
                </div>

                {/* Task Checklist Selection */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-app-dim px-1">{language === 'en' ? 'Select Tasks' : 'اختر المهام المطلوبة'} *</label>
                  <div className="bg-app-surface/50 border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[180px] overflow-y-auto custom-scrollbar">
                    {(TEAM_TASK_CHECKLIST_TEMPLATES[newTaskTeamId] || []).map((tmpl) => {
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
                              <input
                                type="text"
                                placeholder={language === 'en' ? 'Add note / requirements...' : 'أضف ملاحظة / تفاصيل...'}
                                value={taskNotes[tmpl.id] || ''}
                                onChange={(e) => setTaskNotes(prev => ({ ...prev, [tmpl.id]: e.target.value }))}
                                className="w-full h-8 rounded-lg bg-app-card border border-app-border px-3 text-[10px] font-bold text-app-text outline-none focus:border-emerald-500/30"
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
                            className={`w-full h-8 rounded-lg bg-app-card border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-${theme.primary}/40`}
                          />
                          <textarea
                            rows={2}
                            placeholder={language === 'en' ? 'Steps/details (one per line)...' : 'خطوات/تفاصيل (كل سطر خطوة)...'}
                            value={customTaskDetails}
                            onChange={(e) => setCustomTaskDetails(e.target.value)}
                            className={`w-full rounded-lg bg-app-card border border-app-border px-3 py-1.5 text-xs font-bold text-app-text outline-none resize-none focus:border-${theme.primary}/40`}
                          />
                          <input
                            type="text"
                            placeholder={language === 'en' ? 'Add note / requirements...' : 'أضف ملاحظة / تفاصيل لهذه المهمة...'}
                            value={customTaskNote}
                            onChange={(e) => setCustomTaskNote(e.target.value)}
                            className="w-full h-8 rounded-lg bg-app-card border border-app-border px-3 text-[10px] font-bold text-app-text outline-none focus:border-blue-500/30"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className={`flex-1 h-11 rounded-xl font-bold text-xs shadow-lg transition-all cursor-pointer bg-${theme.primary} hover:bg-${theme.primary}/90 text-${theme.textOnPrimary}`}
                  >
                    {language === 'en' ? 'Create Task' : 'إسناد وتكليف المهمة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateModalOpen(false);
                      setSelectedTaskIds({});
                      setTaskQuantities({});
                      setTaskNotes({});
                      setCustomTaskChecked(false);
                      setCustomTaskTitle("");
                      setCustomTaskDetails("");
                      setCustomTaskQuantity(1);
                      setCustomTaskNote("");
                    }}
                    className="flex-1 h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all cursor-pointer text-xs"
                  >
                    {language === 'en' ? 'Cancel' : 'إلغاء'}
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
