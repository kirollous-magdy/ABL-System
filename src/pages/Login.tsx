import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Shield, Mail, Lock, ArrowLeft, ChevronLeft, Eye, EyeOff, Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ApiError } from '../services/api';

interface LoginProps {
  onLogin: (email: string, password: string) => Promise<boolean>;
}

export default function Login({ onLogin }: LoginProps) {
  const { language, setLanguage, t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotMsg, setShowForgotMsg] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError(t('يرجى إدخال البريد الإلكتروني وكلمة المرور'));
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const success = await onLogin(email, password);
      if (!success) {
        setError(t('بريد إلكتروني أو كلمة مرور غير صحيحة!'));
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        setError(t('ليس لديك صلاحية لتنفيذ هذا الإجراء.'));
      } else if (error instanceof ApiError && error.status >= 500) {
        setError(language === 'en'
          ? 'The server or database is currently unavailable. Your password was not checked.'
          : 'السيرفر أو قاعدة البيانات غير متاحين حالياً، ولم يتم التحقق من كلمة المرور.');
      } else {
        setError(t('حدث خطأ في الاتصال بالسيرفر'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-app-bg px-4 pb-6 pt-20 font-sans text-app-text sm:p-6">
      {/* Floating Language Switcher */}
      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <button
          type="button"
          onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
          aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
          className="flex h-10 items-center gap-2 px-4 rounded-xl bg-app-card text-app-text border border-app-border hover:bg-app-text/[0.04] transition-colors font-bold text-xs"
        >
          <Globe className="h-4 w-4 text-app-muted" />
          <span>{language === 'ar' ? 'English' : 'عربي'}</span>
        </button>
      </div>

      {/* Dynamic Background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-blue-600/10 blur-[150px] rounded-full" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-indigo-600/10 blur-[150px] rounded-full" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="rounded-[2rem] border border-app-border bg-app-card p-6 backdrop-blur-3xl shadow-2xl sm:rounded-[3rem] sm:p-12">
          <div className="mb-8 text-center sm:mb-10">
            <h1 className="text-3xl font-black tracking-tight text-app-text">{t('تسجيل الدخول')}</h1>
            <p className="mt-3 text-sm text-app-muted">{t('يرجى تسجيل الدخول للوصول إلى مساحة العمل الخاصة بك')}</p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              id="login-error"
              role="alert"
              className="p-4 mb-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold text-center font-sans"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
            <div className="space-y-2">
               <label htmlFor="login-email" className="px-2 text-[10px] font-black uppercase tracking-[2px] text-app-dim">{t('البريد الإلكتروني')}</label>
              <div className="relative group">
                <div className="absolute inset-y-0 right-0 flex items-center pr-4 text-app-dim group-focus-within:text-blue-500 transition-colors">
                  <Mail className="h-5 w-5" />
                </div>
                <input
                   id="login-email"
                   name="email"
                   type="email"
                   autoComplete="email"
                   aria-describedby={error ? 'login-error' : undefined}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-2xl border border-app-border bg-app-surface py-4 pl-4 pr-12 text-sm font-bold text-app-text outline-none focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/5 transition-all placeholder:text-app-dim"
                  placeholder="name@company.com"
                />
              </div>
            </div>

            <div className="space-y-2">
               <label htmlFor="login-password" className="px-2 text-[10px] font-black uppercase tracking-[2px] text-app-dim">{t('كلمة المرور')}</label>
              <div className="relative group">
                <div className="absolute inset-y-0 right-0 flex items-center pr-4 text-app-dim group-focus-within:text-blue-500 transition-colors">
                  <Lock className="h-5 w-5" />
                </div>
                <button
                   type="button"
                   onClick={() => setShowPassword(!showPassword)}
                   aria-label={showPassword ? t('إخفاء كلمة المرور') : t('إظهار كلمة المرور')}
                   aria-pressed={showPassword}
                   className="absolute inset-y-0 left-0 flex items-center pl-4 text-app-dim hover:text-blue-500 transition-colors z-10"
                 >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
                <input
                   id="login-password"
                   name="password"
                   type={showPassword ? 'text' : 'password'}
                   autoComplete="current-password"
                   aria-describedby={error ? 'login-error' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-2xl border border-app-border bg-app-surface py-4 pl-12 pr-12 text-sm font-bold text-app-text outline-none focus:border-blue-500/50 focus:ring-4 focus:ring-blue-500/5 transition-all placeholder:text-app-dim"
                  placeholder="••••••••"
                />
              </div>
              <div className="flex flex-col items-start px-1 gap-2">
                 <button type="button" onClick={() => setShowForgotMsg(!showForgotMsg)} className="text-xs font-bold text-blue-500 hover:text-blue-400 transition-colors">{t('نسيت كلمة المرور؟')}</button>
                 {showForgotMsg && (
                   <motion.p
                     initial={{ opacity: 0, y: -5 }}
                     animate={{ opacity: 1, y: 0 }}
                     role="status"
                     className="text-xs font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3 w-full text-center"
                   >
                     {t('تواصل مع الإدارة لمعرفة أو تغيير كلمة السر')}
                   </motion.p>
                 )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="group relative flex w-full items-center justify-center gap-3 rounded-[1.5rem] bg-blue-600 py-4 text-sm font-black uppercase tracking-widest text-white shadow-xl shadow-blue-600/20 transition-all hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none"
            >
              {isLoading ? t('جاري التحقق...') : t('دخول للنظام')}
              {!isLoading && <ChevronLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />}
            </button>
          </form>

          <div className="mt-8 text-center sm:mt-10">
             <p className="text-xs text-app-dim">
                {t('لا تملك حساباً؟')} <button type="button" onClick={() => setShowForgotMsg(true)} className="font-bold text-app-text hover:text-blue-500 transition-colors">{t('تواصل مع الإدارة')}</button>
             </p>
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center text-[10px] font-black uppercase tracking-widest text-app-dim sm:mt-8 sm:gap-6">
          <span>{language === 'en' ? 'Privacy Policy' : 'سياسة الخصوصية'}</span>
          <span>•</span>
          <span>{language === 'en' ? 'Terms of Service' : 'شروط الاستخدام'}</span>
          <span>•</span>
          <span>{language === 'en' ? 'Secure Workspace' : 'مساحة عمل آمنة'}</span>
        </div>
      </motion.div>
    </div>
  );
}
