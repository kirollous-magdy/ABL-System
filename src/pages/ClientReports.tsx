import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart,
  Calendar,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Save,
  Image as ImageIcon,
  FileText,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  ChevronDown,
  Info,
  DollarSign,
  Briefcase,
  Check,
  Percent,
  ExternalLink,
  Lock,
  Unlock,
  PlusCircle,
  Download
} from 'lucide-react';
import { apiService, ClientData, CompanyData, loadClientData, saveClientData } from '../services/api';
import { COMPANIES } from '../constants';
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
          className="text-blue-400 hover:text-blue-300 hover:underline break-all inline-flex items-center gap-0.5 font-sans"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

// Interfaces for our custom reports data structures
interface WeeklyAdRow {
  id: string;
  day?: string; // YYYY-MM-DD
  dayFrom?: string; // YYYY-MM-DD
  dayTo?: string; // YYYY-MM-DD
  adName: string;
  adType: string;
  platforms: string[]; // e.g. ['Facebook', 'TikTok']
  results: string;
  costPerResult: string;
  amountSpent: string;
  action: string;
  photoUrl: string; // Base64 data URL or web link
}

interface WeeklyCampaignReport {
  rows: WeeklyAdRow[];
  insights: string;
  updatedAt: string;
}

interface AMWeeklyQuestionnaire {
  fromStr: string;
  toStr: string;
  weekConclusion: string;
  objKpiBranding: string; 
  brandingAchieved: string; 
  brandingNotes: string;
  objKpiConversions: string;
  conversionsAchieved: string;
  conversionsNotes: string;
  satisfactionRate: number; // 1 to 10
  satisfactionNotes: string;
  strengthPoints: string;
  weaknessPoints: string;
  recommendations: string;
  problemsClient: string;
  problemsTeams: string;
  generalNotes: string;
  isSentToClient: boolean;
  updatedAt: string;
}

type AMWeeklyQuestionnaireRecord = AMWeeklyQuestionnaire & {
  id: string;
  title: string;
  createdAt: string;
};

const createEmptyQuestionnaire = (): AMWeeklyQuestionnaire => ({
  fromStr: '',
  toStr: '',
  weekConclusion: '',
  objKpiBranding: '',
  brandingAchieved: '',
  brandingNotes: '',
  objKpiConversions: '',
  conversionsAchieved: '',
  conversionsNotes: '',
  satisfactionRate: 7,
  satisfactionNotes: '',
  strengthPoints: '',
  weaknessPoints: '',
  recommendations: '',
  problemsClient: '',
  problemsTeams: '',
  generalNotes: '',
  isSentToClient: false,
  updatedAt: ''
});

const createQuestionnaireRecord = (data?: Partial<AMWeeklyQuestionnaire>, title?: string): AMWeeklyQuestionnaireRecord => {
  const now = new Date().toISOString();
  return {
    ...createEmptyQuestionnaire(),
    ...data,
    id: `am_report_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: title || `AM Weekly Report - ${now.split('T')[0]}`,
    createdAt: now,
    updatedAt: data?.updatedAt || ''
  };
};

const getLegacyAMQuestionnaireReports = (clientId: string): AMWeeklyQuestionnaireRecord[] | undefined => {
  if (!clientId) return undefined;
  const listKey = `adzona_weekly_questionnaire_reports_${clientId}`;
  const listSaved = localStorage.getItem(listKey);
  if (listSaved) {
    try {
      const parsed = JSON.parse(listSaved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return undefined;
    }
  }

  const legacySaved = localStorage.getItem(`adzona_weekly_questionnaires_${clientId}`);
  if (!legacySaved) return undefined;
  try {
    const legacy = JSON.parse(legacySaved);
    if (!legacy || typeof legacy !== 'object') return undefined;
    const legacyRecord = createQuestionnaireRecord(legacy, `AM Weekly Report - ${(legacy.updatedAt || new Date().toISOString()).split('T')[0]}`);
    return [legacyRecord];
  } catch {
    return undefined;
  }
};

interface ClientReportsProps {
  currentUser: any;
  overrideClientId?: string;
}

export default function ClientReports({ currentUser, overrideClientId }: ClientReportsProps) {
  const { language, t } = useLanguage();
  const { showAlert } = useAlert();
  const isClient = currentUser?.role === 'CLIENT';
  const isManager = currentUser?.role === 'ACCOUNT_MANAGER' || currentUser?.role === 'CEO';
  const canEditMediaBuyerReports = currentUser?.teamId === 'media-buyers';
  const canManageReportSharing = currentUser?.role === 'CEO';
  const canEditQuestionnaire = currentUser?.role === 'ACCOUNT_MANAGER' || currentUser?.teamId === 'account-manager';

  // State
  const [clients, setClients] = useState<ClientData[]>(() => apiService.getClientsSync());
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    if (isClient) return currentUser?.id || '';
    if (overrideClientId) return overrideClientId;
    const initialClients = apiService.getClientsSync();
    return initialClients.length > 0 ? initialClients[0].id : '';
  });
  const [selectedCompanyFilterId, setSelectedCompanyFilterId] = useState<string>(() => {
    const initialClients = apiService.getClientsSync();
    const initialClientId = (isClient ? currentUser?.id : overrideClientId) || initialClients[0]?.id || '';
    return initialClients.find((client) => client.id === initialClientId)?.companyId || 'all';
  });
  const [companies, setCompanies] = useState<CompanyData[]>(() => COMPANIES);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly' | 'qualitative'>('daily');

  // Sharing Configurations
  const [shareConfig, setShareConfig] = useState({ shareDaily: false, shareWeekly: false, shareQualitative: false });

  // Daily Reports State (Media Buyers daily logs)
  const [dailyReports, setDailyReports] = useState<any[]>([]);
  const [clientBudget, setClientBudget] = useState<{ amount: number; currency: 'USD' | 'EGP' } | null>(null);

  // Weekly Campaign Performance Stats
  const [weeklyCampaignReport, setWeeklyCampaignReport] = useState<WeeklyCampaignReport>({ rows: [], insights: '', updatedAt: '' });

  const [weeklyFromStr, setWeeklyFromStr] = useState('');
  const [weeklyToStr, setWeeklyToStr] = useState('');
  const [autoGenWeekly, setAutoGenWeekly] = useState(false);
  const [showAutoGenToggleModal, setShowAutoGenToggleModal] = useState(false);

  // AM Weekly Questionnaire Reports
  const [questionnaireReports, setQuestionnaireReports] = useState<AMWeeklyQuestionnaireRecord[]>([]);
  const [activeQuestionnaireId, setActiveQuestionnaireId] = useState('');
  const [questionnaire, setQuestionnaire] = useState<AMWeeklyQuestionnaire>(createEmptyQuestionnaire);

  // Notification banners
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Sync selectedClientId if overrideClientId changes from parent
  useEffect(() => {
    if (isClient) {
      setSelectedClientId(String(currentUser?.id || ''));
    } else if (overrideClientId) {
      setSelectedClientId(overrideClientId);
    }
  }, [isClient, currentUser?.id, overrideClientId]);

  useEffect(() => {
    const selectedClient = clients.find(client => String(client.id) === String(selectedClientId));
    if (selectedClient) setSelectedCompanyFilterId(selectedClient.companyId);
  }, [selectedClientId, clients]);

  // SQL is authoritative; each legacy key is imported once only when its SQL record is absent.
  useEffect(() => {
    if (!selectedClientId) return;
    let cancelled = false;
    const readJson = <T,>(key: string): T | undefined => {
      const raw = localStorage.getItem(key);
      if (raw === null) return undefined;
      try { return JSON.parse(raw); } catch { return undefined; }
    };
    void Promise.all([
      loadClientData('reports.share-config', { clientId: selectedClientId }, { shareDaily: false, shareWeekly: false, shareQualitative: false }, { keys: [`adzona_report_share_config_${selectedClientId}`], read: () => readJson(`adzona_report_share_config_${selectedClientId}`) }),
      loadClientData<any[]>('reports.daily', { clientId: selectedClientId }, [], { keys: [], read: () => readJson<any[]>('adzona_media_buyer_reports')?.filter(report => report.clientId === selectedClientId) }),
      loadClientData<WeeklyCampaignReport>('reports.weekly-campaign', { clientId: selectedClientId }, { rows: [], insights: '', updatedAt: '' }, { keys: [`adzona_weekly_campaign_reports_${selectedClientId}`], read: () => readJson(`adzona_weekly_campaign_reports_${selectedClientId}`) }),
      loadClientData<any>('reports.weekly-auto-gen', { clientId: selectedClientId }, { autoGenWeekly: false, weeklyFromStr: '', weeklyToStr: '' }, { keys: [`adzona_weekly_auto_gen_${selectedClientId}`], read: () => readJson(`adzona_weekly_auto_gen_${selectedClientId}`) }),
      loadClientData<AMWeeklyQuestionnaireRecord[]>('reports.questionnaires', { clientId: selectedClientId }, [], { keys: [`adzona_weekly_questionnaire_reports_${selectedClientId}`, `adzona_weekly_questionnaires_${selectedClientId}`], read: () => getLegacyAMQuestionnaireReports(selectedClientId) }),
      loadClientData<any>('reports.budget', { clientId: selectedClientId }, null, { keys: [], read: () => {
        const companyId = clients.find(client => client.id === selectedClientId)?.companyId;
        return readJson<Record<string, any>>('adzona_client_budgets')?.[`${companyId}_${selectedClientId}`];
      } }),
    ]).then(([config, daily, weekly, autoGen, reports, budget]) => {
      if (cancelled) return;
      setShareConfig(config);
      setDailyReports(daily);
      setWeeklyCampaignReport(weekly);
      setAutoGenWeekly(Boolean(autoGen.autoGenWeekly));
      setWeeklyFromStr(autoGen.weeklyFromStr || '');
      setWeeklyToStr(autoGen.weeklyToStr || '');
      setQuestionnaireReports(reports);
      setActiveQuestionnaireId(reports[0]?.id || '');
      setQuestionnaire(reports[0] || createEmptyQuestionnaire());
      setClientBudget(budget);
    }).catch(() => undefined);
    setActiveTab('daily');
    return () => { cancelled = true; };
  }, [selectedClientId, clients]);

  // Sync client sharing configs to localStorage
  const handleSaveShareConfig = (updated: typeof shareConfig) => {
    if (!canManageReportSharing) return;
    setShareConfig(updated);
    void saveClientData('reports.share-config', { clientId: selectedClientId }, updated);
    showBanner(t('تم تحديث إعدادات مشاركة التقارير للعميل بنجاح.'));
  };

  // Notification trigger
  const showBanner = (msg: string) => {
    setSaveSuccess(msg);
    setTimeout(() => {
      setSaveSuccess(null);
    }, 4000);
  };

  const saveAutoGenConfig = (autoGen: boolean, from: string, to: string) => {
    if (!canEditMediaBuyerReports) return;
    void saveClientData('reports.weekly-auto-gen', { clientId: selectedClientId }, { autoGenWeekly: autoGen, weeklyFromStr: from, weeklyToStr: to });
  };

  // Flexible date range filter helper
  const filterReportsByDate = (reports: any[], fromStr: string, toStr: string) => {
    return reports.filter((report) => {
      if (!report.day) return false;
      if (fromStr && toStr) {
        return report.day >= fromStr && report.day <= toStr;
      } else if (fromStr) {
        return report.day >= fromStr;
      } else if (toStr) {
        return report.day <= toStr;
      }
      return true;
    });
  };

  const getWeeklyRows = (): WeeklyAdRow[] => {
    if (!autoGenWeekly) {
      return weeklyCampaignReport.rows;
    }

    const filteredDaily = filterReportsByDate(dailyReports, weeklyFromStr, weeklyToStr);

    // Map daily reports to WeeklyAdRow
    return filteredDaily.map((report) => ({
      id: report.id,
      day: report.day,
      dayFrom: report.day,
      dayTo: report.day,
      adName: report.adName || '',
      adType: report.adType || '',
      platforms: report.platforms || [],
      results: String(report.results || ''),
      costPerResult: String(report.costPerResult || ''),
      amountSpent: String(report.amountSpent || ''),
      action: report.action || '',
      photoUrl: report.photoUrl || ''
    }));
  };

  useEffect(() => {
    if (!isClient) return;

    const hasDailyReports = shareConfig.shareDaily && dailyReports.length > 0;
    const hasWeeklyReports = shareConfig.shareWeekly && getWeeklyRows().length > 0;

    if (activeTab === 'daily' && !hasDailyReports && hasWeeklyReports) {
      setActiveTab('weekly');
    }
    if (activeTab === 'weekly' && !hasWeeklyReports && hasDailyReports) {
      setActiveTab('daily');
    }
  }, [isClient, shareConfig, dailyReports, weeklyCampaignReport, autoGenWeekly, weeklyFromStr, weeklyToStr, activeTab]);

  // Toggle Auto Gen Switch with Keep vs Clear choice modal
  const handleToggleAutoGen = () => {
    if (!canEditMediaBuyerReports) return;
    if (!autoGenWeekly) {
      // Enabling auto-gen
      setAutoGenWeekly(true);
      saveAutoGenConfig(true, weeklyFromStr, weeklyToStr);
      showBanner(t('تم تفعيل سحب البيانات التلقائي من التقرير اليومي.'));
    } else {
      // Disabling auto-gen, show choice modal
      setShowAutoGenToggleModal(true);
    }
  };

  const handleConfirmAutoGenToggleKeep = () => {
    if (!canEditMediaBuyerReports) return;
    const generatedRows = getWeeklyRows();
    const updatedReport = {
      ...weeklyCampaignReport,
      rows: generatedRows,
      updatedAt: new Date().toISOString()
    };
    setWeeklyCampaignReport(updatedReport);
    void saveClientData('reports.weekly-campaign', { clientId: selectedClientId }, updatedReport);
    setAutoGenWeekly(false);
    saveAutoGenConfig(false, weeklyFromStr, weeklyToStr);
    setShowAutoGenToggleModal(false);
    showBanner(t('تم إيقاف السحب التلقائي مع الاحتفاظ بالبيانات الحالية.'));
  };

  const handleConfirmAutoGenToggleClear = () => {
    if (!canEditMediaBuyerReports) return;
    const updatedReport = {
      ...weeklyCampaignReport,
      rows: [],
      updatedAt: new Date().toISOString()
    };
    setWeeklyCampaignReport(updatedReport);
    void saveClientData('reports.weekly-campaign', { clientId: selectedClientId }, updatedReport);
    setAutoGenWeekly(false);
    saveAutoGenConfig(false, weeklyFromStr, weeklyToStr);
    setShowAutoGenToggleModal(false);
    showBanner(t('تم إيقاف السحب التلقائي ومسح البيانات المستوردة.'));
  };

  // Manual import in weekly report (from daily logs with flexible date filtering)
  const handleManualImportFromDaily = () => {
    if (!canEditMediaBuyerReports) return;
    const filteredDaily = filterReportsByDate(dailyReports, weeklyFromStr, weeklyToStr);

    if (filteredDaily.length === 0) {
      showAlert(t("لا توجد تقارير يومية في الفترة المحددة."));
      return;
    }

    const importedRows: WeeklyAdRow[] = filteredDaily.map((report) => ({
      id: `imported_${report.id}_${Date.now()}`,
      day: report.day,
      dayFrom: report.day,
      dayTo: report.day,
      adName: report.adName || '',
      adType: report.adType || '',
      platforms: report.platforms || [],
      results: String(report.results || ''),
      costPerResult: String(report.costPerResult || ''),
      amountSpent: String(report.amountSpent || ''),
      action: report.action || '',
      photoUrl: report.photoUrl || ''
    }));

    const updatedReport = {
      ...weeklyCampaignReport,
      rows: [...weeklyCampaignReport.rows, ...importedRows],
      updatedAt: new Date().toISOString()
    };
    setWeeklyCampaignReport(updatedReport);
    void saveClientData('reports.weekly-campaign', { clientId: selectedClientId }, updatedReport);
    showBanner(language === 'en' ? `Successfully imported ${filteredDaily.length} daily reports into the weekly report!` : `تم استيراد ${filteredDaily.length} من تقارير اليومية إلى التقرير الأسبوعي بنجاح!`);
  };

  // Export Weekly Campaign Report to CSV with UTF-8 BOM
  const handleExportCSV = () => {
    const rowsToExport = getWeeklyRows();
    if (rowsToExport.length === 0) {
      showAlert(t("لا يوجد بيانات لتصديرها."));
      return;
    }

    const headers = language === 'en' 
      ? ["Day From", "Day To", "Ad Name", "Ad Type", "Platforms", "Results", "Cost/Result", "Amount Spent", "Action Required"]
      : ["من تاريخ (Day From)", "إلى تاريخ (Day To)", "اسم الإعلان (Ad Name)", "نوع الإعلان (Ad Type)", "المنصات (Platforms)", "النتائج (Results)", "تكلفة النتيجة (Cost/Result)", "المبلغ المصروف (Amount Spent)", "الإجراء (Action)"];
    
    const csvRows = [
      headers.join(","),
      ...rowsToExport.map(row => {
        const platformsStr = row.platforms.join(" | ");
        return [
          `"${row.dayFrom || row.day || ''}"`,
          `"${row.dayTo || row.day || ''}"`,
          `"${(row.adName || '').replace(/"/g, '""')}"`,
          `"${row.adType || ''}"`,
          `"${platformsStr}"`,
          `"${row.results || ''}"`,
          `"${row.costPerResult || ''}"`,
          `"${row.amountSpent || ''}"`,
          `"${(row.action || '').replace(/"/g, '""')}"`
        ].join(",");
      })
    ];

    const csvContent = "\uFEFF" + csvRows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", language === 'en' ? `Weekly_Ad_Performance_Report_${clientName}_${new Date().toISOString().split('T')[0]}.csv` : `تقرير_أداء_الإعلانات_الأسبوعي_${clientName}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- Campaign Stats Table Management ---
  const handleAddWeeklyAdRow = () => {
    if (!canEditMediaBuyerReports) return;
    const newRow: WeeklyAdRow = {
      id: `row_${Date.now()}_${Math.random()}`,
      day: new Date().toISOString().split('T')[0],
      dayFrom: new Date().toISOString().split('T')[0],
      dayTo: new Date().toISOString().split('T')[0],
      adName: '',
      adType: 'whats app Camp',
      platforms: [],
      results: '',
      costPerResult: '',
      amountSpent: '',
      action: '',
      photoUrl: ''
    };
    setWeeklyCampaignReport(prev => ({
      ...prev,
      rows: [...prev.rows, newRow]
    }));
  };

  const handleRemoveWeeklyAdRow = (rowId: string) => {
    if (!canEditMediaBuyerReports) return;
    setWeeklyCampaignReport(prev => ({
      ...prev,
      rows: prev.rows.filter(r => r.id !== rowId)
    }));
  };

  const handleUpdateAdRowField = (rowId: string, field: keyof WeeklyAdRow, val: any) => {
    if (!canEditMediaBuyerReports) return;
    setWeeklyCampaignReport(prev => {
      const updatedRows = prev.rows.map(r => {
        if (r.id === rowId) {
          let updatedRow = { ...r, [field]: val };
          if (field === 'costPerResult') {
            const currentClient = clients.find(c => c.id === selectedClientId);
            if (currentClient) {
              const budgetAmount = clientBudget?.amount || 0;

              // Sum of all other rows' costPerResult
              const otherReports = prev.rows.filter(o => o.id !== rowId);
              const otherSpent = otherReports.reduce((sum, o) => sum + (parseFloat(o.costPerResult) || 0), 0);

              const cost = parseFloat(val) || 0;
              const remaining = Math.max(0, budgetAmount - otherSpent - cost);
              updatedRow.amountSpent = String(remaining);
            }
          }
          return updatedRow;
        }
        return r;
      });
      return { ...prev, rows: updatedRows };
    });
  };



  const handleSaveWeeklyCampaignReport = () => {
    if (!canEditMediaBuyerReports) return;
    const updated = {
      ...weeklyCampaignReport,
      updatedAt: new Date().toISOString()
    };
    setWeeklyCampaignReport(updated);
    void saveClientData('reports.weekly-campaign', { clientId: selectedClientId }, updated);
    showBanner(t('تم حفظ جدول ميزانية ونتائج الإعلانات الأسبوعي بنجاح.'));
  };

  // --- AM Questionnaire Management ---
  const persistQuestionnaireReports = (records: AMWeeklyQuestionnaireRecord[]) => {
    setQuestionnaireReports(records);
    void saveClientData('reports.questionnaires', { clientId: selectedClientId }, records);
  };

  const handleSelectQuestionnaireReport = (reportId: string) => {
    const selected = questionnaireReports.find((report) => report.id === reportId);
    if (!selected) return;
    setActiveQuestionnaireId(reportId);
    setQuestionnaire(selected);
  };

  const handleCreateQuestionnaireReport = () => {
    if (!canEditQuestionnaire) return;
    const record = createQuestionnaireRecord(
      {
        fromStr: weeklyFromStr || '',
        toStr: weeklyToStr || ''
      },
      `AM Weekly Report - ${new Date().toISOString().split('T')[0]}`
    );
    const updated = [record, ...questionnaireReports];
    persistQuestionnaireReports(updated);
    setActiveQuestionnaireId(record.id);
    setQuestionnaire(record);
    showBanner(t('تم إنشاء تقرير AM أسبوعي جديد.'));
  };

  const handleDeleteQuestionnaireReport = () => {
    if (!canEditQuestionnaire || !activeQuestionnaireId) return;
    const nextReports = questionnaireReports.filter((report) => report.id !== activeQuestionnaireId);
    persistQuestionnaireReports(nextReports);
    const nextActive = nextReports[0];
    setActiveQuestionnaireId(nextActive?.id || '');
    setQuestionnaire(nextActive || createEmptyQuestionnaire());
    showBanner(t('تم حذف تقرير AM المحدد.'));
  };

  const handleSaveQuestionnaire = () => {
    if (!canEditQuestionnaire) return;
    const existing = questionnaireReports.find((report) => report.id === activeQuestionnaireId);
    const updated: AMWeeklyQuestionnaireRecord = {
      id: activeQuestionnaireId || `am_report_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: `AM Weekly Report - ${questionnaire.toStr || questionnaire.fromStr || new Date().toISOString().split('T')[0]}`,
      createdAt: existing?.createdAt || new Date().toISOString(),
      ...questionnaire,
      updatedAt: new Date().toISOString()
    };
    const updatedRecords = existing
      ? questionnaireReports.map((report) => report.id === updated.id ? updated : report)
      : [updated, ...questionnaireReports];
    setQuestionnaire(updated);
    setActiveQuestionnaireId(updated.id);
    persistQuestionnaireReports(updatedRecords);
    showBanner(t('تم حفظ التقرير الأسبوعي والاستقصائي للأكونت مانجر بنجاح.'));
  };

  // Determine accent color matching client brand
  const getCompanyInfo = () => {
    if (isClient) {
      return companies.find(c => c.id === currentUser.companyId);
    }
    const currentClient = clients.find(c => c.id === selectedClientId);
    if (!currentClient) return undefined;
    return companies.find(c => c.id === currentClient.companyId);
  };
  const companyInfo = getCompanyInfo();
  const accentColor = companyInfo?.color || '#F59E0B';

  // Currency mapping per company
  const getCompanyCurrency = (): { code: 'USD' | 'EGP'; symbol: string } => {
    const companyId = companyInfo?.id || '';
    if (companyId === 'adzonaa') return { code: 'USD', symbol: '$' };
    if (companyId === 'brinkaa') return { code: 'EGP', symbol: language === 'en' ? 'EGP' : 'ج.م' };
    if (companyId === 'logfilm') return { code: 'EGP', symbol: language === 'en' ? 'EGP' : 'ج.م' };
    return { code: 'USD', symbol: '$' };
  };
  const companyCurrency = getCompanyCurrency();
  const currencySymbol = companyCurrency.symbol;

  const clientName = clients.find(c => c.id === selectedClientId)?.name || t('العميل');
  const selectableClients = clients.filter(client => !client.isDeleted && !client.isArchived);
  const selectorClients = selectableClients.filter((client) => selectedCompanyFilterId === 'all' || client.companyId === selectedCompanyFilterId);
  const weeklyRows = getWeeklyRows();
  const showDailyTab = !isClient || (shareConfig.shareDaily && dailyReports.length > 0);
  const showWeeklyTab = !isClient || (shareConfig.shareWeekly && weeklyRows.length > 0);
  const showClientEmptyState = isClient && !showDailyTab && !showWeeklyTab;

  // Toggle helpers for platforms
  const handleTogglePlatform = (rowId: string, platform: string) => {
    if (!canEditMediaBuyerReports) return;
    const row = weeklyCampaignReport.rows.find(r => r.id === rowId);
    if (!row) return;
    const isPresent = row.platforms.includes(platform);
    const updatedPlatforms = isPresent
      ? row.platforms.filter(p => p !== platform)
      : [...row.platforms, platform];
    handleUpdateAdRowField(rowId, 'platforms', updatedPlatforms);
  };

  if (loading && clients.length === 0) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
          className="h-12 w-12 rounded-full border-4 border-app-border border-t-app-text"
        />
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6 pb-12 text-start font-sans md:space-y-8 md:pb-16" dir={language === 'en' ? 'ltr' : 'rtl'}>
      
      {/* Save Success Banner */}
      <AnimatePresence>
        {saveSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4 text-emerald-400 shadow-lg font-bold"
          >
            <CheckCircle2 className="h-5.5 w-5.5 text-emerald-400" />
            <span>{saveSuccess}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Title Header */}
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between border-b border-app-border pb-6">
        <div>
          <h1 className="flex items-start gap-3 text-2xl font-black leading-tight tracking-tight text-app-text sm:text-3xl xl:text-4xl">
            <BarChart className="h-8 w-8 shrink-0 text-app-muted xl:h-9 xl:w-9" />
            <span>{isClient ? t('تقارير الأداء والحملات') : t('إدارة ومشاركة تقارير العملاء')}</span>
          </h1>
          <p className="mt-2 text-app-muted text-sm font-bold">
            {isClient 
              ? t('تصفح التقارير اليومية والأسبوعية واستقصاء الأداء المعتمد من الأكونت مانجر وتيم الميديا باير.') 
              : t('قم بملء التقارير الأسبوعية واستقصاء الأداء وضبط خيارات ما يراه العميل.')}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Company + Client Filters */}
          {!isClient && !overrideClientId && selectableClients.length > 0 && (
            <>
              <div className="flex items-center gap-3 bg-app-card border border-app-border rounded-2xl px-4 py-2 text-app-text">
                <span className="text-xs font-bold text-app-dim whitespace-nowrap">{language === 'en' ? 'Company:' : 'الشركة:'}</span>
                <div className="relative">
                  <select
                    value={selectedCompanyFilterId}
                    onChange={(e) => {
                      const companyId = e.target.value;
                      setSelectedCompanyFilterId(companyId);
                       const nextClient = selectableClients.find((client) => companyId === 'all' || client.companyId === companyId);
                       setSelectedClientId(nextClient?.id || '');
                    }}
                    className="bg-transparent text-sm font-bold pr-8 pl-2 py-1 outline-none appearance-none cursor-pointer text-app-text"
                  >
                    <option value="all" className="bg-app-card text-app-text">{language === 'en' ? 'All companies' : 'كل الشركات'}</option>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id} className="bg-app-card text-app-text">
                        {company.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none text-app-muted" />
                </div>
              </div>

              <div className="flex items-center gap-3 bg-app-card border border-app-border rounded-2xl px-4 py-2 text-app-text">
                <span className="text-xs font-bold text-app-dim whitespace-nowrap">{language === 'en' ? 'Client:' : 'العميل:'}</span>
                <div className="relative">
                  <select
                    value={selectedClientId}
                    onChange={(e) => {
                      const clientId = e.target.value;
                      setSelectedClientId(clientId);
                      const client = selectableClients.find(item => String(item.id) === String(clientId));
                      if (client) setSelectedCompanyFilterId(client.companyId);
                    }}
                    className="bg-transparent text-sm font-bold pr-8 pl-2 py-1 outline-none appearance-none cursor-pointer text-app-text"
                  >
                    {selectorClients.map(c => (
                      <option key={c.id} value={c.id} className="bg-app-card text-app-text">
                        {c.name} ({companies.find(x => x.id === c.companyId)?.name})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none text-app-muted" />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* AM/Admin Controls: Share Configs PANEL */}
      {!isClient && canManageReportSharing && (
        <div className="rounded-[2rem] border border-app-border bg-app-card p-6 md:p-8 shadow-xl space-y-4">
          <h3 className="text-lg font-black text-app-text flex items-center gap-2">
            <span>⚙️</span> {t('خيارات مشاركة التقارير مع العميل')} ({clientName})
          </h3>
          <p className="text-xs text-app-muted leading-relaxed font-bold">
            {t('اختر ما يمكن للعميل تصفحه عند دخوله لصفحة التقارير الخاصة به.')}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {/* Share Daily */}
            <button
              onClick={() => handleSaveShareConfig({ ...shareConfig, shareDaily: !shareConfig.shareDaily })}
              className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                shareConfig.shareDaily 
                  ? 'bg-indigo-600/10 border-indigo-500/50 text-indigo-400 font-bold' 
                  : 'bg-app-surface border-app-border text-app-muted hover:text-app-text'
              }`}
            >
              <div className="flex items-center gap-3">
                {shareConfig.shareDaily ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                <div className="text-start">
                  <p className="font-extrabold text-xs text-app-text">{t('التقرير اليومي (Daily)')}</p>
                  <p className="text-[9px] text-app-dim mt-0.5">{t('تقارير حملات الميديا باير اليومية')}</p>
                </div>
              </div>
              <div className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                shareConfig.shareDaily ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-app-border'
              }`}>
                {shareConfig.shareDaily && <Check className="h-3.5 w-3.5" />}
              </div>
            </button>

            {/* Share Weekly */}
            <button
              onClick={() => handleSaveShareConfig({ ...shareConfig, shareWeekly: !shareConfig.shareWeekly })}
              className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${
                shareConfig.shareWeekly 
                  ? 'bg-indigo-600/10 border-indigo-500/50 text-indigo-400 font-bold' 
                  : 'bg-app-surface border-app-border text-app-muted hover:text-app-text'
              }`}
            >
              <div className="flex items-center gap-3">
                {shareConfig.shareWeekly ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                <div className="text-start">
                  <p className="font-extrabold text-xs text-app-text">{t('التقرير الأسبوعي (Weekly)')}</p>
                  <p className="text-[9px] text-app-dim mt-0.5">{t('جدول الأداء الأسبوعي واستقصاء AM')}</p>
                </div>
              </div>
              <div className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                shareConfig.shareWeekly ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-app-border'
              }`}>
                {shareConfig.shareWeekly && <Check className="h-3.5 w-3.5" />}
              </div>
            </button>


          </div>
        </div>
      )}

      {/* Tab Selectors */}
      <div className="flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-app-border bg-app-card p-1 custom-scrollbar sm:w-fit">
        {showDailyTab && (
          <button
            onClick={() => setActiveTab('daily')}
            className={`relative shrink-0 rounded-xl px-5 py-3 text-sm font-extrabold transition-all ${
              activeTab === 'daily' ? 'text-app-text' : 'text-app-dim hover:text-app-muted'
            }`}
          >
            📊 {t('تقارير الميديا باير اليومية')}
            {activeTab === 'daily' && showDailyTab && (
              <motion.div layoutId="activeTabIndicator" className="absolute bottom-1 left-4 right-4 h-0.5" style={{ backgroundColor: accentColor }} />
            )}
          </button>
        )}

        {showWeeklyTab && (
          <button
            onClick={() => setActiveTab('weekly')}
            className={`relative shrink-0 rounded-xl px-5 py-3 text-sm font-extrabold transition-all ${
              activeTab === 'weekly' ? 'text-app-text' : 'text-app-dim hover:text-app-muted'
            }`}
          >
            📈 {t('أداء الإعلانات الأسبوعي')}
            {activeTab === 'weekly' && showWeeklyTab && (
              <motion.div layoutId="activeTabIndicator" className="absolute bottom-1 left-4 right-4 h-0.5" style={{ backgroundColor: accentColor }} />
            )}
          </button>
        )}

        {!isClient && (
          <button
            onClick={() => setActiveTab('qualitative')}
            className={`relative shrink-0 rounded-xl px-5 py-3 text-sm font-extrabold transition-all ${
              activeTab === 'qualitative' ? 'text-app-text' : 'text-app-dim hover:text-app-muted'
            }`}
          >
            📝 {t('تقرير الأكونت مانجر (AM Weekly)')}
            {activeTab === 'qualitative' && !isClient && (
              <motion.div layoutId="activeTabIndicator" className="absolute bottom-1 left-4 right-4 h-0.5" style={{ backgroundColor: accentColor }} />
            )}
          </button>
        )}
      </div>

      {/* TAB CONTENT AREAS */}
      <div className="space-y-6">
        {showClientEmptyState && (
          <div className="rounded-[2rem] border border-app-border bg-app-card p-10 text-center shadow-xl">
            <BarChart className="h-10 w-10 mx-auto text-app-dim opacity-30 mb-3" />
            <p className="text-sm font-black text-app-muted">
              {language === 'en' ? 'No reports are available yet.' : 'لا توجد تقارير متاحة حالياً.'}
            </p>
          </div>
        )}

        {/* Tab 1: Daily Reports View */}
        {activeTab === 'daily' && showDailyTab && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {dailyReports.length === 0 ? (
              <div className="rounded-[2.5rem] border border-app-border bg-app-card p-16 text-center space-y-4 shadow-xl">
                <BarChart className="h-12 w-12 mx-auto text-app-dim opacity-30" />
                <h3 className="text-lg font-bold text-app-text">{t('لا توجد تقارير يومية مضافة')}</h3>
                <p className="text-xs text-app-muted max-w-sm mx-auto leading-relaxed font-bold">
                  {t('سيتم ترحيل تقارير الحملات اليومية هنا بمجرد إدراجها من قبل فريق الـ Media Buyer.')}
                </p>
              </div>
            ) : (
              <div className="rounded-3xl border border-app-border bg-app-card overflow-hidden shadow-xl">
                <div className="p-6 border-b border-app-border/40 flex justify-between items-center bg-app-surface/20">
                  <h4 className="font-extrabold text-app-text">{t('سجل الحملات اليومي للعميل')}</h4>
                  <span className="text-xs bg-app-surface border border-app-border px-3 py-1 rounded-lg font-bold text-app-text">
                    {dailyReports.length} {t('تقارير')}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-xs text-start">
                     <thead>
                       <tr className="bg-app-surface border-b border-app-border font-bold text-app-muted text-[10px] uppercase tracking-wider">
                         <th className="p-4 border-l border-app-border/20">{t('تاريخ التقرير')}</th>
                         <th className="p-4 border-l border-app-border/20">{t('اسم الإعلان')}</th>
                         <th className="p-4 border-l border-app-border/20">{t('نوع الإعلان')}</th>
                         <th className="p-4 border-l border-app-border/20">{t('المنصات')}</th>
                         <th className="p-4 border-l border-app-border/20 text-center">{t('النتائج')}</th>
                         <th className="p-4 border-l border-app-border/20 text-center">{t('تكلفة النتيجة')}</th>
                         <th className="p-4 text-center">{t('المبلغ المصروف')}</th>
                       </tr>
                     </thead>
                    <tbody className="divide-y divide-app-border/40 font-bold">
                      {dailyReports.map((report) => (
                        <tr key={report.id} className="hover:bg-white/[0.01] transition-colors">
                          <td className="p-4 border-l border-app-border/10 font-mono text-app-text">{report.day}</td>
                          <td className="p-4 border-l border-app-border/10 text-app-text">{report.adName}</td>
                          <td className="p-4 border-l border-app-border/10 text-app-muted">{report.adType}</td>
                          <td className="p-4 border-l border-app-border/10">
                            <div className="flex gap-1.5 flex-wrap">
                              {report.platforms?.map((p: string) => (
                                <span key={p} className="bg-app-surface text-app-text border border-app-border px-2 py-0.5 rounded text-[9px] font-mono">
                                  {p}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="p-4 border-l border-app-border/10 text-center text-app-text font-mono">{report.results}</td>
                          <td className="p-4 border-l border-app-border/10 text-center text-emerald-400 font-mono">
                            {report.costPerResult} {currencySymbol}
                          </td>
                          <td className="p-4 text-center text-amber-500 font-mono">
                            {report.amountSpent?.toLocaleString()} {currencySymbol}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* Tab 2: Weekly Performance Campaign */}
        {activeTab === 'weekly' && showWeeklyTab && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            {/* Weekly performance main display */}
            <div className="relative overflow-hidden rounded-[2rem] border border-app-border bg-app-card p-4 text-app-text shadow-2xl sm:p-6 xl:rounded-[2.5rem] xl:p-8">
              <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-amber-500 via-orange-500 to-red-500" />
              
              {/* Header block */}
              <div className="w-full bg-app-surface/60 text-center py-4 rounded-2xl mb-6 border border-app-border flex flex-col sm:flex-row items-center justify-between px-6 gap-4">
                <div className="text-start">
                  <h3 className="text-xl font-black text-app-text tracking-wider font-sans">
                    {language === 'en' ? 'Weekly report for client' : 'التقرير الأسبوعي للعميل'}
                  </h3>
                  <h4 className="text-sm font-extrabold text-app-muted font-sans mt-0.5">{language === 'en' ? 'Ads Performance' : 'أداء الإعلانات'}</h4>
                </div>

                {!isClient && (
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="flex h-10 items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 text-xs font-black transition-all shadow font-sans"
                  >
                    <Download className="h-4 w-4" />
                    {t('تنزيل كملف CSV (Excel)')}
                  </button>
                )}
              </div>

              {/* Auto-Generation & Flexible Dates range filtering Controls (AM/Admin Only) */}
              {canEditMediaBuyerReports && (
                <div className="mb-6 p-5 rounded-2xl border border-app-border bg-app-surface/40 flex flex-col md:flex-row md:items-center justify-between gap-4 font-sans text-start">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-black text-app-muted">{t('توليد التقرير الأسبوعي تلقائياً:')}</span>
                    <button
                      onClick={handleToggleAutoGen}
                      dir="ltr"
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        autoGenWeekly ? 'bg-indigo-600' : 'bg-app-surface'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          autoGenWeekly ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <span className="text-xs font-bold text-app-text">
                      {autoGenWeekly ? t('توليد تلقائي من تقارير الميديا باير اليومية') : t('تعديل يدوي')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono">
                    <span className="text-xs font-black text-app-muted font-sans">{t('الفترة من:')}</span>
                    <input
                      type="date"
                      value={weeklyFromStr}
                      onChange={(e) => {
                        setWeeklyFromStr(e.target.value);
                        saveAutoGenConfig(autoGenWeekly, e.target.value, weeklyToStr);
                      }}
                      className="bg-app-card border border-app-border rounded-xl px-3 py-1.5 text-xs text-app-text font-bold text-center outline-none"
                    />
                    <span className="text-xs text-app-muted font-sans font-bold">{t('إلى:')}</span>
                    <input
                      type="date"
                      value={weeklyToStr}
                      onChange={(e) => {
                        setWeeklyToStr(e.target.value);
                        saveAutoGenConfig(autoGenWeekly, weeklyFromStr, e.target.value);
                      }}
                      className="bg-app-card border border-app-border rounded-xl px-3 py-1.5 text-xs text-app-text font-bold text-center outline-none"
                    />
                    {!autoGenWeekly && (
                      <button
                        type="button"
                        onClick={handleManualImportFromDaily}
                        className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold font-sans transition-all shadow"
                      >
                        {t('استيراد البيانات الحالية')}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Informative Alert for Auto-Generation (Visible to anyone if ON) */}
              {autoGenWeekly && (
                <div className="mb-6 p-4 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 text-indigo-600 dark:text-indigo-300 text-xs font-bold flex items-center gap-3">
                  <Info className="h-5 w-5 shrink-0 text-indigo-400" />
                  <span>
                    {t('هذا التقرير يتم توليده تلقائياً بناءً على تقارير فريق الـ Media Buyers اليومية المضافة للعميل')}
                    {weeklyFromStr || weeklyToStr ? ` ${t('في الفترة المحددة.')}` : ` ${t('(كل السجلات مفعّلة لعدم تحديد نطاق تاريخ).')}`}
                  </span>
                </div>
              )}

              {/* Table rendering */}
              <div className="overflow-x-auto border border-app-border rounded-2xl bg-app-surface/20">
                <table className="w-full min-w-[1080px] border-collapse text-xs text-start">
                  <thead>
                    <tr className="bg-app-surface text-app-text border-b border-app-border text-center text-sm font-black">
                      <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Day From' : 'من يوم'}</th>
                      <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Day To' : 'إلى يوم'}</th>
                      <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Ad Name' : 'اسم الإعلان'}</th>
                      <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Ad Type' : 'نوع الإعلان'}</th>
                      <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Platforms' : 'المنصات'}</th>
                      <th className="py-4 px-3 border-l border-app-border min-w-[130px]">{language === 'en' ? 'Results' : 'النتائج'}</th>
                      <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Cost/Result' : 'تكلفة النتيجة'} ({currencySymbol})</th>
                      <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Amount Spent' : 'المبلغ المصروف'} ({currencySymbol})</th>
                      <th className="py-4 px-3 border-l border-app-border min-w-[170px]">{language === 'en' ? 'Action' : 'الإجراء'}</th>
                      {canEditMediaBuyerReports && !autoGenWeekly && <th className="py-4 px-3">{t('حذف')}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-border/40 font-bold text-center text-app-text">
                    {getWeeklyRows().map((row) => (
                      <tr key={row.id} className="hover:bg-white/[0.01] transition-colors align-middle">
                        
                        {/* Day From */}
                        <td className="p-3 border-l border-app-border font-mono">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            row.dayFrom || row.day || '—'
                          ) : (
                            <input
                              type="date"
                              value={row.dayFrom || row.day || ''}
                              onChange={(e) => handleUpdateAdRowField(row.id, 'dayFrom', e.target.value)}
                              className="bg-app-card border border-app-border px-2 py-1 rounded text-xs text-app-text text-center font-mono w-28"
                            />
                          )}
                        </td>

                        {/* Day To */}
                        <td className="p-3 border-l border-app-border font-mono">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            row.dayTo || row.day || '—'
                          ) : (
                            <input
                              type="date"
                              value={row.dayTo || row.day || ''}
                              onChange={(e) => handleUpdateAdRowField(row.id, 'dayTo', e.target.value)}
                              className="bg-app-card border border-app-border px-2 py-1 rounded text-xs text-app-text text-center font-mono w-28"
                            />
                          )}
                        </td>

                        {/* Ad Name */}
                        <td className="p-3 border-l border-app-border text-start min-w-[150px]">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            row.adName || '—'
                          ) : (
                            <input
                              type="text"
                              value={row.adName}
                              onChange={(e) => handleUpdateAdRowField(row.id, 'adName', e.target.value)}
                              className="bg-app-card border border-app-border px-3 py-1 rounded text-xs text-app-text w-full text-start"
                              placeholder={t("أدخل اسم الإعلان...")}
                            />
                          )}
                        </td>

                        {/* Ad Type */}
                        <td className="p-3 border-l border-app-border font-sans text-xs">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            <div className="flex justify-center gap-1 flex-wrap">
                              {(row.adType ? row.adType.split(',').map((s: string) => s.trim()).filter(Boolean) : []).map((adT: string) => (
                                <span key={adT} className="bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded text-[10px] text-emerald-700 dark:text-emerald-400 font-sans">
                                  {adT}
                                </span>
                              ))}
                              {(!row.adType || row.adType.trim() === '') && <span className="text-app-dim text-xs">—</span>}
                            </div>
                          ) : (
                            <div className="flex flex-col gap-1 items-start text-[10px] font-sans px-1">
                              {['Page like', 'Visit profile', 'Engagement', 'Send messages', 'Whatsapp campaign', 'Lead generation'].map(type => {
                                const activeTypes = row.adType ? row.adType.split(',').map((s: string) => s.trim()) : [];
                                const active = activeTypes.includes(type);
                                return (
                                  <label key={type} className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={active}
                                      onChange={() => {
                                        const nextTypes = active
                                          ? activeTypes.filter((t: string) => t !== type)
                                          : [...activeTypes, type];
                                        handleUpdateAdRowField(row.id, 'adType', nextTypes.filter(Boolean).join(', '));
                                      }}
                                      className="rounded bg-app-card border-app-border h-3 w-3 text-emerald-600 focus:ring-0"
                                    />
                                    <span className={active ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-app-muted'}>{type}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </td>

                        {/* Platforms */}
                        <td className="p-3 border-l border-app-border">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            <div className="flex justify-center gap-1 flex-wrap">
                              {row.platforms.map(p => (
                                <span key={p} className="bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded text-[10px] text-indigo-600 dark:text-indigo-300 font-sans">
                                  {p}
                                </span>
                              ))}
                              {row.platforms.length === 0 && <span className="text-app-dim text-xs">—</span>}
                            </div>
                          ) : (
                            <div className="flex flex-col gap-1 items-start text-[10px] font-sans px-1">
                              {['Facebook', 'TikTok', 'Instagram', 'YouTube', 'WhatsApp'].map(plat => {
                                const active = row.platforms.includes(plat);
                                return (
                                  <label key={plat} className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={active}
                                      onChange={() => handleTogglePlatform(row.id, plat)}
                                      className="rounded bg-app-card border-app-border h-3 w-3 text-indigo-600 focus:ring-0"
                                    />
                                    <span className={active ? 'text-indigo-400 font-bold' : 'text-app-muted'}>{plat}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </td>

                        {/* Results */}
                        <td className="p-3 border-l border-app-border font-mono text-sm min-w-[130px]">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            row.results || '—'
                          ) : (
                            <input
                              type="number"
                              step="any"
                              value={row.results}
                              onChange={(e) => handleUpdateAdRowField(row.id, 'results', e.target.value)}
                              className="bg-app-card border border-app-border px-2 py-1 rounded text-xs text-app-text text-center font-mono w-28"
                              placeholder="0"
                              dir="ltr"
                            />
                          )}
                        </td>

                        {/* Cost/Result */}
                        <td className="p-3 border-l border-app-border font-mono text-sm text-emerald-400">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            row.costPerResult ? `${currencySymbol} ${row.costPerResult}` : '—'
                          ) : (
                            <div className="flex items-center gap-1 bg-app-card border border-app-border px-2 py-1 rounded text-xs">
                              <span className="text-emerald-400 font-mono font-bold">{currencySymbol}</span>
                              <input
                                type="number"
                                step="any"
                                value={row.costPerResult}
                                onChange={(e) => handleUpdateAdRowField(row.id, 'costPerResult', e.target.value)}
                                className="bg-transparent border-0 p-0 text-xs text-app-text text-center font-mono w-16 outline-none"
                                placeholder="0.0"
                                dir="ltr"
                              />
                            </div>
                          )}
                        </td>

                        {/* Amount Spent */}
                        <td className="p-3 border-l border-app-border font-mono text-sm text-amber-500">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            row.amountSpent ? `${currencySymbol} ${row.amountSpent}` : '—'
                          ) : (
                            <span className="font-mono text-app-text whitespace-nowrap text-xs">
                              {parseFloat(row.amountSpent || '0').toLocaleString()} {currencySymbol}
                            </span>
                          )}
                        </td>

                        {/* Action */}
                        <td className="p-3 border-l border-app-border text-start min-w-[170px] text-sm font-bold">
                          {!canEditMediaBuyerReports || autoGenWeekly ? (
                            row.action || '—'
                          ) : (
                            <select
                              value={row.action}
                              onChange={(e) => handleUpdateAdRowField(row.id, 'action', e.target.value)}
                              className="bg-app-card border border-app-border px-2 py-1 rounded text-xs text-app-text cursor-pointer"
                            >
                              <option value="">— Action —</option>
                              <option value="Closed">{language === 'en' ? 'Closed' : 'مغلق'}</option>
                              <option value="New Creative">{language === 'en' ? 'New Creative' : 'تصميم جديد'}</option>
                              <option value="New Copy Write">{language === 'en' ? 'New Copy' : 'نص إعلاني جديد'}</option>
                              <option value="Budget">{language === 'en' ? 'Budget' : 'الميزانية'}</option>
                            </select>
                          )}
                        </td>

                        {/* Remove Row Button */}
                        {canEditMediaBuyerReports && !autoGenWeekly && (
                          <td className="p-3 align-middle text-center">
                            <button
                              onClick={() => handleRemoveWeeklyAdRow(row.id)}
                              className="text-app-dim hover:text-rose-500 hover:bg-rose-500/10 p-2 rounded-xl transition-all"
                            >
                              <Trash2 className="h-4.5 w-4.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                    
                    {getWeeklyRows().length === 0 && (
                      <tr>
                        <td colSpan={isClient || autoGenWeekly ? 9 : 10} className="p-8 text-app-dim text-xs">
                          {t('لا توجد حملات أسبوعية مضافة لهذا العميل بعد.')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table Action Controls (AM Only) */}
              {canEditMediaBuyerReports && !autoGenWeekly && (
                <div className="flex gap-3 justify-end mt-4">
                  <button
                    onClick={handleAddWeeklyAdRow}
                    className="h-10 px-4 bg-app-surface hover:bg-app-bg text-app-text border border-app-border rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 font-sans"
                  >
                    <Plus className="h-4 w-4" />
                    {t('إضافة صف إعلان')}
                  </button>
                </div>
              )}

              {/* Save Button (AM Only) */}
              {canEditMediaBuyerReports && (
                <div className="flex justify-end pt-6 border-t border-app-border/20 mt-6">
                  <button
                    onClick={handleSaveWeeklyCampaignReport}
                    className="h-11 px-6 bg-amber-500 hover:bg-amber-600 text-black rounded-xl text-xs font-black transition-all flex items-center gap-2 font-sans shadow-lg shadow-amber-500/10"
                  >
                    <Save className="h-4.5 w-4.5" />
                    {t('حفظ تقرير أداء الإعلانات الأسبوعي')}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Tab 3: Account Manager Weekly Report Questionnaire */}
        {activeTab === 'qualitative' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="rounded-[2.5rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl relative overflow-hidden">
              {/* Image 3 Banner header */}
              <div className="w-full bg-app-surface/60 text-center py-4.5 rounded-2xl mb-8 border border-app-border">
                <h3 className="text-xl font-black text-amber-500 tracking-wider font-sans">
                  Account manager (Weekly report)
                </h3>
              </div>

              {!isClient && (
                <div className="mb-8 rounded-2xl border border-app-border bg-app-surface/40 p-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <span className="text-xs font-black text-app-muted whitespace-nowrap">AM reports history:</span>
                    {questionnaireReports.length > 0 ? (
                      <select
                        value={activeQuestionnaireId}
                        onChange={(e) => handleSelectQuestionnaireReport(e.target.value)}
                        className="h-10 min-w-[260px] rounded-xl border border-app-border bg-app-card px-3 text-xs font-bold text-app-text outline-none"
                      >
                        {questionnaireReports.map((report) => (
                          <option key={report.id} value={report.id}>
                            {report.title} {report.updatedAt ? `(${new Date(report.updatedAt).toLocaleDateString(language === 'en' ? 'en-GB' : 'ar-EG')})` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs font-bold text-app-dim">No saved AM reports yet.</span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {questionnaire.updatedAt && (
                      <span className="text-[10px] font-bold text-app-muted">
                        Last saved: {new Date(questionnaire.updatedAt).toLocaleString(language === 'en' ? 'en-GB' : 'ar-EG')}
                      </span>
                    )}
                    {canEditQuestionnaire && (
                      <>
                        {activeQuestionnaireId && (
                          <button
                            type="button"
                            onClick={handleDeleteQuestionnaireReport}
                            className="h-10 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-black text-rose-500 hover:bg-rose-600 hover:text-white transition-all flex items-center gap-1.5"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete report
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleCreateQuestionnaireReport}
                          className="h-10 rounded-xl bg-app-btn-bg px-4 text-xs font-black text-app-btn-text hover:bg-app-btn-hover transition-all flex items-center gap-1.5"
                        >
                          <Plus className="h-4 w-4" />
                          New AM report
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Date ranges and client selection labels */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 border-b border-app-border/40 pb-6">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-black text-app-muted whitespace-nowrap">{t('الفترة الزمنية للتقرير:')}</span>
                  {!canEditQuestionnaire ? (
                    <span className="text-sm font-black text-app-text font-mono">{t('من')} {questionnaire.fromStr || '—'} {t('إلى')} {questionnaire.toStr || '—'}</span>
                  ) : (
                    <div className="flex items-center gap-2 font-mono">
                      <input
                        type="date"
                        value={questionnaire.fromStr}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, fromStr: e.target.value }))}
                        className="bg-app-surface border border-app-border rounded-xl px-3 py-1.5 text-xs text-app-text font-bold text-center outline-none"
                      />
                      <span className="text-xs text-app-muted font-sans font-bold">{t('إلى')}</span>
                      <input
                        type="date"
                        value={questionnaire.toStr}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, toStr: e.target.value }))}
                        className="bg-app-surface border border-app-border rounded-xl px-3 py-1.5 text-xs text-app-text font-bold text-center outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 md:justify-end">
                  <span className="text-xs font-black text-app-muted">{t('اسم العميل:')}</span>
                  <span className="text-sm font-black text-app-text bg-app-surface border border-app-border/60 px-4 py-2 rounded-xl">
                    {clientName}
                  </span>
                </div>
              </div>

              {/* Questionnaire fields */}
              <div className="space-y-6">
                
                {/* 1. Week Conclusion */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 border-b border-app-border/20 pb-4">
                  <div className="lg:col-span-3 font-extrabold text-sm text-app-text self-center">
                    Week Conclusion ({t('ملخص الأسبوع الحالي')})
                  </div>
                  <div className="lg:col-span-9">
                    {!canEditQuestionnaire ? (
                      <p className="text-xs text-app-muted font-bold leading-relaxed">{renderTextWithLinks(questionnaire.weekConclusion) || '—'}</p>
                    ) : (
                      <textarea
                        rows={2}
                        value={questionnaire.weekConclusion}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, weekConclusion: e.target.value }))}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none text-app-text resize-none"
                        placeholder={t("ملخص عام للإجراءات الإدارية والحملات المنجزة...")}
                      />
                    )}
                  </div>
                </div>

                {/* 2. Objectives KPI Branding & Achievements */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 border-b border-app-border/20 pb-4">
                  <div className="lg:col-span-3 font-extrabold text-sm text-app-text">
                    KPI Branding & Achieved Goal (أهداف العلامة المحققة)
                  </div>
                  <div className="lg:col-span-9 space-y-3">
                    <div className="flex gap-4 items-center flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-app-dim">{t('أهداف Branding:')}</span>
                        {!canEditQuestionnaire ? (
                          <span className="text-xs text-app-text font-mono bg-app-surface border border-app-border/40 px-2.5 py-1 rounded">
                            {questionnaire.objKpiBranding || '—'}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={questionnaire.objKpiBranding}
                            onChange={(e) => setQuestionnaire(prev => ({ ...prev, objKpiBranding: e.target.value }))}
                            className="bg-app-surface border border-app-border rounded-lg px-2.5 py-1 text-xs text-app-text font-bold w-28 text-center outline-none"
                            placeholder={t("أدخل الرقم...")}
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-app-dim">{t('الوصول للهدف المنشود:')}</span>
                        {!canEditQuestionnaire ? (
                          <span className="text-xs text-app-text font-mono bg-app-surface border border-app-border/40 px-2.5 py-1 rounded">
                            {questionnaire.brandingAchieved || '—'}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={questionnaire.brandingAchieved}
                            onChange={(e) => setQuestionnaire(prev => ({ ...prev, brandingAchieved: e.target.value }))}
                            className="bg-app-surface border border-app-border rounded-lg px-2.5 py-1 text-xs text-app-text font-bold w-28 text-center outline-none"
                            placeholder={t("أدخل الرقم...")}
                          />
                        )}
                      </div>
                    </div>

                    <div>
                      {!canEditQuestionnaire ? (
                        questionnaire.brandingNotes && <p className="text-xs text-app-muted leading-relaxed font-bold bg-app-surface/20 p-3 rounded-xl">{t('ملاحظات:')} {renderTextWithLinks(questionnaire.brandingNotes)}</p>
                      ) : (
                        <input
                          type="text"
                          value={questionnaire.brandingNotes}
                          onChange={(e) => setQuestionnaire(prev => ({ ...prev, brandingNotes: e.target.value }))}
                          placeholder={t("ملاحظات أهداف التوعية والعلامة التجارية (Notes)...")}
                          className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2 text-xs font-bold outline-none text-app-text"
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Objectives KPI Conversions & Achievements */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 border-b border-app-border/20 pb-4">
                  <div className="lg:col-span-3 font-extrabold text-sm text-app-text">
                    KPI Conversions & Achieved Goal ({t('أهداف المبيعات والتحويلات')})
                  </div>
                  <div className="lg:col-span-9 space-y-3">
                    <div className="flex gap-4 items-center flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-app-dim">{t('أهداف Conversions:')}</span>
                        {!canEditQuestionnaire ? (
                          <span className="text-xs text-app-text font-mono bg-app-surface border border-app-border/40 px-2.5 py-1 rounded">
                            {questionnaire.objKpiConversions || '—'}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={questionnaire.objKpiConversions}
                            onChange={(e) => setQuestionnaire(prev => ({ ...prev, objKpiConversions: e.target.value }))}
                            className="bg-app-surface border border-app-border rounded-lg px-2.5 py-1 text-xs text-app-text font-bold w-28 text-center outline-none"
                            placeholder={t("أدخل الرقم...")}
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs text-app-dim">{t('الوصول للمبيعات المطلوبة:')}</span>
                        {!canEditQuestionnaire ? (
                          <span className="text-xs text-app-text font-mono bg-app-surface border border-app-border/40 px-2.5 py-1 rounded">
                            {questionnaire.conversionsAchieved || '—'}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={questionnaire.conversionsAchieved}
                            onChange={(e) => setQuestionnaire(prev => ({ ...prev, conversionsAchieved: e.target.value }))}
                            className="bg-app-surface border border-app-border rounded-lg px-2.5 py-1 text-xs text-app-text font-bold w-28 text-center outline-none"
                            placeholder={t("أدخل الرقم...")}
                          />
                        )}
                      </div>
                    </div>

                    <div>
                      {!canEditQuestionnaire ? (
                        questionnaire.conversionsNotes && <p className="text-xs text-app-muted leading-relaxed font-bold bg-app-surface/20 p-3 rounded-xl">{t('ملاحظات:')} {renderTextWithLinks(questionnaire.conversionsNotes)}</p>
                      ) : (
                        <input
                          type="text"
                          value={questionnaire.conversionsNotes}
                          onChange={(e) => setQuestionnaire(prev => ({ ...prev, conversionsNotes: e.target.value }))}
                          placeholder={t("ملاحظات أهداف المبيعات وقياس العوائد (Notes)...")}
                          className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2 text-xs font-bold outline-none text-app-text"
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* 4. Customer Satisfaction Rate */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 border-b border-app-border/20 pb-4">
                  <div className="lg:col-span-3 font-extrabold text-sm text-app-text">
                    Customer Satisfaction Rate ({t('مستوى رضا العميل')} 10/10)
                  </div>
                  <div className="lg:col-span-9 space-y-3">
                    <div className="flex items-center gap-4">
                      {!canEditQuestionnaire ? (
                        <div className="flex items-center gap-2">
                          <span className="h-8 w-8 rounded-full bg-indigo-500 text-white font-extrabold text-sm flex items-center justify-center font-mono">{questionnaire.satisfactionRate}</span>
                          <span className="text-xs text-app-muted font-bold">{t('من 10 نقاط لمستوى الخدمة الإدارية')}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 w-full max-w-sm">
                          <input
                            type="range"
                            min="1"
                            max="10"
                            value={questionnaire.satisfactionRate}
                            onChange={(e) => setQuestionnaire(prev => ({ ...prev, satisfactionRate: parseInt(e.target.value) }))}
                            className="w-full accent-amber-500 cursor-pointer h-2 bg-app-surface border border-app-border rounded-lg appearance-none"
                          />
                          <span className="h-8 w-8 rounded-full bg-amber-500 text-black font-black flex items-center justify-center font-mono shrink-0">{questionnaire.satisfactionRate}</span>
                        </div>
                      )}
                    </div>

                    <div>
                      {!canEditQuestionnaire ? (
                        questionnaire.satisfactionNotes && <p className="text-xs text-app-muted leading-relaxed font-bold bg-app-surface/20 p-3 rounded-xl">{t('ملاحظات الرضا:')} {renderTextWithLinks(questionnaire.satisfactionNotes)}</p>
                      ) : (
                        <input
                          type="text"
                          value={questionnaire.satisfactionNotes}
                          onChange={(e) => setQuestionnaire(prev => ({ ...prev, satisfactionNotes: e.target.value }))}
                          placeholder={t("ملاحظات وتفاصيل تقييم الرضا (Notes)...")}
                          className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2 text-xs font-bold outline-none text-app-text"
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* 5. Strengths, Weaknesses, Recommendations */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-b border-app-border/20 pb-4">
                  
                  {/* Strength Points */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-app-dim">Strength Points ({t('نقاط القوة للعمل')}):</label>
                    {!canEditQuestionnaire ? (
                      <p className="text-xs text-app-muted font-bold bg-app-surface/50 p-4 rounded-xl leading-relaxed">{renderTextWithLinks(questionnaire.strengthPoints) || '—'}</p>
                    ) : (
                      <textarea
                        rows={3}
                        value={questionnaire.strengthPoints}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, strengthPoints: e.target.value }))}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none text-app-text resize-none font-sans"
                        placeholder={t("ما تميز به العمل هذا الأسبوع...")}
                      />
                    )}
                  </div>

                  {/* Weakness Points */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-app-dim">Weakness Points ({t('نقاط الضعف')}):</label>
                    {!canEditQuestionnaire ? (
                      <p className="text-xs text-app-muted font-bold bg-app-surface/50 p-4 rounded-xl leading-relaxed">{renderTextWithLinks(questionnaire.weaknessPoints) || '—'}</p>
                    ) : (
                      <textarea
                        rows={3}
                        value={questionnaire.weaknessPoints}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, weaknessPoints: e.target.value }))}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none text-app-text resize-none font-sans"
                        placeholder={t("الأمور التي تحتاج لتحسين مستقبلي...")}
                      />
                    )}
                  </div>

                  {/* Recommendations */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-app-dim">Recommendations ({t('التوصيات')}):</label>
                    {!canEditQuestionnaire ? (
                      <p className="text-xs text-app-muted font-bold bg-app-surface/50 p-4 rounded-xl leading-relaxed">{renderTextWithLinks(questionnaire.recommendations) || '—'}</p>
                    ) : (
                      <textarea
                        rows={3}
                        value={questionnaire.recommendations}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, recommendations: e.target.value }))}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none text-app-text resize-none font-sans"
                        placeholder={t("التوصيات والخطوات المقترحة للأسبوع المقبل...")}
                      />
                    )}
                  </div>
                </div>

                {/* 6. Problems */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-b border-app-border/20 pb-4">
                  {/* Problems from Client */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-app-dim">Problems From Client ({t('المشاكل والتعقيدات من جهة العميل')}):</label>
                    {!canEditQuestionnaire ? (
                      <p className="text-xs text-app-muted font-bold bg-app-surface/50 p-4 rounded-xl leading-relaxed">{renderTextWithLinks(questionnaire.problemsClient) || t('لا يوجد')}</p>
                    ) : (
                      <textarea
                        rows={3}
                        value={questionnaire.problemsClient}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, problemsClient: e.target.value }))}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none text-app-text resize-none font-sans"
                        placeholder={t("مشاكل تواصل، تأخيرات في تسليم الدفعات أو الإجابات...")}
                      />
                    )}
                  </div>

                  {/* Problems from Teams */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-app-dim">Problems From Teams ({t('المشاكل من جهة التيم أو الفريق الداخلي')}):</label>
                    {!canEditQuestionnaire ? (
                      <p className="text-xs text-app-muted font-bold bg-app-surface/50 p-4 rounded-xl leading-relaxed">{renderTextWithLinks(questionnaire.problemsTeams) || t('لا يوجد')}</p>
                    ) : (
                      <textarea
                        rows={3}
                        value={questionnaire.problemsTeams}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, problemsTeams: e.target.value }))}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none text-app-text resize-none font-sans"
                        placeholder={t("تأخير في التصاميم، مشاكل المونتاج أو تمويل الميديا باير...")}
                      />
                    )}
                  </div>
                </div>

                {/* 7. General Notes */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-4">
                  <div className="lg:col-span-3 font-extrabold text-sm text-app-text self-center">
                    General Notes ({t('ملاحظات أسبوعية عامة')})
                  </div>
                  <div className="lg:col-span-9">
                    {!canEditQuestionnaire ? (
                      <p className="text-xs text-app-muted font-bold leading-relaxed">{renderTextWithLinks(questionnaire.generalNotes) || '—'}</p>
                    ) : (
                      <textarea
                        rows={2}
                        value={questionnaire.generalNotes}
                        onChange={(e) => setQuestionnaire(prev => ({ ...prev, generalNotes: e.target.value }))}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-xs font-bold outline-none text-app-text resize-none font-sans"
                        placeholder={t("أي ملاحظات أو ملحقات إدارية إضافية...")}
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Status and Actions: Sent Visibility and Save (AM Only) */}
              {canEditQuestionnaire && (
                <div className="flex justify-end pt-8 border-t border-app-border/20 mt-8">
                  <div className="hidden">
                    <span className="text-xs font-black text-app-text">{t('مشاركة وجعل التقرير مرئياً للعميل:')}</span>
                    <button
                      type="button"
                      onClick={() => setQuestionnaire(prev => ({ ...prev, isSentToClient: !prev.isSentToClient }))}
                      className={`h-7 w-12 rounded-full p-1 transition-colors cursor-pointer outline-none flex items-center ${
                        questionnaire.isSentToClient ? 'bg-emerald-600' : 'bg-app-surface'
                      }`}
                    >
                      <motion.div
                        layout
                        className="h-5 w-5 bg-white rounded-full shadow-md"
                        animate={{ x: questionnaire.isSentToClient ? -20 : 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </button>
                    <span className={`text-xs font-black uppercase ${questionnaire.isSentToClient ? 'text-emerald-500' : 'text-app-dim'}`}>
                      {questionnaire.isSentToClient ? (language === 'en' ? 'Sent (Seen)' : 'مرسل (Seen)') : (language === 'en' ? 'Draft' : 'مسودة (Draft)')}
                    </span>
                  </div>

                  <button
                    onClick={handleSaveQuestionnaire}
                    className="h-11 px-6 bg-amber-500 hover:bg-amber-600 text-black rounded-xl text-xs font-black transition-all flex items-center gap-2 font-sans shadow-lg shadow-amber-500/10"
                  >
                    <Save className="h-4.5 w-4.5" />
                    {t('حفظ تقرير AM الأسبوعي')}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}

      </div>
      
      {/* If Client and nothing shared */}
      {isClient && !shareConfig.shareDaily && !shareConfig.shareWeekly && !shareConfig.shareQualitative && (
        <div className="rounded-[3rem] border border-app-border bg-app-card p-20 text-center space-y-4 shadow-xl">
          <Info className="h-14 w-14 mx-auto text-app-dim opacity-30 animate-pulse" />
          <h3 className="text-xl font-bold text-app-text">{t('لم يتم مشاركة تقارير معك بعد')}</h3>
          <p className="text-sm text-app-muted max-w-sm mx-auto leading-relaxed">
            {t('سيقوم الأكونت مانجر بمشاركة تقارير الحملات وميزانيات الترويج المعتمدة معك قريباً.')}
          </p>
        </div>
      )}

      {/* Auto Gen Toggle - Keep vs Clear Choice Modal */}
      <AnimatePresence>
        {showAutoGenToggleModal && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-app-card border border-app-border rounded-[2rem] p-8 max-w-md w-full shadow-2xl text-center space-y-6"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <AlertCircle className="h-7 w-7" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-app-text">{t('إلغاء السحب التلقائي للبيانات')}</h3>
                <p className="text-sm text-app-muted leading-relaxed">
                  {t('أنت على وشك إلغاء السحب التلقائي للبيانات من التقارير اليومية إلى التقرير الأسبوعي. كيف ترغب في التعامل مع البيانات الحالية المستوردة؟')}
                </p>
              </div>
              
              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleConfirmAutoGenToggleKeep}
                  className="h-11 rounded-xl bg-amber-500 text-black font-black hover:bg-amber-600 transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <Check className="h-4.5 w-4.5" />
                  {t('الاحتفاظ بالبيانات الحالية وجعلها قابلة للتعديل يدوياً')}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAutoGenToggleClear}
                  className="h-11 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                  {t('مسح كل البيانات المسحوبة تلقائياً والبدء من جديد')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAutoGenToggleModal(false)}
                  className="h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all text-xs"
                >
                  {t('إلغاء التغيير والرجوع')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}


