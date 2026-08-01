import React, { Suspense, useState, useEffect } from 'react';
import Shell from './components/layout/Shell';
import PageErrorBoundary from './components/PageErrorBoundary';
import Login from './pages/Login';
import {
  apiService,
  ApiError,
  AUTH_FORBIDDEN_EVENT,
  AUTH_UNAUTHORIZED_EVENT,
  MemberData,
  OFFLINE_MUTATION_QUEUED_EVENT,
  OFFLINE_MUTATION_REJECTED_EVENT,
  setAuthenticatedAccountScope,
} from './services/api';
import { authService, clearAccountScopedBrowserCaches, clearLegacyAuthData } from './services/auth';
import { useLanguage } from './context/LanguageContext';
import { useAlert } from './context/AlertContext';
import { registerServiceWorker, setupPushClickDispatcher } from './services/pushNotifications';

import { canAccessSettingsTools } from './utils/settingsToolsAccess';

const BriefBuilder = React.lazy(() => import('./pages/BriefBuilder'));
const Teams = React.lazy(() => import('./pages/Teams'));
const MyTasks = React.lazy(() => import('./pages/MyTasks'));
const Clients = React.lazy(() => import('./pages/Clients'));
const ActivityLog = React.lazy(() => import('./pages/ActivityLog'));
const Profile = React.lazy(() => import('./pages/Profile'));
const ClientBriefs = React.lazy(() => import('./pages/ClientBriefs'));
const ClientTimeline = React.lazy(() => import('./pages/ClientTimeline'));
const ClientRequests = React.lazy(() => import('./pages/ClientRequests'));
const ClientAccounts = React.lazy(() => import('./pages/ClientAccounts'));
const ClientCalendar = React.lazy(() => import('./pages/ClientCalendar'));
const ClientReports = React.lazy(() => import('./pages/ClientReports'));
const CompanySettings = React.lazy(() => import('./pages/CompanySettings'));
const TeamBriefs = React.lazy(() => import('./pages/TeamBriefs'));
const TeamWorkRequests = React.lazy(() => import('./pages/TeamWorkRequests'));

// Loading spinner shown while a page chunk is being downloaded
function PageLoader() {
  const { t } = useLanguage();
  return (
    <div className="flex items-center justify-center h-full min-h-[400px]">
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-4 border-app-border" />
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-blue-500 animate-spin" />
        </div>
        <p className="text-sm font-bold text-app-muted animate-pulse">{t('جاري التحميل...')}</p>
      </div>
    </div>
  );
}

const LAST_PAGE_KEY = 'adzona_last_page';
const ACCOUNT_SCOPE_KEY = 'adzona_account_scope';

export default function App() {
  const { t } = useLanguage();
  const { showAlert } = useAlert();
  const [currentPage, setCurrentPage] = useState(() => localStorage.getItem(LAST_PAGE_KEY) || 'mytasks');
  const [currentUser, setCurrentUser] = useState<MemberData | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const accountIdRef = React.useRef<string | null>(localStorage.getItem(ACCOUNT_SCOPE_KEY));

  const preloadAccountCaches = async (user: MemberData) => {
    const requests: Promise<unknown>[] = [apiService.getClients()];
    if (user.role !== 'CLIENT') {
      requests.push(apiService.getMembers(), apiService.getTasks());
    }
    await Promise.all(requests);
  };

  const preloadAccountCachesSafely = (user: MemberData) => {
    void preloadAccountCaches(user).catch(error => {
      console.error('Unable to preload account data.', error);
    });
  };

  useEffect(() => {
    clearLegacyAuthData();

    const restoreSession = async () => {
      try {
        const user = await authService.getCurrentUser();
        if (!user) clearAccountScopedBrowserCaches();
        const accountId = user ? `${user.role}:${user.id}` : null;
        if (accountId && accountIdRef.current && accountIdRef.current !== accountId) {
          clearAccountScopedBrowserCaches();
        }
        accountIdRef.current = accountId;
        if (accountId) localStorage.setItem(ACCOUNT_SCOPE_KEY, accountId);
        setAuthenticatedAccountScope(accountId);
        setCurrentUser(user);
        if (user) preloadAccountCachesSafely(user);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 403)) {
          console.error('Unable to restore the authenticated session.', error);
        }
        setCurrentUser(null);
      } finally {
        setIsRestoringSession(false);
      }
    };

    void restoreSession();
  }, []);

  useEffect(() => {
    localStorage.setItem(LAST_PAGE_KEY, currentPage);
  }, [currentPage]);

  // Lazily register the service worker once the user is authenticated. The SW
  // remains registered for the page lifetime so push events still surface a
  // notification when the PWA is closed (Add-to-Home-Screen / installed PWA).
  useEffect(() => {
    if (!currentUser) return;
    void registerServiceWorker().catch((error) => {
      console.warn('Service worker registration failed.', error);
    });
  }, [currentUser]);

  // Open a deep-link target when the user taps a notification and an app tab is already open.
  useEffect(() => {
    return setupPushClickDispatcher(setCurrentPage);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAccountScopedBrowserCaches();
      accountIdRef.current = null;
      setAuthenticatedAccountScope(null);
      setCurrentUser(null);
    };
    const handleForbidden = () => showAlert(t('ليس لديك صلاحية لتنفيذ هذا الإجراء.'));
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    window.addEventListener(AUTH_FORBIDDEN_EVENT, handleForbidden);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
      window.removeEventListener(AUTH_FORBIDDEN_EVENT, handleForbidden);
    };
  }, [showAlert, t]);

  useEffect(() => {
    let queuedNotice: number | undefined;
    const handleQueuedMutation = () => {
      window.clearTimeout(queuedNotice);
      // Mutation pages may show their normal completion notice first; this must be the final status.
      queuedNotice = window.setTimeout(() => {
        showAlert(t('تم حفظ التغيير مؤقتاً وسيتم إرساله تلقائياً عند عودة الاتصال.'), undefined, 'warning');
      }, 0);
    };
    const handleRejectedMutation = () => {
      showAlert(t('تعذر تطبيق تغيير محفوظ مؤقتاً لأن الخادم رفضه. يرجى تحديث البيانات.'), undefined, 'error');
    };
    window.addEventListener(OFFLINE_MUTATION_QUEUED_EVENT, handleQueuedMutation);
    window.addEventListener(OFFLINE_MUTATION_REJECTED_EVENT, handleRejectedMutation);
    return () => {
      window.clearTimeout(queuedNotice);
      window.removeEventListener(OFFLINE_MUTATION_QUEUED_EVENT, handleQueuedMutation);
      window.removeEventListener(OFFLINE_MUTATION_REJECTED_EVENT, handleRejectedMutation);
    };
  }, [showAlert, t]);

  const handleLogin = async (email: string, password: string): Promise<boolean> => {
    try {
      const user = await authService.login(email, password);
      const accountId = `${user.role}:${user.id}`;
      if (accountIdRef.current && accountIdRef.current !== accountId) {
        clearAccountScopedBrowserCaches();
      }
      accountIdRef.current = accountId;
      localStorage.setItem(ACCOUNT_SCOPE_KEY, accountId);
      setAuthenticatedAccountScope(accountId);
      setCurrentUser(user);
      setCurrentPage(user.role === 'CLIENT' ? 'client-timeline' : 'mytasks');
      preloadAccountCachesSafely(user);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return false;
      throw error;
    }
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        console.error('Logout request failed.', error);
      }
    } finally {
      clearAccountScopedBrowserCaches();
      accountIdRef.current = null;
      setAuthenticatedAccountScope(null);
      setCurrentUser(null);
    }
  };

  const handleUpdateUser = (updatedUser: MemberData) => {
    setCurrentUser(updatedUser);
  };

  if (isRestoringSession) {
    return <PageLoader />;
  }

  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  const renderPage = () => {
    if (currentUser?.role === 'CLIENT') {
      switch (currentPage) {
        case 'briefs': return <ClientBriefs currentUser={currentUser} />;
        case 'client-timeline': return <ClientTimeline currentUser={currentUser} />;
        case 'client-requests': return <ClientRequests currentUser={currentUser} />;
        case 'team-work-requests': return <TeamWorkRequests currentUser={currentUser} mode="list" hideSelectors />;
        case 'client-accounts': return <ClientAccounts currentUser={currentUser} />;
        case 'client-calendar': return <ClientCalendar currentUser={currentUser} />;
        case 'client-reports': return <ClientReports currentUser={currentUser} />;
        case 'profile': return <Profile currentUser={currentUser} onUpdateUser={handleUpdateUser} />;
        default: return <ClientTimeline currentUser={currentUser} />;
      }
    }

    switch (currentPage) {
      case 'mytasks': return <MyTasks currentUser={currentUser} />;
      case 'briefs': 
        if (currentUser?.role === 'TEAM_MEMBER' || currentUser?.role === 'TEAM_LEADER') {
          return <TeamBriefs currentUser={currentUser} />;
        }
        return <BriefBuilder />;
      case 'clients': return currentUser.role === 'CEO' || currentUser.role === 'ACCOUNT_MANAGER'
        ? <Clients currentUser={currentUser} />
        : <MyTasks currentUser={currentUser} />;
      case 'team': return <Teams currentUser={currentUser} />;
      case 'client-timeline': return <ClientTimeline currentUser={currentUser} />;
      case 'client-requests': return <ClientRequests currentUser={currentUser} />;
      case 'team-work-requests': return <TeamWorkRequests currentUser={currentUser} mode="list" hideSelectors />;
      case 'client-accounts': return <ClientAccounts currentUser={currentUser} />;
      case 'client-calendar': return <ClientCalendar currentUser={currentUser} />;
      case 'client-reports': return <ClientReports currentUser={currentUser} />;
      case 'activity': return <ActivityLog />;
      case 'settings-tools': return canAccessSettingsTools(currentUser) ? <CompanySettings currentUser={currentUser} /> : <MyTasks currentUser={currentUser} />;
      case 'profile': return <Profile currentUser={currentUser} onUpdateUser={handleUpdateUser} />;
      default: return <MyTasks currentUser={currentUser} />;
    }
  };

  return (
    <Shell onNavigate={setCurrentPage} onLogout={handleLogout} activePage={currentPage} currentUser={currentUser}>
      <PageErrorBoundary
        key={`${currentUser.id}:${currentPage}`}
        message={t('حدث خطأ أثناء تحميل الصفحة.')}
        retryLabel={t('إعادة المحاولة')}
      >
        <Suspense fallback={<PageLoader />}>
          {renderPage()}
        </Suspense>
      </PageErrorBoundary>
    </Shell>
  );
}
