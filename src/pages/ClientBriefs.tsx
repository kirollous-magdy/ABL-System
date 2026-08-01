import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  FileText,
  Clock,
  ArrowRight,
  Eye,
  CheckCircle2,
  XCircle,
  Hash,
  Link as LinkIcon,
  ChevronDown,
  ToggleLeft,
  KeyRound,
  UserPlus,
  Columns,
  Upload,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Check,
  ExternalLink
} from "lucide-react";
import { COMPANIES, RequestStatus } from "@/src/constants";
import { apiService, BriefData, ClientData } from "@/src/services/api";
import { useLanguage } from "../context/LanguageContext";

const SOCIAL_PLATFORMS = [
  { id: 'gmail', nameAR: 'جوجل / جيميل', nameEN: 'Google / Gmail', icon: '📧' },
  { id: 'tiktok', nameAR: 'تيك توك', nameEN: 'TikTok', icon: '🎵' },
  { id: 'instagram', nameAR: 'انستجرام', nameEN: 'Instagram', icon: '📸' },
  { id: 'facebook', nameAR: 'فيسبوك', nameEN: 'Facebook', icon: '📘' },
  { id: 'x', nameAR: 'إكس (تويتر)', nameEN: 'X (Twitter)', icon: '🐦' },
  { id: 'youtube', nameAR: 'يوتيوب', nameEN: 'YouTube', icon: '🎥' },
  { id: 'linkedin', nameAR: 'لينكد إن', nameEN: 'LinkedIn', icon: '💼' },
  { id: 'custom', nameAR: 'منصة مخصصة', nameEN: 'Custom Platform', icon: '⚙️' }
];

interface ClientBriefsProps {
  currentUser: any;
}

export default function ClientBriefs({ currentUser }: ClientBriefsProps) {
  const { language, setLanguage, t } = useLanguage();
  const [assignedBriefs, setAssignedBriefs] = useState<BriefData[]>(() => {
    const clients = apiService.getClientsSync();
    const matchedClient = clients.find(c => c.id === currentUser?.id);
    const assignedIds = matchedClient?.assignedBriefs || [];
    const allBriefs = apiService.getBriefsSync();
    return allBriefs.filter(b => assignedIds.includes(b.id));
  });
  const [selectedBrief, setSelectedBrief] = useState<BriefData | null>(null);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [isSuccessOpen, setIsSuccessOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [submissions, setSubmissions] = useState<any[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const clientCompanyId = currentUser?.companyId || "adzonaa";
  const currentCompany = COMPANIES.find(c => c.id === clientCompanyId);

  useEffect(() => {
    if (currentUser?.id) {
      apiService.getBriefSubmissions(currentUser.id).then(subs => {
        setSubmissions(subs);
      }).catch(error => console.error('Unable to load brief submissions.', error));
    }
  }, [currentUser]);

  const loadAssignedBriefs = () => {
    const clients = apiService.getClientsSync();
    const matchedClient = clients.find(c => c.id === currentUser?.id);
    const assignedIds = matchedClient?.assignedBriefs || [];
    const allBriefs = apiService.getBriefsSync();
    const filtered = allBriefs.filter(b => assignedIds.includes(b.id));
    setAssignedBriefs(filtered);
  };

  // Auto-save brief draft answers
  useEffect(() => {
    if (currentUser?.id && selectedBrief?.id && Object.keys(answers).length > 0) {
      const draftKey = `adzona_brief_draft_${currentUser.id}_${selectedBrief.id}`;
      localStorage.setItem(draftKey, JSON.stringify(answers));
    }
  }, [answers, selectedBrief?.id, currentUser?.id]);

  const handleStartBrief = (brief: BriefData) => {
    setSelectedBrief(brief);
    const initialAnswers: Record<string, any> = {};
    (brief.pages || []).forEach(page => {
      (page.questions || []).forEach(q => {
        (q.answerElements || []).forEach((el: any) => {
          const valKey = `${q.id}_${el.id}`;
          if (q.predefinedLink && (el.type === 'upload' || el.type === 'link')) {
            initialAnswers[valKey] = q.predefinedLink;
          } else if (q.predefinedAnswer) {
            initialAnswers[valKey] = q.predefinedAnswer;
          }
        });
      });
    });

    const draftKey = `adzona_brief_draft_${currentUser?.id}_${brief.id}`;
    const cachedDraft = localStorage.getItem(draftKey);
    let finalAnswers = initialAnswers;
    if (cachedDraft) {
      try {
        finalAnswers = JSON.parse(cachedDraft);
      } catch (e) {
        console.error("Failed to parse cached brief answers draft", e);
      }
    }

    setAnswers(finalAnswers);
    setActivePageIdx(0);
  };

  const handleNextPage = () => {
    if (!selectedBrief) return;
    if (activePageIdx < selectedBrief.pages.length - 1) {
      setActivePageIdx(prev => prev + 1);
      scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevPage = () => {
    if (activePageIdx > 0) {
      setActivePageIdx(prev => prev - 1);
      scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmitBrief = async () => {
    if (!selectedBrief || isLoading) return;
    setIsLoading(true);

    try {
      // Save completed brief answers to the database
      if (currentUser?.id) {
      await apiService.addBriefSubmission({
        briefId: selectedBrief.id,
        briefTitle: selectedBrief.title,
        clientId: String(currentUser.id),
        clientName: currentUser.name || "Client",
        companyId: clientCompanyId,
        answers: answers
      });
      const draftKey = `adzona_brief_draft_${currentUser.id}_${selectedBrief.id}`;
      localStorage.removeItem(draftKey);
      }

    // Save project request
      await apiService.addTask({
      title: language === 'en' ? `Brief filled: ${selectedBrief.title}` : `تم ملء نموذج: ${selectedBrief.title}`,
      companyId: clientCompanyId,
      status: RequestStatus.PENDING,
      priority: 'Medium',
      team: 'Account Manager',
      assignees: [],
      comments: 0,
      links: 0,
      deadline: 'Today',
      clientId: currentUser?.id ? String(currentUser.id) : undefined,
      } as any);

    // Update client's timeframe step brief_answers to today
      if (currentUser?.id) {
      const todayStr = new Date().toISOString().split('T')[0];
      await apiService.updateTimeframeStep(String(currentUser.id), 'brief_answers', todayStr);
      }

      setIsSuccessOpen(true);
      setSelectedBrief(null);

    // Reload submissions
      if (currentUser?.id) {
        const subs = await apiService.getBriefSubmissions(currentUser.id);
        setSubmissions(subs);
      }
    } catch (error) {
      console.error('Unable to submit brief.', error);
    } finally {
      setIsLoading(false);
    }
  };

  const renderPlatformIcon = (platformId: string, className = "h-5 w-5") => {
    switch (platformId) {
      case 'gmail':
        return (
          <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.08H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.92l2.85-2.22.81-.6z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.08l3.66 2.84c.87-2.6 3.3-4.54 6.16-4.54z" fill="#EA4335"/>
          </svg>
        );
      case 'tiktok':
        return (
          <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg" fill="currentColor">
            <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12.99 2.62 1.48 4.12 1.58V9.71c-1.78-.06-3.52-.74-4.82-1.99-.18-.16-.34-.35-.5-.54v7.7c.07 3.51-2.4 6.78-5.88 7.22-3.86.68-7.58-1.9-8.15-5.72-.7-4.17 2.15-8.23 6.31-8.73 1.16-.15 2.35-.04 3.47.33V12.19c-.83-.34-1.76-.44-2.63-.26-2.13.34-3.66 2.37-3.47 4.52.2 2.05 1.95 3.73 4 3.65 2.22-.01 3.86-2.06 3.67-4.24V.02z" />
          </svg>
        );
      case 'instagram':
        return (
          <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="igGradClient" cx="30%" cy="107%" r="130%">
                <stop offset="0%" stopColor="#fdf497" />
                <stop offset="5%" stopColor="#fdf497" />
                <stop offset="45%" stopColor="#fd5949" />
                <stop offset="60%" stopColor="#d6249f" />
                <stop offset="90%" stopColor="#285AEB" />
              </radialGradient>
            </defs>
            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" fill="url(#igGradClient)" />
          </svg>
        );
      case 'facebook':
        return (
          <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg" fill="#1877F2">
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
          </svg>
        );
      case 'x':
        return (
          <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
          </svg>
        );
      case 'youtube':
        return (
          <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg" fill="#FF0000">
            <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.11C19.518 3.545 12 3.545 12 3.545s-7.518 0-9.388.508a3.003 3.003 0 0 0-2.11 2.11C0 8.033 0 12 0 12s0 3.967.502 5.837a3.003 3.003 0 0 0 2.11 2.11c1.87.508 9.388.508 9.388.508s7.518 0 9.388-.508a3.003 3.003 0 0 0 2.11-2.11C24 15.967 24 12 24 12s0-3.967-.502-5.837zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
          </svg>
        );
      case 'linkedin':
        return (
          <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg" fill="#0077B5">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0z"/>
          </svg>
        );
      case 'custom':
      default:
        return <CheckCircle2 className={className} />;
    }
  };

  const renderLiveSubFieldInput = (qId: string, elId: string, sub: any, selectedCompany: string | null) => {
    const valKey = `${qId}_${elId}_${sub.id}`;
    const value = answers[valKey] || '';

    const updateVal = (val: any) => {
      setAnswers(prev => ({ ...prev, [valKey]: val }));
    };

    switch (sub.type) {
      case 'text':
      case 'link':
        return (
          <input
            type="text"
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/40 text-left"
            placeholder={sub.labelEN}
            dir="ltr"
          />
        );
      case 'textarea':
        return (
          <textarea
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/40 text-left min-h-[80px]"
            placeholder={sub.labelEN}
            dir="ltr"
          />
        );
      case 'number':
        return (
          <input
            type="number"
            value={value}
            min={sub.min !== '' ? sub.min : undefined}
            max={sub.max !== '' ? sub.max : undefined}
            onChange={(e) => updateVal(e.target.value)}
            className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/40 text-left"
            placeholder={sub.labelEN}
            dir="ltr"
          />
        );
      case 'date':
        return (
          <input
            type="date"
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/40 text-left"
            dir="ltr"
          />
        );
      case 'yesno':
        return (
          <div className="flex gap-2">
            <button
              onClick={() => updateVal('yes')}
              className={`flex-1 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                value === 'yes'
                  ? selectedCompany === 'adzonaa' ? 'border-amber-500 bg-amber-500/10 text-amber-500' :
                    selectedCompany === 'brinkaa' ? 'border-blue-500 bg-blue-500/10 text-blue-500' :
                    'border-gray-500 bg-gray-500/10 text-gray-400'
                  : 'bg-app-surface border-app-border text-app-muted'
              }`}
            >
              {language === 'en' ? 'Yes' : 'نعم'}
            </button>
            <button
              onClick={() => updateVal('no')}
              className={`flex-1 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                value === 'no'
                  ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                  : 'bg-app-surface border-app-border text-app-muted'
              }`}
            >
              {language === 'en' ? 'No' : 'لا'}
            </button>
          </div>
        );
      case 'choice':
        return (
          <select
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/40"
          >
            <option value="">{language === 'en' ? 'Choose option...' : 'اختر خياراً...'}</option>
            {(sub.options || []).map((opt: string) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        );
      case 'credentials':
        return (
          <div className="space-y-3">
            {(sub.credentialEntries || []).map((cred: any) => {
              const credVal = value[cred.id] || { username: '', password: '' };
              const updateCred = (field: 'username' | 'password', fieldVal: string) => {
                updateVal({
                  ...value,
                  [cred.id]: {
                    ...credVal,
                    [field]: fieldVal
                  }
                });
              };

              return (
                <div key={cred.id} className="bg-app-surface p-4 rounded-xl border border-app-border space-y-2 text-left" dir="ltr">
                  <div className="flex items-center gap-2 text-app-text mb-2">
                    {renderPlatformIcon(cred.platformType || 'custom', "h-5 w-5 shrink-0")}
                    <span className="text-xs font-bold">{language === 'en' ? cred.platformEN : cred.platformAR}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={credVal.username}
                      onChange={(e) => updateCred('username', e.target.value)}
                      className="bg-app-card border border-app-border rounded-lg p-2 text-xs font-bold outline-none text-app-text text-left"
                      placeholder={language === 'en' ? 'Username / Email' : 'اسم المستخدم / البريد الإلكتروني'}
                    />
                    <input
                      type="password"
                      value={credVal.password}
                      onChange={(e) => updateCred('password', e.target.value)}
                      className="bg-app-card border border-app-border rounded-lg p-2 text-xs font-bold outline-none text-app-text text-left"
                      placeholder={language === 'en' ? 'Password' : 'كلمة المرور'}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      case 'name_title': {
        const list = value || [{ name: '', title: '' }];
        return (
          <div className="space-y-2">
            {list.map((m: any, idx: number) => {
              const updateM = (field: 'name' | 'title', mVal: string) => {
                const newList = [...list];
                newList[idx] = { ...newList[idx], [field]: mVal };
                updateVal(newList);
              };
              return (
                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-2" dir="ltr">
                  <input
                    type="text"
                    value={m.name}
                    onChange={(e) => updateM('name', e.target.value)}
                    className="bg-app-surface border border-app-border rounded-lg p-2 text-xs font-bold outline-none text-app-text"
                    placeholder={language === 'en' ? 'Name' : 'الاسم'}
                  />
                  <input
                    type="text"
                    value={m.title}
                    onChange={(e) => updateM('title', e.target.value)}
                    className="bg-app-surface border border-app-border rounded-lg p-2 text-xs font-bold outline-none text-app-text"
                    placeholder={language === 'en' ? 'Title' : 'المسمى الوظيفي'}
                  />
                </div>
              );
            })}
            <button
              onClick={() => updateVal([...list, { name: '', title: '' }])}
              className="flex items-center gap-1 text-[9px] font-bold text-blue-500 hover:text-blue-400"
            >
              {language === 'en' ? '+ Add member' : '+ إضافة عضو'}
            </button>
          </div>
        );
      }
      case 'upload':
        return (
          <input
            type="text"
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/40 text-left"
            placeholder={language === 'en' ? 'Paste file link' : 'الصق رابط الملف هنا'}
            dir="ltr"
          />
        );
      default:
        return null;
    }
  };

  const renderLiveAnswerElement = (qId: string, el: any, selectedCompany: string | null, predefinedLink?: string) => {
    const valKey = `${qId}_${el.id}`;
    const value = answers[valKey] || '';

    const updateVal = (val: any) => {
      setAnswers(prev => ({ ...prev, [valKey]: val }));
    };

    switch (el.type) {
      case 'text':
        return (
          <input
            type="text"
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text text-left transition-all shadow-inner sm:rounded-2xl sm:p-5 focus:border-blue-500/40`}
            placeholder={language === 'en' ? 'Your answer here...' : 'إجابتك هنا...'}
            dir="ltr"
          />
        );
      case 'textarea':
        return (
          <textarea
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-2xl p-4 outline-none font-bold text-app-text text-left transition-all shadow-inner min-h-[100px] sm:rounded-3xl sm:p-5 focus:border-blue-500/40`}
            placeholder={language === 'en' ? 'Write your detailed answer here...' : 'اكتب تفاصيل إجابتك هنا...'}
            dir="ltr"
          />
        );
      case 'number':
        return (
          <input
            type="number"
            min={el.min !== '' ? el.min : undefined}
            max={el.max !== '' ? el.max : undefined}
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text text-left transition-all shadow-inner sm:rounded-2xl sm:p-5 focus:border-blue-500/40`}
            placeholder={language === 'en' ? 'Enter a number...' : 'أدخل رقماً...'}
            dir="ltr"
          />
        );
      case 'date':
        return (
          <input
            type="date"
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text transition-all shadow-inner sm:rounded-2xl sm:p-5 text-left focus:border-blue-500/40`}
            dir="ltr"
          />
        );
      case 'link':
        if (predefinedLink) {
          return (
            <div className="flex gap-3 items-center w-full" dir="ltr">
              <input
                type="url"
                readOnly
                value={predefinedLink}
                className="flex-1 bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text/60 cursor-not-allowed text-left text-sm"
                placeholder="https://example.com"
                dir="ltr"
              />
              <a
                href={predefinedLink}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-6 py-4 rounded-xl font-bold text-sm text-white transition-all shadow-md flex items-center gap-2 shrink-0 ${
                  selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10' :
                  selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/10' :
                  'bg-gray-500 hover:bg-gray-650 shadow-gray-500/10'
                }`}
              >
                <span>{language === 'en' ? 'Open' : 'فتح الرابط'}</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          );
        }
        return (
          <input
            type="url"
            value={value}
            onChange={(e) => updateVal(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text transition-all shadow-inner sm:rounded-2xl sm:p-5 text-left focus:border-blue-500/40`}
            placeholder="https://example.com"
            dir="ltr"
          />
        );
      case 'choice':
        return (
          <div className="grid grid-cols-1 gap-3 sm:gap-4">
            {(el.options || []).map((opt: string) => {
              const isSelected = value === opt;
              return (
                <div
                  key={opt}
                  onClick={() => updateVal(opt)}
                  className={`group/opt flex items-center gap-4 rounded-2xl bg-app-card p-4 border transition-all cursor-pointer sm:gap-5 sm:rounded-3xl sm:p-5 ${
                    isSelected
                      ? selectedCompany === 'adzonaa' ? 'border-amber-500 bg-amber-500/5 text-amber-500' :
                        selectedCompany === 'brinkaa' ? 'border-blue-500 bg-blue-500/5 text-blue-500' :
                        'border-gray-500 bg-gray-500/5 text-gray-500'
                      : 'border-app-border hover:border-app-dim'
                  }`}
                >
                  <div className={`h-5 w-5 shrink-0 rounded-full border-4 transition-all flex items-center justify-center sm:h-6 sm:w-6 ${
                    isSelected
                      ? selectedCompany === 'adzonaa' ? 'border-amber-500' :
                        selectedCompany === 'brinkaa' ? 'border-blue-500' :
                        'border-gray-500'
                      : 'border-app-border'
                  }`}>
                    <div className={`h-1.5 w-1.5 rounded-full transition-transform sm:h-2 sm:w-2 ${
                      isSelected ? 'scale-100' : 'scale-0'
                    } ${
                      selectedCompany === 'adzonaa' ? 'bg-amber-500' :
                      selectedCompany === 'brinkaa' ? 'bg-blue-500' :
                      'bg-gray-500'
                    }`} />
                  </div>
                  <span className={`text-base font-bold transition-colors sm:text-lg ${
                    isSelected ? 'text-app-text' : 'text-app-muted'
                  }`}>{opt}</span>
                </div>
              );
            })}
          </div>
        );
      case 'yesno':
        return (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <button
              onClick={() => updateVal('yes')}
              className={`flex flex-col sm:flex-row items-center justify-center gap-3 p-6 rounded-2xl border font-bold text-lg transition-all ${
                value === 'yes'
                  ? selectedCompany === 'adzonaa' ? 'border-amber-500 bg-amber-500/10 text-amber-500 shadow-lg' :
                    selectedCompany === 'brinkaa' ? 'border-blue-500 bg-blue-600/15 text-blue-500 shadow-lg' :
                    'border-gray-500 bg-gray-500/15 text-gray-400 shadow-lg'
                  : 'bg-app-card border-app-border text-app-muted hover:border-app-dim'
              }`}
            >
              <span className="text-2xl">✓</span>
              <div className="text-center sm:text-start">
                <p>{language === 'en' ? 'Yes' : 'نعم'}</p>
              </div>
            </button>
            <button
              onClick={() => updateVal('no')}
              className={`flex flex-col sm:flex-row items-center justify-center gap-3 p-6 rounded-2xl border font-bold text-lg transition-all ${
                value === 'no'
                  ? 'border-rose-500 bg-rose-500/10 text-rose-500 shadow-lg'
                  : 'bg-app-card border-app-border text-app-muted hover:border-app-dim'
              }`}
            >
              <span className="text-2xl">✗</span>
              <div className="text-center sm:text-start">
                <p>{language === 'en' ? 'No' : 'لا'}</p>
              </div>
            </button>
          </div>
        );
      case 'credentials':
        return (
          <div className="space-y-6">
            {(el.credentialEntries || []).map((cred: any) => {
              const credVal = value[cred.id] || { username: '', password: '' };
              const updateCred = (field: 'username' | 'password', fieldVal: string) => {
                const currentQ = value || {};
                updateVal({
                  ...currentQ,
                  [cred.id]: {
                    ...credVal,
                    [field]: fieldVal
                  }
                });
              };

              return (
                <div key={cred.id} className="bg-app-card p-6 rounded-2xl border border-app-border space-y-4 text-left" dir="ltr">
                  <div className="flex items-center gap-3 text-app-text">
                    {renderPlatformIcon(cred.platformType || 'custom', "h-6 w-6 shrink-0")}
                    <div>
                      <h5 className="font-bold text-sm">{language === 'en' ? (cred.platformEN || 'Platform') : (cred.platformAR || cred.platformEN || 'Platform')}</h5>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs text-app-dim font-semibold">{language === 'en' ? 'Username or Email' : 'اسم المستخدم أو البريد الإلكتروني'}</label>
                      <input
                        type="text"
                        value={credVal.username}
                        onChange={(e) => updateCred('username', e.target.value)}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                        placeholder={language === 'en' ? 'Username or Email' : 'اسم المستخدم أو البريد الإلكتروني'}
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-app-dim font-semibold">{language === 'en' ? 'Password' : 'كلمة المرور'}</label>
                      <input
                        type="password"
                        value={credVal.password}
                        onChange={(e) => updateCred('password', e.target.value)}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                        placeholder={language === 'en' ? 'Password' : 'كلمة المرور'}
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      case 'name_title': {
        const list = value || [{ name: '', title: '' }];
        return (
          <div className="space-y-4">
            {list.map((m: any, idx: number) => {
              const updateM = (field: 'name' | 'title', mVal: string) => {
                const newList = [...list];
                newList[idx] = { ...newList[idx], [field]: mVal };
                updateVal(newList);
              };

              const removeMember = () => {
                const newList = [...list];
                if (newList.length > 1) {
                  newList.splice(idx, 1);
                  updateVal(newList);
                }
              };

              return (
                <div key={idx} className="flex gap-3 items-center" dir="ltr">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 bg-app-card p-4 rounded-xl border border-app-border">
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) => updateM('name', e.target.value)}
                      className="w-full bg-app-surface border border-app-border rounded-lg px-3 py-2 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                      placeholder={language === 'en' ? 'Full Name' : 'الاسم الكامل'}
                      dir="ltr"
                    />
                    <input
                      type="text"
                      value={m.title}
                      onChange={(e) => updateM('title', e.target.value)}
                      className="w-full bg-app-surface border border-app-border rounded-lg px-3 py-2 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                      placeholder={language === 'en' ? 'Job Title' : 'المسمى الوظيفي'}
                      dir="ltr"
                    />
                  </div>
                  {list.length > 1 && (
                    <button
                      onClick={removeMember}
                      className="h-10 w-10 flex items-center justify-center rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all shrink-0"
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              onClick={() => updateVal([...list, { name: '', title: '' }])}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-app-border text-xs font-bold text-app-dim hover:text-app-text transition-all`}
            >
              <UserPlus className="h-4 w-4" />
              {language === 'en' ? 'Add another member' : 'إضافة عضو آخر'}
            </button>
          </div>
        );
      }
      case 'multi_input':
        return (
          <div className="flex flex-col gap-4 border border-app-border/40 bg-app-card/30 p-5 rounded-3xl" dir="ltr">
            {(el.subFields || []).map((sub: any) => (
              <div key={sub.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-app-border/20 pb-4 last:border-0 last:pb-0">
                <label className="sm:w-1/3 text-xs font-bold text-app-text flex flex-col text-left justify-center pt-2">
                  <span>{language === 'en' ? sub.labelEN : sub.labelAR}</span>
                </label>
                <div className="flex-1 sm:w-2/3">
                  {renderLiveSubFieldInput(qId, el.id, sub, selectedCompany)}
                </div>
              </div>
            ))}
          </div>
        );
      case 'upload':
        if (predefinedLink) {
          return (
            <div className="flex gap-3 items-center w-full" dir="ltr">
              <div className="relative flex-1 flex items-center">
                <LinkIcon className="absolute left-4 h-4 w-4 text-app-dim" />
                <input
                  type="url"
                  readOnly
                  value={predefinedLink}
                  className="w-full bg-app-card border border-app-border rounded-xl py-4 pl-12 pr-4 outline-none font-bold text-app-text/60 cursor-not-allowed text-sm text-left"
                  placeholder="https://example.com"
                  dir="ltr"
                />
              </div>
              <a
                href={predefinedLink}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-6 py-4 rounded-xl font-bold text-sm text-white transition-all shadow-md flex items-center gap-2 shrink-0 ${
                  selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10' :
                  selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/10' :
                  'bg-gray-500 hover:bg-gray-650 shadow-gray-500/10'
                }`}
              >
                <span>{language === 'en' ? 'Open' : 'فتح الرابط'}</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          );
        }
        return (
          <div className="space-y-4" dir="ltr">
            <div className="relative flex items-center">
              <LinkIcon className="absolute left-4 h-4 w-4 text-app-dim" />
              <input
                type="url"
                value={value}
                onChange={(e) => updateVal(e.target.value)}
                className={`w-full bg-app-card border border-app-border rounded-xl py-4 pl-12 pr-4 outline-none font-bold text-app-text transition-all placeholder:text-app-dim text-sm focus:border-blue-500/30 text-left`}
                placeholder={language === 'en' ? 'Paste file link here...' : 'الصق رابط الملف هنا...'}
                dir="ltr"
              />
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (isSuccessOpen) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-6 max-w-xl mx-auto text-center font-sans space-y-6">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
          className={`h-24 w-24 rounded-full flex items-center justify-center shadow-2xl text-white ${
            clientCompanyId === "adzonaa" ? "bg-amber-500 shadow-amber-500/20" :
            clientCompanyId === "brinkaa" ? "bg-blue-600 shadow-blue-500/20" : "bg-gray-500 shadow-gray-500/20"
          }`}
        >
          <Check className="h-12 w-12" strokeWidth={3} />
        </motion.div>
        <h1 className="text-3xl font-black text-app-text">{t("تم إرسال البريف بنجاح!")}</h1>
        <p className="text-app-muted text-sm max-w-sm">
          {t("شكراً لتعبئة النموذج. لقد تم تسجيل طلبك بنجاح وسيتواصل معك فريق العمل قريباً لمراجعة كافة التفاصيل.")}
        </p>
        <button
          onClick={() => {
            setIsSuccessOpen(false);
            loadAssignedBriefs();
          }}
          className={`px-8 py-3 rounded-2xl font-black text-sm transition-all text-white ${
            clientCompanyId === "adzonaa" ? "bg-amber-500 hover:bg-amber-600" :
            clientCompanyId === "brinkaa" ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-500 hover:bg-gray-600"
          }`}
        >
          {t("العودة للرئيسية")}
        </button>
      </div>
    );
  }

  if (selectedBrief) {
    const pages = selectedBrief.pages || [];
    const currentPage = pages[activePageIdx];
    const progress = Math.round(((activePageIdx + 1) / pages.length) * 100);

    return (
      <div className="max-w-3xl mx-auto space-y-8 font-sans pb-10" ref={scrollRef}>
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSelectedBrief(null)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-app-card text-app-muted hover:text-app-text transition-all ring-1 ring-app-border"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="text-center">
            <h2 className="text-lg font-black text-app-text truncate max-w-[240px] sm:max-w-xs">{selectedBrief.title}</h2>
            <p className="text-[10px] text-app-muted font-bold uppercase tracking-wider mt-0.5">{currentCompany?.name}</p>
          </div>
          <div className="h-11 w-11" /> {/* Spacer */}
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-[10px] font-black uppercase text-app-dim px-1" dir={language === 'ar' ? 'rtl' : 'ltr'}>
            <span>{t("الخطوة ")}{activePageIdx + 1}{t(" من ")}{pages.length}</span>
            <span>{progress}% {t("اكتمل")}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-app-surface overflow-hidden border border-app-border/40">
            <div
              className={`h-full transition-all duration-300 ${
                clientCompanyId === "adzonaa" ? "bg-amber-500" :
                clientCompanyId === "brinkaa" ? "bg-blue-600" : "bg-gray-500"
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {currentPage && (
          <motion.div
            key={currentPage.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="rounded-[3rem] border border-app-border bg-app-card p-8 sm:p-12 shadow-2xl space-y-8"
          >
            <h3 className={`text-2xl font-black text-app-text border-b border-app-border pb-6 ${language === 'ar' ? 'text-start' : 'text-left'}`}>
              {currentPage.title}
            </h3>

            <div className="space-y-10">
              {currentPage.questions.map((q: any) => (
                <div key={q.id} className={`space-y-4 ${language === 'ar' ? 'text-start' : 'text-left'}`}>
                  <h4 className={`text-lg font-black text-app-text flex items-start gap-2 ${language === 'ar' ? 'justify-end' : 'justify-start'}`}>
                    {q.required && <span className="text-rose-500">*</span>}
                    <span>{language === 'en' ? q.textEN : q.textAR}</span>
                  </h4>
                  {q.predefinedLink && (
                    <div className={`mt-4 ${language === 'ar' ? 'text-start' : 'text-left'}`}>
                      <a 
                        href={q.predefinedLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-black text-white shadow-lg transition-all hover:scale-105 active:scale-95 ${
                          clientCompanyId === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20' :
                          clientCompanyId === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20' :
                          'bg-gray-600 hover:bg-gray-700 shadow-gray-500/20'
                        }`}
                      >
                        <ExternalLink className="h-4 w-4 shrink-0" />
                        <span>{language === 'en' ? 'Open Attached Link' : 'اضغط لفتح الرابط المرفق'}</span>
                      </a>
                    </div>
                  )}
                  {language === 'ar' && q.textEN && (
                    <p className="text-xs text-app-dim font-bold uppercase text-left tracking-wide" dir="ltr">
                      {q.textEN}
                    </p>
                  )}

                  <div className="mt-4">
                    {q.answerElements.map((el: any) => (
                      <div key={el.id}>
                        {renderLiveAnswerElement(q.id, el, clientCompanyId, q.predefinedLink)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-4 pt-6 border-t border-app-border/60">
              {activePageIdx > 0 ? (
                <button
                  onClick={handlePrevPage}
                  className="flex-1 h-14 rounded-2xl bg-app-surface text-app-text border border-app-border font-black flex items-center justify-center gap-2 hover:bg-app-bg transition-all"
                >
                  {language === 'ar' ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                  {t("السابق")}
                </button>
              ) : (
                <button
                  onClick={() => setSelectedBrief(null)}
                  className="flex-1 h-14 rounded-2xl bg-app-surface text-app-text border border-app-border font-black flex items-center justify-center gap-2 hover:bg-app-bg transition-all"
                >
                  {t("إلغاء تعبئة النموذج")}
                </button>
              )}

              {activePageIdx === pages.length - 1 ? (
                <button
                  onClick={handleSubmitBrief}
                  className={`flex-1 h-14 rounded-2xl font-black text-white flex items-center justify-center gap-2 transition-all shadow-xl ${
                    clientCompanyId === "adzonaa" ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/10" :
                    clientCompanyId === "brinkaa" ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/10" :
                    "bg-gray-500 hover:bg-gray-600 shadow-gray-500/10"
                  }`}
                >
                  {t("إرسال البريف")}
                  <Check className="h-5 w-5" />
                </button>
              ) : (
                <button
                  onClick={handleNextPage}
                  className={`flex-1 h-14 rounded-2xl font-black text-white flex items-center justify-center gap-2 transition-all shadow-xl ${
                    clientCompanyId === "adzonaa" ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/10" :
                    clientCompanyId === "brinkaa" ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/10" :
                    "bg-gray-500 hover:bg-gray-600 shadow-gray-500/10"
                  }`}
                >
                  {t("التالي")}
                  {language === 'ar' ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-12 font-sans text-start" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div>
        <h1 className="text-4xl font-black tracking-tight text-app-text flex items-center gap-3 justify-end">
          <FileText className={`h-9 w-9 ${
            clientCompanyId === "adzonaa" ? "text-amber-500" :
            clientCompanyId === "brinkaa" ? "text-blue-500" : "text-gray-400"
          }`} />
          {t("البريفات الخاصة بي")}
        </h1>
        <p className="mt-2 text-lg text-app-muted">
          {t("نماذج المتطلبات (Briefs) المصرحة لك لتعبئتها وإرسالها لفريق العمل في ")}{currentCompany?.name}.
        </p>
      </div>

      {isLoading ? (
        <div className="py-20 text-center">
          <div className="h-10 w-10 border-4 border-t-blue-500 border-app-border rounded-full animate-spin mx-auto mb-4" />
          <p className="text-app-muted font-bold">{t("جاري تحميل النماذج المخصصة لك...")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {assignedBriefs.map((brief) => {
            const isSubmitted = submissions.some(s => s.briefId === brief.id);
            return (
              <motion.div
                key={brief.id}
                whileHover={isSubmitted ? {} : { y: -6 }}
                className={`group relative overflow-hidden rounded-[2.5rem] border border-app-border bg-app-card p-8 transition-all shadow-xl ${
                  isSubmitted ? "opacity-75 border-emerald-500/20 bg-emerald-950/5" :
                  clientCompanyId === "adzonaa" ? "hover:bg-app-card2 hover:border-amber-500/30" :
                  clientCompanyId === "brinkaa" ? "hover:bg-app-card2 hover:border-blue-500/30" :
                  "hover:bg-app-card2 hover:border-gray-500/30"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className={`h-14 w-14 rounded-2xl flex items-center justify-center shadow-xl ${
                    isSubmitted ? "bg-emerald-500/10 text-emerald-500" :
                    clientCompanyId === "adzonaa" ? "bg-amber-500/10 text-amber-500" :
                    clientCompanyId === "brinkaa" ? "bg-blue-600/10 text-blue-500" :
                    "bg-gray-500/10 text-gray-400"
                  }`}>
                    <FileText className="h-7 w-7" />
                  </div>
                  <div className="flex -space-x-1.5 overflow-hidden pr-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 border border-slate-800 p-1.5 shadow-md overflow-hidden">
                      {currentCompany?.logo ? (
                        <img src={currentCompany.logo} alt={currentCompany.name} className="h-full w-full object-contain scale-125" />
                      ) : (
                        <span className="text-lg font-black italic">{currentCompany?.name[0]}</span>
                      )}
                    </div>
                  </div>
                </div>

                <h4 className="mt-8 text-xl font-black text-app-text">{brief.title}</h4>
                <div className="mt-3 flex items-center justify-between text-xs text-app-muted" dir="ltr">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {brief.updatedAt}
                  </span>
                  <span className="font-bold">{brief.pages?.reduce((acc, p) => acc + (p.questions?.length || 0), 0) || 0} {t("أسئلة")}</span>
                </div>

                <div className="mt-10">
                  {isSubmitted ? (
                    <div className="w-full py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-emerald-500 border border-emerald-500/25 bg-emerald-500/10 flex items-center justify-center gap-2">
                      {t("تم التقديم بنجاح ✅")}
                    </div>
                  ) : (
                    <button
                      onClick={() => handleStartBrief(brief)}
                      className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-white transition-all shadow-xl flex items-center justify-center gap-2 ${
                        clientCompanyId === "adzonaa" ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/10" :
                        clientCompanyId === "brinkaa" ? "bg-blue-600 hover:bg-blue-700 shadow-blue-600/20" :
                        "bg-gray-500 hover:bg-gray-650 shadow-gray-500/10"
                      }`}
                    >
                      {t("البدء في التعبئة")}
                      {language === 'ar' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}

          {assignedBriefs.length === 0 && (
            <div className="col-span-full py-20 text-center rounded-[3rem] border-2 border-dashed border-app-border">
              <FileText className="h-14 w-14 text-app-dim mx-auto mb-4 opacity-30" />
              <p className="text-app-muted font-black text-lg">{t("لم يتم تعيين أي بريفات لحسابك حتى الآن.")}</p>
              <p className="text-xs text-app-dim mt-2">{t("يرجى التواصل مع إدارة الحسابات لتفعيل نماذج البريفات المصرحة لك.")}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
