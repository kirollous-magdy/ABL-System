import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  Check,
  User,
  Building2,
  Send,
  ShieldCheck,
  AlertCircle,
  HelpCircle,
  ChevronDown
} from 'lucide-react';
import { apiService, TimeframeData, TimelineStep, ShootDay, ClientData, CompanyData, MemberData } from '../services/api';
import { ClientRequestStatus, COMPANIES, IDENTITY_TIMELINE_STEPS, STANDARD_TIMELINE_STEPS } from '../constants';
import { useLanguage } from '../context/LanguageContext';
import { useAlert } from '../context/AlertContext';

const getAvatarUrl = (avatar: string) => {
  if (!avatar) return "https://api.dicebear.com/7.x/avataaars/svg?seed=user";
  if (avatar.includes(':')) {
    const [style, seed] = avatar.split(':');
    return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`;
  }
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${avatar}`;
};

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

interface ClientTimelineProps {
  currentUser: any;
  overrideClientId?: string;
}

export default function ClientTimeline({ currentUser, overrideClientId }: ClientTimelineProps) {
  const { language, setLanguage, t } = useLanguage();
  const { showAlert } = useAlert();
  const isClient = currentUser?.role === 'CLIENT';
  const isAMorGM = currentUser?.role === 'CEO';
  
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
  const [timeframe, setTimeframe] = useState<TimeframeData | null>(() => {
    const initialClientId = overrideClientId || (isClient ? currentUser?.id : '');
    if (initialClientId) {
      return apiService.getTimeframeSync(initialClientId);
    }
    const initialClients = apiService.getClientsSync();
    return initialClients.length > 0 ? apiService.getTimeframeSync(initialClients[0].id) : null;
  });
  const [companies, setCompanies] = useState<CompanyData[]>(() => COMPANIES);
  const [allMembers, setAllMembers] = useState<MemberData[]>(() => apiService.getMembersSync());
  const [loading, setLoading] = useState(false);
  
  // Inline date shifts state
  const [pendingShifts, setPendingShifts] = useState<Record<string, { oldDate: string; diffDays: number }>>({});
  const [editingDates, setEditingDates] = useState<Record<string, string>>({});

  // Modals / Confirmation Dialogs
  const [showAddShootModal, setShowAddShootModal] = useState(false);
  
  // Shoot day form state
  const [shootDate, setShootDate] = useState('');
  const [shootTitle, setShootTitle] = useState('');
  const [shootDetails, setShootDetails] = useState('');

  // Sync selectedClientId if overrideClientId changes from parent
  useEffect(() => {
    if (isClient) {
      setSelectedClientId(String(currentUser?.id || ''));
    } else if (overrideClientId) {
      setSelectedClientId(overrideClientId);
    }
  }, [isClient, currentUser?.id, overrideClientId]);

  // Update timeframe when selected client changes
  useEffect(() => {
    if (!selectedClientId) {
      setTimeframe(null);
      return;
    }
    const tf = apiService.getTimeframeSync(selectedClientId);
    setTimeframe(tf);
    setPendingShifts({});
  }, [selectedClientId]);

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

  // Auto-complete steps on date arrival (Today >= scheduled date)
  // If date is changed to future, link it to the new date (so uncheck if not yet arrived)
  useEffect(() => {
    if (!timeframe) return;
    // CLIENTs don't have write permission — skip auto-save to avoid 403 forbidden alert
    if (isClient) return;
    const todayStr = new Date().toISOString().split('T')[0];
    let changed = false;
    const updatedSteps = timeframe.steps.map((step) => {
      if (step.date) {
        if (todayStr >= step.date && !step.isCompleted) {
          changed = true;
          return { ...step, isCompleted: true };
        } else if (todayStr < step.date && step.isCompleted) {
          // Linked to new date in the future, so unset completed status
          changed = true;
          return { ...step, isCompleted: false };
        }
      }
      return step;
    });

    if (changed) {
      const updated = {
        ...timeframe,
        steps: updatedSteps,
        updatedAt: new Date().toISOString()
      };
      setTimeframe(updated);
      apiService.saveTimeframe(updated);
    }
  }, [selectedClientId, timeframe?.updatedAt, isClient]);

  // Helper to check if a date is a weekend (Friday or Saturday in Egypt/Arab world)
  const isWeekend = (dateStr: string): boolean => {
    if (!dateStr) return false;
    const date = new Date(dateStr);
    const day = date.getDay();
    return day === 5 || day === 6; // 5 = Friday, 6 = Saturday
  };

  // Get current client company info
  const getCompanyInfo = (): CompanyData | undefined => {
    const activeClient = clients.find(client => String(client.id) === String(selectedClientId));
    return companies.find(c => c.id === (activeClient?.companyId || timeframe?.companyId));
  };

  const companyInfo = getCompanyInfo();
  const accentColor = companyInfo?.color || '#F59E0B';
  const highlightColor = companyInfo?.highlight || '#FBBF24';

  // Format date nicely
  const formatDate = (dateStr: string | null): string => {
    if (!dateStr) return t('غير محدد');
    const d = new Date(dateStr);
    return d.toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Immediate, non-blocking direct date editing callback
  const handleDirectDateChange = async (step: TimelineStep, newDateVal: string) => {
    if (!timeframe || !newDateVal || newDateVal.length < 10) return;

    const oldDate = step.date;
    const success = await apiService.updateTimeframeStep(selectedClientId, step.key, newDateVal);
    if (success) {
      const tf = apiService.getTimeframeSync(selectedClientId);
      setTimeframe(tf);
    }

    // Calculate diff for inline shifts choice (optional/separate)
    if (oldDate && oldDate !== newDateVal) {
      const diffTime = new Date(newDateVal).getTime() - new Date(oldDate).getTime();
      const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
      if (diffDays !== 0) {
        setPendingShifts(prev => ({
          ...prev,
          [step.key]: { oldDate, diffDays }
        }));
      } else {
        setPendingShifts(prev => {
          const next = { ...prev };
          delete next[step.key];
          return next;
        });
      }
    }
  };

  // Perform date shift on subsequent steps as a separate action
  const handleApplyShift = async (stepKey: string, diffDays: number) => {
    if (!timeframe) return;

    const updatedSteps = [...timeframe.steps];
    const idx = updatedSteps.findIndex(s => s.key === stepKey);
    if (idx === -1) return;

    // Shift all subsequent dates
    for (let i = idx + 1; i < updatedSteps.length; i++) {
      const step = updatedSteps[i];
      if (step.date) {
        const sDate = new Date(step.date);
        sDate.setDate(sDate.getDate() + diffDays);
        updatedSteps[i] = {
          ...updatedSteps[i],
          date: sDate.toISOString().split('T')[0]
        };
      }
    }

    const updatedTimeframe = {
      ...timeframe,
      steps: updatedSteps,
      updatedAt: new Date().toISOString()
    };

    setTimeframe(updatedTimeframe);
    await apiService.saveTimeframe(updatedTimeframe);

    // Clear pending shift indicator
    setPendingShifts(prev => {
      const next = { ...prev };
      delete next[stepKey];
      return next;
    });

    showAlert(t("تمت إزاحة تواريخ المراحل التالية بنجاح!"));
  };

  const handleCancelShiftOption = (stepKey: string) => {
    setPendingShifts(prev => {
      const next = { ...prev };
      delete next[stepKey];
      return next;
    });
  };

  // Toggle Logo / Identity vs Standard plan
  const handleToggleLogo = async () => {
    if (!timeframe) return;
    const newType = timeframe.type === 'identity' ? 'standard' : 'identity';
    const configSteps = newType === 'identity' ? IDENTITY_TIMELINE_STEPS : STANDARD_TIMELINE_STEPS;
    
    // Update the steps with new labels/config and update the type
    const updatedSteps = timeframe.steps.map(step => {
      const configStep = configSteps.find(s => s.key === step.key);
      if (configStep) {
        return {
          ...step,
          labelAR: configStep.labelAR,
          labelEN: configStep.labelEN,
        };
      }
      return step;
    });

    const updatedTimeframe: TimeframeData = {
      ...timeframe,
      type: newType as 'standard' | 'identity',
      steps: updatedSteps,
      updatedAt: new Date().toISOString()
    };

    setTimeframe(updatedTimeframe);
    await apiService.saveTimeframe(updatedTimeframe);
  };

  // Change payment count (1, 2, or 3 payments)
  const handleChangePaymentCount = async (count: 1 | 2 | 3) => {
    if (!timeframe) return;
    const updatedTimeframe: TimeframeData = {
      ...timeframe,
      paymentCount: count,
      updatedAt: new Date().toISOString()
    };
    
    setTimeframe(updatedTimeframe);
    await apiService.saveTimeframe(updatedTimeframe);
  };

  // Update payment amount due / amount paid fields on change
  const handlePaymentFieldChange = async (stepKey: string, field: 'amountDue' | 'amountPaid', value: string) => {
    if (!timeframe) return;
    const updatedSteps = timeframe.steps.map(step => {
      if (step.key === stepKey) {
        return {
          ...step,
          [field]: value
        };
      }
      return step;
    });

    const updatedTimeframe: TimeframeData = {
      ...timeframe,
      steps: updatedSteps,
      updatedAt: new Date().toISOString()
    };

    setTimeframe(updatedTimeframe);
    await apiService.saveTimeframe(updatedTimeframe);
  };

  // Helper to determine if a step is visible based on payment count
  const isStepVisible = (step: TimelineStep): boolean => {
    if (!timeframe) return true;
    const count = timeframe.paymentCount ?? 2; // Default to 2
    if (step.key === '2nd_payment') {
      return count >= 2;
    }
    if (step.key === '3rd_payment') {
      return count >= 3;
    }
    return true;
  };

  // Approve timeframe (automatically links and sends to client)
  const handleApprove = async () => {
    if (!timeframe) return;
    const success = await apiService.approveTimeframe(timeframe.clientId);
    if (success) {
      setTimeframe({ ...timeframe, isApprovedByAM: true, isSentToClient: true });
      showAlert(t("تم اعتماد التايم فريم ومشاركته تلقائياً مع العميل!"));
    }
  };

  // Send timeframe to client (fallback)
  const handleSendToClient = async () => {
    if (!timeframe) return;
    const success = await apiService.sendTimeframeToClient(timeframe.clientId);
    if (success) {
      setTimeframe({ ...timeframe, isSentToClient: true });
      showAlert(t("تم إرسال ومشاركة الجدول مع العميل!"));
    }
  };

  // Add Shoot Day
  const handleAddShoot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeframe || !shootDate || !shootTitle) return;

    const shoot: Omit<ShootDay, 'id'> = {
      date: shootDate,
      title: shootTitle,
      details: shootDetails,
      addedBy: currentUser?.name || t('الأكونت مانجر')
    };

    const success = await apiService.addShootDay(timeframe.clientId, shoot);
    if (success) {
      // Refresh timeframe
      const tf = await apiService.getTimeframe(timeframe.clientId);
      setTimeframe(tf);
      
      // Clear form & close modal
      setShootDate('');
      setShootTitle('');
      setShootDetails('');
      setShowAddShootModal(false);
    }
  };

  // Delete Shoot Day
  const handleDeleteShoot = async (shootId: string) => {
    if (!timeframe) return;
    const success = await apiService.deleteShootDay(timeframe.clientId, shootId);
    if (success) {
      setTimeframe({
        ...timeframe,
        shootDays: timeframe.shootDays.filter(s => s.id !== shootId)
      });
    }
  };

  // Determine stage visual state (Completed, In Progress, Upcoming)
  const getStepStatus = (step: TimelineStep, index: number, steps: TimelineStep[]) => {
    if (step.isCompleted) return 'completed';
    
    // Find the first uncompleted step
    const firstUncompletedIdx = steps.findIndex(s => !s.isCompleted);
    if (firstUncompletedIdx === index) return 'in-progress';
    
    return 'upcoming';
  };

  // Client visibility check
  const showUnavailableState = isClient && (!timeframe || !timeframe.isApprovedByAM || !timeframe.isSentToClient);

  return (
    <div className={`space-y-10 relative ${language === 'ar' ? 'text-start' : 'text-left'}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {/* Top Header Section */}
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-app-text flex items-center gap-3">
            <Clock className="h-9 w-9 text-app-muted" />
            {t("التايم فريم والجدول الزمني")}
          </h1>
          <p className="mt-2 text-app-muted">
            {t("متابعة مراحل إطلاق وتطوير المشروع وتواريخ التسليم وجلسات التصوير.")}
          </p>
        </div>

        {!isClient && !overrideClientId && selectableClients.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-app-border bg-app-card px-4 py-2 text-app-text">
              <span className="text-xs font-bold text-app-muted whitespace-nowrap">{language === 'en' ? 'Company:' : 'الشركة:'}</span>
              <div className="relative">
                <select value={selectedCompanyId} onChange={(e) => handleCompanyChange(e.target.value)} className="appearance-none bg-transparent py-1 pl-2 pr-8 text-sm font-bold text-app-text outline-none cursor-pointer">
                  {companies.map(company => <option key={company.id} value={company.id} className="bg-app-card text-app-text">{company.name}</option>)}
                </select>
                <ChevronDown className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 pointer-events-none text-app-muted" />
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-app-border bg-app-card px-4 py-2 text-app-text">
              <span className="text-xs font-bold text-app-muted whitespace-nowrap">{t("العميل الحالي:")}</span>
              <div className="relative">
              <select
                value={selectedClientId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="bg-transparent text-sm font-bold pr-8 pl-2 py-1 outline-none appearance-none cursor-pointer text-app-text"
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
          </div>
        )}
      </div>

      {showUnavailableState ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[3rem] border border-app-border bg-app-card p-12 text-center space-y-6 shadow-xl"
        >
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[2rem] bg-app-surface border border-app-border/40 text-app-muted">
            <Clock className="h-10 w-10 animate-pulse" />
          </div>
          <h2 className="text-2xl font-extrabold text-app-text">{t("الجدول الزمني قيد الإعداد")}</h2>
          <p className="text-app-muted max-w-lg mx-auto leading-relaxed">
            {t("يقوم مدير الحسابات (Account Manager) حالياً بإعداد واعتماد الجدول الزمني لمشروعك. سيظهر التايم فريم هنا فور جاهزيته واعتماده.")}
          </p>
        </motion.div>
      ) : timeframe ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
          {/* Steps Timeline Table (2 cols width) */}
          <div className="xl:col-span-2 space-y-6">
            <div className="rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-xl relative overflow-hidden">
              {/* Brand Indicator Glow */}
              <div
                className="absolute -right-32 -top-32 h-64 w-64 opacity-5 pointer-events-none rounded-full blur-[100px]"
                style={{ backgroundColor: accentColor }}
              />

              <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-app-border gap-4">
                <div>
                  <h3 className="text-xl font-bold text-app-text flex items-center gap-2">
                    <Building2 className="h-5 w-5" style={{ color: accentColor }} />
                    {t("مراحل العمل - خطة ")}{timeframe.type === 'identity' ? t('الهوية البصرية واللوجو (Identity)') : t('التسويق العادية (Standard)')}
                  </h3>
                  <p className="text-xs text-app-muted mt-1">
                    {t("أيام العمل تحسب باستثناء يومي الجمعة والسبت.")}
                  </p>
                </div>

                {/* AM/GM Action Controls */}
                {!isClient && (
                  <div className="flex flex-wrap items-center gap-3">
                    {!timeframe.isApprovedByAM ? (
                      <button
                        onClick={handleApprove}
                        className="flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/10"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        {t("اعتماد وإرسال للعميل")}
                      </button>
                    ) : (
                      <span className="flex h-10 items-center gap-1.5 rounded-xl bg-emerald-500/10 px-4 text-xs font-bold text-emerald-500 border border-emerald-500/20">
                        <CheckCircle2 className="h-4 w-4" />
                        {t("معتمد ومرسل للعميل")}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Logo Toggle & Payment Count Controls (AM/GM only) */}
              {!isClient && (
                <div className="mt-6 flex flex-col gap-5 p-5 rounded-2xl bg-app-card2 border border-app-border">
                  {/* Logo / Identity Toggle */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-app-border/40 pb-4">
                    <span className="text-xs font-bold text-app-muted sm:whitespace-nowrap">{t("تفعيل تصميم اللوجو / الهوية البصرية")}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleToggleLogo}
                        className="relative inline-flex h-7 w-14 items-center rounded-full transition-all duration-300 shrink-0"
                        style={{
                          backgroundColor: timeframe.type === 'identity' ? accentColor : 'var(--color-app-border)',
                        }}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-300 ${
                            timeframe.type === 'identity' ? (language === 'ar' ? 'translate-x-1.5' : 'translate-x-7.5') : (language === 'ar' ? 'translate-x-7.5' : 'translate-x-1.5')
                          }`}
                        />
                      </button>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-md border whitespace-nowrap"
                        style={
                          timeframe.type === 'identity'
                            ? { backgroundColor: `${accentColor}15`, color: accentColor, borderColor: `${accentColor}30` }
                            : { backgroundColor: 'var(--color-app-card2)', color: 'var(--color-app-muted)', borderColor: 'var(--color-app-border)' }
                        }
                      >
                        {timeframe.type === 'identity' ? t('مع لوجو') : t('بدون لوجو')}
                      </span>
                    </div>
                  </div>

                  {/* Payment Count Selector */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs font-bold text-app-muted sm:whitespace-nowrap">{t("عدد الدفعات المطلوبة")}</span>
                    <div className="flex items-center gap-1 bg-app-card rounded-xl p-1 border border-app-border">
                      {([1, 2, 3] as const).map(count => {
                        const isActive = (timeframe.paymentCount ?? 2) === count;
                        return (
                          <button
                            key={count}
                            onClick={() => handleChangePaymentCount(count)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-200 whitespace-nowrap ${
                              isActive
                                ? 'text-white shadow-sm'
                                : 'text-app-muted hover:text-app-text hover:bg-app-card2'
                            }`}
                            style={isActive ? { backgroundColor: accentColor } : undefined}
                          >
                            {count === 1 ? t('دفعة واحدة') : count === 2 ? t('دفعتين') : t('3 دفعات')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Vertical Timeline List */}
              <div className="mt-8 space-y-6">
                {(() => {
                  const visibleSteps = timeframe.steps.filter(isStepVisible);
                  return visibleSteps.map((step, idx) => {
                  const stepStatus = getStepStatus(step, idx, visibleSteps);
                  const isWeekendSelected = step.date ? isWeekend(step.date) : false;
                  const isPaymentStep = step.key === 'down_payment' || step.key === '2nd_payment' || step.key === '3rd_payment';
                  
                  return (
                    <div key={step.key} className="space-y-0">
                    <div
                      className={`relative flex flex-col md:flex-row md:items-center justify-between p-5 rounded-2xl border transition-all ${
                        stepStatus === 'completed'
                          ? 'border-emerald-500/20 bg-emerald-500/[0.04]'
                          : stepStatus === 'in-progress'
                          ? 'border-app-border bg-app-card2/50'
                          : 'border-app-border/40 opacity-60'
                      }`}
                    >
                      {/* Step left marker line for vertical connection */}
                      {idx < visibleSteps.length - 1 && (
                        <div className="absolute right-[29px] top-[72px] bottom-[-30px] w-0.5 bg-app-border/40 pointer-events-none hidden md:block" />
                      )}

                      <div className="flex items-center gap-4">
                        {/* Status Icon */}
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 transition-all ${
                            stepStatus === 'completed'
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : stepStatus === 'in-progress'
                              ? 'border-current'
                              : 'border-app-border text-app-dim'
                          }`}
                          style={{
                            color: stepStatus === 'in-progress' ? accentColor : undefined,
                            borderColor: stepStatus === 'in-progress' ? accentColor : undefined
                          }}
                        >
                          {stepStatus === 'completed' ? (
                            <Check className="h-4 w-4" />
                          ) : stepStatus === 'in-progress' ? (
                            <div className="h-2 w-2 rounded-full animate-ping" style={{ backgroundColor: accentColor }} />
                          ) : (
                            <span className="text-xs font-bold">{idx + 1}</span>
                          )}
                        </div>

                        <div>
                          <h4 className="font-bold text-app-text text-sm md:text-base flex items-center gap-2">
                            {language === 'en' ? step.labelEN : step.labelAR}
                            {isWeekendSelected && (
                              <span className="bg-amber-500/15 text-amber-500 border border-amber-500/20 text-[9px] px-2 py-0.5 rounded-md font-bold">
                                {t("عطلة نهاية الأسبوع ⚠️")}
                              </span>
                            )}
                          </h4>
                        </div>
                      </div>

                      {/* Date & Editing Controls */}
                      <div className="mt-4 md:mt-0 flex min-w-0 flex-col sm:flex-row sm:items-center gap-3">
                        {(!isClient && currentUser?.role === 'CEO') ? (
                          // Date picker input for AM/GM - edits directly without locking modals
                          <div className="flex items-center gap-2 flex-wrap justify-end">
                            {/* Inline Shift Button */}
                            {pendingShifts[step.key] && (
                              <div className="flex items-center gap-1.5 bg-app-card2 border border-app-border p-1 rounded-xl">
                                <span className="text-[10px] font-bold text-app-text px-1">
                                  {language === 'en' ? 'Shift next' : 'إزاحة التالي'} ({pendingShifts[step.key].diffDays > 0 ? `+${pendingShifts[step.key].diffDays}` : pendingShifts[step.key].diffDays} {language === 'en' ? 'days' : 'يوم'})?
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleApplyShift(step.key, pendingShifts[step.key].diffDays)}
                                  className="px-2 py-0.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold transition-all"
                                >
                                  {t("تطبيق")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCancelShiftOption(step.key)}
                                  className="px-1.5 py-0.5 bg-app-card rounded text-[10px] text-app-muted hover:text-app-text"
                                >
                                  {t("إلغاء")}
                                </button>
                              </div>
                            )}

                            <input
                              type="date"
                              value={editingDates[step.key] !== undefined ? editingDates[step.key] : (step.date || '')}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingDates(prev => ({ ...prev, [step.key]: val }));
                              }}
                              onBlur={() => {
                                const val = editingDates[step.key];
                                if (val !== undefined && val !== step.date && val.length >= 10) {
                                  handleDirectDateChange(step, val);
                                }
                                setEditingDates(prev => {
                                  const next = { ...prev };
                                  delete next[step.key];
                                  return next;
                                });
                              }}
                              onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                              }}
                              className="bg-app-card2 border border-app-border rounded-xl px-3 py-1.5 text-xs font-bold outline-none text-app-text focus:border-app-text/30 cursor-pointer"
                            />
                            {step.isAutoCalculated && (
                              <span
                                className="text-[9px] px-2 py-0.5 rounded-full bg-app-card2 text-app-muted border border-app-border"
                                title={language === 'en' ? `Auto Date (${step.daysOffset} work days from ${step.offsetFrom})` : `تاريخ تلقائي (${step.daysOffset} أيام عمل من ${step.offsetFrom})`}
                              >
                                {t("تلقائي")}
                              </span>
                            )}
                          </div>
                        ) : (
                          // Read-only text display for Client
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-app-dim" />
                            <span className="text-xs md:text-sm font-bold text-app-text">
                              {formatDate(step.date)}
                            </span>
                            {step.isCompleted && (
                              <span className="text-[10px] bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded-full font-bold">
                                {t("مكتمل")}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Payment Detail Box */}
                    {isPaymentStep && (
                      <div className="mt-2 rounded-xl border border-app-border bg-app-card2 p-3 flex items-center gap-3">
                        <span className="text-[10px] font-bold text-app-muted whitespace-nowrap">{t('المبلغ')}</span>
                        {!isClient ? (
                          <input
                            type="text"
                            placeholder="0.00"
                            value={step.amountDue || ''}
                            onChange={(e) => handlePaymentFieldChange(step.key, 'amountDue', e.target.value.replace(/[^0-9]/g, ''))}
                            className="flex-1 max-w-[200px] bg-app-card border border-app-border rounded-lg px-3 py-1.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30 placeholder:text-app-dim"
                          />
                        ) : (
                          <span className="text-sm font-bold text-app-text">{step.amountDue || '—'}</span>
                        )}
                      </div>
                    )}
                    </div>
                  );
                  });
                })()}
              </div>
            </div>
          </div>

          {/* Sidebar - Shoot Days Section */}
          <div className="space-y-6">
            <div className="rounded-[3rem] border border-app-border bg-app-card p-8 shadow-xl relative overflow-hidden">
              <div className="flex items-center justify-between pb-6 border-b border-app-border">
                <div>
                  <h3 className="text-lg font-bold text-app-text">{t("أيام جلسات التصوير")}</h3>
                  <p className="text-xs text-app-muted mt-1">{language === 'en' ? 'Scheduled shoot days' : 'أيام التصوير المجدولة'}</p>
                </div>
                {isAMorGM && (
                  <button
                    onClick={() => setShowAddShootModal(true)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover transition-all"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>

              {timeframe.shootDays.length === 0 ? (
                <div className="py-12 text-center text-app-muted">
                  <Calendar className="h-10 w-10 mx-auto text-app-dim opacity-40 mb-3" />
                  <p className="text-sm font-semibold">{t("لا يوجد جلسات تصوير مجدولة حالياً.")}</p>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  {timeframe.shootDays.map((shoot) => (
                    <div
                      key={shoot.id}
                      className="p-5 rounded-2xl bg-app-card2 border border-app-border hover:bg-app-surface transition-all relative group"
                    >
                      {/* Delete button for AM/GM */}
                      {isAMorGM && (
                        <button
                          onClick={() => handleDeleteShoot(shoot.id)}
                          className="absolute top-4 left-4 text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}

                      <span
                        className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md mb-2"
                        style={{ backgroundColor: `${accentColor}15`, color: accentColor }}
                      >
                        {formatDate(shoot.date)}
                      </span>
                      <h4 className="font-extrabold text-app-text text-sm">{shoot.title}</h4>
                      {shoot.details && (
                        <p className="text-xs text-app-muted mt-1.5 leading-relaxed">
                          {renderTextWithLinks(shoot.details)}
                        </p>
                      )}
                      <div className="mt-3 pt-3 border-t border-app-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[10px] text-app-dim font-bold">
                        <div className="flex items-center gap-1.5">
                          <User className="h-3 w-3" />
                          <span>{t("بواسطة: ")}{shoot.addedBy}</span>
                        </div>
                        {shoot.assigneeIds && shoot.assigneeIds.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span>{t("طاقم العمل:")}</span>
                            <div className="flex items-center -space-x-1.5 rtl:space-x-reverse">
                              {allMembers
                                .filter(m => shoot.assigneeIds?.includes(m.id))
                                .map((m) => (
                                  <img
                                    key={m.id}
                                    src={getAvatarUrl(m.avatar)}
                                    className="h-5 w-5 rounded-full border border-app-card bg-app-surface object-cover shadow-sm"
                                    alt={m.name}
                                    title={m.name}
                                  />
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="py-12 text-center text-app-muted">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 text-app-dim" />
          <p className="font-bold">{t("لم يتم العثور على تايم فريم للعميل المختار.")}</p>
        </div>
      )}

      {/* Add Shoot Day Modal */}
      <AnimatePresence>
        {showAddShootModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-app-card border border-app-border rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6"
            >
              <div>
                <h3 className="text-xl font-black text-app-text">{t("إضافة يوم تصوير جديد")}</h3>
                <p className="text-xs text-app-muted mt-1">{t("تحديد جلسة تصوير جديدة للعميل")}</p>
              </div>

              <form onSubmit={handleAddShoot} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-app-muted">{t("التاريخ")}</label>
                  <input
                    type="date"
                    required
                    value={shootDate}
                    onChange={(e) => setShootDate(e.target.value)}
                    className="w-full bg-app-card2 border border-app-border rounded-xl px-4 py-2.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-app-muted">{t("عنوان الجلسة / الفعالية")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("مثال: تصوير الموديلز لمنتجات الصيف")}
                    value={shootTitle}
                    onChange={(e) => setShootTitle(e.target.value)}
                    className="w-full bg-app-card2 border border-app-border rounded-xl px-4 py-2.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-app-muted">{t("تفاصيل الجلسة وموقعها")}</label>
                  <textarea
                    rows={3}
                    placeholder={t("تفاصيل التنسيقات والأدوات المطلوبة والمكان...")}
                    value={shootDetails}
                    onChange={(e) => setShootDetails(e.target.value)}
                    className="w-full bg-app-card2 border border-app-border rounded-xl px-4 py-2.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30 resize-none"
                  />
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="submit"
                    className="flex-1 h-11 rounded-xl bg-app-btn-bg text-app-btn-text font-bold hover:bg-app-btn-hover transition-all"
                  >
                    {t("حفظ اليوم")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddShootModal(false)}
                    className="flex-1 h-11 rounded-xl bg-app-card2 text-app-text border border-app-border font-bold hover:bg-app-card transition-all"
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
