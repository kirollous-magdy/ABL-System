import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Globe,
  Plus,
  Trash2,
  Download,
  ExternalLink,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Save,
  Edit2,
  Calendar as CalendarIcon,
  User,
  Clock,
  CheckCircle2,
  Lock,
  Unlock,
  AlertCircle,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Linkedin,
  FileText
} from 'lucide-react';
import { apiService, CalendarEntryData, ClientData, CompanyData, loadClientData, saveClientData } from '../services/api';
import { COMPANIES } from '../constants';
import { useLanguage } from '../context/LanguageContext';
import { useAlert } from '../context/AlertContext';
import { escapeHtml, linkifyHtml, sanitizeHttpUrl } from '../utils/safeContent';

interface ClientCalendarProps {
  currentUser: any;
  overrideClientId?: string;
}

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

// Platform branded styles matching ClientAccounts.tsx
interface SocialAccount {
  id: string;
  name: string;
  url: string;
  username?: string;
  password?: string;
}

interface ReportLink {
  id: string;
  name: string;
  url: string;
}

const parseSocialLinks = (cachedStr: string | null, activeId: string): SocialAccount[] => {
  if (!cachedStr) {
    const accounts = apiService.getClientAccountsSync(activeId);
    if (accounts && accounts.length > 0) {
      return accounts.map((acc, index) => ({
        id: `social_${index}_${Date.now()}`,
        name: acc.platformName,
        url: acc.platformUrl
      }));
    }
    return [
      { id: 'fb', name: 'Facebook', url: '' },
      { id: 'ig', name: 'Instagram', url: '' },
      { id: 'tt', name: 'TikTok', url: '' },
      { id: 'yt', name: 'YouTube', url: '' },
      { id: 'ln', name: 'LinkedIn', url: '' },
      { id: 'x', name: 'X / Twitter', url: '' }
    ];
  }
  try {
    const parsed = JSON.parse(cachedStr);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    // Convert legacy object to array
    return Object.entries(parsed).map(([key, val]) => {
      const name = key === 'x' ? 'X / Twitter' : key.charAt(0).toUpperCase() + key.slice(1);
      return {
        id: `legacy_${key}`,
        name,
        url: val as string
      };
    });
  } catch (e) {
    return [];
  }
};

// Platform branded styles matching ClientAccounts.tsx dynamically
const getPlatformConfig = (name: string) => {
  const norm = name.toLowerCase().trim();
  if (norm.includes('facebook') || norm.includes('فيسبوك')) {
    return {
      label: 'Facebook',
      labelAr: 'فيسبوك',
      icon: 'facebook',
      gradient: 'from-blue-600 to-blue-700',
      iconBg: 'bg-blue-600 text-white shadow-blue-600/30',
      borderColor: 'border-blue-500/20 hover:border-blue-500/40'
    };
  }
  if (norm.includes('instagram') || norm.includes('انستجرام') || norm.includes('انستا') || norm.includes('انستغرام')) {
    return {
      label: 'Instagram',
      labelAr: 'إنستغرام',
      icon: 'instagram',
      gradient: 'from-yellow-500 via-red-500 to-purple-500',
      iconBg: 'bg-gradient-to-tr from-yellow-500 via-red-500 to-purple-500 text-white shadow-purple-500/30',
      borderColor: 'border-purple-500/20 hover:border-purple-500/40'
    };
  }
  if (norm.includes('tiktok') || norm.includes('تيك')) {
    return {
      label: 'TikTok',
      labelAr: 'تيك توك',
      icon: 'tiktok',
      gradient: 'from-gray-900 to-gray-800',
      iconBg: 'bg-gray-900 text-white shadow-gray-900/30',
      borderColor: 'border-gray-500/20 hover:border-gray-500/40'
    };
  }
  if (norm.includes('youtube') || norm.includes('يوتيوب')) {
    return {
      label: 'YouTube',
      labelAr: 'يوتيوب',
      icon: 'youtube',
      gradient: 'from-red-600 to-red-700',
      iconBg: 'bg-red-600 text-white shadow-red-600/30',
      borderColor: 'border-red-500/20 hover:border-red-500/40'
    };
  }
  if (norm.includes('linkedin') || norm.includes('لينكد')) {
    return {
      label: 'LinkedIn',
      labelAr: 'لينكد إن',
      icon: 'linkedin',
      gradient: 'from-blue-700 to-blue-800',
      iconBg: 'bg-blue-700 text-white shadow-blue-700/30',
      borderColor: 'border-blue-600/20 hover:border-blue-600/40'
    };
  }
  if (norm === 'x' || norm.includes('twitter') || norm.includes('إكس') || norm.includes('تويتر')) {
    return {
      label: 'X / Twitter',
      labelAr: 'إكس',
      icon: 'x',
      gradient: 'from-sky-500 to-sky-600',
      iconBg: 'bg-sky-500 text-white shadow-sky-500/30',
      borderColor: 'border-sky-500/20 hover:border-sky-500/40'
    };
  }
  if (norm.includes('snapchat') || norm.includes('سناب')) {
    return {
      label: 'Snapchat',
      labelAr: 'سناب شات',
      icon: 'globe',
      gradient: 'from-amber-400 to-amber-500',
      iconBg: 'bg-amber-400 text-black shadow-amber-400/30',
      borderColor: 'border-amber-400/20 hover:border-amber-400/40'
    };
  }
  if (norm.includes('pinterest') || norm.includes('بنت')) {
    return {
      label: 'Pinterest',
      labelAr: 'بينتيريست',
      icon: 'globe',
      gradient: 'from-rose-600 to-rose-700',
      iconBg: 'bg-rose-600 text-white shadow-rose-600/30',
      borderColor: 'border-rose-600/20 hover:border-rose-600/40'
    };
  }
  // Default custom platform styling
  return {
    label: name,
    labelAr: 'منصة مخصصة',
    icon: 'globe',
    gradient: 'from-purple-500 to-indigo-500',
    iconBg: 'bg-gradient-to-br from-purple-500 to-indigo-500 text-white shadow-indigo-500/25',
    borderColor: 'border-purple-500/20 hover:border-purple-500/40'
  };
};

const PlatformIcon = ({ platform, size = 'h-5 w-5' }: { platform: string; size?: string }) => {
  const norm = platform.toLowerCase().trim();
  if (norm.includes('facebook') || norm.includes('فيسبوك')) return <Facebook className={size} />;
  if (norm.includes('instagram') || norm.includes('انستجرام') || norm.includes('انستا') || norm.includes('انستغرام')) return <Instagram className={size} />;
  if (norm.includes('youtube') || norm.includes('يوتيوب')) return <Youtube className={size} />;
  if (norm.includes('linkedin') || norm.includes('لينكد')) return <Linkedin className={size} />;
  if (norm === 'x' || norm.includes('twitter') || norm.includes('تويتر') || norm.includes('إكس')) return <Twitter className={size} />;
  if (norm.includes('tiktok') || norm.includes('تيك')) return (
    <svg className={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.88-2.88 2.89 2.89 0 0 1 2.88-2.88c.28 0 .55.04.81.11V9.01a6.27 6.27 0 0 0-.81-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 3.77.97V6.69Z" />
    </svg>
  );
  return <Globe className={size} />;
};

// Helper: Get start of month grid days (42 days)
const getMonthDays = (year: number, month: number): Date[] => {
  const firstDay = new Date(year, month, 1);
  const startDayOfWeek = firstDay.getDay(); // 0 = Sunday
  
  const startDate = new Date(firstDay);
  startDate.setDate(startDate.getDate() - startDayOfWeek);
  
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    days.push(d);
  }
  return days;
};

// Helper: Format Date in local YYYY-MM-DD
const formatDateISO = (d: Date): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const date = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
};

const DAY_NAMES_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const MONTH_NAMES_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTH_NAMES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function ClientCalendar({ currentUser, overrideClientId }: ClientCalendarProps) {
  const { language, t } = useLanguage();
  const { showAlert, showConfirm } = useAlert();
  const isClient = currentUser?.role === 'CLIENT';
  const isManager =
    currentUser?.role === 'CEO' ||
    currentUser?.role === 'ACCOUNT_MANAGER' ||
    currentUser?.role === 'CEO' ||
    currentUser?.teamId === 'account-manager';

  // State
  const [clients, setClients] = useState<ClientData[]>(() => apiService.getClientsSync());
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    if (isClient) return currentUser?.id || '';
    if (overrideClientId) return overrideClientId;
    const initialClients = apiService.getClientsSync();
    return initialClients.length > 0 ? initialClients[0].id : '';
  });
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(() => {
    const initialClients = apiService.getClientsSync();
    const initialClientId = (isClient ? currentUser?.id : overrideClientId) || initialClients[0]?.id || '';
    return initialClients.find(client => String(client.id) === String(initialClientId))?.companyId || COMPANIES[0]?.id || '';
  });
  const [entries, setEntries] = useState<CalendarEntryData[]>(() => {
    const cid = overrideClientId || (isClient ? currentUser?.id : '');
    const activeId = cid || (apiService.getClientsSync()[0]?.id || '');
    return activeId ? apiService.getCalendarEntriesSync(activeId) : [];
  });
  const [companies, setCompanies] = useState<CompanyData[]>(() => COMPANIES);
  const [loading, setLoading] = useState(false);

  // Create / Edit state
  const [newEntryDate, setNewEntryDate] = useState('');
  const [newEntryTitle, setNewEntryTitle] = useState('');
  const [editingEntry, setEditingEntry] = useState<CalendarEntryData | null>(null);
  const [editEntryDate, setEditEntryDate] = useState('');
  const [editEntryTitle, setEditEntryTitle] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);

  // Monthly navigation state
  const [currentYear, setCurrentYear] = useState<number>(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth());

  const dayNames = language === 'en' ? DAY_NAMES_EN : DAY_NAMES_AR;
  const monthNames = language === 'en' ? MONTH_NAMES_EN : MONTH_NAMES_AR;

  // Social platform links state (SocialAccount array)
  const [socialLinks, setSocialLinks] = useState<SocialAccount[]>([]);
  const [isEditingLinks, setIsEditingLinks] = useState(false);

  // Report links state
  const [reportLinks, setReportLinks] = useState<ReportLink[]>([]);

  const handleAddReportLink = () => {
    setReportLinks(prev => [...prev, { id: `report_${Date.now()}`, name: '', url: '' }]);
  };

  const handleDeleteReportLink = (id: string) => {
    setReportLinks(prev => prev.filter(r => r.id !== id));
  };

  const handleUpdateReportLink = (id: string, field: 'name' | 'url', value: string) => {
    setReportLinks(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const handleSaveReportLinks = async () => {
    await saveClientData('calendar.report-links', { clientId: selectedClientId }, reportLinks);
  };

  const handleAddCustomPlatform = () => {
    setSocialLinks(prev => [
      ...prev,
      { id: `custom_${Date.now()}`, name: '', url: '' }
    ]);
  };

  const handleDeleteSocialAccount = (id: string) => {
    setSocialLinks(prev => prev.filter(acc => acc.id !== id));
  };

  const handleUpdateSocialAccount = (id: string, field: 'name' | 'url' | 'username' | 'password', value: string) => {
    setSocialLinks(prev => prev.map(acc => acc.id === id ? { ...acc, [field]: value } : acc));
  };

  // Sync selectedClientId if overrideClientId changes from parent
  useEffect(() => {
    if (isClient) {
      setSelectedClientId(String(currentUser?.id || ''));
    } else if (overrideClientId) {
      setSelectedClientId(overrideClientId);
    }
  }, [isClient, currentUser?.id, overrideClientId]);

  // SQL is authoritative. Legacy browser data is imported only when no server record exists.
  useEffect(() => {
    if (!selectedClientId) {
      setEntries([]);
      setReportLinks([]);
      setSocialLinks([]);
      return;
    }

    const data = apiService.getCalendarEntriesSync(selectedClientId);
    setEntries(data);

    const reportKey = `adzona_report_links_${selectedClientId}`;
    void loadClientData<ReportLink[]>('calendar.report-links', { clientId: selectedClientId }, [], {
      keys: [reportKey],
      read: () => {
        const raw = localStorage.getItem(reportKey);
        if (!raw) return undefined;
        try { return JSON.parse(raw); } catch { return []; }
      }
    }).then(setReportLinks).catch(() => setReportLinks([]));

    const socialKey = `adzona_social_links_${selectedClientId}`;
    void loadClientData<SocialAccount[]>('calendar.social-links', { clientId: selectedClientId }, [], {
      keys: [socialKey],
      read: () => localStorage.getItem(socialKey) === null
        ? undefined
        : parseSocialLinks(localStorage.getItem(socialKey), selectedClientId)
    }).then(setSocialLinks).catch(() => setSocialLinks([]));

    setIsEditingLinks(false);
    setNewEntryDate('');
    setNewEntryTitle('');
  }, [selectedClientId]);

  // Get current client details
  const activeClient = clients.find(c => c.id === selectedClientId);
  const selectableClients = clients.filter(client => !client.isDeleted && !client.isArchived);
  const companyClients = selectableClients.filter(client => client.companyId === selectedCompanyId);
  const handleCompanyChange = (companyId: string) => {
    setSelectedCompanyId(companyId);
    setSelectedClientId(selectableClients.find(client => client.companyId === companyId)?.id || '');
  };
  const handleClientChange = (clientId: string) => {
    setSelectedClientId(clientId);
    const client = selectableClients.find(item => String(item.id) === String(clientId));
    if (client) setSelectedCompanyId(client.companyId);
  };
  const companyInfo = companies.find(c => c.id === activeClient?.companyId);
  const accentColor = companyInfo?.color || '#F59E0B';

  const isDownloadAllowed = !isClient || activeClient?.allowCalendarDownload === true;

  // Save social links
  const handleSaveSocialLinks = async () => {
    await Promise.all([
      saveClientData('calendar.social-links', { clientId: selectedClientId }, socialLinks),
      handleSaveReportLinks()
    ]);
    setIsEditingLinks(false);
  };

  // Toggle download permission for client
  const handleToggleDownloadPermission = async () => {
    if (!activeClient) return;
    const updated = {
      ...activeClient,
      allowCalendarDownload: !activeClient.allowCalendarDownload
    };
    try {
      const canonicalClient = await apiService.updateClient(updated);
      if (!canonicalClient) throw new Error('Client update was not accepted');
      setClients(prev => prev.map(c => c.id === canonicalClient.id ? canonicalClient : c));
    } catch (error) {
      console.error('Failed to update calendar download permission', error);
      showAlert(language === 'en' ? 'Could not update download permission. Please try again.' : 'تعذر تحديث صلاحية التنزيل. يرجى المحاولة مرة أخرى.');
    }
  };

  // Create new entry
  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntryDate || !newEntryTitle.trim() || !selectedClientId) return;

    const payload = {
      clientId: selectedClientId,
      companyId: activeClient?.companyId || 'adzonaa',
      date: newEntryDate,
      title: newEntryTitle.trim(),
      details: '',
      department: 'Studio',
      addedBy: currentUser?.name || (language === 'en' ? 'Account Manager' : 'مدير الحساب')
    };

    try {
      const newEntry = await apiService.addCalendarEntry(payload);
      setEntries(prev => [...prev, newEntry]);
      setNewEntryDate('');
      setNewEntryTitle('');
      showAlert(t("تمت إضافة المنشور للجدول الزمني بنجاح!"));
    } catch (error) {
      console.error('Failed to create calendar entry', error);
      showAlert(language === 'en' ? 'Could not add the calendar entry. Please try again.' : 'تعذرت إضافة المنشور. يرجى المحاولة مرة أخرى.');
    }
  };

  // Open Edit modal
  const handleOpenEdit = (entry: CalendarEntryData) => {
    setEditingEntry(entry);
    setEditEntryDate(entry.date);
    setEditEntryTitle(entry.title);
    setShowEditModal(true);
  };

  // Save edited entry
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry || !editEntryDate || !editEntryTitle.trim()) return;

    try {
      const updated = await apiService.updateCalendarEntry({
        ...editingEntry,
        date: editEntryDate,
        title: editEntryTitle.trim(),
      });
      setEntries(prev => prev.map(entry => entry.id === updated.id ? updated : entry));
      setShowEditModal(false);
      setEditingEntry(null);
      showAlert(t("تم تعديل المنشور بنجاح!"));
    } catch (error) {
      console.error('Failed to update calendar entry', error);
      showAlert(language === 'en' ? 'Could not update the calendar entry. Please try again.' : 'تعذر تعديل المنشور. يرجى المحاولة مرة أخرى.');
    }
  };

  // Delete entry
  const handleDeleteEntry = async (id: string) => {
    showConfirm(t("هل أنت متأكد من حذف هذا المنشور من الجدول الزمني؟"), async () => {
      try {
        const success = await apiService.deleteCalendarEntry(selectedClientId, id);
        if (!success) throw new Error('Calendar entry deletion was not accepted');
        setEntries(prev => prev.filter(e => e.id !== id));
        showAlert(t("تم حذف المنشور بنجاح!"));
      } catch (error) {
        console.error('Failed to delete calendar entry', error);
        showAlert(language === 'en' ? 'Could not delete the calendar entry. Please try again.' : 'تعذر حذف المنشور. يرجى المحاولة مرة أخرى.');
      }
    });
  };

  // Download PDF — clean publication list grouped by month
  const handleDownloadWord = () => {
    const socialRows = socialLinks
      .filter(acc => !!acc.url && acc.url.trim() !== '')
      .map(acc => {
        const safeUrl = sanitizeHttpUrl(acc.url);
        const link = safeUrl
          ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(acc.url)}</a>`
          : escapeHtml(acc.url);
        return `
        <tr>
          <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold; background-color: #f8fafc; text-align: center;">${escapeHtml(acc.name)}</td>
          <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: left; font-family: monospace;">${link}</td>
        </tr>
      `;
      }).join("");

    const sortedEntries = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const groups: Record<string, CalendarEntryData[]> = {};
    sortedEntries.forEach(entry => {
      if (!entry.date) return;
      try {
        const d = new Date(entry.date);
        if (isNaN(d.getTime())) return;
        const key = language === 'en' 
          ? `${MONTH_NAMES_EN[d.getMonth()]} ${d.getFullYear()}`
          : `${MONTH_NAMES_AR[d.getMonth()]} ${d.getFullYear()}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(entry);
      } catch (e) { /* ignore */ }
    });

    const monthTablesHTML = Object.entries(groups).map(([monthTitle, monthEntries]) => {
      const rowsHTML = monthEntries.map(e => {
        const d = new Date(e.date);
        const dayLabel = language === 'en' ? DAY_NAMES_EN[d.getDay()] : DAY_NAMES_AR[d.getDay()];
        const formattedDate = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
        const noteWithLinks = linkifyHtml(e.title);
        
        return `
          <tr>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; font-size: 11px;">${formattedDate}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-size: 11px; font-weight: bold; color: #4f46e5;">${escapeHtml(dayLabel)}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; font-size: 11px; line-height: 1.5; white-space: pre-wrap; text-align: ${language === 'en' ? 'left' : 'right'};">${noteWithLinks}</td>
          </tr>
        `;
      }).join('');

      return `
        <h3 class="section-title">📅 ${escapeHtml(monthTitle)}</h3>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          <thead>
            <tr style="background-color: #f1f5f9;">
              <th style="padding: 8px; border: 1px solid #cbd5e1; width: 15%; text-align: center; font-size: 11px; font-weight: bold;">${language === 'en' ? 'Publishing Date' : 'تاريخ النشر'}</th>
              <th style="padding: 8px; border: 1px solid #cbd5e1; width: 15%; text-align: center; font-size: 11px; font-weight: bold;">${language === 'en' ? 'Day' : 'اليوم'}</th>
              <th style="padding: 8px; border: 1px solid #cbd5e1; width: 70%; text-align: ${language === 'en' ? 'left' : 'right'}; font-size: 11px; font-weight: bold;">${language === 'en' ? 'Post Content / Notes' : 'محتوى المنشور / ملاحظات'}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>
      `;
    }).join('');

    const clientName = activeClient?.name || (language === 'en' ? 'Client' : 'العميل');

    const htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40' dir="${language === 'en' ? 'ltr' : 'rtl'}">
      <head>
        <title>${language === 'en' ? 'Publishing Plan & Content Calendar' : 'خطة النشر وجدول المحتوى'} - ${escapeHtml(clientName)}</title>
        <meta charset="utf-8">
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 40px;
            direction: ${language === 'en' ? 'ltr' : 'rtl'};
            background-color: #ffffff;
            color: #1e293b;
          }
          .title {
            font-size: 22px;
            font-weight: bold;
            margin-bottom: 5px;
            color: #0f172a;
          }
          .subtitle {
            font-size: 12px;
            color: #64748b;
            margin-bottom: 25px;
            font-weight: bold;
          }
          .section-title {
            font-size: 14px;
            font-weight: bold;
            margin-top: 25px;
            margin-bottom: 10px;
            color: #4f46e5;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 4px;
          }
          .table-social {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
          }
          .table-social th, .table-social td {
            border: 1px solid #cbd5e1;
            padding: 8px;
            font-size: 11px;
          }
          .table-social th {
            background-color: #f1f5f9;
            font-weight: bold;
            text-align: ${language === 'en' ? 'left' : 'right'};
          }
        </style>
      </head>
      <body>
        <h1 class="title">${language === 'en' ? 'Social Media Content Calendar & Publishing Plan' : 'خطة نشر وجدول محتوى السوشيال ميديا'}</h1>
        <div class="subtitle">
          ${language === 'en' ? 'Client' : 'العميل'}: ${escapeHtml(clientName)} &nbsp;|&nbsp;
          ${language === 'en' ? 'Export Date' : 'تاريخ التصدير'}: ${new Date().toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG')}
        </div>

        ${socialRows ? `
          <h2 class="section-title">${language === 'en' ? '🔗 Social Media Platforms' : '🔗 روابط منصات التواصل الاجتماعي'}</h2>
          <table class="table-social">
            <thead>
              <tr>
                <th style="width: 30%; text-align: center;">${language === 'en' ? 'Platform' : 'المنصة'}</th>
                <th style="width: 70%;">${language === 'en' ? 'Link' : 'الرابط'}</th>
              </tr>
            </thead>
            <tbody>
              ${socialRows}
            </tbody>
          </table>
        ` : ''}

        ${monthTablesHTML ? `
          <h2 class="section-title">${language === 'en' ? '📅 Publishing Calendar' : '📅 جدول النشر المعتمد'}</h2>
          ${monthTablesHTML}
        ` : ''}
      </body>
      </html>
    `;

    const blob = new Blob([String.fromCharCode(0xFEFF) + htmlContent], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Calendar_${clientName.replace(/\s+/g, '_')}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.opener = null;

    const socialRows = socialLinks
      .filter(acc => !!acc.url && acc.url.trim() !== '')
      .map(acc => {
        const safeUrl = sanitizeHttpUrl(acc.url);
        const link = safeUrl
          ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(acc.url)}</a>`
          : escapeHtml(acc.url);
        return `
        <tr>
          <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold; background-color: #f8fafc; text-align: center;">${escapeHtml(acc.name)}</td>
          <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: left; font-family: monospace;">${link}</td>
        </tr>
      `;
      }).join("");

    const sortedEntries = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    // Group by Month/Year string
    const groups: Record<string, CalendarEntryData[]> = {};
    sortedEntries.forEach(entry => {
      if (!entry.date) return;
      try {
        const d = new Date(entry.date);
        if (isNaN(d.getTime())) return;
        const key = language === 'en' 
          ? `${MONTH_NAMES_EN[d.getMonth()]} ${d.getFullYear()}`
          : `${MONTH_NAMES_AR[d.getMonth()]} ${d.getFullYear()}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(entry);
      } catch (e) { /* ignore */ }
    });

    const monthTablesHTML = Object.entries(groups).map(([monthTitle, monthEntries]) => {
      const rowsHTML = monthEntries.map(e => {
        const d = new Date(e.date);
        const dayLabel = language === 'en' ? DAY_NAMES_EN[d.getDay()] : DAY_NAMES_AR[d.getDay()];
        const formattedDate = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
        const noteWithLinks = linkifyHtml(e.title);
        
        return `
          <tr>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; font-size: 11px;">${formattedDate}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-size: 11px; font-weight: bold; color: #4f46e5;">${escapeHtml(dayLabel)}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; font-size: 11px; line-height: 1.5; white-space: pre-wrap; text-align: ${language === 'en' ? 'left' : 'right'};">${noteWithLinks}</td>
          </tr>
        `;
      }).join('');

      return `
        <h3 class="section-title">📅 ${escapeHtml(monthTitle)}</h3>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          <thead>
            <tr style="background-color: #f1f5f9;">
              <th style="padding: 8px; border: 1px solid #cbd5e1; width: 15%; text-align: center; font-size: 11px; font-weight: 800;">${language === 'en' ? 'Publishing Date' : 'تاريخ النشر'}</th>
              <th style="padding: 8px; border: 1px solid #cbd5e1; width: 15%; text-align: center; font-size: 11px; font-weight: 800;">${language === 'en' ? 'Day' : 'اليوم'}</th>
              <th style="padding: 8px; border: 1px solid #cbd5e1; width: 70%; text-align: ${language === 'en' ? 'left' : 'right'}; font-size: 11px; font-weight: 800;">${language === 'en' ? 'Post Content / Notes' : 'محتوى المنشور / ملاحظات'}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHTML}
          </tbody>
        </table>
      `;
    }).join('');

    const clientName = activeClient?.name || (language === 'en' ? 'Client' : 'العميل');

    printWindow.document.write(`
      <html dir="${language === 'en' ? 'ltr' : 'rtl'}">
      <head>
        <title>${language === 'en' ? 'Publishing Plan & Content Calendar' : 'خطة النشر وجدول المحتوى'} - ${escapeHtml(clientName)}</title>
        <meta name="referrer" content="no-referrer">
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
        <style>
          body {
            font-family: 'Cairo', sans-serif;
            padding: 40px;
            direction: ${language === 'en' ? 'ltr' : 'rtl'};
            background-color: #ffffff;
            color: #1e293b;
          }
          .title {
            font-size: 22px;
            font-weight: 900;
            margin-bottom: 5px;
            color: #0f172a;
          }
          .subtitle {
            font-size: 12px;
            color: #64748b;
            margin-bottom: 25px;
            font-weight: 700;
          }
          .section-title {
            font-size: 14px;
            font-weight: 900;
            margin-top: 25px;
            margin-bottom: 10px;
            color: #4f46e5;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 4px;
          }
          .table-social {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
          }
          .table-social th, .table-social td {
            border: 1px solid #cbd5e1;
            padding: 8px;
            font-size: 11px;
          }
          .table-social th {
            background-color: #f1f5f9;
            font-weight: 900;
            text-align: ${language === 'en' ? 'left' : 'right'};
          }
        </style>
      </head>
      <body>
        <h1 class="title">${language === 'en' ? 'Social Media Content Calendar & Publishing Plan' : 'خطة نشر وجدول محتوى السوشيال ميديا'}</h1>
        <div class="subtitle">
          ${language === 'en' ? 'Client' : 'العميل'}: ${escapeHtml(clientName)} &nbsp;|&nbsp;
          ${language === 'en' ? 'Export Date' : 'تاريخ التصدير'}: ${new Date().toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG')}
        </div>

        ${socialRows ? `
          <h2 class="section-title">${language === 'en' ? '🔗 Social Media Platforms' : '🔗 روابط منصات التواصل الاجتماعي'}</h2>
          <table class="table-social">
            <thead>
              <tr>
                <th style="width: 30%; text-align: center;">${language === 'en' ? 'Platform' : 'المنصة'}</th>
                <th style="width: 70%;">${language === 'en' ? 'Link' : 'الرابط'}</th>
              </tr>
            </thead>
            <tbody>
              ${socialRows}
            </tbody>
          </table>
        ` : ''}

        ${monthTablesHTML ? `
          <h2 class="section-title">${language === 'en' ? '📅 Publishing Calendar' : '📅 جدول النشر المعتمد'}</h2>
          ${monthTablesHTML}
        ` : ''}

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

  // Sort entries chronologically
  const sortedEntries = [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Month navigation
  const monthDays = useMemo(() => getMonthDays(currentYear, currentMonth), [currentYear, currentMonth]);

  // Group entries by date string for grid lookup
  const entriesByDate = useMemo(() => {
    const map: Record<string, CalendarEntryData[]> = {};
    entries.forEach(entry => {
      const dateKey = entry.date; // YYYY-MM-DD
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(entry);
    });
    return map;
  }, [entries]);

  const goToPreviousMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const goToNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const goToCurrentMonth = () => {
    setCurrentMonth(new Date().getMonth());
    setCurrentYear(new Date().getFullYear());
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

  const isToday = (date: Date) => {
    const today = new Date();
    return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate();
  };

  return (
    <div className={`space-y-8 font-sans pb-16 ${language === 'en' ? 'text-left' : 'text-start'}`} dir={language === 'en' ? 'ltr' : 'rtl'}>
      {/* Top Controls Header */}
      <div className="grid gap-5 border-b border-app-border pb-6 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-start">
        <div className="min-w-0 max-w-3xl">
          <h1 className="flex items-start gap-3 text-2xl font-black leading-tight tracking-tight text-app-text sm:text-3xl">
            <Globe className="mt-0.5 h-7 w-7 shrink-0 text-app-muted sm:h-8 sm:w-8" />
            {t("منصات وجدول محتوى السوشيال ميديا")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm font-bold leading-relaxed text-app-muted">
            {t("عرض وإدارة روابط حسابات العميل وجدول نشر المنشورات المجدولة.")}
          </p>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-2 xl:max-w-[600px] xl:justify-end">
          {!isClient && !overrideClientId && selectableClients.length > 0 && (
            <div className="flex h-11 items-center gap-2 rounded-2xl border border-app-border bg-app-card px-3 text-app-text">
              <span className="text-xs font-bold text-app-dim whitespace-nowrap">{language === 'en' ? 'Company:' : 'الشركة:'}</span>
              <div className="relative">
                <select value={selectedCompanyId} onChange={(e) => handleCompanyChange(e.target.value)} className="appearance-none bg-transparent py-1 pl-2 pr-8 text-sm font-black text-app-text outline-none cursor-pointer">
                  {companies.map(company => <option key={company.id} value={company.id} className="bg-app-card text-app-text">{company.name}</option>)}
                </select>
                <ChevronDown className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 pointer-events-none text-app-muted" />
              </div>
            </div>
          )}
          {!isClient && !overrideClientId && selectableClients.length > 0 && (
            <div className="flex h-11 items-center gap-2 rounded-2xl border border-app-border bg-app-card px-3 text-app-text">
              <span className="text-xs font-bold text-app-dim whitespace-nowrap">{t("العميل:")}</span>
              <div className="relative">
                <select
                  value={selectedClientId}
                  onChange={(e) => handleClientChange(e.target.value)}
                  className="bg-transparent text-sm font-black pr-8 pl-2 py-1 outline-none appearance-none cursor-pointer text-app-text"
                >
                  {companyClients.map(c => (
                    <option key={c.id} value={c.id} className="bg-app-card text-app-text">
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none text-app-muted" />
              </div>
            </div>
          )}

          {/* Managers can always download; clients follow their explicit permission flag. */}
          {isDownloadAllowed && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleDownloadPDF}
                  className="flex h-11 items-center gap-2 rounded-2xl bg-indigo-600 px-4 text-xs font-bold text-white shadow-lg shadow-indigo-600/10 transition-all hover:bg-indigo-700 font-sans"
              >
                <Download className="h-4.5 w-4.5" />
                {t("تنزيل كـ PDF (مع روابط فعالة)")}
              </button>
                <button
                  onClick={handleDownloadWord}
                  className="flex h-11 items-center gap-2 rounded-2xl bg-blue-600 px-4 text-xs font-bold text-white shadow-lg shadow-blue-600/10 transition-all hover:bg-blue-700 font-sans"
              >
                <Download className="h-4.5 w-4.5" />
                Word
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Social Accounts & Weekly Schedule */}
      <div className="space-y-8">

        {/* Social Media Account Links — hidden from client if empty */}
        {(isManager || socialLinks.some(acc => !!acc.url && acc.url.trim() !== "")) && (
        <div className="w-full space-y-6">
          <div className="rounded-[2rem] border border-app-border bg-app-card p-5 md:p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-app-border">
              <div>
                <h3 className="font-extrabold text-base text-app-text flex items-center gap-2">
                  {t("🔗 روابط منصات العميل")}
                </h3>
                <p className="text-[10px] text-app-muted mt-0.5">{t("روابط حسابات التواصل الاجتماعي المعتمدة")}</p>
              </div>

              {!isClient && (
                <button
                  onClick={() => {
                    if (isEditingLinks) {
                      handleSaveSocialLinks();
                    } else {
                      setIsEditingLinks(true);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${isEditingLinks ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-app-surface border border-app-border text-app-text hover:bg-app-bg'
                    }`}
                >
                  {isEditingLinks ? <Save className="h-3 w-3" /> : <Edit2 className="h-3 w-3" />}
                  {isEditingLinks ? t('حفظ') : t('تعديل')}
                </button>
              )}
            </div>

            {/* Branded Platform Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
              {socialLinks
                .filter(acc => {
                  if (isEditingLinks) return true;
                  return !!acc.url && acc.url.trim() !== "";
                })
                .map((acc) => {
                  const config = getPlatformConfig(acc.name);
                  return (
                    <motion.div
                      key={acc.id}
                      whileHover={{ y: -2, scale: 1.01 }}
                      className={`relative overflow-hidden rounded-2xl border bg-app-surface/40 p-4 transition-all group ${config.borderColor}`}
                    >
                      {/* Subtle gradient glow */}
                      <div className={`absolute -right-8 -top-8 h-20 w-20 opacity-[0.07] group-hover:opacity-[0.15] pointer-events-none rounded-full blur-[40px] bg-gradient-to-br ${config.gradient}`} />

                      <div className="flex items-start gap-3 relative z-10">
                        {/* Platform Icon Badge */}
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-lg ${config.iconBg}`}>
                          <PlatformIcon platform={acc.name} size="h-5 w-5" />
                        </div>

                        <div className="flex-1 min-w-0">
                          {isEditingLinks ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={acc.name}
                                onChange={(e) => handleUpdateSocialAccount(acc.id, 'name', e.target.value)}
                                placeholder={t("اسم المنصة (مثال: Instagram)")}
                                className="w-full h-8 rounded-lg bg-app-card border border-app-border px-2 text-[10px] text-app-text outline-none focus:border-blue-500/30 font-bold"
                              />
                              <div className="flex gap-1.5 items-center">
                                <input
                                  type="url"
                                  value={acc.url}
                                  onChange={(e) => handleUpdateSocialAccount(acc.id, 'url', e.target.value)}
                                  placeholder={t("رابط الحساب...")}
                                  className="flex-1 h-8 rounded-lg bg-app-card border border-app-border px-2 text-[10px] text-app-text outline-none focus:border-blue-500/30"
                                  dir="ltr"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSocialAccount(acc.id)}
                                  className="p-1.5 rounded-lg bg-rose-600/10 hover:bg-rose-600 text-rose-500 hover:text-white transition-all cursor-pointer"
                                  title={t("حذف المنصة")}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <div className="flex gap-1.5">
                                <input
                                  type="password"
                                  value={acc.username || ''}
                                  onChange={(e) => handleUpdateSocialAccount(acc.id, 'username', e.target.value)}
                                  placeholder={language === 'en' ? 'Username' : 'اسم المستخدم'}
                                  className="flex-1 h-8 rounded-lg bg-app-card border border-app-border px-2 text-[10px] text-app-text outline-none focus:border-blue-500/30 font-mono"
                                  dir="ltr"
                                />
                                <input
                                  type="text"
                                  value={acc.password || ''}
                                  onChange={(e) => handleUpdateSocialAccount(acc.id, 'password', e.target.value)}
                                  placeholder={language === 'en' ? 'Password' : 'كلمة المرور'}
                                  className="flex-1 h-8 rounded-lg bg-app-card border border-app-border px-2 text-[10px] text-app-text outline-none focus:border-blue-500/30 font-mono"
                                  dir="ltr"
                                />
                              </div>
                            </div>
                          ) : (
                            <>
                              <h4 className="text-xs font-black text-app-text leading-tight">{acc.name}</h4>
                              <span className="text-[9px] font-bold text-app-dim">{language === 'en' ? config.label : config.labelAr}</span>
                              <div className="mt-1">
                                <a
                                  href={sanitizeHttpUrl(acc.url) || undefined}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10px] font-mono text-indigo-400 hover:underline truncate block max-w-full inline-flex items-center gap-1"
                                  dir="ltr"
                                >
                                  <span className="truncate">{acc.url}</span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                </a>
                              </div>
                              {(acc.username || acc.password) && (
                                <div className="mt-1.5 flex gap-3 text-[9px] font-mono">
                                  {acc.username && (
                                    <span className="text-app-muted">
                                      <span className="text-app-dim">User:</span> <span className="text-app-text font-bold">{acc.username}</span>
                                    </span>
                                  )}
                                  {acc.password && (
                                    <span className="text-app-muted">
                                      <span className="text-app-dim">Pass:</span> <span className="text-app-text font-bold">••••••••</span>
                                    </span>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

              {socialLinks.filter(acc => {
                if (isEditingLinks) return true;
                return !!acc.url && acc.url.trim() !== "";
              }).length === 0 && (
                  <p className="text-center text-app-muted text-xs font-bold py-8 col-span-2 italic w-full">
                    {t("لم يتم إضافة أي منصات اجتماعية لهذا العميل بعد.")}
                  </p>
                )}

              {/* Add Custom Platform button in edit mode */}
              {isEditingLinks && (
                <button
                  type="button"
                  onClick={handleAddCustomPlatform}
                  className="col-span-2 py-3 rounded-2xl border border-dashed border-app-border hover:border-app-muted/30 hover:bg-app-surface/40 text-xs font-black text-app-muted hover:text-app-text transition-all flex items-center justify-center gap-2 cursor-pointer w-full"
                >
                  <Plus className="h-4 w-4" />
                  {t("إضافة منصة اجتماعية مخصصة")}
                </button>
              )}
            </div>
          </div>
        </div>
        )}

        {/* Report Add & Social Media Section — hidden from client if empty */}
        {(isManager || reportLinks.length > 0) && (
        <div className="w-full">
          <div className="rounded-[2rem] border border-app-border bg-app-card p-5 md:p-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-violet-500 via-purple-500 to-indigo-500" />
            
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
              <div>
                <h3 className="text-lg font-black text-app-text flex items-center gap-2">
                  <FileText className="h-5 w-5 text-violet-400" />
                  Report Add & Social Media
                </h3>
                <p className="text-[10px] text-app-muted font-bold mt-1">
                  {t("روابط التقارير والمنصات الاجتماعية المرتبطة بالعميل")}
                </p>
              </div>
              {isManager && (
                <button
                  type="button"
                  onClick={handleAddReportLink}
                  className="h-9 px-4 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-lg shadow-violet-500/10"
                >
                  <Plus className="h-4 w-4" />
                  {t("إضافة رابط تقرير")}
                </button>
              )}
            </div>

            {reportLinks.length === 0 ? (
              <p className="text-center text-app-dim text-xs font-bold py-6 italic">
                {t("لا توجد روابط تقارير مضافة لهذا العميل بعد.")}
              </p>
            ) : (
              <div className="space-y-3">
                {reportLinks.map((report) => (
                  <div key={report.id} className="flex items-center gap-3 p-3 rounded-xl border border-app-border bg-app-surface/30 hover:bg-app-surface/60 transition-all group">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400 border border-violet-500/20">
                      <FileText className="h-4 w-4" />
                    </div>
                    {isManager ? (
                      <div className="flex-1 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={report.name}
                          onChange={(e) => handleUpdateReportLink(report.id, 'name', e.target.value)}
                          placeholder={t("اسم التقرير...")}
                          className="flex-1 h-8 rounded-lg bg-app-card border border-app-border px-3 text-xs text-app-text outline-none focus:border-violet-500/30 font-bold"
                        />
                        <input
                          type="url"
                          value={report.url}
                          onChange={(e) => handleUpdateReportLink(report.id, 'url', e.target.value)}
                          placeholder="https://..."
                          className="flex-[2] h-8 rounded-lg bg-app-card border border-app-border px-3 text-xs text-app-text outline-none focus:border-violet-500/30 font-mono"
                          dir="ltr"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteReportLink(report.id)}
                          className="p-1.5 rounded-lg bg-rose-600/10 hover:bg-rose-600 text-rose-500 hover:text-white transition-all cursor-pointer self-center"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-black text-app-text">{report.name || t("تقرير بدون عنوان")}</h4>
                        {report.url && (
                          <a
                            href={sanitizeHttpUrl(report.url) || undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-mono text-violet-400 hover:underline truncate block mt-0.5 inline-flex items-center gap-1"
                            dir="ltr"
                          >
                            <span className="truncate">{report.url}</span>
                            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isManager && reportLinks.length > 0 && (
              <div className="flex justify-end mt-4">
                <button
                  type="button"
                  onClick={handleSaveReportLinks}
                  className="h-9 px-5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-lg shadow-violet-500/10"
                >
                  <Save className="h-4 w-4" />
                  {t("حفظ التقارير")}
                </button>
              </div>
            )}
          </div>
        </div>
        )}

        {/* Weekly Grid + Controls */}
        <div className="w-full space-y-6">
          {/* Download Toggle for AM/GM — ON/OFF Toggle Switch */}
          {isManager && (
            <div className="p-4 rounded-2xl bg-app-card border border-app-border flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between shadow-md">
              <div className="flex items-center gap-3">
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${activeClient?.allowCalendarDownload ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'}`}>
                  {activeClient?.allowCalendarDownload ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-app-text">{t("تنزيل ملف خطة النشر للعميل")}</h4>
                  <p className="text-[10px] text-app-muted mt-0.5">{t("التحكم في إمكانية قيام العميل بتحميل ملف الـ PDF")}</p>
                </div>
              </div>

                            {/* Toggle Switch */}
              <button
                onClick={handleToggleDownloadPermission}
                dir="ltr"
                className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer items-center rounded-full transition-all duration-300 focus:outline-none ${activeClient?.allowCalendarDownload
                    ? 'bg-emerald-500 shadow-emerald-500/30 shadow-lg'
                    : 'bg-gray-600 shadow-inner'
                  }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-all duration-300 ${activeClient?.allowCalendarDownload ? 'translate-x-[2.1rem]' : 'translate-x-0.5'
                    }`}
                />
                <span className={`absolute text-[8px] font-black uppercase tracking-wider ${activeClient?.allowCalendarDownload ? 'left-2 text-white/80' : 'right-2 text-gray-400'
                  }`}>
                  {activeClient?.allowCalendarDownload ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {/* Add Post Form for manager/AM */}
          {isManager && (
            <form id="add-post-form" onSubmit={handleCreateEntry} className="rounded-[2rem] border border-app-border bg-app-card p-5 md:p-6 shadow-xl space-y-4">
              <h3 className="font-extrabold text-base text-app-text border-b border-app-border pb-3 flex items-center gap-2">
                {t("➕ إضافة منشور جديد للجدول")}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-app-dim px-1">{t("تاريخ النشر")}</label>
                  <input
                    type="date"
                    required
                    value={newEntryDate}
                    onChange={(e) => setNewEntryDate(e.target.value)}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-blue-500/35 cursor-pointer text-start"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="text-[10px] font-bold text-app-dim px-1">{t("ملاحظات المنشور / المحتوى (يمكن إضافة لينكات)")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("اكتب تفاصيل وملاحظات المنشور هنا...")}
                    value={newEntryTitle}
                    onChange={(e) => setNewEntryTitle(e.target.value)}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/35"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-6 h-11 rounded-xl text-white font-black text-xs transition-all shadow-md flex items-center gap-2 hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  <Plus className="h-4 w-4" />
                  {t("حفظ وإضافة للجدول")}
                </button>
              </div>
            </form>
          )}

          {/* Monthly Calendar Grid Container */}
          <div className="rounded-[2rem] border border-app-border bg-app-card p-5 md:p-6 shadow-xl space-y-6">
            {/* Grid Header & Navigation */}
            <div className="flex flex-col items-start justify-between gap-4 border-b border-app-border pb-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-black text-lg text-app-text">{t("📅 جدول وخطة النشر الشهرية")}</h3>
                <p className="text-xs text-app-muted mt-1">{t("المنشورات المجدولة موزعة زمنياً ومرتبة على مدار أيام الشهر")}</p>
              </div>

              {/* Month/Year Navigation Controls */}
              <div className="flex items-center gap-2 bg-app-surface/50 border border-app-border/60 rounded-xl p-1 font-sans" dir="ltr">
                <button
                  type="button"
                  onClick={goToPreviousMonth}
                  className="p-2 rounded-lg hover:bg-app-card text-app-text hover:text-indigo-400 transition-all cursor-pointer"
                  title={t("الشالشهر السابق")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                
                <span className="text-xs font-black text-app-text px-3 min-w-[100px] text-center select-none">
                  {monthNames[currentMonth]} {currentYear}
                </span>

                <button
                  type="button"
                  onClick={goToNextMonth}
                  className="p-2 rounded-lg hover:bg-app-card text-app-text hover:text-indigo-400 transition-all cursor-pointer"
                  title={t("الشهر التالي")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={goToCurrentMonth}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold transition-all ml-1 cursor-pointer"
                >
                  {t("اليوم")}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto pb-2 custom-scrollbar">
              {/* Table Header: Day Names columns */}
              <div className="grid min-w-[700px] grid-cols-7 gap-2 rounded-xl border border-app-border/40 bg-app-surface/40 py-2 text-center text-xs font-black text-app-muted">
                {dayNames.map((dayName, idx) => (
                  <div key={idx} className="font-extrabold">{dayName}</div>
                ))}
              </div>

              {/* Month Days Grid (42 cells) */}
              <div className="mt-2 grid min-w-[700px] grid-cols-7 gap-2">
                {monthDays.map((day, idx) => {
                const dateKey = formatDateISO(day);
                const dayEntries = entriesByDate[dateKey] || [];
                const isCurrentMonth = day.getMonth() === currentMonth;
                const todayHighlight = isToday(day);

                return (
                  <div
                    key={idx}
                    className={`flex flex-col min-h-[120px] border rounded-xl p-2 transition-all group/cell relative ${
                      todayHighlight
                        ? 'border-indigo-500 bg-indigo-500/[0.03] shadow-md'
                        : 'border-app-border bg-app-card hover:bg-app-surface/20'
                    } ${!isCurrentMonth ? 'opacity-40' : ''}`}
                  >
                    {/* Day Number Label */}
                    <div className="flex justify-between items-center mb-1">
                      <span className={`text-[10px] font-black font-sans px-1.5 py-0.5 rounded-md ${
                        todayHighlight ? 'bg-indigo-600 text-white' : 'text-app-dim'
                      }`}>
                        {day.getDate()}
                      </span>
                    </div>

                    {/* List of publications */}
                    <div className="flex-1 space-y-1 overflow-y-auto max-h-[80px] custom-scrollbar text-start">
                      {dayEntries.map(entry => (
                        <div
                          key={entry.id}
                          className="p-1.5 rounded bg-app-surface border border-app-border/80 text-[9px] font-bold text-app-text leading-normal group/entry relative hover:border-app-muted/30 transition-all"
                        >
                          <div className="whitespace-pre-wrap break-words line-clamp-3 font-sans">
                            {renderTextWithLinks(entry.title)}
                          </div>
                          {isManager && (
                            <div className="absolute top-0.5 left-0.5 flex gap-0.5 opacity-0 group-hover/entry:opacity-100 transition-opacity z-10">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleOpenEdit(entry); }}
                                className="p-0.5 bg-blue-600 rounded text-white hover:bg-blue-700 shadow-md cursor-pointer"
                                title={t("تعديل")}
                              >
                                <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDeleteEntry(entry.id); }}
                                className="p-0.5 bg-rose-600 rounded text-white hover:bg-rose-700 shadow-md cursor-pointer"
                                title={t("حذف")}
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Inline Add button on hover for Managers */}
                    {isManager && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewEntryDate(dateKey);
                          document.getElementById('add-post-form')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="mt-1 w-full py-0.5 text-[8px] font-black text-indigo-400 bg-indigo-500/5 hover:bg-indigo-500/10 border border-dashed border-indigo-500/20 rounded-md opacity-0 group-hover/cell:opacity-100 transition-opacity flex items-center justify-center gap-0.5 cursor-pointer font-sans"
                      >
                        <Plus className="h-2 w-2" />
                        {t("منشور")}
                      </button>
                    )}
                  </div>
                );
                })}
              </div>
            </div>

            {/* All Entries Count */}
            <div className="text-center pt-2 border-t border-app-border">
              <span className="text-[10px] text-app-dim font-bold">
                {language === 'en' ? `Total Scheduled Posts: ${entries.length} posts` : `إجمالي المنشورات المجدولة: ${entries.length} منشور`}
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* Edit Entry Modal */}
      <AnimatePresence>
        {showEditModal && editingEntry && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-app-card border border-app-border rounded-[2rem] p-8 max-w-md w-full shadow-2xl space-y-5"
            >
              <div>
                <h3 className="text-xl font-black text-app-text">{t("تعديل منشور مجدول")}</h3>
                <p className="text-xs text-app-muted mt-1">{t("تحديث التاريخ وتفاصيل المنشور")}</p>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-app-muted">{t("تاريخ النشر")}</label>
                  <input
                    type="date"
                    required
                    value={editEntryDate}
                    onChange={(e) => setEditEntryDate(e.target.value)}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-blue-500/35 cursor-pointer text-start"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-app-muted">{t("ملاحظات المنشور / التفاصيل")}</label>
                  <textarea
                    rows={3}
                    required
                    placeholder={t("اكتب الملاحظات والتفاصيل...")}
                    value={editEntryTitle}
                    onChange={(e) => setEditEntryTitle(e.target.value)}
                    className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold outline-none text-app-text focus:border-app-text/30 resize-none"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 h-11 rounded-xl text-white font-bold hover:opacity-90 transition-all text-xs"
                    style={{ backgroundColor: accentColor }}
                  >
                    {t("حفظ التغييرات")}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowEditModal(false); setEditingEntry(null); }}
                    className="flex-1 h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all text-xs"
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
