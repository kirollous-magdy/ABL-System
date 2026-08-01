import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  Settings, 
  Bell, 
  Menu, 
  X, 
  LogOut,
  Briefcase,

  Sun,
  Moon,
  CheckCircle2,
  Building2,
  Send,
  Globe,
  Calendar,
  Clock,
  BarChart,
  Sliders
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserRole } from '@/src/constants';
import { MemberData } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { canAccessSettingsTools, SETTINGS_TOOLS_ACCESS_EVENT } from '../../utils/settingsToolsAccess';

interface ShellProps {
  children: React.ReactNode;
  onNavigate: (page: string) => void;
  onLogout: () => void;
  activePage: string;
  currentUser: MemberData | null;
}

export default function Shell({ children, onNavigate, onLogout, activePage, currentUser }: ShellProps) {
  const { language, setLanguage, t } = useLanguage();
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isNotificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('adzona_notifications') || '[]');
    } catch {
      return [];
    }
  });
  const [themeMode, setThemeMode] = useState(() => {
    const saved = localStorage.getItem('app-theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [userRole, setUserRole] = useState<UserRole>(UserRole.CEO);
  const [settingsAccessVersion, setSettingsAccessVersion] = useState(0);
  const lastNotificationsRawRef = React.useRef<string | null>(localStorage.getItem('adzona_notifications'));

  const syncNotifications = React.useCallback(() => {
    const raw = localStorage.getItem('adzona_notifications');
    if (raw === lastNotificationsRawRef.current) return;
    lastNotificationsRawRef.current = raw;
    try {
      setNotifications(JSON.parse(raw || '[]'));
    } catch {
      setNotifications([]);
    }
  }, []);

  React.useEffect(() => {
    syncNotifications();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'adzona_notifications') syncNotifications();
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) syncNotifications();
    };
    const interval = window.setInterval(() => {
      if (!document.hidden) syncNotifications();
    }, 10000);
    window.addEventListener('adzona_notifications_update', syncNotifications);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('adzona_notifications_update', syncNotifications);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [syncNotifications]);

  React.useEffect(() => {
    const refreshSettingsAccess = () => setSettingsAccessVersion(value => value + 1);
    window.addEventListener(SETTINGS_TOOLS_ACCESS_EVENT, refreshSettingsAccess);
    window.addEventListener('storage', refreshSettingsAccess);
    return () => {
      window.removeEventListener(SETTINGS_TOOLS_ACCESS_EVENT, refreshSettingsAccess);
      window.removeEventListener('storage', refreshSettingsAccess);
    };
  }, []);

  const myNotifications = notifications.filter((notification) => String(notification.recipientId) === String(currentUser?.id));

  const persistNotifications = (next: any[]) => {
    const raw = JSON.stringify(next);
    setNotifications(next);
    lastNotificationsRawRef.current = raw;
    localStorage.setItem('adzona_notifications', raw);
    window.dispatchEvent(new Event('adzona_notifications_update'));
  };

  const clearMyNotifications = () => {
    const myId = String(currentUser?.id);
    persistNotifications(notifications.filter((notification) => String(notification.recipientId) !== myId));
  };

  const deleteNotification = (notificationId: string) => {
    persistNotifications(notifications.filter((notification) => notification.id !== notificationId));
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

  const themes = [
    { id: 'dark', label: t('الوضع الداكن'), aside: 'dark', main: 'dark' },
    { id: 'light', label: t('الوضع الفاتح'), aside: 'light', main: 'light' },
  ];

  const currentThemeConfig = themes.find(t => t.id === themeMode) || themes[0];

  const getThemeClass = (type: string) => {
    if (type === 'light') return 'light-theme';
    return ''; // default dark
  };

  const handleThemeChange = (id: string) => {
    setThemeMode(id);
    localStorage.setItem('app-theme', id);
    // Apply body theme based on main content
    const config = themes.find(t => t.id === id);
    if (config) {
      document.documentElement.className = getThemeClass(config.main);
    }
  };

  // Set initial theme class on load
  React.useEffect(() => {
    const config = themes.find(t => t.id === themeMode);
    if (config) {
      document.documentElement.className = getThemeClass(config.main);
    }
  }, []);

  const getMenuItems = () => {
    const role = currentUser?.role;
    const canOpenSettingsTools = canAccessSettingsTools(currentUser);

    if (role === 'CLIENT') {
      return [
        { icon: FileText, label: t('البريفات الخاصة بي'), id: 'briefs' },
        { icon: Clock, label: t('التايم فريم'), id: 'client-timeline' },
        { icon: Send, label: t('طلباتي'), id: 'client-requests' },
        { icon: Globe, label: t('السوشيال ميديا'), id: 'client-calendar' },
        { icon: BarChart, label: t('التقارير'), id: 'client-reports' },
        { icon: Settings, label: t('الملف الشخصي'), id: 'profile' },
      ];
    }

    if (role === 'CEO') {
      return [
        { icon: CheckCircle2, label: t('مهامي'), id: 'mytasks' },
        { icon: Building2, label: t('العملاء'), id: 'clients' },
        { icon: Users, label: t('الفريق'), id: 'team' },
        { icon: FileText, label: t('البريفات'), id: 'briefs' },
        { icon: Clock, label: t('تايم فريم العميل'), id: 'client-timeline' },
        { icon: Send, label: t('طلبات العميل'), id: 'client-requests' },
        { icon: Globe, label: t('سوشيال ميديا العميل'), id: 'client-calendar' },
        { icon: BarChart, label: t('تقارير العملاء'), id: 'client-reports' },
        { icon: Sliders, label: t('الإعدادات والأدوات'), id: 'settings-tools' },
        { icon: Settings, label: t('الملف الشخصي'), id: 'profile' },
      ];
    }

    if (role === 'TEAM_MEMBER') {
      const items = [
        { icon: CheckCircle2, label: t('مهامي'), id: 'mytasks' },
        { icon: FileText, label: t('البريفات'), id: 'briefs' },
      ];
      if (currentUser?.canViewTeamPage !== false) {
        items.push({ icon: Users, label: t('الفريق'), id: 'team' });
      }
      if (canOpenSettingsTools) items.push({ icon: Sliders, label: t('الإعدادات والأدوات'), id: 'settings-tools' });
      items.push({ icon: Settings, label: t('الملف الشخصي'), id: 'profile' });
      return items;
    }

    if (role === 'TEAM_LEADER') {
      const items = [
        { icon: CheckCircle2, label: t('مهامي'), id: 'mytasks' },
        { icon: FileText, label: t('البريفات'), id: 'briefs' },
        { icon: Users, label: t('الفريق'), id: 'team' },
      ];
      if (canOpenSettingsTools) items.push({ icon: Sliders, label: t('الإعدادات والأدوات'), id: 'settings-tools' });
      items.push({ icon: Settings, label: t('الملف الشخصي'), id: 'profile' });
      return items;
    }

    if (role === 'ACCOUNT_MANAGER') {
      const items = [
        { icon: CheckCircle2, label: t('مهامي'), id: 'mytasks' },
        { icon: Building2, label: t('العملاء'), id: 'clients' },
        { icon: Users, label: t('الفريق'), id: 'team' },
        { icon: FileText, label: t('البريفات'), id: 'briefs' },
        { icon: Clock, label: t('تايم فريم العميل'), id: 'client-timeline' },
        { icon: Send, label: t('طلبات العميل'), id: 'client-requests' },
        { icon: Globe, label: t('سوشيال ميديا العميل'), id: 'client-calendar' },
        { icon: BarChart, label: t('تقارير العملاء'), id: 'client-reports' },
      ];
      if (canOpenSettingsTools) items.push({ icon: Sliders, label: t('الإعدادات والأدوات'), id: 'settings-tools' });
      items.push({ icon: Settings, label: t('الملف الشخصي'), id: 'profile' });
      return items;
    }

    // Fallback for legacy or unknown staff roles.
    const items = [
      { icon: CheckCircle2, label: t('مهامي'), id: 'mytasks' },
      { icon: Users, label: t('الفريق'), id: 'team' },
      { icon: FileText, label: t('البريفات'), id: 'briefs' },
      { icon: Clock, label: t('تايم فريم العميل'), id: 'client-timeline' },
      { icon: Send, label: t('طلبات العميل'), id: 'client-requests' },
      { icon: Globe, label: t('سوشيال ميديا العميل'), id: 'client-calendar' },
      { icon: BarChart, label: t('تقارير العملاء'), id: 'client-reports' },
    ];
    if (canOpenSettingsTools) items.push({ icon: Sliders, label: t('الإعدادات والأدوات'), id: 'settings-tools' });
    items.push({ icon: Settings, label: t('الملف الشخصي'), id: 'profile' });
    return items;
  };

  void settingsAccessVersion;
  const menuItems = getMenuItems();

  return (
    <div className="flex min-h-screen transition-colors duration-500 font-sans selection:bg-blue-500/30 bg-app-bg text-app-text" dir={language === 'en' ? 'ltr' : 'rtl'}>
      {/* Sidebar Overlay Backdrop */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Drawer */}
      <motion.aside
        initial={false}
        animate={{ x: isSidebarOpen ? '0%' : (language === 'en' ? '-100%' : '100%') }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className={`fixed inset-y-0 ${language === 'en' ? 'left-0 border-r' : 'right-0 border-l'} z-[70] flex w-[min(18rem,100vw)] flex-col border-app-border bg-app-surface shadow-2xl ${getThemeClass(currentThemeConfig.aside)}`}
      >
        <div className="flex h-20 items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 px-3.5 shrink-0 items-center justify-center rounded-2xl abl-glass-badge">
              <span className="abl-logo text-xl font-black">ABL</span>
            </div>
            <span className="font-bold text-base text-app-text tracking-wide truncate">
              System
            </span>
          </div>
          <button 
            type="button"
            aria-label={t('إغلاق')}
            onClick={() => setSidebarOpen(false)}
            className="h-10 w-10 flex items-center justify-center rounded-xl bg-app-text/[0.04] text-app-muted border border-app-border hover:text-app-text transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        
        <nav className="flex-1 space-y-2 px-4 py-6 overflow-y-auto scrollbar-hide">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                setSidebarOpen(false);
              }}
              className={`group flex w-full items-center gap-4 rounded-xl px-4 py-3 transition-all ${
                activePage === item.id 
                ? 'bg-app-text text-app-surface shadow-lg shadow-app-text/10' 
                : 'text-app-muted hover:bg-app-text/[0.08] hover:text-app-text'
              }`}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className={`p-4 space-y-4 border-t border-app-border ${getThemeClass(currentThemeConfig.aside)}`}>
          {/* Language Switcher */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-app-dim px-2">{t("لغة التطبيق / Language")}</span>
            <button
              onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
              className="flex h-11 w-full items-center gap-4 rounded-xl px-4 transition-all text-app-muted hover:bg-app-text/[0.08] hover:text-app-text border border-app-border bg-app-card"
            >
              <Globe className="h-4 w-4 shrink-0 text-app-text" />
              <span className="text-xs font-bold">{language === 'ar' ? 'English' : 'العربية'}</span>
            </button>
          </div>

          {/* Theme Switcher */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-app-dim px-2">{t("مظهر التطبيق")}</span>
            <button
              onClick={() => handleThemeChange(themeMode === 'light' ? 'dark' : 'light')}
              className="flex h-11 w-full items-center gap-4 rounded-xl px-4 transition-all text-app-muted hover:bg-app-text/[0.08] hover:text-app-text border border-app-border bg-app-card"
            >
              {themeMode === 'light' ? (
                <>
                  <Moon className="h-4 w-4 shrink-0 text-app-text" />
                  <span className="text-xs font-bold">{t("الوضع الداكن")}</span>
                </>
              ) : (
                <>
                  <Sun className="h-4 w-4 shrink-0 text-amber-500" />
                  <span className="text-xs font-bold">{t("الوضع الفاتح")}</span>
                </>
              )}
            </button>
          </div>
          
          <button 
            onClick={onLogout}
            className="flex h-11 w-full items-center gap-4 rounded-xl px-4 text-rose-500 transition-all hover:bg-rose-500/10"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <span className="text-sm font-medium">{t("تسجيل الخروج")}</span>
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className={`flex min-w-0 flex-1 flex-col overflow-hidden ${getThemeClass(currentThemeConfig.main)}`}>
        {/* Topbar - glassmorphism navbar */}
        <header className="abl-glassbar relative z-[1000] flex h-20 items-center justify-between overflow-visible border-b border-app-border px-4 lg:px-8 shadow-sm">
          <div className="flex flex-1 items-center gap-4 lg:gap-6">
            <button 
              type="button"
              aria-label={isSidebarOpen ? t('إغلاق') : (language === 'en' ? 'Open menu' : 'فتح القائمة')}
              onClick={() => setSidebarOpen(!isSidebarOpen)}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-app-surface text-app-text border border-app-border hover:bg-app-card2 transition-colors"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>

          <div className="flex items-center gap-2 lg:gap-4">
            {/* Header Language Switcher */}
            <button
              onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
              aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-app-border bg-app-surface text-app-text transition-colors hover:bg-app-card2"
                title={language === 'ar' ? 'Switch to English' : 'Switch to Arabic'}
            >
              <Globe className="h-5 w-5 text-app-muted" />
            </button>

            <button
              type="button"
              onClick={() => handleThemeChange(themeMode === 'light' ? 'dark' : 'light')}
              aria-label={themeMode === 'light' ? t('الوضع الداكن') : t('الوضع الفاتح')}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-app-border bg-app-surface text-app-text transition-colors hover:bg-app-card2"
              title={themeMode === 'light' ? t('الوضع الداكن') : t('الوضع الفاتح')}
            >
              {themeMode === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5 text-amber-500" />}
            </button>

            <div className="relative z-[10000]">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label={t('الإشعارات')}
                aria-expanded={isNotificationsOpen}
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-app-surface text-app-text border border-app-border hover:bg-app-card2 transition-colors"
                title={t('الإشعارات')}
              >
                <Bell className="h-5 w-5" />
                {myNotifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white">
                    {myNotifications.length}
                  </span>
                )}
              </button>

              {isNotificationsOpen && (
                <>
                  <button
                    type="button"
                    aria-label={t('إغلاق الإشعارات')}
                    onClick={() => setNotificationsOpen(false)}
                    className="fixed inset-0 z-[9998] cursor-default bg-transparent"
                  />
                  <div
                    onClick={(event) => event.stopPropagation()}
                    className={`fixed left-4 right-4 top-20 z-[10001] rounded-2xl border border-app-border bg-app-card p-3 shadow-2xl ring-1 ring-black/5 sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+0.75rem)] sm:w-[22rem]`}
                    dir={language === 'en' ? 'ltr' : 'rtl'}
                  >
                    <div className="mb-3 flex items-center justify-between gap-3 border-b border-app-border/40 pb-2">
                      <span className="text-xs font-black text-app-text">{language === 'en' ? 'Notifications' : 'الإشعارات'}</span>
                      {myNotifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearMyNotifications}
                          className="rounded-lg bg-app-surface px-2.5 py-1 text-[10px] font-black text-app-muted hover:text-app-text"
                        >
                          {t('مسح')}
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 space-y-2 overflow-y-auto">
                      {myNotifications.length === 0 ? (
                        <p className="py-6 text-center text-xs font-bold text-app-muted">{language === 'en' ? 'No notifications yet.' : 'لا توجد إشعارات حاليا.'}</p>
                      ) : (
                        myNotifications.map((notification) => (
                          <div key={notification.id} className="rounded-xl border border-app-border bg-app-surface/60 p-3 text-start">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-black text-app-text">{notification.title}</p>
                                <p className="mt-1 text-[10px] font-bold leading-relaxed text-app-muted">{notification.body}</p>
                                <p className="mt-2 text-[9px] font-mono text-app-dim">
                                  {new Date(notification.createdAt).toLocaleString(language === 'en' ? 'en-GB' : 'ar-EG')}
                                </p>
                              </div>
                              <button
                                 type="button"
                                 onClick={() => deleteNotification(notification.id)}
                                 aria-label={language === 'en' ? 'Delete notification' : 'حذف الإشعار'}
                                className="shrink-0 rounded-lg p-1 text-app-dim hover:bg-rose-500/10 hover:text-rose-500"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button 
               type="button"
               aria-label={t('الملف الشخصي')}
               onClick={() => onNavigate('profile')}
               className="flex items-center gap-3 hover:opacity-80 transition-all text-start outline-none"
             >
               <div className="hidden text-start sm:block">
                 <p className="text-sm font-semibold leading-none text-app-text">{currentUser?.name || 'مينا ثروت'}</p>
                  <p className="mt-1 text-xs text-app-muted">{currentUser?.role || 'CEO'}</p>
               </div>
               <div className="h-10 w-10 lg:h-11 lg:w-11 rounded-2xl bg-app-text/[0.12] p-0.5 ring-1 ring-app-border">
                 <div className="h-full w-full rounded-[14px] p-0.5 overflow-hidden bg-app-surface">
                   <img
                     src={getAvatarUrl(currentUser?.avatar)}
                      alt={t('مستخدم')}
                     className="h-full w-full rounded-xl object-cover"
                     referrerPolicy="no-referrer"
                   />
                 </div>
               </div>
             </button>
          </div>
        </header>

        {/* Page Content */}
        <div className="relative flex-1 overflow-y-auto p-4 md:p-6 xl:p-8 scrollbar-hide bg-app-bg">
           {currentThemeConfig.main === 'dark' && (
             <div className="absolute inset-0 pointer-events-none">
                 <div className="absolute top-0 right-0 hidden h-[500px] w-[500px] rounded-full bg-app-text/[0.02] blur-[120px] md:block" />
                 <div className="absolute bottom-0 left-0 hidden h-[500px] w-[500px] rounded-full bg-app-text/[0.02] blur-[120px] md:block" />
             </div>
           )}
          <AnimatePresence mode="wait">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="relative z-10 mx-auto w-full max-w-[1800px]"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
