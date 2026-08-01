import React, { useState, useEffect } from "react";
import { useAlert } from '../context/AlertContext';
import { motion, AnimatePresence } from "motion/react";
import { COMPANIES } from "@/src/constants";
import { apiService, ClientData } from "@/src/services/api";
import {
  Plus,
  Search,
  Building2,
  Mail,
  MoreHorizontal,
  ExternalLink,
  ShieldCheck,
  Globe,
  FileText,
  Check,
  Calendar,
  Clock,
  Send,
  BarChart,
  ArrowLeft,
  Settings,
  AlertCircle,
  Briefcase,
  Trash2,
  Archive,
  Unlock,
  Edit3,
  Eye,
  EyeOff,
  Key,
  Copy
} from "lucide-react";
import ClientTimeline from "./ClientTimeline";
import ClientRequests from "./ClientRequests";
import TeamWorkRequests from "./TeamWorkRequests";
import ClientCalendar from "./ClientCalendar";
import ClientReports from "./ClientReports";
import { useLanguage } from "../context/LanguageContext";
import { escapeHtml, linkifyHtml, sanitizeHttpUrl } from "../utils/safeContent";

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

interface ClientsProps {
  currentUser: any;
}

export default function Clients({ currentUser }: ClientsProps) {
  const { language, t } = useLanguage();
  const { showAlert } = useAlert();
  const [selectedCompanyId, setSelectedCompanyId] = useState("adzonaa");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [clientsList, setClientsList] = useState<ClientData[]>(() => apiService.getClientsSync());
  const [newClientName, setNewClientName] = useState("");
  const [newClientPassword, setNewClientPassword] = useState("");
  const [showNewClientPassword, setShowNewClientPassword] = useState(false);
  const [showEditClientPassword, setShowEditClientPassword] = useState(false);
  const [isSubmittingClient, setIsSubmittingClient] = useState(false);
  const isSubmittingClientRef = React.useRef(false);
  const lastClientTasksStrRef = React.useRef<string | null>(null);

  // Archive, Edit and Delete states
  const [clientStatusFilter, setClientStatusFilter] = useState<"active" | "archived" | "all">("active");
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientData | null>(null);
  const [editClientName, setEditClientName] = useState("");
  const [editClientEmail, setEditClientEmail] = useState("");
  const [editClientPassword, setEditClientPassword] = useState("");
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [deletingClient, setDeletingClient] = useState<ClientData | null>(null);
  const [activeActionsMenuClientId, setActiveActionsMenuClientId] = useState<string | null>(null);
  const [visiblePasswordClientIds, setVisiblePasswordClientIds] = useState<Set<string>>(new Set());

  const togglePasswordVisibility = (clientId: string) => {
    setVisiblePasswordClientIds(prev => {
      const next = new Set(prev);
      if (next.has(clientId)) {
        next.delete(clientId);
      } else {
        next.add(clientId);
      }
      return next;
    });
  };

  // Manage Briefs Modal State
  const [isManageBriefsOpen, setIsManageBriefsOpen] = useState(false);
  const [selectedClientForBriefs, setSelectedClientForBriefs] = useState<ClientData | null>(null);
  const [companyBriefs, setCompanyBriefs] = useState<any[]>([]);
  const [assignedBriefsState, setAssignedBriefsState] = useState<string[]>([]);

  // Scoped Client Details Dashboard State
  const [activeDetailClient, setActiveDetailClient] = useState<ClientData | null>(null);
  const [activeDashboardTab, setActiveDashboardTab] = useState<string>("timeline");
  
  // Brief submissions states
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [isForwardOpen, setIsForwardOpen] = useState(false);
  const [forwardingSubmission, setForwardingSubmission] = useState<any | null>(null);
  const [selectedForwardTeam, setSelectedForwardTeam] = useState("studio");

  // Team Work Requests State
  const [selectedForwardTeams, setSelectedForwardTeams] = useState<string[]>([]);

  // Load details when active client is selected
  useEffect(() => {
    if (!activeDetailClient) return;

    // Load completed briefs submissions for this client
    apiService.getBriefSubmissions(activeDetailClient.id).then((subs) => {
      setSubmissions(subs);
    }).catch(error => console.error('Unable to load brief submissions.', error));
  }, [activeDetailClient]);

  // Load briefs templates when client is selected
  useEffect(() => {
    if (!activeDetailClient) return;
    apiService.getBriefs().then((allBriefs) => {
      const filtered = allBriefs.filter((b) => b.companyId === activeDetailClient.companyId);
      setCompanyBriefs(filtered);
      setAssignedBriefsState(activeDetailClient.assignedBriefs || []);
    }).catch(error => console.error('Unable to load briefs.', error));
  }, [activeDetailClient]);

  const handleSaveAssignedBriefs = async (updatedBriefs: string[]) => {
    if (!activeDetailClient) return;
    const updatedClient = {
      ...activeDetailClient,
      assignedBriefs: updatedBriefs,
    };
    const canonicalClient = await apiService.updateClient(updatedClient);
    if (canonicalClient) {
      setClientsList((prev) =>
        prev.map((c) => (c.id === canonicalClient.id ? canonicalClient : c))
      );
      setActiveDetailClient(canonicalClient);
    }
  };

  const handleForwardBrief = async () => {
    if (!forwardingSubmission || !activeDetailClient || selectedForwardTeams.length === 0) return;

    const currentForwarded = forwardingSubmission.forwardedTo || [];
    const newlyAdded = selectedForwardTeams.filter(team => !currentForwarded.includes(team));
    if (newlyAdded.length === 0) {
      showAlert(t("تم توجيه هذا البريف إلى جميع الأقسام المحددة مسبقاً."));
      setIsForwardOpen(false);
      return;
    }

    const updatedSubmission = {
      ...forwardingSubmission,
      forwardedTo: [...currentForwarded, ...newlyAdded]
    };

    const success = await apiService.updateBriefSubmission(updatedSubmission);
    if (success) {
      // Refresh submissions
      const subs = await apiService.getBriefSubmissions(activeDetailClient.id);
      setSubmissions(subs);

      showAlert(t("تم توجيه البريف بنجاح للأقسام المحددة."));
    }

    setIsForwardOpen(false);
    setForwardingSubmission(null);
    setSelectedForwardTeams([]);
  };

  // Fetch fresh clients list from backend on mount/refresh
  useEffect(() => {
    apiService.getClients().then(setClientsList).catch(err => console.error('Failed to load clients', err));
  }, []);

  const handleOpenEditModal = (client: ClientData) => {
    setEditingClient(client);
    setEditClientName(client.name);
    const defaultEmail = (client.email || `${client.id}@adzonaa.com`).replace(/\s+/g, "");
    setEditClientEmail(defaultEmail);
    setEditClientPassword("");
    setShowEditClientPassword(false);
    setIsEditModalOpen(true);
    setActiveActionsMenuClientId(null);
  };

  const handleUpdateClientData = async () => {
    if (!editingClient || !editClientName.trim()) return;
    const cleanEmail = (editClientEmail.trim().replace(/\s+/g, "") || editingClient.email || `${editingClient.id}@adzonaa.com`).replace(/\s+/g, "");
    const newPasswordVal = editClientPassword.trim();
    const updated = {
      ...editingClient,
      name: editClientName.trim(),
      email: cleanEmail,
      ...(newPasswordVal ? { plainPassword: newPasswordVal } : {}),
    };
    try {
       const canonicalClient = await apiService.updateClient(updated);
       if (!canonicalClient) return;
      if (newPasswordVal) {
        await apiService.resetClientPassword(editingClient.id, newPasswordVal);
      }
      const finalClient = {
        ...canonicalClient,
        plainPassword: newPasswordVal || canonicalClient.plainPassword || editingClient.plainPassword,
      };
      setClientsList(prev => prev.map(c => c.id === canonicalClient.id ? finalClient : c));
      setIsEditModalOpen(false);
      setEditingClient(null);
      setEditClientPassword("");
      showAlert(t("تم تعديل بيانات وباسورد العميل بنجاح!"));
    } catch (error) {
      console.error(error);
      showAlert(t("فشل تحديث البيانات في الخادم. يرجى المحاولة لاحقاً."));
    }
  };

  const handleOpenDeleteConfirm = (client: ClientData) => {
    setDeletingClient(client);
    setIsDeleteConfirmOpen(true);
    setActiveActionsMenuClientId(null);
  };

  const handleDeleteClient = async (deleteAllData: boolean) => {
    if (!deletingClient) return;
    const success = await apiService.deleteClient(deletingClient.id, deleteAllData);
    if (success) {
      setClientsList(prev => prev.filter(c => c.id !== deletingClient.id));
      setIsDeleteConfirmOpen(false);
      setDeletingClient(null);
      showAlert(deleteAllData ? t("تم حذف العميل وكل بياناته بنجاح!") : t("تم حذف حساب العميل فقط مع الحفاظ على البيانات!"));
    }
  };

  const handleToggleArchive = async (client: ClientData) => {
    const isArchiving = !client.isArchived;
    const success = isArchiving
      ? await apiService.archiveClient(client.id)
      : await apiService.unarchiveClient(client.id);

    if (success) {
      const updatedClient = { ...client, isArchived: isArchiving };
      setClientsList(prev => prev.map(c => c.id === client.id ? updatedClient : c));
      setActiveActionsMenuClientId(null);
      showAlert(isArchiving ? t("تم أرشفة العميل بنجاح! لن يتمكن من تسجيل الدخول.") : t("تم إلغاء أرشفة العميل بنجاح!"));
    }
  };

  // Role permissions check
  const canManageClients = currentUser?.role === "CEO" || currentUser?.role === "ACCOUNT_MANAGER";

  const companyDomain =
    selectedCompanyId === "adzonaa"
      ? "adzonaa.com"
      : selectedCompanyId === "brinkaa"
        ? "brinkaa.com"
        : "logfilm.com";

  const handleAddClient = async () => {
    if (isSubmittingClient || isSubmittingClientRef.current) return;
    if (!newClientName.trim() || !newClientPassword.trim()) return;

    const autoEmail = `${newClientName.trim().toLowerCase().replace(/\s+/g, "")}@${companyDomain}`;

    // Validate unique name and email
    const nameExists = clientsList.some(
      (c) => c.name.trim().toLowerCase() === newClientName.trim().toLowerCase()
    );
    const emailExists = clientsList.some(
      (c) => c.email?.trim().toLowerCase() === autoEmail.toLowerCase()
    );

    if (nameExists || emailExists) {
      showAlert(t("عذراً، هذا الاسم أو البريد الإلكتروني مسجل بالفعل لعميل آخر."));
      return;
    }

    isSubmittingClientRef.current = true;
    setIsSubmittingClient(true);
    try {
      const added = await apiService.addClient({
        name: newClientName.trim(),
        companyId: selectedCompanyId,
        email: autoEmail,
        password: newClientPassword.trim(),
        assignedBriefs: [],
      });

      setClientsList((prev) => [...prev, added]);
      setNewClientName("");
      setNewClientPassword("");
      setIsAddModalOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      isSubmittingClientRef.current = false;
      setIsSubmittingClient(false);
    }
  };

  const handleOpenManageBriefs = async (client: ClientData) => {
    setSelectedClientForBriefs(client);
    setAssignedBriefsState(client.assignedBriefs || []);

    const allBriefs = await apiService.getBriefs();
    const filtered = allBriefs.filter((b) => b.companyId === client.companyId);
    setCompanyBriefs(filtered);

    setIsManageBriefsOpen(true);
  };

  const handleToggleBrief = (briefId: string) => {
    setAssignedBriefsState((prev) =>
      prev.includes(briefId) ? prev.filter((id) => id !== briefId) : [...prev, briefId]
    );
  };

  const handleSaveBriefs = async () => {
    if (!selectedClientForBriefs) return;

    const updatedClient = {
      ...selectedClientForBriefs,
      assignedBriefs: assignedBriefsState,
    };

    const canonicalClient = await apiService.updateClient(updatedClient);
    if (canonicalClient) {
      setClientsList((prev) =>
        prev.map((c) => (c.id === canonicalClient.id ? canonicalClient : c))
      );
    }
    setIsManageBriefsOpen(false);
    setSelectedClientForBriefs(null);
  };

  const filteredClients = clientsList.filter((client) => {
    const matchesCompany = client.companyId === selectedCompanyId;
    const matchesSearch = client.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    
    let matchesStatus = true;
    if (clientStatusFilter === "active") {
      matchesStatus = !client.isArchived;
    } else if (clientStatusFilter === "archived") {
      matchesStatus = !!client.isArchived;
    }
    
    return matchesCompany && matchesSearch && matchesStatus;
  });

  const currentCompany = COMPANIES.find((c) => c.id === selectedCompanyId);

  const getChecklistStats = (checklist: any[]) => {
    if (!checklist || checklist.length === 0) return { total: 0, completed: 0, percentage: 0 };
    let total = 0;
    let completed = 0;
    checklist.forEach(item => {
      total++;
      if (item.completed) completed++;
      if (item.subItems) {
        item.subItems.forEach((sub: any) => {
          total++;
          if (sub.completed) completed++;
        });
      }
    });
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, percentage };
  };

  const getCurrentStepName = (task: any) => {
    if (!task.checklist || task.checklist.length === 0) {
      return task.status === "completed" 
        ? (language === 'en' ? "Fully Completed" : "مكتمل بالكامل") 
        : (language === 'en' ? "In Progress" : "قيد التنفيذ");
    }
    const currentStep = task.checklist.find((step: any) => {
      if (step.isOptional && !step.included) return false;
      return !step.completed;
    });
    return currentStep ? currentStep.name : (language === 'en' ? "Fully Completed" : "مكتمل بالكامل");
  };

  const getDeliveryStatus = (task: any) => {
    if (task.status !== "completed") return null;
    const deadlineDateStr = task.originalDeadline || task.deadline;
    const completionDateStr = task.completedAt || task.receiveDate || new Date().toISOString();
    
    const deadlineDate = new Date(deadlineDateStr);
    const completionDate = new Date(completionDateStr);
    
    if (isNaN(deadlineDate.getTime()) || isNaN(completionDate.getTime())) {
      return { isLate: false, label: language === 'en' ? "Delivered" : "تم التسليم" };
    }
    
    const diffMs = completionDate.getTime() - deadlineDate.getTime();
    if (diffMs > 0) {
      const diffHours = Math.round(diffMs / (1000 * 60 * 60));
      return {
        isLate: true,
        label: language === 'en' ? `Late by ${diffHours}h` : `متأخر بـ ${diffHours} س`
      };
    } else {
      return {
        isLate: false,
        label: language === 'en' ? "On Time" : "في الموعد"
      };
    }
  };

  const getAvatarUrl = (avatar: string) => {
    if (!avatar) return "https://api.dicebear.com/7.x/avataaars/svg?seed=user";
    if (avatar.includes(':')) {
      const [style, seed] = avatar.split(':');
      return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`;
    }
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${avatar}`;
  };

  const handleDownloadBriefWord = (sub: any) => {
    if (!sub) return;
    const answersHtml = Object.entries(sub.answers).map(([key, val]) => {
      let displayVal = "";
      if (typeof val === 'object' && val !== null) {
        displayVal = Object.entries(val).map(([k, v]) => `${k}: ${v}`).join("\n");
      } else {
        displayVal = String(val);
      }

      const displayValWithLinks = linkifyHtml(displayVal).replaceAll('\n', '<br/>');

      return `
        <div style="margin-bottom: 20px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
          <div style="font-size: 10px; font-weight: bold; color: #64748b; margin-bottom: 5px; text-transform: uppercase;">
            ${escapeHtml(key.replace(/_/g, " ").toUpperCase())}
          </div>
          <div style="font-size: 14px; font-weight: bold; color: #1e293b; line-height: 1.6; white-space: pre-wrap;">
            ${displayValWithLinks}
          </div>
        </div>
      `;
    }).join("");

    const htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40' dir="rtl">
      <head>
        <title>بريف: ${escapeHtml(sub.briefTitle)}</title>
        <meta charset="utf-8">
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 40px;
            background: #ffffff;
            color: #0f172a;
          }
          .header {
            border-bottom: 3px solid #3b82f6;
            padding-bottom: 15px;
            margin-bottom: 30px;
          }
          .title {
            font-size: 24px;
            font-weight: bold;
            color: #1e3a8a;
            margin: 0;
          }
          .meta {
            font-size: 12px;
            color: #64748b;
            margin-top: 5px;
            font-weight: bold;
          }
          a {
            color: #2563eb;
            text-decoration: underline;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 class="title">بريف: ${escapeHtml(sub.briefTitle)}</h1>
          <div class="meta">
            العميل: ${escapeHtml(sub.clientName)} &nbsp;|&nbsp; تاريخ التقديم: ${escapeHtml(new Date(sub.submittedAt).toLocaleString('ar-EG'))}
          </div>
        </div>
        <div>
          ${answersHtml}
        </div>
      </body>
      </html>
    `;

    const blob = new Blob([String.fromCharCode(0xFEFF) + htmlContent], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Brief_${sub.clientName.replace(/\s+/g, '_')}_${sub.briefTitle.replace(/\s+/g, '_')}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadBriefPDF = (sub: any) => {
    if (!sub) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.opener = null;

    const answersHtml = Object.entries(sub.answers).map(([key, val]: [string, any]) => {
      let displayVal = "";
      if (typeof val === 'object' && val !== null) {
        displayVal = Object.entries(val).map(([k, v]) => `${k}: ${v}`).join("\n");
      } else {
        displayVal = String(val);
      }

      const displayValWithLinks = linkifyHtml(displayVal).replaceAll('\n', '<br/>');

      return `
        <div style="margin-bottom: 20px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
          <div style="font-size: 10px; font-weight: 800; color: #64748b; margin-bottom: 5px; text-transform: uppercase;">
            ${escapeHtml(key.replace(/_/g, " ").toUpperCase())}
          </div>
          <div style="font-size: 14px; font-weight: 700; color: #1e293b; line-height: 1.6; white-space: pre-wrap;">
            ${displayValWithLinks}
          </div>
        </div>
      `;
    }).join("");

    printWindow.document.write(`
      <html dir="${language === 'en' ? 'ltr' : 'rtl'}">
      <head>
        <title>${language === 'en' ? 'Brief Answers' : 'إجابات بريف'}: ${escapeHtml(sub.briefTitle)}</title>
        <meta name="referrer" content="no-referrer">
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
        <style>
          body {
            font-family: 'Cairo', sans-serif;
            padding: 40px;
            background: #ffffff;
            color: #0f172a;
          }
          .header {
            border-bottom: 3px solid #3b82f6;
            padding-bottom: 15px;
            margin-bottom: 30px;
          }
          .title {
            font-size: 24px;
            font-weight: 900;
            color: #1e3a8a;
            margin: 0;
          }
          .meta {
            font-size: 12px;
            color: #64748b;
            margin-top: 5px;
            font-weight: 700;
          }
          a {
            color: #2563eb;
            text-decoration: underline;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 class="title">${language === 'en' ? 'Brief' : 'بريف'}: ${escapeHtml(sub.briefTitle)}</h1>
          <div class="meta">
            ${language === 'en' ? 'Client' : 'العميل'}: ${escapeHtml(sub.clientName)} &nbsp;|&nbsp; ${language === 'en' ? 'Submission Date' : 'تاريخ التقديم'}: ${escapeHtml(new Date(sub.submittedAt).toLocaleString(language === 'en' ? 'en-US' : 'ar-EG'))}
          </div>
        </div>
        <div>
          ${answersHtml}
        </div>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 500);
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  if (activeDetailClient) {
    const company = COMPANIES.find(c => c.id === activeDetailClient.companyId);
    
    return (
      <div className="space-y-8 font-sans text-start" dir={language === 'en' ? 'ltr' : 'rtl'}>
        {/* Dashboard Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-app-border pb-6">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setActiveDetailClient(null)}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-app-card text-app-muted hover:text-app-text transition-all ring-1 ring-app-border"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-3xl font-black text-app-text flex items-center gap-2">
                <span>{t("لوحة التحكم للعميل:")}</span>
                <span className={`font-black ${
                  activeDetailClient.companyId === "adzonaa" ? "text-amber-500" :
                  activeDetailClient.companyId === "brinkaa" ? "text-blue-500" : "text-gray-400"
                }`}>
                  {activeDetailClient.name}
                </span>
              </h1>
              <p className="text-xs text-app-muted mt-1 font-bold">
                {t("إدارة كافة المهام والجدولة والتقارير والمحادثات الخاصة بالعميل.")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-10 items-center gap-2 rounded-xl bg-app-surface border border-app-border px-3 py-1.5 text-xs font-bold text-app-text">
              <span>{t("الشركة:")} {company?.name}</span>
            </div>
          </div>
        </div>

        {/* Dashboard Tabs Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Right Column: Tab Navigation Selector (3/12 width) */}
          <div className="lg:col-span-3 space-y-3">
            <div className="rounded-[2rem] border border-app-border bg-app-card p-4 space-y-2 shadow-xl">
              <span className="text-[10px] font-black uppercase tracking-wider text-app-dim px-3 block mb-2 font-sans">
                {t("أقسام لوحة العميل")}
              </span>

              {[
                { id: "timeline", label: t("الجدول الزمني (Timeframe)"), icon: Clock },
                { id: "chats", label: t("محادثات العميل (Chats)"), icon: Send },
                { id: "briefs", label: t("نماذج البريفات (Briefs)"), icon: FileText },
                { id: "team-requests", label: t("طلبات عمل الفرق (Requests)"), icon: Briefcase },
                { id: "calendar", label: t("سوشيال ميديا وجدول النشر"), icon: Calendar },
                { id: "reports", label: t("تقارير الأداء والميزانية"), icon: BarChart },
              ].map((tab) => {
                const isSelected = activeDashboardTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveDashboardTab(tab.id)}
                    className={`w-full flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-bold transition-all text-start ${
                      isSelected
                        ? "bg-app-text text-app-surface shadow-lg shadow-app-text/10"
                        : "text-app-muted hover:bg-app-text/[0.04] hover:text-app-text"
                    }`}
                  >
                    <tab.icon className="h-5 w-5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Left Column: Tab Scoped Contents (9/12 width) */}
          <div className="lg:col-span-9 rounded-[2rem] border border-app-border bg-app-card p-8 shadow-xl min-h-[500px]">
            {activeDashboardTab === "timeline" && (
              <ClientTimeline currentUser={currentUser} overrideClientId={activeDetailClient.id} />
            )}
            
            {/* "chats" tab now shows the same team-requests content */}

            {activeDashboardTab === "calendar" && (
              <ClientCalendar currentUser={currentUser} overrideClientId={activeDetailClient.id} />
            )}

            {activeDashboardTab === "reports" && (
              <ClientReports currentUser={currentUser} overrideClientId={activeDetailClient.id} />
            )}

            {/* Briefs Management Tab */}
            {activeDashboardTab === "briefs" && (
              <div className="space-y-8">
                <div>
                  <h3 className="text-xl font-black text-app-text">{t("إدارة بريفات ونماذج العميل")}</h3>
                  <p className="text-xs text-app-muted mt-1 leading-relaxed">
                    {t("قم بتعيين النماذج المسموح للعميل بتعبئتها، وتصفح النماذج المكتملة وتوجيهها للأقسام المعنية.")}
                  </p>
                </div>

                {/* Subsections: Assign & Submissions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start border-t border-app-border/40 pt-6">
                  {/* Subsection 1: Assign templates */}
                  <div className="space-y-4">
                    <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2">
                      ✍️ {t("إسناد وتعديل نماذج البريفات للعميل")}
                    </h4>
                    <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                      {companyBriefs.map((brief) => {
                        const isChecked = assignedBriefsState.includes(brief.id);
                        return (
                          <div
                            key={brief.id}
                            onClick={() => {
                              const updated = isChecked
                                ? assignedBriefsState.filter(id => id !== brief.id)
                                : [...assignedBriefsState, brief.id];
                              setAssignedBriefsState(updated);
                              handleSaveAssignedBriefs(updated);
                            }}
                            className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${
                              isChecked
                                ? activeDetailClient.companyId === "adzonaa"
                                  ? "border-amber-500 bg-amber-500/5 text-amber-500"
                                  : "border-blue-500 bg-blue-500/5 text-blue-500"
                                : "border-app-border bg-app-surface text-app-muted hover:border-app-dim"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <FileText className="h-5 w-5" />
                              <div className="text-start">
                                <p className="font-bold text-xs text-app-text">{brief.title}</p>
                                <p className="text-[10px] text-app-dim">{brief.updatedAt}</p>
                              </div>
                            </div>
                            <div className={`h-5 w-5 rounded border flex items-center justify-center transition-all ${
                              isChecked ? "bg-app-text border-app-text text-app-surface" : "border-app-border"
                            }`}>
                              {isChecked && <Check className="h-3.5 w-3.5" />}
                            </div>
                          </div>
                        );
                      })}
                      {companyBriefs.length === 0 && (
                        <p className="text-xs text-app-muted py-6">{t("لا توجد نماذج بريفات منشأة لهذه الشركة بعد.")}</p>
                      )}
                    </div>
                  </div>

                  {/* Subsection 2: Completed Submissions */}
                  <div className="space-y-4">
                    <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2">
                      ✅ {t("نماذج البريفات المكتملة والمجابة")}
                    </h4>
                    <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                      {submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-4 rounded-xl border border-app-border bg-app-surface/30 space-y-3 text-start"
                        >
                          <div className="flex justify-between items-center gap-2">
                            <h5 className="font-extrabold text-xs text-app-text">{sub.briefTitle}</h5>
                            <span className="text-[9px] text-app-dim font-mono">{new Date(sub.submittedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG')}</span>
                          </div>

                          {sub.forwardedTo && sub.forwardedTo.length > 0 && (
                            <div className="flex flex-wrap gap-1 items-center">
                              <span className="text-[9px] text-app-dim font-bold">{t("موجه إلى:")}</span>
                              {sub.forwardedTo.map((fTeam: string) => (
                                <span key={fTeam} className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-md">
                                  {fTeam === 'studio' ? 'Studio' : fTeam === 'videos' ? 'Videos' : fTeam === 'content' ? 'Content' : 'Media Buyers'}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex gap-2">
                            <button
                              onClick={() => setSelectedSubmission(sub)}
                              className="flex-1 py-2 rounded-lg bg-app-surface border border-app-border hover:bg-app-bg text-[10px] font-bold text-app-text flex items-center justify-center gap-1"
                            >
                              <Search className="h-3 w-3" />
                              {t("عرض الإجابات")}
                            </button>
                            <button
                              onClick={() => handleDownloadBriefPDF(sub)}
                              className="px-3 py-2 rounded-lg bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-[10px] font-bold flex items-center justify-center gap-1 transition-all"
                            >
                              <FileText className="h-3 w-3" />
                              PDF
                            </button>
                            <button
                              onClick={() => handleDownloadBriefWord(sub)}
                              className="px-3 py-2 rounded-lg bg-blue-600/10 border border-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white text-[10px] font-bold flex items-center justify-center gap-1 transition-all"
                            >
                              <FileText className="h-3 w-3" />
                              Word
                            </button>
                            <button
                              onClick={() => {
                                setForwardingSubmission(sub);
                                setSelectedForwardTeams([]);
                                setIsForwardOpen(true);
                              }}
                              className="px-3 py-2 rounded-lg bg-indigo-600/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-600 hover:text-white text-[10px] font-bold flex items-center justify-center gap-1 transition-all"
                            >
                              <Send className="h-3 w-3" />
                              {t("توجيه للقسم")}
                            </button>
                          </div>
                        </div>
                      ))}
                      {submissions.length === 0 && (
                        <div className="text-center py-10 text-app-muted">
                          <FileText className="h-10 w-10 mx-auto text-app-dim opacity-30 mb-2" />
                          <p className="text-xs font-bold">{t("لا يوجد نماذج مكتملة مرسلة من العميل بعد.")}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Team Work Requests Tab */}
            {activeDashboardTab === "team-requests" && (
              <TeamWorkRequests currentUser={currentUser} overrideClientId={activeDetailClient.id} />
            )}

            {/* Client Chats Tab */}
            {activeDashboardTab === "chats" && (
              <ClientRequests currentUser={currentUser} overrideClientId={activeDetailClient.id} />
            )}
          </div>
        </div>

        {/* Completed Brief Answers Modal */}
        <AnimatePresence>
          {selectedSubmission && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl" dir={language === 'en' ? 'ltr' : 'rtl'}>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedSubmission(null)}
                className="absolute inset-0 bg-black/80 backdrop-blur-md"
              />
              <motion.div
                initial={{ scale: 0.95, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 15 }}
                className="relative w-full max-w-2xl rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text text-start overflow-y-auto max-h-[85vh]"
              >
                <div>
                  <h3 className="text-2xl font-black text-app-text">{t("إجابات البريف:")} {selectedSubmission.briefTitle}</h3>
                  <p className="text-xs text-app-muted mt-1">{t("المقدم من العميل:")} {selectedSubmission.clientName} {t("في")} {new Date(selectedSubmission.submittedAt).toLocaleString(language === 'en' ? 'en-US' : 'ar-EG')}</p>

                  <div className="mt-6 space-y-6 border-t border-app-border/40 pt-6">
                    {Object.entries(selectedSubmission.answers).map(([key, val]: [string, any]) => {
                      let displayVal = "";
                      if (typeof val === 'object' && val !== null) {
                        displayVal = JSON.stringify(val, null, 2);
                      } else {
                        displayVal = String(val);
                      }

                      return (
                        <div key={key} className="space-y-1.5 p-4 rounded-xl bg-app-surface/40 border border-app-border/40 text-start">
                          <label className="text-[10px] font-black uppercase tracking-wider text-app-dim block">
                            {t("حقل إجابة:")} {key.replace(/_/g, " ").toUpperCase()}
                          </label>
                          {typeof val === 'object' && val !== null ? (
                            <div className="text-xs font-mono bg-slate-900 p-3 rounded-lg text-left" dir="ltr">
                              {Object.entries(val).map(([subK, subV]: [string, any]) => (
                                <div key={subK}>
                                  {subK}: {typeof subV === 'object' ? JSON.stringify(subV) : String(subV)}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm font-bold text-app-text whitespace-pre-wrap leading-relaxed">{renderTextWithLinks(displayVal)}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-3 pt-6 border-t border-app-border/40 mt-8">
                    <button
                      type="button"
                      onClick={() => setSelectedSubmission(null)}
                      className="w-full h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                    >
                      {t("إغلاق")}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Forward Brief Modal — Multiple checkboxes */}
        <AnimatePresence>
          {isForwardOpen && forwardingSubmission && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-app-card border border-app-border rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6 text-app-text text-start"
              >
                <div>
                  <h3 className="text-xl font-black">{t("توجيه وإرسال البريف للأقسام")}</h3>
                  <p className="text-xs text-app-muted mt-1">{t("اختر الأقسام المستهدفة — سيتم إخطارهم فوراً وإنشاء مهمة مراجعة لكل قسم.")}</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-app-muted">{t("اختر الأقسام المستهدفة:")}</label>
                    {[
                      { key: 'studio', label: language === 'en' ? 'Studio (Design)' : 'Studio (التصاميم)', emoji: '🎨' },
                      { key: 'videos', label: language === 'en' ? 'Videos (Editing)' : 'Videos (الفيديو والمونتاج)', emoji: '🎬' },
                      { key: 'content', label: language === 'en' ? 'Content (Writing)' : 'Content (المحتوى والكتابة)', emoji: '✍️' },
                      { key: 'media-buyers', label: language === 'en' ? 'Media Buyers' : 'Media Buyers (الميديا بايرز)', emoji: '📊' },
                    ].map(team => {
                      const isChecked = selectedForwardTeams.includes(team.key);
                      const alreadyForwarded = forwardingSubmission.forwardedTo?.includes(team.key);
                      return (
                        <button
                          key={team.key}
                          type="button"
                          disabled={alreadyForwarded}
                          onClick={() => {
                            setSelectedForwardTeams(prev =>
                              prev.includes(team.key) ? prev.filter(t => t !== team.key) : [...prev, team.key]
                            );
                          }}
                          className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-sm font-bold transition-all text-start ${
                            alreadyForwarded
                              ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-500 cursor-not-allowed opacity-60'
                              : isChecked
                                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400'
                                : 'border-app-border bg-app-surface text-app-muted hover:border-app-dim'
                          }`}
                        >
                          <div className={`h-5 w-5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                            alreadyForwarded
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : isChecked
                                ? 'bg-indigo-500 border-indigo-500 text-white'
                                : 'border-app-border'
                          }`}>
                            {(isChecked || alreadyForwarded) && <Check className="h-3 w-3" />}
                          </div>
                          <span>{team.emoji} {team.label}</span>
                          {alreadyForwarded && (
                            <span className="mr-auto text-[9px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">
                              {t("تم التوجيه مسبقاً")}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-3 pt-3">
                    <button
                      type="button"
                      onClick={handleForwardBrief}
                      disabled={selectedForwardTeams.length === 0}
                      className="flex-1 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-all text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {t("تأكيد توجيه البريف")} ({selectedForwardTeams.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => { setIsForwardOpen(false); setForwardingSubmission(null); setSelectedForwardTeams([]); }}
                      className="flex-1 h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all text-xs"
                    >
                      {t("إلغاء")}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="space-y-10 font-sans">
      {/* Add Client Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-lg rounded-[3rem] bg-app-card border border-app-border p-10 shadow-2xl relative text-start"
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-3xl font-black text-app-text mb-2 text-start">
                {t("عميل جديد")}
              </h2>
              <p className="text-app-muted text-sm mb-6 font-bold text-start">
                {t("إضافة عميل وحساب جديد تابع لشركة")} {currentCompany?.name}
              </p>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-app-dim px-2">
                    {t("اسم العميل أو البراند")}
                  </label>
                  <input
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className={`w-full h-14 rounded-2xl bg-app-surface border border-app-border px-6 font-bold text-app-text outline-none transition-all focus:border-blue-500/35`}
                    placeholder={t("أدخل اسم العميل (مثال: Al Marai)...")}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-app-dim px-2">
                    {t("البريد الإلكتروني التلقائي")}
                  </label>
                  <div className="w-full h-14 rounded-2xl bg-app-surface border border-app-border px-6 flex items-center font-bold text-app-dim truncate" dir="ltr">
                    {newClientName
                      ? `${newClientName.trim().toLowerCase().replace(/\s+/g, "")}@${companyDomain}`
                      : `name@${companyDomain}`}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-app-dim px-2">
                    {t("كلمة المرور لحساب العميل")}
                  </label>
                  <div className="relative">
                    <input
                      type={showNewClientPassword ? "text" : "password"}
                      value={newClientPassword}
                      onChange={(e) => setNewClientPassword(e.target.value)}
                      className="w-full h-14 rounded-2xl bg-app-surface border border-app-border pl-12 pr-6 font-bold text-app-text outline-none transition-all focus:border-blue-500/35"
                      placeholder={t("أدخل كلمة مرور الحساب...")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewClientPassword(!showNewClientPassword)}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-app-dim hover:text-app-text transition-colors"
                    >
                      {showNewClientPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-8">
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 h-14 rounded-2xl bg-app-bg text-app-dim font-bold"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleAddClient}
                  disabled={isSubmittingClient}
                  className={`flex-1 h-14 rounded-2xl font-black transition-all shadow-lg text-white ${
                    isSubmittingClient ? "opacity-55 cursor-not-allowed" : ""
                  } ${
                    selectedCompanyId === "adzonaa"
                      ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20"
                      : selectedCompanyId === "brinkaa"
                        ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/20"
                        : "bg-gray-500 hover:bg-gray-600 shadow-gray-500/20"
                  }`}
                >
                  {isSubmittingClient ? t("جاري الحفظ...") : t("حفظ الحساب")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Manage Briefs Modal */}
      <AnimatePresence>
        {isManageBriefsOpen && selectedClientForBriefs && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-xl rounded-[3rem] bg-app-card border border-app-border p-10 shadow-2xl relative text-start"
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-3xl font-black text-app-text mb-2">
                {t("إدارة بريفات العميل")}
              </h2>
              <p className="text-app-muted text-sm mb-6 font-bold">
                {t("حدد النماذج (Briefs) المسموح للعميل")} <span className="text-app-text font-black">"{selectedClientForBriefs.name}"</span> {t("برؤيتها وملئها:")}
              </p>

              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {companyBriefs.map((brief) => {
                  const isChecked = assignedBriefsState.includes(brief.id);
                  return (
                    <div
                      key={brief.id}
                      onClick={() => handleToggleBrief(brief.id)}
                      className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                        isChecked
                          ? selectedCompanyId === "adzonaa"
                            ? "border-amber-500 bg-amber-500/5 text-amber-500"
                            : selectedCompanyId === "brinkaa"
                              ? "border-blue-500 bg-blue-500/5 text-blue-500"
                              : "border-gray-500 bg-gray-500/5 text-gray-400"
                          : "border-app-border bg-app-surface text-app-muted hover:border-app-dim"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center bg-app-card border border-app-border`}>
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="text-start">
                          <p className="font-bold text-sm text-app-text">{brief.title}</p>
                          <p className="text-[10px] text-app-dim">{brief.updatedAt} • {t("تم التحديث")}</p>
                        </div>
                      </div>

                      <div className={`h-6 w-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                        isChecked
                          ? selectedCompanyId === "adzonaa"
                            ? "bg-amber-500 border-amber-500 text-black"
                            : selectedCompanyId === "brinkaa"
                              ? "bg-blue-600 border-blue-600 text-white"
                              : "bg-gray-500 border-gray-500 text-white"
                          : "border-app-border"
                      }`}>
                        {isChecked && <Check className="h-4 w-4" />}
                      </div>
                    </div>
                  );
                })}

                {companyBriefs.length === 0 && (
                  <div className="py-10 text-center rounded-2xl border border-dashed border-app-border">
                    <FileText className="h-10 w-10 mx-auto text-app-dim mb-2" />
                    <p className="text-xs text-app-muted font-bold">{t("لا توجد نماذج بريفات منشأة لهذه الشركة بعد.")}</p>
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-8">
                <button
                  onClick={() => {
                    setIsManageBriefsOpen(false);
                    setSelectedClientForBriefs(null);
                  }}
                  className="flex-1 h-14 rounded-2xl bg-app-bg text-app-dim font-bold"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleSaveBriefs}
                  className={`flex-1 h-14 rounded-2xl font-black transition-all shadow-lg text-white ${
                    selectedCompanyId === "adzonaa"
                      ? "bg-amber-500 hover:bg-amber-600"
                      : selectedCompanyId === "brinkaa"
                        ? "bg-blue-600 hover:bg-blue-700"
                        : "bg-gray-500 hover:bg-gray-600"
                  }`}
                >
                  {t("حفظ التعديلات")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-app-text italic">
            Clients Hub
          </h1>
          <p className="mt-2 text-lg text-app-muted">
            {language === 'en' ? (
              <>
                Manage clients of{" "}
                <span
                  className={`font-black ${
                    selectedCompanyId === "adzonaa"
                      ? "text-amber-500"
                      : selectedCompanyId === "brinkaa"
                        ? "text-blue-500"
                        : "text-gray-400"
                  }`}
                >
                  {currentCompany?.name}
                </span>{" "}
                and access their data and permissions.
              </>
            ) : (
              <>
                إدارة عملاء شركة{" "}
                <span
                  className={`font-black ${
                    selectedCompanyId === "adzonaa"
                      ? "text-amber-500"
                      : selectedCompanyId === "brinkaa"
                        ? "text-blue-500"
                        : "text-gray-400"
                  }`}
                >
                  {currentCompany?.name}
                </span>{" "}
                والوصول لبياناتهم وصلاحياتهم.
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {/* Company Filter Switches */}
          <div className="flex p-1 bg-app-card rounded-2xl ring-1 ring-app-border">
            {COMPANIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCompanyId(c.id)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                  selectedCompanyId === c.id
                    ? c.id === "adzonaa"
                      ? "bg-amber-500 text-black shadow-lg shadow-amber-500/10"
                      : c.id === "brinkaa"
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-500/10"
                        : "bg-gray-500 text-white shadow-lg shadow-gray-500/10"
                    : "text-app-muted hover:text-app-text"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          
          {canManageClients && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex h-12 items-center gap-2 rounded-2xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover px-6 font-bold shadow-xl transition-all font-sans"
            >
              <Plus className="h-5 w-5" />
              ADD CLIENT
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4">
        <div
          className={`flex h-14 w-full max-w-xl items-center gap-4 rounded-3xl border border-app-border bg-app-card px-6 focus-within:ring-2 transition-all shadow-lg ${
            selectedCompanyId === "adzonaa"
              ? "focus-within:ring-amber-500/20"
              : selectedCompanyId === "brinkaa"
                ? "focus-within:ring-blue-500/20"
                : "focus-within:ring-gray-500/20"
          }`}
        >
          <Search className="h-5 w-5 text-app-dim" />
          <input
            type="text"
            placeholder={language === 'en' ? "Search by client or brand name..." : "ابحث عن اسم عميل أو شركة مقيدة..."}
            className="w-full bg-transparent font-bold text-app-text outline-none placeholder:text-app-dim placeholder:font-medium text-start"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Client Status Filters */}
        <div className="flex p-1 bg-app-card rounded-2xl ring-1 ring-app-border items-center">
          <button
            onClick={() => setClientStatusFilter("active")}
            className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${
              clientStatusFilter === "active"
                ? selectedCompanyId === "adzonaa"
                  ? "bg-amber-500 text-black shadow-md"
                  : selectedCompanyId === "brinkaa"
                    ? "bg-blue-600 text-white shadow-md"
                    : "bg-gray-500 text-white shadow-md"
                : "text-app-muted hover:text-app-text"
            }`}
          >
            {t("النشطين")}
          </button>
          <button
            onClick={() => setClientStatusFilter("archived")}
            className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${
              clientStatusFilter === "archived"
                ? selectedCompanyId === "adzonaa"
                  ? "bg-amber-500 text-black shadow-md"
                  : selectedCompanyId === "brinkaa"
                    ? "bg-blue-600 text-white shadow-md"
                    : "bg-gray-500 text-white shadow-md"
                : "text-app-muted hover:text-app-text"
            }`}
          >
            {t("المؤرشفين")}
          </button>
          <button
            onClick={() => setClientStatusFilter("all")}
            className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${
              clientStatusFilter === "all"
                ? selectedCompanyId === "adzonaa"
                  ? "bg-amber-500 text-black shadow-md"
                  : selectedCompanyId === "brinkaa"
                    ? "bg-blue-600 text-white shadow-md"
                    : "bg-gray-500 text-white shadow-md"
                : "text-app-muted hover:text-app-text"
            }`}
          >
            {t("الكل")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredClients.map((client, idx) => (
          <motion.div
            key={client.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className={`group relative rounded-[2rem] border border-app-border bg-app-card p-5 transition-all shadow-xl sm:p-7 xl:rounded-[3rem] xl:p-10 ${
              selectedCompanyId === "adzonaa"
                ? "hover:border-amber-500/30"
                : selectedCompanyId === "brinkaa"
                  ? "hover:border-blue-500/30"
                  : "hover:border-gray-500/30"
            }`}
          >
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3 sm:mb-8">
              <div className="h-16 w-16 rounded-[1.5rem] bg-slate-950 p-2 shadow-xl border border-slate-800/80 flex items-center justify-center overflow-hidden sm:h-20 sm:w-20 sm:rounded-[1.75rem]">
                {currentCompany?.logo ? (
                  <img src={currentCompany.logo} alt={currentCompany.name} className="h-full w-full object-contain scale-125 drop-shadow-md" />
                ) : (
                  <Building2 className={`h-8 w-8 ${selectedCompanyId === "adzonaa" ? "text-amber-500" : selectedCompanyId === "brinkaa" ? "text-blue-500" : "text-gray-400"}`} />
                )}
              </div>
              
              <div className="flex items-center gap-2">
                <div
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 ${
                    client.isArchived
                      ? "bg-rose-500/10 ring-rose-500/20 text-rose-500"
                      : selectedCompanyId === "adzonaa"
                        ? "bg-amber-500/10 ring-amber-500/20 text-amber-500"
                        : selectedCompanyId === "brinkaa"
                          ? "bg-blue-600/10 ring-blue-600/20 text-blue-500"
                          : "bg-gray-500/10 ring-gray-500/20 text-gray-400"
                  }`}
                >
                  <ShieldCheck
                    className={`h-3 w-3 ${
                      client.isArchived
                        ? "text-rose-500"
                        : selectedCompanyId === "adzonaa"
                          ? "text-amber-500"
                          : selectedCompanyId === "brinkaa"
                            ? "text-blue-500"
                            : "text-gray-400"
                    }`}
                  />
                  <span
                    className="text-[10px] font-black uppercase"
                  >
                    {client.isArchived ? t("مؤرشف") : t("نشط")}
                  </span>
                </div>

                {canManageClients && (
                  <div className="relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveActionsMenuClientId(activeActionsMenuClientId === client.id ? null : client.id);
                      }}
                      className="h-8 w-8 flex items-center justify-center rounded-xl bg-app-surface border border-app-border text-app-muted hover:text-app-text transition-colors"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    
                    <AnimatePresence>
                      {activeActionsMenuClientId === client.id && (
                        <>
                          <div 
                            className="fixed inset-0 z-40" 
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveActionsMenuClientId(null);
                            }}
                          />
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 5 }}
                            className="absolute right-0 mt-2 w-52 rounded-2xl border border-app-border bg-app-card p-2 shadow-2xl z-50 text-start"
                          >
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEditModal(client);
                              }}
                              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-app-text hover:bg-app-surface transition-colors"
                            >
                              <Edit3 className="h-4 w-4 text-blue-500" />
                              <span>{t("تعديل الحساب")}</span>
                            </button>
                            
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleArchive(client);
                              }}
                              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-app-text hover:bg-app-surface transition-colors"
                            >
                              {client.isArchived ? (
                                <>
                                  <Unlock className="h-4 w-4 text-emerald-500" />
                                  <span>{t("تفعيل الحساب")}</span>
                                </>
                              ) : (
                                <>
                                  <Archive className="h-4 w-4 text-amber-500" />
                                  <span>{t("أرشفة الحساب")}</span>
                                </>
                              )}
                            </button>

                            <div className="h-px bg-app-border my-1" />

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDeleteConfirm(client);
                              }}
                              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                              <span>{t("حذف العميل")}</span>
                            </button>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-2xl font-black text-app-text tracking-tight mb-2 text-start">
                {client.name}
              </h3>
              <div className="flex items-center gap-2 text-app-dim justify-end">
                <Globe className="h-3 w-3" />
                <span className="text-xs font-bold uppercase tracking-widest">
                  Verified Brand
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-app-text/[0.04] border border-app-border/40 hover:bg-app-text/[0.08] transition-all" dir="ltr">
                <Mail className="h-4 w-4 text-app-dim shrink-0" />
                <span className="text-xs font-bold text-app-text truncate flex-1">
                  {client.email || `${client.name.toLowerCase().replace(/\s+/g, "")}@${companyDomain}`}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const text = client.email || `${client.name.toLowerCase().replace(/\s+/g, "")}@${companyDomain}`;
                    try {
                      navigator.clipboard.writeText(text).then(() => showAlert(t("تم نسخ البريد الإلكتروني!")));
                    } catch {
                      const el = document.createElement('textarea');
                      el.value = text; document.body.appendChild(el);
                      el.select(); document.execCommand('copy');
                      document.body.removeChild(el);
                      showAlert(t("تم نسخ البريد الإلكتروني!"));
                    }
                  }}
                  className="text-app-dim hover:text-app-text transition-colors p-1 cursor-pointer"
                  title={t("نسخ البريد")}
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>

              {canManageClients && (
                <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-app-text/[0.04] border border-app-border/40 hover:bg-app-text/[0.08] transition-all" dir="ltr">
                  <Key className="h-4 w-4 text-app-dim shrink-0" />
                  <span className="text-xs font-mono font-bold text-app-text truncate flex-1">
                    {visiblePasswordClientIds.has(client.id)
                      ? (client.plainPassword || "••••••••")
                      : (client.plainPassword ? "••••••••" : t("غير متاح (قم بإعادة التعيين)"))}
                  </span>
                  {client.plainPassword && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePasswordVisibility(client.id);
                      }}
                      className="text-app-dim hover:text-app-text transition-colors p-1 cursor-pointer"
                      title={visiblePasswordClientIds.has(client.id) ? t("إخفاء كلمة المرور") : t("إظهار كلمة المرور")}
                    >
                      {visiblePasswordClientIds.has(client.id) ? (
                        <EyeOff className="h-3.5 w-3.5 text-amber-500" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  {client.plainPassword && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const text = client.plainPassword!;
                        try {
                          navigator.clipboard.writeText(text).then(() => showAlert(t("تم نسخ كلمة المرور!")));
                        } catch {
                          const el = document.createElement('textarea');
                          el.value = text; document.body.appendChild(el);
                          el.select(); document.execCommand('copy');
                          document.body.removeChild(el);
                          showAlert(t("تم نسخ كلمة المرور!"));
                        }
                      }}
                      className="text-app-dim hover:text-app-text transition-colors p-1 cursor-pointer"
                      title={t("نسخ كلمة المرور")}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-10 flex gap-3">
              <button
                onClick={() => {
                  if (client.isArchived) {
                    showAlert(t("هذا العميل مؤرشف حالياً. يجب تفعيل الحساب أولاً لعرض وإدارة لوحة التحكم الخاصة به."));
                    return;
                  }
                  setActiveDetailClient(client);
                  setActiveDashboardTab("timeline");
                }}
                className={`flex-1 h-12 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 ${
                  client.isArchived
                    ? "bg-app-surface text-app-muted cursor-not-allowed opacity-50 border border-app-border"
                    : selectedCompanyId === "adzonaa"
                      ? "bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-black border border-amber-500/20"
                      : selectedCompanyId === "brinkaa"
                        ? "bg-blue-600/10 text-blue-500 hover:bg-blue-600 hover:text-white border border-blue-600/20"
                        : "bg-gray-500/10 text-gray-400 hover:bg-gray-500 hover:text-white border border-gray-500/20"
                }`}
              >
                <Settings className="h-4 w-4" />
                {t("عرض وإدارة العميل")}
              </button>
            </div>
          </motion.div>
        ))}

        {filteredClients.length === 0 && (
          <div className="col-span-full py-40 text-center rounded-[3rem] border-2 border-dashed border-app-border opacity-50 bg-app-card/30">
            <Building2 className="h-16 w-16 mx-auto mb-6 text-app-dim" />
            <p className="text-xl font-black text-app-muted uppercase tracking-[5px]">
              {t("لا يوجد عملاء")}
            </p>
          </div>
        )}
      </div>

      {/* Edit Client Modal */}
      <AnimatePresence>
        {isEditModalOpen && editingClient && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-lg rounded-[3rem] bg-app-card border border-app-border p-10 shadow-2xl relative text-start"
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-2xl font-black text-app-text mb-2">
                {t("تعديل حساب العميل")}
              </h2>
              <p className="text-app-muted text-xs mb-6 font-bold">
                {t("تعديل الاسم أو كلمة المرور لحساب العميل:")} <span className="text-app-text">{editingClient.name}</span>
              </p>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-app-dim px-2">
                    {t("اسم العميل أو البراند")}
                  </label>
                  <input
                    value={editClientName}
                    onChange={(e) => setEditClientName(e.target.value)}
                    className="w-full h-14 rounded-2xl bg-app-surface border border-app-border px-6 font-bold text-app-text outline-none transition-all focus:border-blue-500/35"
                    placeholder={t("أدخل الاسم الجديد للعميل...")}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-app-dim px-2">
                    {t("البريد الإلكتروني للعميل")}
                  </label>
                  <input
                    type="email"
                    value={editClientEmail}
                    onChange={(e) => setEditClientEmail(e.target.value)}
                    className="w-full h-14 rounded-2xl bg-app-surface border border-app-border px-6 font-bold text-app-text outline-none transition-all focus:border-blue-500/35"
                    placeholder={t("أدخل البريد الإلكتروني للعميل...")}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-app-dim px-2">
                    {t("كلمة المرور الجديدة للحساب (اختياري)")}
                  </label>
                  <div className="relative">
                    <input
                      type={showEditClientPassword ? "text" : "password"}
                      value={editClientPassword}
                      onChange={(e) => setEditClientPassword(e.target.value)}
                      className="w-full h-14 rounded-2xl bg-app-surface border border-app-border pl-12 pr-6 font-bold text-app-text outline-none transition-all focus:border-blue-500/35"
                      placeholder={t("أدخل كلمة المرور الجديدة للحساب...")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditClientPassword(!showEditClientPassword)}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-app-dim hover:text-app-text transition-colors"
                    >
                      {showEditClientPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-8">
                <button
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingClient(null);
                    setEditClientPassword("");
                  }}
                  className="flex-1 h-14 rounded-2xl bg-app-bg text-app-dim font-bold hover:bg-app-surface transition-colors"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleUpdateClientData}
                  className={`flex-1 h-14 rounded-2xl font-black transition-all shadow-lg text-white ${
                    selectedCompanyId === "adzonaa"
                      ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20"
                      : selectedCompanyId === "brinkaa"
                        ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/20"
                        : "bg-gray-500 hover:bg-gray-600 shadow-gray-500/20"
                  }`}
                >
                  {t("حفظ التعديلات")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Client Confirmation Modal */}
      <AnimatePresence>
        {isDeleteConfirmOpen && deletingClient && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-lg rounded-[2.5rem] bg-app-card border border-app-border p-8 shadow-2xl relative text-start"
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-xl font-black text-app-text flex items-center gap-2 mb-2">
                <AlertCircle className="h-6 w-6 text-rose-500" />
                {t("حذف حساب العميل والبيانات")}
              </h2>
              <p className="text-app-muted text-sm mb-6 leading-relaxed font-bold">
                {t("أنت على وشك حذف حساب العميل")} <span className="text-rose-500 font-extrabold">"{deletingClient.name}"</span>.
                {t("هل تريد مسح كل البيانات المتعلقة بهذا العميل (المهام، التايم فريم، السوشيال، التقارير) أم تريد حذف الحساب فقط والإبقاء على البيانات والتقارير في مساحة العمل للفريق؟")}
              </p>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => handleDeleteClient(true)}
                  className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors flex items-center justify-center gap-2 shadow-lg shadow-rose-600/10"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                  {t("نعم، احذف الحساب وكل البيانات والتعاملات")}
                </button>
                
                <button
                  onClick={() => handleDeleteClient(false)}
                  className="w-full h-12 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-black text-xs transition-colors flex items-center justify-center gap-2 shadow-lg shadow-amber-500/10"
                >
                  <FileText className="h-4.5 w-4.5" />
                  {t("لا، احذف الحساب فقط وأبقِ على كل التعاملات والتقارير")}
                </button>
                
                <button
                  onClick={() => {
                    setIsDeleteConfirmOpen(false);
                    setDeletingClient(null);
                  }}
                  className="w-full h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black text-xs hover:bg-app-bg transition-colors"
                >
                  {t("إلغاء عملية الحذف")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
