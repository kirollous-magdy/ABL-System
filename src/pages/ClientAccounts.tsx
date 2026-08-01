import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Globe,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Linkedin,
  Plus,
  Trash2,
  ExternalLink,
  ChevronDown,
  User,
  Calendar,
  Link2,
  AlertCircle
} from 'lucide-react';
import { apiService, ClientAccountData, ClientData, CompanyData } from '../services/api';
import { COMPANIES } from '../constants';
import { useLanguage } from '../context/LanguageContext';
import { sanitizeHttpUrl } from '../utils/safeContent';

interface ClientAccountsProps {
  currentUser: any;
  overrideClientId?: string;
}

export default function ClientAccounts({ currentUser, overrideClientId }: ClientAccountsProps) {
  const { language, t } = useLanguage();
  const isClient = currentUser?.role === 'CLIENT';
  
  // State
  const [clients, setClients] = useState<ClientData[]>(() => apiService.getClientsSync());
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    if (overrideClientId) return overrideClientId;
    if (isClient) return currentUser?.id || '';
    const initialClients = apiService.getClientsSync();
    return initialClients.length > 0 ? initialClients[0].id : '';
  });
  const [accounts, setAccounts] = useState<ClientAccountData[]>(() => {
    const cid = overrideClientId || (isClient ? currentUser?.id : '');
    const activeId = cid || (apiService.getClientsSync()[0]?.id || '');
    return activeId ? apiService.getClientAccountsSync(activeId) : [];
  });
  const [companies, setCompanies] = useState<CompanyData[]>(() => COMPANIES);
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  
  // Form State
  const [platformName, setPlatformName] = useState('Instagram');
  const [customPlatform, setCustomPlatform] = useState('');
  const [platformUrl, setPlatformUrl] = useState('');

  // Base data is pre-populated synchronously. No redundant mount useEffect needed.

  // Sync selectedClientId if overrideClientId changes from parent
  useEffect(() => {
    if (overrideClientId) {
      setSelectedClientId(overrideClientId);
    }
  }, [overrideClientId]);

  // Load accounts synchronously when selected client changes
  useEffect(() => {
    if (!selectedClientId) return;
    const accs = apiService.getClientAccountsSync(selectedClientId);
    setAccounts(accs);
  }, [selectedClientId]);

  // Get current client company info
  const getCompanyInfo = (): CompanyData | undefined => {
    if (isClient) {
      return companies.find(c => c.id === currentUser.companyId);
    }
    const currentClient = clients.find(c => c.id === selectedClientId);
    if (!currentClient) return undefined;
    return companies.find(c => c.id === currentClient.companyId);
  };

  const companyInfo = getCompanyInfo();
  const accentColor = companyInfo?.color || '#F59E0B';

  // Get platform icon
  const getPlatformIcon = (name: string) => {
    const nameLower = name.toLowerCase();
    if (nameLower.includes('instagram')) return <Instagram className="h-6 w-6" />;
    if (nameLower.includes('facebook')) return <Facebook className="h-6 w-6" />;
    if (nameLower.includes('twitter') || nameLower.includes('x.com')) return <Twitter className="h-6 w-6" />;
    if (nameLower.includes('youtube')) return <Youtube className="h-6 w-6" />;
    if (nameLower.includes('linkedin')) return <Linkedin className="h-6 w-6" />;
    return <Globe className="h-6 w-6" />;
  };

  // Get platform styling/colors
  const getPlatformStyle = (name: string) => {
    const nameLower = name.toLowerCase();
    if (nameLower.includes('instagram')) return 'bg-gradient-to-tr from-yellow-500 via-red-500 to-purple-500 text-white shadow-purple-500/20';
    if (nameLower.includes('facebook')) return 'bg-blue-600 text-white shadow-blue-600/20';
    if (nameLower.includes('twitter')) return 'bg-sky-500 text-white shadow-sky-500/20';
    if (nameLower.includes('youtube')) return 'bg-red-600 text-white shadow-red-600/20';
    if (nameLower.includes('linkedin')) return 'bg-blue-700 text-white shadow-blue-700/20';
    return 'bg-app-surface text-app-text border border-app-border shadow-md';
  };

  // Prevent double submission
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  // Save new account (with duplicate prevention)
  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; // Prevent double-click
    const safePlatformUrl = sanitizeHttpUrl(platformUrl);
    if (!safePlatformUrl) {
      setDuplicateError(language === 'en' ? 'Enter a valid HTTP(S) URL.' : 'أدخل رابط HTTP(S) صالحاً.');
      return;
    }

    const finalPlatform = platformName === 'Custom' ? customPlatform : platformName;
    if (!finalPlatform) return;

    // Check for duplicate: same platform name AND same URL
    const isDuplicate = accounts.some(
      a => a.platformName.toLowerCase().trim() === finalPlatform.toLowerCase().trim() &&
           a.platformUrl.toLowerCase().trim() === safePlatformUrl.toLowerCase()
    );

    if (isDuplicate) {
      setDuplicateError(language === 'en' ? `This account already exists: ${finalPlatform} - ${platformUrl}` : `هذا الحساب موجود بالفعل: ${finalPlatform} - ${platformUrl}`);
      return;
    }

    setDuplicateError(null);
    setIsSubmitting(true);

    try {
      const accountData = {
        clientId: selectedClientId,
        companyId: clients.find(c => c.id === selectedClientId)?.companyId || 'adzonaa',
        platformName: finalPlatform,
        platformUrl: safePlatformUrl,
        addedBy: currentUser?.name || t('الأكونت مانجر')
      };

      const newAcc = await apiService.addClientAccount(accountData);
      setAccounts(prev => [...prev, newAcc]);
      
      // Reset and close
      setPlatformName('Instagram');
      setCustomPlatform('');
      setPlatformUrl('');
      setShowAddModal(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete account
  const handleDeleteAccount = async (id: string) => {
    const success = await apiService.deleteClientAccount(selectedClientId, id);
    if (success) {
      setAccounts(prev => prev.filter(a => a.id !== id));
    }
  };

  if (loading) {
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
    <div className="space-y-10 relative" dir={language === 'en' ? 'ltr' : 'rtl'}>
      {/* Top Header Section */}
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="text-start">
          <h1 className="text-4xl font-black tracking-tight text-app-text flex items-center gap-3">
            <Globe className="h-9 w-9 text-app-muted" />
            {t("حسابات ومنصات العميل")}
          </h1>
          <p className="mt-2 text-app-muted">
            {t("روابط منصات التواصل الاجتماعي والمواقع الإلكترونية الخاصة بالعميل.")}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Client selector for AM/GM */}
          {!isClient && !overrideClientId && clients.length > 0 && (
            <div className="flex items-center gap-3 bg-app-card border border-app-border rounded-2xl px-4 py-2 text-app-text">
              <span className="text-xs font-bold text-app-muted whitespace-nowrap">{t("العميل الحالي:")}</span>
              <div className="relative">
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className={`bg-transparent text-sm font-bold py-1 outline-none appearance-none cursor-pointer text-app-text ${language === 'en' ? 'pl-2 pr-8' : 'pr-8 pl-2'}`}
                >
                  {clients.map(c => (
                    <option key={c.id} value={c.id} className="bg-app-card text-app-text">
                      {c.name} ({companies.find(x => x.id === c.companyId)?.name})
                    </option>
                  ))}
                </select>
                <ChevronDown className={`absolute ${language === 'en' ? 'right-0' : 'left-0'} top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none text-app-muted`} />
              </div>
            </div>
          )}

          {/* Add Account Button (Only for AM/GM) */}
          {!isClient && (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex h-11 items-center gap-2 rounded-2xl bg-app-btn-bg px-6 font-semibold text-app-btn-text shadow-xl shadow-app-btn-bg/10 hover:bg-app-btn-hover transition-all"
            >
              <Plus className="h-5 w-5" />
              {t("إضافة منصة/حساب")}
            </button>
          )}
        </div>
      </div>

      {/* Grid of Accounts */}
      {accounts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[3rem] border border-app-border bg-app-card p-16 text-center space-y-4 shadow-xl"
        >
          <Globe className="h-14 w-14 mx-auto text-app-dim opacity-40 animate-pulse" />
          <h3 className="text-xl font-bold text-app-text">{t("لا توجد حسابات مضافة")}</h3>
          <p className="text-sm text-app-muted max-w-sm mx-auto leading-relaxed">
            {!isClient
              ? t('قم بإضافة روابط المنصات الرسمية الخاصة بالعميل لتسهيل وصول الفريق والعميل إليها.')
              : t('سيقوم مدير الحسابات بإضافة الحسابات والروابط الرسمية الخاصة بك قريباً.')}
          </p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {accounts.map((acc) => (
            <motion.div
              key={acc.id}
              whileHover={{ y: -6 }}
              className="group relative overflow-hidden rounded-[2.5rem] border border-app-border bg-app-card p-8 transition-all hover:bg-app-card2 shadow-xl"
            >
              {/* Glow background */}
              <div
                className="absolute -right-20 -top-20 h-40 w-40 opacity-5 group-hover:opacity-10 pointer-events-none rounded-full blur-[80px]"
                style={{ backgroundColor: accentColor }}
              />

              <div className="flex flex-col h-full space-y-6 relative z-10">
                <div className="flex items-center justify-between">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg ${getPlatformStyle(acc.platformName)}`}>
                    {getPlatformIcon(acc.platformName)}
                  </div>
                  
                  {/* Delete button (AM/GM) */}
                  {!isClient && (
                    <button
                      onClick={() => handleDeleteAccount(acc.id)}
                      className="text-app-dim hover:text-rose-500 p-2 hover:bg-app-surface/20 rounded-xl transition-all"
                    >
                      <Trash2 className="h-4.5 w-4.5" />
                    </button>
                  )}
                </div>

                <div>
                  <h3 className="text-lg font-black text-app-text">{acc.platformName}</h3>
                  <a
                    href={sanitizeHttpUrl(acc.platformUrl) || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-app-muted hover:underline mt-2 truncate max-w-full font-mono"
                  >
                    {acc.platformUrl}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="pt-4 border-t border-app-border flex items-center justify-between text-[10px] text-app-dim font-bold">
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    {acc.addedBy}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {new Date(acc.createdAt).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add Account Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-app-card border border-app-border rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6 text-start"
            >
              <div>
                <h3 className="text-xl font-black text-app-text">{t("إضافة منصة جديدة")}</h3>
                <p className="text-xs text-app-muted mt-1">{t("ربط منصة اجتماعية أو موقع إلكتروني للعميل")}</p>
              </div>

              <form onSubmit={handleAddAccount} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-app-muted">{t("اسم المنصة")}</label>
                  <select
                    value={platformName}
                    onChange={(e) => setPlatformName(e.target.value)}
                    className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30 cursor-pointer"
                  >
                    <option value="Instagram">Instagram</option>
                    <option value="Facebook">Facebook</option>
                    <option value="Twitter/X">Twitter / X</option>
                    <option value="YouTube">YouTube</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Website">{t("الموقع الإلكتروني (Website)")}</option>
                    <option value="Custom">{t("منصة أخرى (تخصيص)...")}</option>
                  </select>
                </div>

                {platformName === 'Custom' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-app-muted">{t("اسم المنصة المخصصة")}</label>
                    <input
                      type="text"
                      required
                      placeholder={t("مثال: TikTok, Behance, Pinterest")}
                      value={customPlatform}
                      onChange={(e) => setCustomPlatform(e.target.value)}
                      className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-app-muted">{t("رابط المنصة / الحساب")}</label>
                  <input
                    type="url"
                    required
                    placeholder="https://example.com/username"
                    value={platformUrl}
                    onChange={(e) => setPlatformUrl(e.target.value)}
                    className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-2.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30"
                  />
                </div>

                {/* Duplicate Error */}
                {duplicateError && (
                  <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl px-4 py-2.5 text-xs font-bold">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {duplicateError}
                  </div>
                )}

                <div className="flex gap-3 pt-3">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 h-11 rounded-xl bg-app-btn-bg text-app-btn-text font-bold hover:bg-app-btn-hover transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? t('جاري الإضافة...') : t('إضافة المنصة')}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowAddModal(false); setDuplicateError(null); }}
                    className="flex-1 h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all"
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
