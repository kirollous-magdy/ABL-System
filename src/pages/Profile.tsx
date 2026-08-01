import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  Lock, 
  Sparkles, 
  Save, 
  CheckCircle2, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  Settings,
  Image as ImageIcon,
  RefreshCw,
  Bell,
  BellRing,
  BellOff,
  Trash2,
  Smartphone,
  Monitor,
} from 'lucide-react';
import { apiService, ApiError, MemberData } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import {
  ensureSubscribed,
  unsubscribeCurrentDevice,
  listMySubscriptions,
  deleteSubscription,
  getPushSupportStatus,
  getNotificationPermission,
  type PushSubscriptionSummary,
} from '../services/pushNotifications';

interface ProfileProps {
  currentUser: MemberData | null;
  onUpdateUser: (updatedUser: MemberData) => void;
}

// Exactly the 6 categories requested by the user from their images
const CATEGORIES = [
  { id: 'micah', label: 'ميكا كرتون (Micah)', icon: '🧑' },
  { id: 'adventurer', label: 'مغامر (Adventurer)', icon: '🧗' },
  { id: 'avataaars', label: 'كلاسيك (Avataaars)', icon: '👨' },
  { id: 'big-smile', label: 'ابتسامة عريضة (Big Smile)', icon: '😀' }
];

// 40 unique seeds to generate 240 highly unique, gorgeous avatars (6 styles x 40 seeds)
const SEEDS = [
  'mina', 'ahmed', 'sara', 'alex', 'marie', 'rocky', 'leo', 'max', 'luna', 'chloe',
  'creative', 'happy', 'cool', 'smile', 'smart', 'super', 'champion', 'star', 'spark', 'glow',
  'explorer', 'hiker', 'gamer', 'snow', 'matrix', 'neon', 'cyber', 'retro', 'future', 'quantum',
  'coder', 'hacker', 'ninja', 'samurai', 'viking', 'knight', 'king', 'queen', 'alpha', 'omega'
];

// Pre-build list of 240 unique avatars
const AVATAR_LIST = CATEGORIES.flatMap(cat => 
  SEEDS.map((seed, index) => ({
    id: `${cat.id}:${seed}`,
    style: cat.id,
    seed: seed,
    label: `${cat.label} ${index + 1}`
  }))
);

export default function Profile({ currentUser, onUpdateUser }: ProfileProps) {
  const { language, setLanguage, t } = useLanguage();
  // DB member fallback
  const member = currentUser || {
    id: 3,
    name: t('مينا ثروت'),
    email: 'member-3@example.invalid',
    role: 'CEO',
    teamId: 'gm',
    teamName: 'CEO',
    workload: 10,
    avatar: 'avataaars:mina',
    status: 'active'
  };

  // State
  const [selectedAvatarId, setSelectedAvatarId] = useState('avataaars:mina');
  const [name, setName] = useState(member.name);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeCategoryTab, setActiveCategoryTab] = useState('micah');

  // Push notifications state — shown only for staff (CLIENT has no notification UI).
  const [pushSupported] = useState(getPushSupportStatus() === 'supported');
  const [pushPermission, setPushPermission] = useState(getNotificationPermission());
  const [pushSubscriptions, setPushSubscriptions] = useState<PushSubscriptionSummary[]>([]);
  const [pushBusy, setPushBusy] = useState(false);

  const refreshMySubscriptions = async () => {
    try {
      const list = await listMySubscriptions();
      setPushSubscriptions(list);
    } catch {
      setPushSubscriptions([]);
    }
  };

  useEffect(() => {
    if (member.role === 'CLIENT') return;
    void refreshMySubscriptions();
  }, [member.role]);

  const handleEnableNotifications = async () => {
    setPushBusy(true);
    try {
      const ok = await ensureSubscribed();
      setPushPermission(getNotificationPermission());
      await refreshMySubscriptions();
      if (ok) {
        showToastNotification(t('تم تفعيل الإشعارات على هذا الجهاز بنجاح!'), 'success');
      } else {
        showToastNotification(t('تعذّر تفعيل الإشعارات. تأكد من السماح بالإشعارات في المتصفح.'), 'error');
      }
    } catch (error) {
      console.error(error);
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        showToastNotification(t('ليس لديك صلاحية لتنفيذ هذا الإجراء.'), 'error');
      } else {
        showToastNotification(t('تعذّر الاتصال بالخادم لتفعيل الإشعارات.'), 'error');
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisableNotificationsHere = async () => {
    setPushBusy(true);
    try {
      await unsubscribeCurrentDevice();
      setPushPermission(getNotificationPermission());
      await refreshMySubscriptions();
      showToastNotification(t('تم إيقاف الإشعارات على هذا الجهاز.'), 'success');
    } catch (error) {
      console.error(error);
      showToastNotification(t('تعذّر إيقاف الإشعارات.'), 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDeleteSubscription = async (id: string) => {
    setPushBusy(true);
    try {
      await deleteSubscription(id);
      await refreshMySubscriptions();
      showToastNotification(t('تم حذف الجهاز من قائمة الإشعارات.'), 'success');
    } catch (error) {
      console.error(error);
      showToastNotification(t('تعذّر حذف الجهاز.'), 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Background instant save for avatars without requiring form name/password validation
  const handleAvatarClick = async (avatarId: string) => {
    setSelectedAvatarId(avatarId);

    try {
      const profile = await apiService.updateOwnProfile(member.name, avatarId);
      onUpdateUser({ ...member, ...profile });
      showToastNotification(t('تم تحديث صورة الآفاتار بنجاح!'), 'success');
    } catch (error) {
      console.error(error);
      setSelectedAvatarId(member.avatar || 'avataaars:mina');
      showToastNotification(t('فشل تحديث صورة الآفاتار في الخادم.'), 'error');
    }
  };

  // Load user data
  useEffect(() => {
    setName(member.name);
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    if (member.avatar) {
      setSelectedAvatarId(member.avatar.includes(':') ? member.avatar : `avataaars:${member.avatar}`);
    }
  }, [currentUser]);

  // Dicebear API SVG url
  const getSelectedAvatarUrl = () => {
    if (selectedAvatarId.includes(':')) {
      const [style, seed] = selectedAvatarId.split(':');
      return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`;
    }
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedAvatarId}`;
  };

  const showToastNotification = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // WhatsApp-style Category Click: Smooth Scroll to target category section inside custom scroll container
  const handleCategoryTabClick = (catId: string) => {
    setActiveCategoryTab(catId);
    const section = document.getElementById(`cat-section-${catId}`);
    if (section && scrollContainerRef.current) {
      // Calculate top position relative to scroll container
      const containerTop = scrollContainerRef.current.getBoundingClientRect().top;
      const sectionTop = section.getBoundingClientRect().top;
      const relativeTop = sectionTop - containerTop + scrollContainerRef.current.scrollTop;
      
      scrollContainerRef.current.scrollTo({
        top: relativeTop - 12, // Subtly offset padding
        behavior: 'smooth'
      });
    }
  };

  // Monitor scrolling to dynamically update active category tab based on visibility
  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    
    let currentActive = CATEGORIES[0].id;
    const containerTop = scrollContainerRef.current.getBoundingClientRect().top;
    
    for (const cat of CATEGORIES) {
      const section = document.getElementById(`cat-section-${cat.id}`);
      if (section) {
        const rect = section.getBoundingClientRect();
        // If the top of the section is near or above the top of the scroll container
        if (rect.top - containerTop <= 100) {
          currentActive = cat.id;
        }
      }
    }
    setActiveCategoryTab(currentActive);
  };

  // Save profile changes
  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (!name.trim()) {
      showToastNotification(t('يرجى كتابة الاسم الكامل!'), 'error');
      setIsSubmitting(false);
      return;
    }

    if (oldPassword || newPassword || confirmPassword) {
      if (!oldPassword) {
        showToastNotification(t('يرجى إدخال كلمة المرور الحالية!'), 'error');
        setIsSubmitting(false);
        return;
      }
      if (!newPassword.trim()) {
        showToastNotification(t('يرجى إدخال كلمة المرور الجديدة!'), 'error');
        setIsSubmitting(false);
        return;
      }
      if (newPassword !== confirmPassword) {
        showToastNotification(t('كلمة المرور الجديدة وتأكيدها غير متطابقين!'), 'error');
        setIsSubmitting(false);
        return;
      }
      if (newPassword.length < 12) {
        showToastNotification(language === 'en' ? 'The new password must be at least 12 characters.' : 'يجب أن تكون كلمة المرور الجديدة مكونة من 12 حرفاً على الأقل!', 'error');
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const profile = await apiService.updateOwnProfile(name.trim(), selectedAvatarId);
      const updatedMember: MemberData = { ...member, ...profile };

      if (newPassword) {
        await apiService.changePassword(oldPassword, newPassword.trim());
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        showToastNotification(language === 'en' ? 'Password changed. Sign in again.' : 'تم تغيير كلمة المرور. سجل الدخول مرة أخرى.', 'success');
        return;
      }

      onUpdateUser(updatedMember);
      showToastNotification(t('تم حفظ التعديلات وصورة الآفاتار بنجاح!'), 'success');
    } catch (error) {
      console.error(error);
      if (error instanceof ApiError && error.status === 400) {
        showToastNotification(language === 'en' ? 'The current password is incorrect or the new password is invalid.' : 'كلمة المرور الحالية غير صحيحة أو كلمة المرور الجديدة غير صالحة.', 'error');
      } else if (error instanceof ApiError && error.status === 403) {
        showToastNotification(t('ليس لديك صلاحية لتنفيذ هذا الإجراء.'), 'error');
      } else {
        showToastNotification(t('حدث خطأ أثناء محاولة الاتصال بالخادم.'), 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 relative pb-10" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-2xl px-6 py-4 shadow-2xl transition-all border ${
              toast.type === 'success' 
                ? 'bg-emerald-950/90 border-emerald-500/30 text-emerald-200 shadow-emerald-950/20' 
                : 'bg-rose-950/90 border-rose-500/30 text-rose-200 shadow-rose-950/20'
            } backdrop-blur-xl`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 text-rose-400 shrink-0" />
            )}
            <span className="text-sm font-bold tracking-tight">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div>
        <h1 className="text-4xl font-black tracking-tight text-app-text flex items-center gap-3">
          <Settings className="h-9 w-9 text-app-text" />
          {t('تعديل الملف الشخصي')}
        </h1>
        <p className="mt-2 text-app-muted">
          {member.role === 'CLIENT' 
            ? t('تصفح معرض الآفاتارات واختر صورتك الشخصية المفضلة.')
            : t('تخصيص الاسم الكامل، وكلمة المرور، وتصفح معرض الآفاتارات التفاعلي الشامل.')
          }
        </p>
      </div>

      <form onSubmit={handleSaveChanges} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: 240 WhatsApp-style Emoji Picker (Takes 7 grid columns) */}
        <div className="lg:col-span-7 space-y-8">
          <div className="relative flex h-[70dvh] min-h-[500px] max-h-[640px] flex-col overflow-hidden rounded-[2.5rem] border border-app-border bg-app-card p-4 shadow-xl transition-all sm:p-6 md:p-8 lg:h-[calc(100dvh-12rem)]">
            <div className="absolute -left-32 -top-32 h-64 w-64 opacity-5 pointer-events-none rounded-full blur-[100px] bg-app-text" />
            
            <div className="flex items-center gap-3 mb-4 shrink-0">
              <div className="p-2 rounded-xl bg-app-text/[0.06] text-app-text">
                <ImageIcon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-black text-app-text">{t('اختر صورتك الشخصية')}</h2>
                <p className="text-xs text-app-muted mt-1">{t('تصفح مثل قائمة إيموجي الواتساب، وانقر لاختيار وجهك المفضل.')}</p>
              </div>
            </div>

            {/* WhatsApp Emoji-style Horizontal Tab Header (Sticky & Shrink-0) */}
            <div className="flex gap-1.5 p-1.5 rounded-2xl bg-app-surface/80 border border-app-border backdrop-blur-md mb-4 shrink-0 overflow-x-auto scrollbar-none">
              {CATEGORIES.map((cat) => {
                const isActive = activeCategoryTab === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryTabClick(cat.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 select-none ${
                      isActive 
                        ? 'bg-app-text text-app-surface shadow-md' 
                        : 'text-app-muted hover:text-app-text hover:bg-app-text/[0.04]'
                    }`}
                  >
                    <span>{cat.icon}</span>
                    <span>{t(cat.label)}</span>
                  </button>
                );
              })}
            </div>


            {/* Vertically Scrollable Emoji-Grid Container */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[2rem] border border-app-border bg-app-surface/50 p-3 sm:p-6">
              <div 
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto pr-2 space-y-6 scrollbar-thin scrollbar-thumb-app-text/10 scrollbar-track-transparent scroll-smooth"
              >
                
                {CATEGORIES.map((category) => {
                  const filteredAvatars = AVATAR_LIST.filter(a => a.style === category.id);
                  
                  return (
                    <div 
                      key={category.id} 
                      id={`cat-section-${category.id}`} 
                      className="space-y-3 pt-2"
                    >
                      {/* Sub-header category heading */}
                      <div className="flex items-center gap-2 border-b border-app-border/40 pb-2 sticky top-0 bg-app-surface/95 backdrop-blur-md z-15 px-1 py-1 rounded-lg">
                        <span className="text-sm shrink-0">{category.icon}</span>
                        <span className="text-xs font-black tracking-wider uppercase text-app-text">
                          {t(category.label)}
                        </span>
                      </div>
                      
                      {/* Wrapping grid side-by-side like WhatsApp emojis — no horizontal scrollbars */}
                      <div className="grid grid-cols-3 gap-2.5 pb-2 pt-1 sm:grid-cols-6 md:grid-cols-8">
                        {filteredAvatars.map((avatar) => {
                          const url = `https://api.dicebear.com/7.x/${avatar.style}/svg?seed=${avatar.seed}`;
                          const isSelected = selectedAvatarId === avatar.id;
                          
                          return (
                            <button
                              key={avatar.id}
                              type="button"
                              onClick={() => handleAvatarClick(avatar.id)}
                              className={`relative flex items-center justify-center h-14 w-14 rounded-2xl bg-app-card border shrink-0 transition-all ${
                                isSelected 
                                  ? 'border-app-text ring-4 ring-app-text/15 scale-105 shadow-xl shadow-app-text/5' 
                                  : 'border-app-border hover:border-app-muted hover:bg-app-card2'
                              } overflow-hidden p-1.5`}
                            >
                              <img 
                                src={url} 
                                alt={avatar.label} 
                                className="h-full w-full object-contain rounded-xl"
                                loading="lazy"
                                referrerPolicy="no-referrer"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

              </div>
            </div>

          </div>
        </div>

        {/* RIGHT COLUMN: Live Preview, Name & Password Form (Takes 5 grid columns) */}
        <div className="lg:col-span-5 space-y-8">
        <div className="rounded-[2.5rem] border border-app-border bg-app-card p-6 md:p-8 space-y-6 shadow-xl relative overflow-hidden lg:min-h-[640px] flex flex-col justify-between">
            
            <div className="space-y-6">
              {/* Professional Badges */}
              <div className="flex justify-between items-center bg-app-surface/60 border border-app-border rounded-2xl p-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase text-app-dim tracking-wider">{t("بريدك المهني")}</span>
                  <p className="text-xs font-mono font-bold text-app-text truncate max-w-[150px] sm:max-w-[200px]">{member.email}</p>
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider bg-app-text text-app-surface px-2.5 py-1.5 rounded-xl shadow-md">
                  {member.role === 'CEO' ? 'CEO' : t('عضو فريق')}
                </span>
              </div>

              {/* Live Preview Avatar */}
              <div className="flex flex-col items-center justify-center py-4 border-b border-app-border/60">
                <div className="relative group">
                  <div className="absolute inset-0 rounded-[2.5rem] bg-gradient-to-tr from-app-text/20 to-transparent blur-md" />
                  <div className="relative h-36 w-36 rounded-[2.2rem] bg-app-surface p-1 border border-app-border overflow-hidden shadow-2xl flex items-center justify-center">
                    <img 
                      src={getSelectedAvatarUrl()} 
                      alt={language === 'en' ? 'Selected avatar' : 'الصورة الشخصية المختارة'}
                      className="h-full w-full object-contain rounded-[1.8rem]"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
                <span className="text-[10px] text-app-dim font-bold uppercase mt-3 tracking-wider font-sans">{t("الصورة المختارة حالياً")}</span>
              </div>

              {/* Account Forms — Hidden for CLIENT role */}
              {member.role !== 'CLIENT' && (
              <div className="space-y-5">
                {/* Full Name */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-app-muted px-1 flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-app-text" />
                    {t("الاسم الكامل")}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("أدخل اسمك الكامل هنا...")}
                    className="w-full bg-app-surface border border-app-border rounded-2xl px-5 py-3.5 text-sm font-bold outline-none text-app-text focus:border-app-text/30"
                  />
                </div>

                {/* Current Password */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-app-muted px-1 flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-app-text" />
                    {t("كلمة المرور الحالية")}
                  </label>
                  <input
                    type="password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder={t("اكتب كلمة المرور الحالية للمتابعة...")}
                    className="w-full bg-app-surface border border-app-border rounded-2xl px-5 py-3.5 text-sm outline-none text-app-text focus:border-app-text/30"
                  />
                </div>

                {/* New Password */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-app-muted px-1 flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-app-text" />
                    {t("كلمة المرور الجديدة")}
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t("اكتب كلمة المرور الجديدة...")}
                    className="w-full bg-app-surface border border-app-border rounded-2xl px-5 py-3.5 text-sm outline-none text-app-text focus:border-app-text/30"
                  />
                </div>

                {/* Confirm New Password */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-app-muted px-1 flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-app-text" />
                    {t("تأكيد كلمة المرور الجديدة")}
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t("أعد كتابة كلمة المرور الجديدة...")}
                    className="w-full bg-app-surface border border-app-border rounded-2xl px-5 py-3.5 text-sm outline-none text-app-text focus:border-app-text/30"
                  />
                </div>
              </div>
              )}

              {member.role === 'CLIENT' && (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-3 opacity-60">
                  <Lock className="h-8 w-8 text-app-dim" />
                  <p className="text-xs font-bold text-app-muted leading-relaxed">
                    {t("تغيير الاسم وكلمة المرور متاح فقط من خلال مدير الحسابات.")}
                    <br />
                    {t("يمكنك تغيير صورة الأفاتار فقط بالنقر على أي صورة من المعرض.")}
                  </p>
                </div>
              )}

              {/* Push notifications — staff only. Clients have no notification UI. */}
              {member.role !== 'CLIENT' && (
                <div className="space-y-4 rounded-2xl border border-app-border bg-app-surface/50 p-4">
                  <div className="flex items-center gap-2">
                    <BellRing className="h-4 w-4 text-app-text" />
                    <span className="text-xs font-black uppercase tracking-wider text-app-text">
                      {t("إشعارات المتصفح")}
                    </span>
                  </div>

                  {!pushSupported ? (
                    <p className="text-xs font-bold text-app-muted leading-relaxed flex items-start gap-2">
                      <BellOff className="h-4 w-4 text-app-dim shrink-0 mt-0.5" />
                      {t("المتصفح الحالي لا يدعم الإشعارات. استخدم Chrome أو Edge أو Safari (iOS 16.4+) بعد تثبيت التطبيق على الشاشة الرئيسية.")}
                    </p>
                  ) : (
                    <>
                      <p className="text-xs font-bold text-app-muted leading-relaxed">
                        {pushPermission === 'granted'
                          ? t("الإشعارات مُفعّلة على هذا الجهاز. ستصل حتى لو كان التطبيق مُغلقاً بعد تثبيته على الشاشة الرئيسية.")
                          : t("فعّل الإشعارات لتصلك رسائل العملاء والمهام الجديدة حتى لو كان التطبيق مُغلقاً.")}
                      </p>

                      <div className="flex flex-wrap gap-2">
                        {pushPermission !== 'granted' ? (
                          <button
                            type="button"
                            disabled={pushBusy}
                            onClick={handleEnableNotifications}
                            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-app-text text-app-surface px-4 text-xs font-black shadow-lg disabled:opacity-50 transition-all"
                          >
                            {pushBusy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
                            {t("تفعيل الإشعارات")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={pushBusy}
                            onClick={handleDisableNotificationsHere}
                            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-app-border bg-app-card text-app-text px-4 text-xs font-black disabled:opacity-50 transition-all hover:bg-app-card2"
                          >
                            {pushBusy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <BellOff className="h-4 w-4" />}
                            {t("إيقاف الإشعارات على هذا الجهاز")}
                          </button>
                        )}
                      </div>

                      {pushSubscriptions.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-app-border/60">
                          <span className="text-[10px] font-black uppercase tracking-wider text-app-dim px-1">
                            {t("الأجهزة المُسجّلة للإشعارات")}
                          </span>
                          <ul className="space-y-1.5">
                            {pushSubscriptions.map((sub) => (
                              <li key={sub.id} className="flex items-center gap-2 text-[11px] font-bold text-app-muted bg-app-card border border-app-border rounded-xl px-3 py-2">
                                {(sub.platform === 'ios' || sub.platform === 'android')
                                  ? <Smartphone className="h-3.5 w-3.5 text-app-text shrink-0" />
                                  : <Monitor className="h-3.5 w-3.5 text-app-text shrink-0" />}
                                <span className="flex-1 truncate">
                                  {sub.deviceLabel || (sub.platform === 'ios' ? 'iPhone/iPad' : sub.platform === 'android' ? 'Android' : 'Web')}
                                </span>
                                <button
                                  type="button"
                                  disabled={pushBusy}
                                  onClick={() => handleDeleteSubscription(sub.id)}
                                  aria-label={t("حذف الجهاز")}
                                  className="text-app-dim hover:text-rose-500 transition-colors disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {pushPermission === 'denied' && (
                        <p className="text-[11px] font-bold text-rose-500/90 leading-relaxed">
                          {t("لقد منعت الإشعارات في إعدادات المتصفح. يرجى تفعيلها يدوياً من إعدادات الموقع لإعادة التفعيل.")}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* HIGH READABILITY ACTION BUTTON — Hidden for CLIENT role */}
            {member.role !== 'CLIENT' && (
            <div className="pt-4 border-t border-app-border/60 shrink-0">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex h-14 items-center justify-center gap-3 rounded-2xl bg-app-bg text-app-btn-bg hover:opacity-90 disabled:opacity-50 transition-all font-black shadow-xl select-none"
              >
                {isSubmitting ? (
                  <RefreshCw className="h-5 w-5 animate-spin" />
                ) : (
                  <Save className="h-5 w-5" />
                )}
                {t("حفظ التعديلات والتغييرات")}
              </button>
            </div>
            )}

          </div>
        </div>

      </form>
    </div>
  );
}
