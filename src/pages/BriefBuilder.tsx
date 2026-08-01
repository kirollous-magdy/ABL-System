import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileText, 
  ChevronRight, 
  ChevronLeft, 
  Plus, 
  Trash2, 
  Languages, 
  Settings2,
  Copy,
  Eye,
  Save,
  Clock,
  ArrowRight,
  LayoutGrid,
  CheckCircle2,
  XCircle,
  Hash,
  Link,
  ChevronDown,
  ToggleLeft,
  KeyRound,
  UserPlus,
  Columns,
  Upload
} from 'lucide-react';
import { COMPANIES } from '@/src/constants';
import { apiService } from '@/src/services/api';
import { useLanguage } from '../context/LanguageContext';
import { sanitizeHttpUrl } from '../utils/safeContent';
import { useAlert } from '../context/AlertContext';

interface SubField {
  id: string;
  labelAR: string;
  labelEN: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'link' | 'choice' | 'yesno' | 'upload' | 'credentials' | 'name_title';
  min?: number | '';
  max?: number | '';
  options?: string[];
  credentialEntries?: CredentialEntry[];
}

interface CredentialEntry {
  id: string;
  platformAR: string;
  platformEN: string;
  platformType?: string;
}

interface AnswerElement {
  id: string;
  type: string;
  options?: string[];
  subFields?: SubField[];
  credentialEntries?: CredentialEntry[];
  min?: number | '';
  max?: number | '';
}

interface Question {
  id: string;
  textAR: string;
  textEN: string;
  required: boolean;
  predefinedAnswer?: string;
  predefinedLink?: string;
  answerElements: AnswerElement[];
}

interface Page {
  id: string;
  title: string;
  questions: Question[];
}

interface Brief {
  id: string;
  title: string;
  companyId: string;
  updatedAt: string;
  pages: Page[];
}

const migrateBriefs = (loadedBriefs: any[]): Brief[] => {
  return loadedBriefs.map(brief => ({
    ...brief,
    pages: (brief.pages || []).map((page: any) => ({
      ...page,
      questions: (page.questions || []).map((q: any) => {
        const answerElements = q.answerElements && Array.isArray(q.answerElements) ? q.answerElements : [{
          id: Math.random().toString(36).substr(2, 9),
          type: q.type || 'text',
          options: q.options,
          subFields: q.subFields,
          credentialEntries: q.credentialEntries
        }];
        return {
          id: q.id,
          textAR: q.textAR || '',
          textEN: q.textEN || '',
          required: q.required || false,
          predefinedAnswer: q.predefinedAnswer || '',
          predefinedLink: q.predefinedLink || '',
          answerElements
        };
      })
    }))
  }));
};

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
            <radialGradient id="igGrad_brief" cx="30%" cy="107%" r="130%">
              <stop offset="0%" stopColor="#fdf497" />
              <stop offset="5%" stopColor="#fdf497" />
              <stop offset="45%" stopColor="#fd5949" />
              <stop offset="60%" stopColor="#d6249f" />
              <stop offset="90%" stopColor="#285AEB" />
            </radialGradient>
          </defs>
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.051.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" fill="url(#igGrad_brief)" />
        </svg>
      );
    case 'snapchat':
      return (
        <svg viewBox="0 0 24 24" className={className} xmlns="http://www.w3.org/2000/svg" fill="#FFFC00">
          <path d="M12 .05c-4.947 0-7.399 3.018-7.399 5.86 0 1.267.438 2.052.793 2.65.176.297.106.398-.106.568-.423.336-1.129.932-1.129 1.832 0 .805.564 1.272 1.341 1.272.21 0 .43-.04.646-.12.366-.135.535-.027.606.353.155.832.902 2.502 3.65 2.502.43 0 .826-.062 1.134-.183.338-.135.522-.053.648.243.38 1.01 1.092 1.95 2.378 1.95 1.286 0 1.997-.94 2.378-1.95.127-.296.31-.378.648-.243.308.12.704.183 1.134.183 2.748 0 3.495-1.67 3.65-2.502.07-.38.24-.488.606-.353.216.08.436.12.646.12.777 0 1.341-.467 1.341-1.272 0-.9-.706-1.496-1.129-1.832-.212-.17-.282-.271-.106-.568.355-.598.793-1.383.793-2.65 0-2.842-2.452-5.86-7.399-5.86z" fill="#FFFC00" stroke="#000" strokeWidth="1.5" strokeLinejoin="round" />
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
      return <Settings2 className={className} />;
  }
};

export default function BriefBuilder() {
  const { language, t } = useLanguage();
  const { showAlert, showConfirm } = useAlert();
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, any>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiService.getBriefs().then(data => {
      setBriefs(migrateBriefs(data as any[]));
    }).catch(error => {
      console.error('Unable to load briefs.', error);
      showAlert(t('فشل تحميل البريفات من الخادم.'));
    });
  }, []);

  const currentBrief = briefs.find(b => b.id === selectedBriefId);
  const currentPages = currentBrief?.pages || [];

  const updateBriefPages = (newPages: Page[]) => {
    setBriefs(prev => prev.map(b => {
      if (b.id === selectedBriefId) {
        const updated = { ...b, pages: newPages };
        void apiService.saveBrief(updated).catch(error => {
          console.error('Unable to save brief.', error);
          showAlert(t('فشل حفظ البريف في الخادم.'));
        });
        return updated;
      }
      return b;
    }));
  };

  const answerTypes = [
    { id: 'text', name: language === 'en' ? 'Short Text' : 'نص قصير', icon: FileText, desc: language === 'en' ? 'One-line answer' : 'إجابة في سطر واحد' },
    { id: 'textarea', name: language === 'en' ? 'Long Text' : 'نص طويل', icon: FileText, desc: language === 'en' ? 'Multi-line answer' : 'إجابة في عدة أسطر' },
    { id: 'number', name: language === 'en' ? 'Number' : 'رقم', icon: Hash, desc: language === 'en' ? 'Numbers only' : 'أرقام فقط (مع حد أدنى)' },
    { id: 'date', name: language === 'en' ? 'Date' : 'تاريخ', icon: Clock, desc: language === 'en' ? 'Date picker' : 'اختيار من التقويم' },
    { id: 'link', name: language === 'en' ? 'Link' : 'رابط', icon: Link, desc: language === 'en' ? 'Web URL' : 'روابط المواقع' },
    { id: 'choice', name: language === 'en' ? 'Multiple Choice' : 'اختيار متعدد', icon: LayoutGrid, desc: language === 'en' ? 'Google Form style' : 'جوجل فورم ستايل' },
    { id: 'yesno', name: language === 'en' ? 'Yes / No' : 'نعم / لا', icon: ToggleLeft, desc: language === 'en' ? 'Choose yes or no' : 'اختيار نعم أو لا' },
    { id: 'credentials', name: language === 'en' ? 'Account Credentials' : 'بيانات حساب', icon: KeyRound, desc: language === 'en' ? 'Username and password' : 'اسم مستخدم وكلمة مرور' },
    { id: 'name_title', name: language === 'en' ? 'Name & Job Title' : 'اسم + مسمى وظيفي', icon: UserPlus, desc: language === 'en' ? 'Team member profiles' : 'قائمة أعضاء الفريق' },
    { id: 'multi_input', name: language === 'en' ? 'Multi Fields' : 'حقول متعددة', icon: Columns, desc: language === 'en' ? 'Side-by-side fields' : 'حقول متجاورة مخصصة' },
  ];

  if (!selectedCompany) {
    return (
      <div className="space-y-12">
        <div className="text-center">
          <h1 className="text-4xl font-black tracking-tight text-app-text">{language === 'en' ? 'Briefs Management' : 'إدارة البريفات'}</h1>
          <p className="mt-4 text-lg text-app-muted">{language === 'en' ? 'Select a company to manage its briefs or create a new one.' : 'اختر الشركة التي تريد إدارة بريفاتها أو إنشاء بريف جديد لها.'}</p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {COMPANIES.map((company) => (
            <motion.button
              key={company.id}
              whileHover={{ y: -8, scale: 1.02 }}
              onClick={() => setSelectedCompany(company.id)}
              className="group relative overflow-hidden rounded-[3rem] border border-app-border bg-app-card p-10 text-start transition-all hover:bg-app-card2 hover:border-blue-500/30"
            >
              <div 
                className="absolute -right-20 -top-20 h-40 w-40 opacity-10 transition-opacity group-hover:opacity-20 pointer-events-none rounded-full blur-[80px]"
                style={{ backgroundColor: company.color }}
              />
              
              <div 
                className="mb-8 flex h-24 w-24 items-center justify-center rounded-3xl bg-app-surface overflow-hidden p-1 border border-app-border/40 shadow-2xl transition-transform group-hover:scale-105"
                style={{ color: company.color }}
              >
                {company.logo ? (
                  <img src={company.logo} alt={company.name} className="h-full w-full object-contain scale-125" />
                ) : (
                  <span className="text-3xl font-black italic">{company.name[0]}</span>
                )}
              </div>

              <h3 className="text-2xl font-bold text-app-text">{company.name}</h3>
              <p className="mt-3 text-sm text-app-muted">{language === 'en' ? `Manage ${briefs.filter(b => b.companyId === company.id).length} active briefs` : `إدارة ${briefs.filter(b => b.companyId === company.id).length} بريفات نشطة`}</p>
              
              <div className="mt-8 flex items-center gap-2 text-sm font-bold text-blue-500 opacity-0 group-hover:opacity-100 transition-all -translate-x-4 group-hover:translate-x-0">
                {language === 'en' ? 'Open briefs list' : 'فتح قائمة النماذج'}
                <ArrowRight className="h-4 w-4" />
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    );
  }

  // 2. Briefs List View
  if (!selectedBriefId) {
    const companyBriefs = briefs.filter(b => b.companyId === selectedCompany);
    const currentCompany = COMPANIES.find(c => c.id === selectedCompany);

    return (
      <div className="space-y-8 sm:space-y-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSelectedCompany(null)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-app-card text-app-muted hover:text-app-text transition-all ring-1 ring-app-border"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <h2 className="text-xl font-black sm:text-3xl text-app-text">{currentCompany?.name} - {language === 'en' ? 'Briefs' : 'النماذج'}</h2>
          </div>
          <button 
            onClick={async () => {
              const newId = 'b-' + Math.random().toString(36).substr(2, 9);
              const newBrief: Brief = {
                id: newId,
                title: language === 'en' ? 'Untitled Brief' : 'بريف غير معنون',
                companyId: selectedCompany!,
                updatedAt: new Date().toISOString().split('T')[0],
                pages: [{ id: 'p1', title: language === 'en' ? 'Start' : 'البداية', questions: [] }]
              };
              setBriefs([...briefs, newBrief]);
              setSelectedBriefId(newId);
              setActivePageIdx(0);
              await apiService.saveBrief(newBrief);
            }}
            className={`flex h-12 w-full items-center justify-center gap-3 rounded-2xl px-8 font-black transition-all sm:w-auto shadow-xl ${
              selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 text-black shadow-amber-500/10' :
              selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20' :
              'bg-gray-500 hover:bg-gray-650 text-white shadow-gray-500/10'
            }`}
          >
            <Plus className="h-5 w-5" />
            {language === 'en' ? 'Create New' : 'إنشاء جديد'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2 lg:grid-cols-3">
          {companyBriefs.map(brief => (
            <motion.div 
              key={brief.id} 
              whileHover={{ y: -5 }}
              className={`group relative overflow-hidden rounded-[2.5rem] border border-app-border bg-app-card p-8 transition-all hover:bg-app-card2 shadow-xl ${
                selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30' :
                selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30' :
                'hover:border-gray-500/30'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className={`h-14 w-14 rounded-2xl flex items-center justify-center shadow-xl ${
                  selectedCompany === 'adzonaa' ? 'bg-amber-500/10 text-amber-500' :
                  selectedCompany === 'brinkaa' ? 'bg-blue-600/10 text-blue-500' :
                  'bg-gray-500/10 text-gray-400'
                }`}>
                  <FileText className="h-7 w-7" />
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setBriefs(briefs.filter(b => b.id !== brief.id))}
                    className="h-10 w-10 flex items-center justify-center rounded-xl bg-app-surface text-app-dim hover:text-rose-500 transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <h4 className="mt-8 text-xl font-black text-app-text">{brief.title}</h4>
              <div className="mt-3 flex items-center justify-between text-xs text-app-muted">
                <span>{language === 'en' ? `${brief.pages.reduce((acc, p) => acc + p.questions.length, 0)} questions` : `${brief.pages.reduce((acc, p) => acc + p.questions.length, 0)} سؤال`}</span>
                <span className="flex items-center gap-1">
                   <Clock className="h-3 w-3" />
                   {brief.updatedAt}
                </span>
              </div>
              <div className="mt-10 flex gap-3">
                <button 
                  onClick={() => {
                    setSelectedBriefId(brief.id);
                    setActivePageIdx(0);
                  }}
                  className="flex-1 rounded-2xl bg-app-surface py-4 text-xs font-black uppercase tracking-widest text-app-text hover:bg-app-card2 ring-1 ring-app-border transition-all"
                >
                  {language === 'en' ? 'Edit Brief' : 'تعديل النموذج'}
                </button>
                <button 
                  onClick={() => {
                    setSelectedBriefId(brief.id);
                    setIsPreviewOpen(true);
                  }}
                  className={`h-12 w-12 flex items-center justify-center rounded-2xl transition-all shadow-xl ${
                    selectedCompany === 'adzonaa' ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500 hover:text-black shadow-amber-500/10' :
                    selectedCompany === 'brinkaa' ? 'bg-blue-600/10 text-blue-500 hover:bg-blue-600 hover:text-white shadow-blue-500/10' :
                    'bg-gray-500/10 text-gray-400 hover:bg-gray-500 hover:text-white shadow-gray-500/10'
                  }`}
                >
                  <Eye className="h-5 w-5" />
                </button>
              </div>
            </motion.div>
          ))}

          {companyBriefs.length === 0 && (
            <div className="col-span-full py-20 text-center rounded-[3rem] border-2 border-dashed border-app-border">
               <FileText className="h-12 w-12 text-app-dim mx-auto mb-4" />
               <p className="text-app-muted font-bold">{language === 'en' ? 'No briefs exist for this company yet' : 'لا توجد نماذج حالياً لهذه الشركة'}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const addNewQuestion = () => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    newPages[activePageIdx].questions.push({
      id: Math.random().toString(36).substr(2, 9),
      textAR: '',
      textEN: '',
      required: false,
      answerElements: [{
        id: Math.random().toString(36).substr(2, 9),
        type: 'text'
      }]
    });
    updateBriefPages(newPages);
    setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const addAnswerElement = (qIdx: number, type: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const question = newPages[activePageIdx].questions[qIdx];
    if (!question.answerElements) {
      question.answerElements = [];
    }
    
    const newElement: AnswerElement = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      options: type === 'choice' ? [language === 'en' ? 'Option 1' : 'خيار 1', language === 'en' ? 'Option 2' : 'خيار 2'] : undefined,
      subFields: type === 'multi_input' ? [
        { id: Math.random().toString(36).substr(2, 9), labelAR: 'الحقل الأول', labelEN: 'Field 1', type: 'text' },
        { id: Math.random().toString(36).substr(2, 9), labelAR: 'الحقل الثاني', labelEN: 'Field 2', type: 'text' }
      ] : undefined,
      credentialEntries: type === 'credentials' ? [
        { id: Math.random().toString(36).substr(2, 9), platformAR: 'جوجل / جيميل', platformEN: 'Google / Gmail', platformType: 'gmail' }
      ] : undefined,
      min: type === 'number' ? '' : undefined,
      max: type === 'number' ? '' : undefined
    };

    question.answerElements.push(newElement);
    updateBriefPages(newPages);
  };

  const removeAnswerElement = (qIdx: number, elemId: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const question = newPages[activePageIdx].questions[qIdx];
    question.answerElements = question.answerElements.filter(el => el.id !== elemId);
    updateBriefPages(newPages);
  };

  const changeAnswerElementType = (qIdx: number, elemIdx: number, type: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const elem = newPages[activePageIdx].questions[qIdx].answerElements[elemIdx];
    elem.type = type;
    elem.options = type === 'choice' ? [language === 'en' ? 'Option 1' : 'خيار 1', language === 'en' ? 'Option 2' : 'خيار 2'] : undefined;
    elem.subFields = type === 'multi_input' ? [
      { id: Math.random().toString(36).substr(2, 9), labelAR: 'الحقل الأول', labelEN: 'Field 1', type: 'text' },
      { id: Math.random().toString(36).substr(2, 9), labelAR: 'الحقل الثاني', labelEN: 'Field 2', type: 'text' }
    ] : undefined;
    elem.credentialEntries = type === 'credentials' ? [
      { id: Math.random().toString(36).substr(2, 9), platformAR: 'جوجل / جيميل', platformEN: 'Google / Gmail', platformType: 'gmail' }
    ] : undefined;
    elem.min = type === 'number' ? '' : undefined;
    elem.max = type === 'number' ? '' : undefined;
    
    updateBriefPages(newPages);
  };

  const updateElementOption = (qIdx: number, elIdx: number, optIdx: number, value: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.options) {
      el.options[optIdx] = value;
      updateBriefPages(newPages);
    }
  };

  const addElementOption = (qIdx: number, elIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (!el.options) el.options = [];
    el.options.push(language === 'en' ? `Option ${el.options.length + 1}` : `خيار ${el.options.length + 1}`);
    updateBriefPages(newPages);
  };

  const removeElementOption = (qIdx: number, elIdx: number, optIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.options) {
      el.options.splice(optIdx, 1);
      updateBriefPages(newPages);
    }
  };

  const updateSubField = (qIdx: number, elIdx: number, sfIdx: number, field: 'labelAR' | 'labelEN' | 'type' | 'min' | 'max', value: any) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields && el.subFields[sfIdx]) {
      const sf = el.subFields[sfIdx];
      (sf as any)[field] = value;
      
      if (field === 'type') {
        sf.options = value === 'choice' ? [language === 'en' ? 'Option 1' : 'خيار 1', language === 'en' ? 'Option 2' : 'خيار 2'] : undefined;
        sf.credentialEntries = value === 'credentials' ? [
          { id: Math.random().toString(36).substr(2, 9), platformAR: 'جوجل / جيميل', platformEN: 'Google / Gmail', platformType: 'gmail' }
        ] : undefined;
        sf.min = value === 'number' ? '' : undefined;
        sf.max = value === 'number' ? '' : undefined;
      }
      
      updateBriefPages(newPages);
    }
  };

  const updateSubFieldOption = (qIdx: number, elIdx: number, sfIdx: number, optIdx: number, value: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields && el.subFields[sfIdx]) {
      const sf = el.subFields[sfIdx];
      if (!sf.options) sf.options = [];
      sf.options[optIdx] = value;
      updateBriefPages(newPages);
    }
  };

  const addSubFieldOption = (qIdx: number, elIdx: number, sfIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields && el.subFields[sfIdx]) {
      const sf = el.subFields[sfIdx];
      if (!sf.options) sf.options = [];
      sf.options.push(language === 'en' ? `Option ${sf.options.length + 1}` : `خيار ${sf.options.length + 1}`);
      updateBriefPages(newPages);
    }
  };

  const removeSubFieldOption = (qIdx: number, elIdx: number, sfIdx: number, optIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields && el.subFields[sfIdx]) {
      const sf = el.subFields[sfIdx];
      if (sf.options) {
        sf.options.splice(optIdx, 1);
        updateBriefPages(newPages);
      }
    }
  };

  const updateSubFieldCredentialEntry = (
    qIdx: number, 
    elIdx: number, 
    sfIdx: number, 
    ceIdx: number, 
    field: 'platformAR' | 'platformEN' | 'platformType', 
    value: string
  ) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields && el.subFields[sfIdx]) {
      const sf = el.subFields[sfIdx];
      if (sf.credentialEntries && sf.credentialEntries[ceIdx]) {
        sf.credentialEntries[ceIdx][field] = value;
        updateBriefPages(newPages);
      }
    }
  };

  const addSubFieldCredentialEntry = (qIdx: number, elIdx: number, sfIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields && el.subFields[sfIdx]) {
      const sf = el.subFields[sfIdx];
      if (!sf.credentialEntries) sf.credentialEntries = [];
      sf.credentialEntries.push({
        id: Math.random().toString(36).substr(2, 9),
        platformAR: language === 'en' ? 'Google / Gmail' : 'جوجل / جيميل',
        platformEN: 'Google / Gmail',
        platformType: 'gmail'
      });
      updateBriefPages(newPages);
    }
  };

  const removeSubFieldCredentialEntry = (qIdx: number, elIdx: number, sfIdx: number, ceIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields && el.subFields[sfIdx]) {
      const sf = el.subFields[sfIdx];
      if (sf.credentialEntries) {
        sf.credentialEntries.splice(ceIdx, 1);
        updateBriefPages(newPages);
      }
    }
  };

  const addSubField = (qIdx: number, elIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (!el.subFields) el.subFields = [];
    el.subFields.push({
      id: Math.random().toString(36).substr(2, 9),
      labelAR: language === 'en' ? `New Field ${el.subFields.length + 1}` : `حقل جديد ${el.subFields.length + 1}`,
      labelEN: `New Field ${el.subFields.length + 1}`,
      type: 'text'
    });
    updateBriefPages(newPages);
  };

  const removeSubField = (qIdx: number, elIdx: number, sfIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.subFields) {
      el.subFields.splice(sfIdx, 1);
      updateBriefPages(newPages);
    }
  };

  const updateCredentialEntry = (qIdx: number, elIdx: number, ceIdx: number, field: 'platformAR' | 'platformEN' | 'platformType', value: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.credentialEntries && el.credentialEntries[ceIdx]) {
      el.credentialEntries[ceIdx][field] = value;
      updateBriefPages(newPages);
    }
  };

  const addCredentialEntry = (qIdx: number, elIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (!el.credentialEntries) el.credentialEntries = [];
    el.credentialEntries.push({
      id: Math.random().toString(36).substr(2, 9),
      platformAR: language === 'en' ? 'Google / Gmail' : 'جوجل / جيميل',
      platformEN: 'Google / Gmail',
      platformType: 'gmail'
    });
    updateBriefPages(newPages);
  };

  const removeCredentialEntry = (qIdx: number, elIdx: number, ceIdx: number) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (el.credentialEntries) {
      el.credentialEntries.splice(ceIdx, 1);
      updateBriefPages(newPages);
    }
  };

  const updateNumberLimit = (qIdx: number, elIdx: number, field: 'min' | 'max', value: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    const el = newPages[activePageIdx].questions[qIdx].answerElements[elIdx];
    if (value === '') {
      el[field] = '';
    } else {
      const numVal = parseInt(value, 10);
      el[field] = isNaN(numVal) ? '' : numVal;
    }
    updateBriefPages(newPages);
  };

  const deleteQuestion = (qId: string) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    newPages[activePageIdx].questions = newPages[activePageIdx].questions.filter(q => q.id !== qId);
    updateBriefPages(newPages);
  };

  const duplicateQuestion = (q: Question) => {
    if (!selectedBriefId) return;
    const newPages = [...currentPages];
    newPages[activePageIdx].questions.push({
      ...q,
      id: Math.random().toString(36).substr(2, 9),
      answerElements: q.answerElements.map(el => ({
        ...el,
        id: Math.random().toString(36).substr(2, 9),
        options: el.options ? [...el.options] : undefined,
        subFields: el.subFields ? el.subFields.map(sf => ({ ...sf, id: Math.random().toString(36).substr(2, 9) })) : undefined,
        credentialEntries: el.credentialEntries ? el.credentialEntries.map(ce => ({ ...ce, id: Math.random().toString(36).substr(2, 9) })) : undefined
      }))
    });
    updateBriefPages(newPages);
  };

  const renderLiveSubFieldInput = (
    qId: string,
    elId: string,
    sub: SubField,
    isPreview: boolean,
    selectedCompany: string | null
  ) => {
    const val = isPreview ? previewAnswers[`${qId}_${elId}`]?.[sub.id] : undefined;
    
    const updateSubValue = (newVal: any) => {
      setPreviewAnswers(prev => {
        const currentQ = prev[`${qId}_${elId}`] || {};
        return {
          ...prev,
          [`${qId}_${elId}`]: {
            ...currentQ,
            [sub.id]: newVal
          }
        };
      });
    };
    
    switch (sub.type) {
      case 'text':
        return (
          <input 
            type="text"
            disabled={!isPreview}
            value={val || ''}
            onChange={(e) => isPreview && updateSubValue(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-3 outline-none font-bold text-app-text text-left transition-all shadow-inner focus:border-blue-500/30`} 
            placeholder={language === 'en' ? 'Your answer here...' : 'اكتب إجابتك هنا...'}
            dir="ltr"
          />
        );
      case 'textarea':
        return (
          <textarea 
            disabled={!isPreview}
            value={val || ''}
            onChange={(e) => isPreview && updateSubValue(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-3 outline-none font-bold text-app-text text-left transition-all shadow-inner min-h-[80px] focus:border-blue-500/30`} 
            placeholder={language === 'en' ? 'Write your answer here...' : 'اكتب إجابتك بالتفصيل هنا...'}
            dir="ltr"
          />
        );
      case 'number': {
        const hasMin = sub.min !== undefined && sub.min !== '';
        const hasMax = sub.max !== undefined && sub.max !== '';
        const numValString = val || '';
        
        let errorMsg = '';
        if (isPreview && numValString !== '') {
          const numVal = Number(numValString);
          if (hasMin && numVal < Number(sub.min)) {
            errorMsg = language === 'en' ? `Number is less than minimum (${sub.min})` : `الرقم أقل من الحد الأدنى (${sub.min})`;
          } else if (hasMax && numVal > Number(sub.max)) {
            errorMsg = language === 'en' ? `Number is greater than maximum (${sub.max})` : `الرقم أكبر من الحد الأقصى (${sub.max})`;
          }
        }

        return (
          <div className="space-y-2 text-left w-full" dir="ltr">
            <input 
              type="number"
              disabled={!isPreview}
              min={hasMin ? sub.min : undefined}
              max={hasMax ? sub.max : undefined}
              value={numValString}
              onChange={(e) => isPreview && updateSubValue(e.target.value)}
              className={`w-full bg-app-card border rounded-xl p-3 outline-none font-bold text-app-text text-left transition-all shadow-inner focus:border-blue-500/30 ${
                errorMsg ? 'border-rose-500/60 focus:border-rose-500 bg-rose-500/5' : 'border-app-border'
              }`} 
              placeholder={
                hasMin && hasMax
                  ? `Between ${sub.min} and ${sub.max}...`
                  : hasMin
                  ? `>= ${sub.min}...`
                  : hasMax
                  ? `<= ${sub.max}...`
                  : "Enter a number..."
              } 
            />
            {errorMsg ? (
              <div className="text-[10px] font-black text-rose-500 px-1 flex items-center gap-1 justify-start animate-pulse">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                {errorMsg}
              </div>
            ) : (
              (hasMin || hasMax) && (
                <div className="flex gap-2 text-[9px] font-bold text-app-dim px-1 justify-start">
                  {hasMin && <span>{language === 'en' ? `Min: ${sub.min}` : `الحد الأدنى: ${sub.min}`}</span>}
                  {hasMin && hasMax && <span>•</span>}
                  {hasMax && <span>{language === 'en' ? `Max: ${sub.max}` : `الحد الأقصى: ${sub.max}`}</span>}
                </div>
              )
            )}
          </div>
        );
      }
      case 'date':
        return (
          <input 
            type="date"
            disabled={!isPreview}
            value={val || ''}
            onChange={(e) => isPreview && updateSubValue(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-3 outline-none font-bold text-app-text transition-all shadow-inner text-left focus:border-blue-500/30`} 
            dir="ltr"
          />
        );
      case 'link':
        return (
          <input 
            type="url"
            disabled={!isPreview}
            value={val || ''}
            onChange={(e) => isPreview && updateSubValue(e.target.value)}
            className={`w-full bg-app-card border border-app-border rounded-xl p-3 outline-none font-bold text-app-text transition-all shadow-inner text-left focus:border-blue-500/30`} 
            placeholder="https://example.com" 
            dir="ltr"
          />
        );
      case 'choice':
        return (
          <div className="grid grid-cols-1 gap-2 w-full">
            {(sub.options || []).map(opt => {
              const isSelected = isPreview && val === opt;
              return (
                <div 
                  key={opt} 
                  onClick={() => isPreview && updateSubValue(opt)}
                  className={`flex items-center gap-3 rounded-xl bg-app-card p-3 border transition-all ${
                    isPreview ? 'cursor-pointer' : ''
                  } ${
                    isSelected 
                      ? (selectedCompany === 'adzonaa' ? 'border-amber-500 bg-amber-500/5 text-amber-500' :
                         selectedCompany === 'brinkaa' ? 'border-blue-500 bg-blue-500/5 text-blue-500' :
                         'border-gray-500 bg-gray-500/5 text-gray-500')
                      : 'border-app-border text-app-muted'
                  }`}
                >
                  <div className={`h-4 w-4 shrink-0 rounded-full border-2 transition-all flex items-center justify-center ${
                    isSelected 
                      ? (selectedCompany === 'adzonaa' ? 'border-amber-500' :
                         selectedCompany === 'brinkaa' ? 'border-blue-500' :
                         'border-gray-500')
                      : 'border-app-border'
                  }`}>
                    <div className={`h-1.5 w-1.5 rounded-full transition-transform ${
                      isSelected ? 'scale-100' : 'scale-0'
                    } ${
                      selectedCompany === 'adzonaa' ? 'bg-amber-500' :
                      selectedCompany === 'brinkaa' ? 'bg-blue-500' :
                      'bg-gray-500'
                    }`} />
                  </div>
                  <span className="text-sm font-bold">{opt}</span>
                </div>
              );
            })}
          </div>
        );
      case 'yesno':
        return (
          <div className="grid grid-cols-2 gap-3 w-full">
            <button
              type="button"
              onClick={() => isPreview && updateSubValue('yes')}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl border font-bold text-sm transition-all ${
                isPreview && val === 'yes'
                  ? (selectedCompany === 'adzonaa' ? 'border-amber-500 bg-amber-500/10 text-amber-500' :
                     selectedCompany === 'brinkaa' ? 'border-blue-500 bg-blue-600/15 text-blue-500' :
                     'border-gray-500 bg-gray-500/15 text-gray-400')
                  : 'bg-app-card border-app-border text-app-muted hover:border-app-dim'
              }`}
            >
              <span>✓</span>
              <span>{language === 'en' ? 'Yes' : 'نعم'}</span>
            </button>
            <button
              type="button"
              onClick={() => isPreview && updateSubValue('no')}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl border font-bold text-sm transition-all ${
                isPreview && val === 'no'
                  ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                  : 'bg-app-card border-app-border text-app-muted hover:border-app-dim'
              }`}
            >
              <span>✗</span>
              <span>{language === 'en' ? 'No' : 'لا'}</span>
            </button>
          </div>
        );
      case 'upload':
        return (
          <div className="space-y-3 w-full" dir="ltr">
            <div className="relative flex items-center">
              <Link className="absolute left-3 h-3.5 w-3.5 text-app-dim" />
              <input 
                type="url"
                disabled={!isPreview}
                value={val || ''}
                onChange={(e) => isPreview && updateSubValue(e.target.value)}
                className={`w-full bg-app-card border border-app-border rounded-xl py-2 pl-9 pr-3 outline-none font-bold text-app-text transition-all placeholder:text-app-dim text-xs focus:border-blue-500/30 text-left`}
                placeholder="Paste file link here..."
                dir="ltr"
              />
            </div>
          </div>
        );
      case 'credentials': {
        const credEntries = sub.credentialEntries || [];
        const credDict = val || {};
        return (
          <div className="space-y-4 w-full">
            {credEntries.map((cred) => {
              const credVal = credDict[cred.id] || { username: '', password: '' };
              const updateCred = (field: 'username' | 'password', fieldVal: string) => {
                const newCredDict = { ...credDict };
                newCredDict[cred.id] = { ...credVal, [field]: fieldVal };
                updateSubValue(newCredDict);
              };

              return (
                <div key={cred.id} className="bg-app-card p-4 rounded-xl border border-app-border space-y-3 text-left w-full" dir="ltr">
                  <div className="flex items-center gap-2 text-app-text">
                    {renderPlatformIcon(cred.platformType || 'custom', "h-5 w-5 shrink-0")}
                    <div>
                      <h5 className="font-bold text-xs">{language === 'en' ? (cred.platformEN || 'Platform') : (cred.platformAR || cred.platformEN || 'Platform')}</h5>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    <div className="space-y-1">
                      <label className="text-[9px] text-app-dim font-semibold">{t("اسم المستخدم")}</label>
                      <input 
                        type="text"
                        disabled={!isPreview}
                        value={credVal.username}
                        onChange={(e) => isPreview && updateCred('username', e.target.value)}
                        className="w-full bg-app-surface border border-app-border rounded-lg px-3 py-2 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                        placeholder={language === 'en' ? 'Username or Email' : 'اسم المستخدم أو البريد الإلكتروني'}
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] text-app-dim font-semibold">{t("كلمة المرور")}</label>
                      <input 
                        type="password"
                        disabled={!isPreview}
                        value={credVal.password}
                        onChange={(e) => isPreview && updateCred('password', e.target.value)}
                        className="w-full bg-app-surface border border-app-border rounded-lg px-3 py-2 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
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
      }
      case 'name_title': {
        const list = val || [{ name: '', title: '' }];
        return (
          <div className="space-y-3 w-full">
            {list.map((member: { name: string; title: string }, mIdx: number) => {
              const updateMember = (field: 'name' | 'title', fieldVal: string) => {
                const newList = [...list];
                newList[mIdx] = { ...newList[mIdx], [field]: fieldVal };
                updateSubValue(newList);
              };

              const removeMember = () => {
                const newList = [...list];
                if (newList.length > 1) {
                  newList.splice(mIdx, 1);
                  updateSubValue(newList);
                }
              };

              return (
                <div key={mIdx} className="flex gap-2 items-center w-full" dir="ltr">
                  <div className="grid grid-cols-1 gap-2 flex-1 bg-app-card p-3 rounded-xl border border-app-border">
                    <input 
                      type="text"
                      disabled={!isPreview}
                      value={member.name}
                      onChange={(e) => isPreview && updateMember('name', e.target.value)}
                      className="w-full bg-app-surface border border-app-border rounded-lg px-2.5 py-1.5 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                      placeholder={language === 'en' ? 'Name' : 'الاسم'}
                      dir="ltr"
                    />
                    <input 
                      type="text"
                      disabled={!isPreview}
                      value={member.title}
                      onChange={(e) => isPreview && updateMember('title', e.target.value)}
                      className="w-full bg-app-surface border border-app-border rounded-lg px-2.5 py-1.5 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                      placeholder={language === 'en' ? 'Job Title' : 'الوظيفة'}
                      dir="ltr"
                    />
                  </div>
                  {isPreview && list.length > 1 && (
                    <button 
                      type="button"
                      onClick={removeMember}
                      className="h-8 w-8 flex items-center justify-center rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
            {isPreview && (
              <button 
                type="button"
                onClick={() => {
                  const newList = [...list];
                  newList.push({ name: '', title: '' });
                  updateSubValue(newList);
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-app-border text-[10px] font-bold text-app-dim hover:text-app-text transition-all`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                {language === 'en' ? 'Add member' : 'إضافة عضو'}
              </button>
            )}
          </div>
        );
      }
      default:
        return null;
    }
  };

  const renderLiveAnswerElement = (
    qId: string, 
    el: AnswerElement, 
    isPreview: boolean, 
    selectedCompany: string | null,
    predefinedLink?: string
  ) => {
    switch (el.type) {
      case 'text':
        return (
          <input 
            type="text"
            disabled={!isPreview}
            value={isPreview ? (previewAnswers[`${qId}_${el.id}`] || '') : ''}
            onChange={(e) => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: e.target.value }))}
            className={`w-full bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text text-left transition-all shadow-inner sm:rounded-2xl sm:p-5 ${
              selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
              selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
              'focus:border-gray-500/50'
            }`} 
            placeholder={language === 'en' ? 'Your answer here...' : 'إجابتك هنا...'}
            dir="ltr"
          />
        );
      case 'textarea':
        return (
          <textarea 
            disabled={!isPreview}
            value={isPreview ? (previewAnswers[`${qId}_${el.id}`] || '') : ''}
            onChange={(e) => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: e.target.value }))}
            className={`w-full bg-app-card border border-app-border rounded-2xl p-4 outline-none font-bold text-app-text text-left transition-all shadow-inner min-h-[100px] sm:rounded-3xl sm:p-5 sm:min-h-[120px] ${
              selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
              selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
              'focus:border-gray-500/50'
            }`} 
            placeholder={language === 'en' ? 'Write your detailed answer here...' : 'اكتب تفاصيل إجابتك هنا...'} 
            dir="ltr"
          />
        );
      case 'number': {
        const hasMin = el.min !== undefined && el.min !== '';
        const hasMax = el.max !== undefined && el.max !== '';
        const val = isPreview ? (previewAnswers[`${qId}_${el.id}`] || '') : '';
        
        let errorMsg = '';
        if (isPreview && val !== '') {
          const numVal = Number(val);
          if (hasMin && numVal < Number(el.min)) {
            errorMsg = language === 'en' ? `Number is less than minimum (${el.min})` : `الرقم أقل من الحد الأدنى (${el.min})`;
          } else if (hasMax && numVal > Number(el.max)) {
            errorMsg = language === 'en' ? `Number is greater than maximum (${el.max})` : `الرقم أكبر من الحد الأقصى (${el.max})`;
          }
        }

        return (
          <div className="space-y-2 text-left" dir="ltr">
            <input 
              type="number"
              disabled={!isPreview}
              min={hasMin ? el.min : undefined}
              max={hasMax ? el.max : undefined}
              value={val}
              onChange={(e) => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: e.target.value }))}
              className={`w-full bg-app-card border rounded-xl p-4 outline-none font-bold text-app-text text-left transition-all shadow-inner sm:rounded-2xl sm:p-5 ${
                errorMsg 
                  ? 'border-rose-500/60 focus:border-rose-500 bg-rose-500/5' 
                  : 'border-app-border focus:border-blue-500/50'
              } ${
                selectedCompany === 'adzonaa' && !errorMsg ? 'focus:border-amber-500/50' :
                selectedCompany === 'brinkaa' && !errorMsg ? 'focus:border-blue-500/50' :
                'focus:border-gray-500/50'
              }`} 
              placeholder={
                hasMin && hasMax
                  ? (language === 'en' ? `Enter a number between ${el.min} and ${el.max}...` : `أدخل رقماً بين ${el.min} و ${el.max}`)
                  : hasMin
                  ? (language === 'en' ? `Enter a number >= ${el.min}...` : `أدخل رقماً أكبر من أو يساوي ${el.min}`)
                  : hasMax
                  ? (language === 'en' ? `Enter a number <= ${el.max}...` : `أدخل رقماً أقل من أو يساوي ${el.max}`)
                  : (language === 'en' ? "Enter a number..." : "أدخل رقماً...")
              } 
            />
            {errorMsg ? (
              <div className="text-[11px] font-black text-rose-500 px-2 flex items-center gap-1.5 justify-start animate-pulse">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                {errorMsg}
              </div>
            ) : (
              (hasMin || hasMax) && (
                <div className="flex gap-2 text-[10px] font-bold text-app-dim px-2 justify-start">
                  {hasMin && <span>{language === 'en' ? `Min: ${el.min}` : `الحد الأدنى: ${el.min}`}</span>}
                  {hasMin && hasMax && <span>•</span>}
                  {hasMax && <span>{language === 'en' ? `Max: ${el.max}` : `الحد الأقصى: ${el.max}`}</span>}
                </div>
              )
            )}
          </div>
        );
      }
      case 'date':
        return (
          <input 
            type="date"
            disabled={!isPreview}
            value={isPreview ? (previewAnswers[`${qId}_${el.id}`] || '') : ''}
            onChange={(e) => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: e.target.value }))}
            className={`w-full bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text transition-all shadow-inner sm:rounded-2xl sm:p-5 text-left ${
              selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
              selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
              'focus:border-gray-500/50'
            }`} 
            dir="ltr"
          />
        );
      case 'link':
        if (predefinedLink) {
          return (
            <div className="flex gap-3 items-center w-full" dir="ltr">
              <input 
                type="url"
                disabled
                value={predefinedLink}
                className="flex-1 bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text/60 cursor-not-allowed text-left text-sm"
                placeholder="https://example.com" 
                dir="ltr"
              />
              <a
                href={sanitizeHttpUrl(predefinedLink) || undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-6 py-4 rounded-xl font-bold text-sm text-white transition-all shadow-md flex items-center gap-2 shrink-0 ${
                  selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10' :
                  selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/10' :
                  'bg-gray-500 hover:bg-gray-650 shadow-gray-500/10'
                }`}
              >
                <span>{language === 'en' ? 'Open' : 'فتح الرابط'}</span>
                <Link className="h-4 w-4" />
              </a>
            </div>
          );
        }
        return (
          <input 
            type="url"
            disabled={!isPreview}
            value={isPreview ? (previewAnswers[`${qId}_${el.id}`] || '') : ''}
            onChange={(e) => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: e.target.value }))}
            className={`w-full bg-app-card border border-app-border rounded-xl p-4 outline-none font-bold text-app-text transition-all shadow-inner sm:rounded-2xl sm:p-5 text-left ${
              selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
              selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
              'focus:border-gray-500/50'
            }`} 
            placeholder="https://example.com" 
            dir="ltr"
          />
        );
      case 'choice':
        return (
          <div className="grid grid-cols-1 gap-3 sm:gap-4">
            {(el.options || []).map(opt => {
              const isSelected = isPreview && previewAnswers[`${qId}_${el.id}`] === opt;
              return (
                <div 
                  key={opt} 
                  onClick={() => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: opt }))}
                  className={`group/opt flex items-center gap-4 rounded-2xl bg-app-card p-4 border transition-all sm:gap-5 sm:rounded-3xl sm:p-5 ${
                    isPreview ? 'cursor-pointer' : ''
                  } ${
                    isSelected 
                      ? (selectedCompany === 'adzonaa' ? 'border-amber-500 bg-amber-500/5' :
                         selectedCompany === 'brinkaa' ? 'border-blue-500 bg-blue-500/5' :
                         'border-gray-500 bg-gray-500/5')
                      : 'border-app-border'
                  } ${
                    selectedCompany === 'adzonaa' ? 'hover:border-amber-500/50' :
                    selectedCompany === 'brinkaa' ? 'hover:border-blue-500/50' :
                    'hover:border-gray-500/50'
                  }`}
                >
                  <div className={`h-5 w-5 shrink-0 rounded-full border-4 transition-all flex items-center justify-center sm:h-6 sm:w-6 ${
                    isSelected 
                      ? (selectedCompany === 'adzonaa' ? 'border-amber-500' :
                         selectedCompany === 'brinkaa' ? 'border-blue-500' :
                         'border-gray-500')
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
                    isSelected 
                      ? (selectedCompany === 'adzonaa' ? 'text-amber-500' :
                         selectedCompany === 'brinkaa' ? 'text-blue-500' :
                         'text-gray-500')
                      : 'text-app-muted'
                  }`}>{opt}</span>
                </div>
              );
            })}
          </div>
        );
      case 'yesno':
        return (
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: 'yes' }))}
              className={`flex flex-col sm:flex-row items-center justify-center gap-3 p-6 rounded-2xl border font-bold text-lg transition-all ${
                isPreview && previewAnswers[`${qId}_${el.id}`] === 'yes'
                  ? (selectedCompany === 'adzonaa' ? 'border-amber-500 bg-amber-500/10 text-amber-500 shadow-lg shadow-amber-500/5' :
                     selectedCompany === 'brinkaa' ? 'border-blue-500 bg-blue-600/15 text-blue-500 shadow-lg shadow-blue-500/5' :
                     'border-gray-500 bg-gray-500/15 text-gray-400 shadow-lg')
                  : 'bg-app-card border-app-border text-app-muted hover:border-app-dim'
              }`}
            >
              <span className="text-2xl">✓</span>
              <div className="text-center sm:text-start">
                <p>{language === 'en' ? 'Yes' : 'نعم'}</p>
              </div>
            </button>
            <button
              onClick={() => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: 'no' }))}
              className={`flex flex-col sm:flex-row items-center justify-center gap-3 p-6 rounded-2xl border font-bold text-lg transition-all ${
                isPreview && previewAnswers[`${qId}_${el.id}`] === 'no'
                  ? 'border-rose-500 bg-rose-500/10 text-rose-500 shadow-lg shadow-rose-500/5'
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
            {(el.credentialEntries || []).map((cred) => {
              const credVal = isPreview ? (previewAnswers[`${qId}_${el.id}`]?.[cred.id] || { username: '', password: '' }) : { username: '', password: '' };
              const updateCred = (field: 'username' | 'password', val: string) => {
                setPreviewAnswers(prev => {
                  const currentQ = prev[`${qId}_${el.id}`] || {};
                  return {
                    ...prev,
                    [`${qId}_${el.id}`]: {
                      ...currentQ,
                      [cred.id]: {
                        ...credVal,
                        [field]: val
                      }
                    }
                  };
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
                        disabled={!isPreview}
                        value={credVal.username}
                        onChange={(e) => isPreview && updateCred('username', e.target.value)}
                        className="w-full bg-app-surface border border-app-border rounded-xl px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                        placeholder={language === 'en' ? 'Username or Email' : 'اسم المستخدم أو البريد الإلكتروني'}
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-app-dim font-semibold">{language === 'en' ? 'Password' : 'كلمة المرور'}</label>
                      <input 
                        type="password"
                        disabled={!isPreview}
                        value={credVal.password}
                        onChange={(e) => isPreview && updateCred('password', e.target.value)}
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
        const list = isPreview ? (previewAnswers[`${qId}_${el.id}`] || [{ name: '', title: '' }]) : [{ name: '', title: '' }];
        return (
          <div className="space-y-4">
            {list.map((member: { name: string; title: string }, mIdx: number) => {
              const updateMember = (field: 'name' | 'title', val: string) => {
                const updatedList = [...list];
                updatedList[mIdx] = { ...updatedList[mIdx], [field]: val };
                setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: updatedList }));
              };

              const removeMember = () => {
                const updatedList = [...list];
                if (updatedList.length > 1) {
                  updatedList.splice(mIdx, 1);
                  setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: updatedList }));
                }
              };

              return (
                <div key={mIdx} className="flex gap-3 items-center" dir="ltr">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 bg-app-card p-4 rounded-xl border border-app-border">
                    <input 
                      type="text"
                      disabled={!isPreview}
                      value={member.name}
                      onChange={(e) => isPreview && updateMember('name', e.target.value)}
                      className="w-full bg-app-surface border border-app-border rounded-lg px-3 py-2 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                      placeholder={language === 'en' ? 'Full Name' : 'الاسم الكامل'}
                      dir="ltr"
                    />
                    <input 
                      type="text"
                      disabled={!isPreview}
                      value={member.title}
                      onChange={(e) => isPreview && updateMember('title', e.target.value)}
                      className="w-full bg-app-surface border border-app-border rounded-lg px-3 py-2 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 text-left"
                      placeholder={language === 'en' ? 'Job Title' : 'المسمى الوظيفي'}
                      dir="ltr"
                    />
                  </div>
                  {isPreview && list.length > 1 && (
                    <button 
                      onClick={removeMember}
                      className="h-10 w-10 flex items-center justify-center rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
            {isPreview && (
              <button 
                onClick={() => {
                  const updatedList = [...list];
                  updatedList.push({ name: '', title: '' });
                  setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: updatedList }));
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-app-border text-xs font-bold text-app-dim hover:text-app-text transition-all ${
                  selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30 hover:bg-amber-500/5' :
                  selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30 hover:bg-blue-600/5' :
                  'hover:border-gray-500/30 hover:bg-gray-500/5'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                {language === 'en' ? 'Add another member' : 'إضافة عضو آخر'}
              </button>
            )}
          </div>
        );
      }
      case 'multi_input':
        return (
          <div className={`flex flex-col gap-4 border border-app-border/40 bg-app-card/30 p-5 rounded-3xl`} dir={language === 'en' ? 'ltr' : 'rtl'}>
            {(el.subFields || []).map((sub) => (
              <div key={sub.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-app-border/20 pb-4 last:border-0 last:pb-0">
                <label className={`sm:w-1/3 text-xs font-bold text-app-text flex flex-col justify-center pt-2 ${language === 'en' ? 'text-left' : 'text-start'}`}>
                  <span>{language === 'en' ? (sub.labelEN || 'Field') : (sub.labelAR || 'حقل')}</span>
                </label>
                <div className="flex-1 sm:w-2/3">
                  {renderLiveSubFieldInput(qId, el.id, sub, isPreview, selectedCompany)}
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
                <Link className="absolute left-4 h-4 w-4 text-app-dim" />
                <input 
                  type="url"
                  disabled
                  value={predefinedLink}
                  className="w-full bg-app-card border border-app-border rounded-xl py-4 pl-12 pr-4 outline-none font-bold text-app-text/60 cursor-not-allowed text-sm text-left"
                  placeholder="https://example.com"
                  dir="ltr"
                />
              </div>
              <a
                href={sanitizeHttpUrl(predefinedLink) || undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={`px-6 py-4 rounded-xl font-bold text-sm text-white transition-all shadow-md flex items-center gap-2 shrink-0 ${
                  selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10' :
                  selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/10' :
                  'bg-gray-500 hover:bg-gray-650 shadow-gray-500/10'
                }`}
              >
                <span>{language === 'en' ? 'Open' : 'فتح الرابط'}</span>
                <Link className="h-4 w-4" />
              </a>
            </div>
          );
        }
        return (
          <div className="space-y-4" dir="ltr">
            <div className="relative flex items-center">
              <Link className="absolute left-4 h-4 w-4 text-app-dim" />
              <input 
                type="url"
                disabled={!isPreview}
                value={isPreview ? (previewAnswers[`${qId}_${el.id}`] || '') : ''}
                onChange={(e) => isPreview && setPreviewAnswers(prev => ({ ...prev, [`${qId}_${el.id}`]: e.target.value }))}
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

  const currentCompany = COMPANIES.find(c => c.id === selectedCompany);
  const pages = currentPages;

  const getPageValidationErrors = (pageIdx: number) => {
    const page = pages[pageIdx];
    if (!page) return [];
    
    const errors: string[] = [];
    page.questions.forEach(q => {
      q.answerElements.forEach(el => {
        if (el.type === 'number') {
          const val = previewAnswers[`${q.id}_${el.id}`];
          if (val !== undefined && val !== null && val !== '') {
            const numVal = Number(val);
            if (el.min !== undefined && el.min !== '' && numVal < Number(el.min)) {
              errors.push(language === 'en' ? `Question "${q.textEN || 'Number'}" - Value must be >= ${el.min}` : `السؤال "${q.textAR || 'رقم'}" - يجب ألا يقل عن ${el.min}`);
            }
            if (el.max !== undefined && el.max !== '' && numVal > Number(el.max)) {
              errors.push(language === 'en' ? `Question "${q.textEN || 'Number'}" - Value must be <= ${el.max}` : `السؤال "${q.textAR || 'رقم'}" - يجب ألا يزيد عن ${el.max}`);
            }
          }
        } else if (el.type === 'multi_input') {
          (el.subFields || []).forEach(sub => {
            if (sub.type === 'number') {
              const val = previewAnswers[`${q.id}_${el.id}`]?.[sub.id];
              if (val !== undefined && val !== null && val !== '') {
                const numVal = Number(val);
                if (sub.min !== undefined && sub.min !== '' && numVal < Number(sub.min)) {
                  errors.push(language === 'en' ? `Field "${sub.labelEN}" - Value must be >= ${sub.min}` : `الحقل "${sub.labelAR}" - يجب ألا يقل عن ${sub.min}`);
                }
                if (sub.max !== undefined && sub.max !== '' && numVal > Number(sub.max)) {
                  errors.push(language === 'en' ? `Field "${sub.labelEN}" - Value must be <= ${sub.max}` : `الحقل "${sub.labelAR}" - يجب ألا يزيد عن ${sub.max}`);
                }
              }
            }
          });
        }
      });
    });
    return errors;
  };

  return (
    <div className="space-y-8">
      {/* Preview Modal */}
      <AnimatePresence>
        {isPreviewOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-6 backdrop-blur-2xl"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-[2.5rem] bg-app-surface p-6 border border-app-border shadow-[0_0_100px_rgba(0,0,0,0.4)] scrollbar-hide sm:rounded-[3.5rem] sm:p-12 text-app-text"
              dir="ltr"
            >
              <button 
                onClick={() => setIsPreviewOpen(false)}
                className="absolute right-4 top-4 h-10 w-10 rounded-xl bg-app-card flex items-center justify-center text-app-muted hover:text-app-text transition-all ring-1 ring-app-border z-10 sm:right-8 sm:top-8 sm:h-12 sm:w-12 sm:rounded-2xl"
              >
                <XCircle className="h-6 w-6" />
              </button>

              <div className="mb-8 text-center sm:mb-14">
                 <div className="mx-auto mb-6 flex items-center justify-center sm:mb-8 transition-transform hover:scale-105">
                    {currentCompany?.logo ? (
                      <img src={currentCompany.logo} alt={currentCompany.name} className="h-24 sm:h-32 w-auto object-contain scale-110" />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-[1.5rem] bg-blue-600 shadow-2xl shadow-blue-600/30 sm:h-20 sm:w-20 sm:rounded-[2rem]">
                        <span className="text-2xl font-black italic text-white sm:text-3xl">Q</span>
                      </div>
                    )}
                 </div>
                 <h2 className="text-2xl font-black tracking-tight sm:text-4xl text-app-text">{currentBrief?.title}</h2>
                 <p className="mt-3 text-sm text-app-muted sm:mt-4 sm:text-lg">{language === 'en' ? `Page ${activePageIdx + 1}` : `صفحة ${activePageIdx + 1}`}</p>
                 <div className="mt-6 flex items-center justify-center gap-1.5 sm:mt-8">
                    {pages.map((_, i) => (
                      <div 
                        key={i} 
                        className={`h-1.5 rounded-full transition-all ${i === activePageIdx ? 'w-8' : 'w-2 bg-app-border'}`} 
                        style={{
                          backgroundColor: i === activePageIdx ? (currentCompany?.color || '#3B82F6') : undefined
                        }}
                      />
                    ))}
                 </div>
              </div>
              <div className="space-y-8 sm:space-y-12">
                {pages[activePageIdx]?.questions.map((q, idx) => (
                  <div key={q.id} className="space-y-4 sm:space-y-6">
                    <div className="text-lg flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 text-app-text w-full">
                      {/* Question Label */}
                      <div className={`font-bold text-sm sm:text-base flex-1 flex items-start gap-3 ${language === 'en' ? 'text-left' : 'text-start'}`} dir={language === 'en' ? 'ltr' : 'rtl'}>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-app-card text-[10px] text-app-dim mt-0.5 sm:h-8 sm:w-8 sm:text-xs font-mono">{idx + 1}</span>
                        <div>
                          <span>{language === 'en' ? (q.textEN || `Question ${idx + 1}`) : (q.textAR || `سؤال ${idx + 1}`)}</span>
                          {q.required && <span className={`text-rose-500 ${language === 'en' ? 'ml-1' : 'mr-1'} text-xl sm:text-2xl leading-none align-middle`}>*</span>}
                        </div>
                      </div>
                      {q.predefinedLink && (
                        <div className={`mt-4 ${language === 'en' ? 'text-left' : 'text-start'}`}>
                          <a 
                            href={sanitizeHttpUrl(q.predefinedLink) || undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-black text-white shadow-lg transition-all hover:scale-105 active:scale-95 ${
                              selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20' :
                              selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20' :
                              'bg-gray-600 hover:bg-gray-700 shadow-gray-500/20'
                            }`}
                          >
                            <Link className="h-4 w-4 shrink-0" />
                            <span>{language === 'en' ? 'Open Link' : 'اضغط لفتح الرابط المرفق'}</span>
                          </a>
                        </div>
                      )}
                    </div>
                    
                    <div className="space-y-6">
                      {(q.answerElements || []).map((el) => (
                        <div key={el.id} className="space-y-2">
                          {renderLiveAnswerElement(q.id, el, true, selectedCompany, q.predefinedLink)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {pages[activePageIdx]?.questions.length === 0 && (
                   <div className="text-center py-6 text-app-muted opacity-50 italic sm:py-10">{language === 'en' ? 'No questions in this page yet.' : 'لا توجد أسئلة في هذه الصفحة بعد.'}</div>
                )}
              </div>

              {getPageValidationErrors(activePageIdx).length > 0 && (
                <div className="mt-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-bold space-y-1 text-left" dir="ltr">
                  <p className="flex items-center gap-2 text-sm font-black">
                    <XCircle className="h-4 w-4 shrink-0" />
                    <span>{language === 'en' ? 'Please correct the entered values to continue:' : 'الرجاء تصحيح القيم المدخلة للمتابعة:'}</span>
                  </p>
                  <ul className="list-disc list-inside pl-6 space-y-1">
                    {getPageValidationErrors(activePageIdx).map((err, errIdx) => (
                      <li key={errIdx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-12 flex items-center justify-between border-t border-app-border pt-8 sm:mt-20 sm:pt-10">
                 <button 
                  disabled={activePageIdx === 0}
                  onClick={() => setActivePageIdx(prev => prev - 1)}
                  className="flex h-12 items-center gap-2 rounded-xl bg-app-card px-4 text-sm font-black text-app-muted hover:text-app-text disabled:opacity-30 sm:h-14 sm:gap-3 sm:rounded-2xl sm:px-8 sm:text-base"
                 >
                    <ChevronLeft className="h-5 w-5" />
                    {language === 'en' ? 'Previous' : 'السابق'}
                 </button>

                 <button 
                  onClick={() => {
                    if (activePageIdx < pages.length - 1) {
                      setActivePageIdx(prev => prev + 1);
                    } else {
                      setIsPreviewOpen(false);
                    }
                  }}
                  className={`flex h-12 items-center gap-2 rounded-xl px-6 text-sm font-black uppercase tracking-widest sm:h-14 sm:gap-3 sm:rounded-2xl sm:px-10 sm:text-base transition-all shadow-2xl disabled:opacity-30 disabled:cursor-not-allowed ${
                    selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 text-black shadow-amber-500/30' :
                    selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/30' :
                    'bg-gray-500 hover:bg-gray-600 text-white shadow-gray-500/30'
                  }`}
                 >
                    <span>{activePageIdx < pages.length - 1 ? (language === 'en' ? 'Next' : 'التالي') : (language === 'en' ? 'Submit' : 'إرسال')}</span>
                    <ChevronRight className="h-5 w-5" />
                 </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setSelectedBriefId(null)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-app-card text-app-muted hover:text-app-text transition-all ring-1 ring-app-border"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="hidden h-2 w-2 shrink-0 rounded-full sm:block" style={{ backgroundColor: currentCompany?.color }} />
              <input 
                value={currentBrief?.title}
                onChange={(e) => {
                  setBriefs(prev => prev.map(b => b.id === selectedBriefId ? { ...b, title: e.target.value } : b));
                }}
                onBlur={() => {
                  if (currentBrief) {
                    void apiService.saveBrief(currentBrief).catch(error => {
                      console.error('Unable to save brief.', error);
                      showAlert(t('فشل حفظ البريف في الخادم.'));
                    });
                  }
                }}
                className={`w-full bg-transparent text-xl font-black tracking-tight outline-none focus:border-b-2 pb-1 sm:text-3xl text-app-text ${
                  selectedCompany === 'adzonaa' ? 'focus:border-amber-500 border-amber-500/25' :
                  selectedCompany === 'brinkaa' ? 'focus:border-blue-500 border-blue-500/25' :
                  'focus:border-gray-500 border-gray-500/25'
                }`}
                placeholder={language === 'en' ? 'Enter form title...' : 'أدخل عنوان النموذج...'}
              />
            </div>
            <p className="mt-1 truncate text-xs text-app-muted sm:text-sm">{language === 'en' ? `Editing form for ${currentCompany?.name}.` : `تعديل النموذج الخاص بـ ${currentCompany?.name}.`}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <button 
            onClick={() => setIsPreviewOpen(true)}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-app-card px-4 text-sm font-semibold text-app-text ring-1 ring-app-border hover:bg-app-card2 transition-all border border-app-border sm:flex-none sm:px-6"
          >
            <Eye className="h-5 w-5" />
            {language === 'en' ? 'Preview' : 'معاينة'}
          </button>
          <button 
            onClick={async () => {
              if (currentBrief) {
                const updated = { ...currentBrief, updatedAt: new Date().toISOString().split('T')[0] };
                setBriefs(prev => prev.map(b => b.id === selectedBriefId ? updated : b));
                await apiService.saveBrief(updated);
                showAlert(language === 'en' ? 'Brief saved successfully!' : 'تم حفظ البريف بنجاح!');
              }
            }}
            className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-all sm:flex-none sm:px-6 shadow-lg ${
              selectedCompany === 'adzonaa' ? 'bg-amber-500 hover:bg-amber-600 text-black shadow-amber-500/10' :
              selectedCompany === 'brinkaa' ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20' :
              'bg-gray-500 hover:bg-gray-600 text-white shadow-gray-500/15'
            }`}
          >
            <Save className="h-5 w-5" />
            {language === 'en' ? 'Save' : 'حفظ'}
          </button>
        </div>
      </div>

      <div className="w-full space-y-6">
          {/* Tabs for Pages */}
          <div className="flex items-center gap-4 overflow-x-auto pb-2 scrollbar-hide">
            {pages.map((page, idx) => (
              <button
                key={page.id}
                onClick={() => setActivePageIdx(idx)}
                className={`flex h-14 shrink-0 items-center gap-4 rounded-2xl border px-8 text-sm font-bold transition-all ${
                  activePageIdx === idx 
                  ? (selectedCompany === 'adzonaa' ? 'border-amber-500/50 bg-amber-500 text-black shadow-xl shadow-amber-500/20' :
                     selectedCompany === 'brinkaa' ? 'border-blue-500/50 bg-blue-600 text-white shadow-xl shadow-blue-500/20' :
                     'border-gray-500/50 bg-gray-500 text-white shadow-xl shadow-gray-500/20')
                  : 'border-app-border bg-app-card text-app-muted hover:bg-app-card2'
                }`}
              >
                <div className={`flex h-6 w-6 items-center justify-center rounded-lg text-[10px] ${activePageIdx === idx ? 'bg-white/20' : 'bg-app-surface text-app-dim'}`}>
                  {idx + 1}
                </div>
                {language === 'en' ? `Page ${idx + 1}` : `صفحة ${idx + 1}`}
              </button>
            ))}
            <button 
              onClick={() => {
                const newPageId = Math.random().toString();
                const newPages = [...pages, { id: newPageId, title: language === 'en' ? `Page ${pages.length + 1}` : `صفحة ${pages.length + 1}`, questions: [] }];
                updateBriefPages(newPages);
                setActivePageIdx(newPages.length - 1);
              }}
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-dashed border-app-border bg-app-surface text-app-muted transition-all ${
                selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30 hover:text-amber-500' :
                selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30 hover:text-blue-500' :
                'hover:border-gray-500/30 hover:text-gray-400'
              }`}
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

          {/* Question List */}
          <div className="rounded-[3rem] border border-app-border bg-app-card p-10 shadow-2xl relative overflow-hidden">
            <div className={`absolute top-0 right-0 h-1 w-full ${
              selectedCompany === 'adzonaa' ? 'bg-gradient-to-l from-amber-500 to-amber-600' :
              selectedCompany === 'brinkaa' ? 'bg-gradient-to-l from-blue-600 to-indigo-600' :
              'bg-gradient-to-l from-gray-500 to-gray-600'
            }`} />
            
            <div className="flex flex-col gap-6 border-b border-app-border pb-8 mb-10 sm:flex-row sm:items-center sm:justify-between">
              <div className="group flex flex-1 items-center gap-4">
                <Settings2 className="h-5 w-5 text-app-dim" />
                <span className="text-xl font-black sm:text-3xl text-app-text">
                  {language === 'en' ? `Page ${activePageIdx + 1}` : `صفحة ${activePageIdx + 1}`}
                </span>
              </div>
              {pages.length > 1 && (
                <button
                  onClick={() => {
                    showConfirm(language === 'en' ? 'Are you sure you want to delete this entire page including all its questions?' : 'هل أنت متأكد من رغبتك في حذف هذه الصفحة بالكامل بما تحتويه من أسئلة؟', () => {
                      const newPages = pages.filter((_, idx) => idx !== activePageIdx);
                      // Adjust title names for subsequent pages
                      const adjustedPages = newPages.map((p, idx) => ({
                        ...p,
                        title: p.title.startsWith("صفحة") || p.title.startsWith("Page") ? (language === 'en' ? `Page ${idx + 1}` : `صفحة ${idx + 1}`) : p.title
                      }));
                      updateBriefPages(adjustedPages);
                      setActivePageIdx(Math.max(0, activePageIdx - 1));
                    });
                  }}
                  className="flex h-11 items-center gap-2 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 hover:bg-rose-600 hover:text-white px-5 text-xs font-black shadow-sm transition-all font-sans cursor-pointer"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                  {language === 'en' ? 'Delete this page' : 'حذف هذه الصفحة'}
                </button>
              )}
            </div>

            <div className="space-y-8">
              <AnimatePresence mode="popLayout">
                {pages[activePageIdx]?.questions.map((q, qIdx) => (
                  <motion.div
                    key={q.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95, y: -20 }}
                    className="group relative rounded-[2.5rem] border border-app-border bg-app-surface p-8 transition-all hover:bg-app-card hover:border-blue-500/20"
                  >
                    <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
                      <div className="space-y-4">
                        <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-app-dim">
                          <Languages className="h-4 w-4" />
                          {language === 'en' ? 'Question in Arabic' : 'السؤال بالعربية'}
                        </label>
                        <input 
                          type="text"
                          value={q.textAR}
                          onChange={(e) => {
                            const newPages = [...pages];
                            newPages[activePageIdx].questions[qIdx].textAR = e.target.value;
                            updateBriefPages(newPages);
                          }}
                          className={`w-full rounded-2xl bg-app-card px-6 py-4 text-sm font-bold border-2 border-app-border outline-none transition-all placeholder:text-app-dim text-app-text ${
                            selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
                            selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
                            'focus:border-gray-500/50'
                          }`}
                          placeholder={language === 'en' ? 'e.g. What are the campaign goals?' : 'مثلاً: ما هي أهداف الحملة؟'}
                        />
                      </div>
                      <div className="space-y-4">
                        <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-app-dim">
                          <Languages className="h-4 w-4" />
                          Question in English
                        </label>
                        <input 
                          type="text"
                          value={q.textEN}
                          onChange={(e) => {
                            const newPages = [...pages];
                            newPages[activePageIdx].questions[qIdx].textEN = e.target.value;
                            updateBriefPages(newPages);
                          }}
                          className={`w-full rounded-2xl bg-app-card px-6 py-4 text-sm font-bold border-2 border-app-border outline-none transition-all placeholder:text-app-dim text-app-text text-start ${
                            selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
                            selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
                            'focus:border-gray-500/50'
                          }`}
                          placeholder="e.g. Campaign Goals"
                        />
                      </div>
                    </div>
                                        {/* Predefined Link Only */}
                    <div className="grid grid-cols-1 mt-6 border-t border-app-border/40 pt-6">
                      <div className="space-y-4">
                        <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-app-dim">
                          <Link className="h-4 w-4" />
                          {language === 'en' ? 'Predefined Link' : 'رابط جاهز مسبق (Predefined Link)'}
                        </label>
                        <input 
                          type="url"
                          value={q.predefinedLink || ''}
                          onChange={(e) => {
                            const newPages = [...pages];
                            newPages[activePageIdx].questions[qIdx].predefinedLink = e.target.value;
                            updateBriefPages(newPages);
                          }}
                          className={`w-full rounded-2xl bg-app-card px-6 py-4 text-sm font-bold border-2 border-app-border outline-none transition-all placeholder:text-app-dim text-app-text text-left ${
                            selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
                            selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
                            'focus:border-gray-500/50'
                          }`}
                          placeholder="https://example.com"
                          dir="ltr"
                        />
                      </div>
                    </div>
                    <div className="mt-8 space-y-6 border-t border-app-border pt-8">
                      <label className="flex items-center gap-2 text-xs font-black uppercase tracking-[2px] text-app-dim">
                        <Columns className="h-4 w-4" />
                        {language === 'en' ? `Answer Fields (${q.answerElements?.length || 0})` : `حقول الإجابة المضافة (${q.answerElements?.length || 0})`}
                      </label>

                      <div className="space-y-6">
                        {(q.answerElements || []).map((el, elIdx) => {
                          const isChoice = el.type === 'choice';
                          const isMultiInput = el.type === 'multi_input';
                          const isCredentials = el.type === 'credentials';
                          const isNumber = el.type === 'number';

                          return (
                            <div 
                              key={el.id} 
                              className="relative rounded-3xl border border-app-border bg-app-card p-6 shadow-inner transition-all hover:border-blue-500/10 group/element"
                            >
                              {/* Element Header & Delete button */}
                              <div className="absolute left-4 top-4 z-10 flex items-center gap-2">
                                <span className="rounded-lg bg-app-surface px-3 py-1.5 text-[10px] font-bold text-app-muted uppercase tracking-wider border border-app-border">
                                  {answerTypes.find(t => t.id === el.type)?.name || el.type}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeAnswerElement(qIdx, el.id)}
                                  className="h-8 w-8 flex items-center justify-center rounded-lg bg-app-surface text-app-dim hover:text-rose-500 border border-app-border transition-all"
                                  title={language === 'en' ? 'Delete this field' : 'حذف هذا الحقل'}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>

                              {/* High-Fidelity Visual Representation */}
                              <div className="pt-8 pb-4">
                                {renderLiveAnswerElement(q.id, el, false, selectedCompany, q.predefinedLink)}
                              </div>

                              {/* Configuration Panel for Choice Options */}
                              {isChoice && (
                                <div className="mt-4 border-t border-app-border/40 pt-4 space-y-3">
                                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[1px] text-app-dim">
                                    <LayoutGrid className="h-3 w-3" />
                                    {language === 'en' ? 'Choice Options' : 'خيارات الإجابة (Options)'}
                                  </label>
                                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                    {(el.options || []).map((opt, optIdx) => (
                                      <div 
                                        key={optIdx} 
                                        className={`group/opt flex items-center gap-3 rounded-xl bg-app-surface p-2 border border-app-border transition-all ${
                                          selectedCompany === 'adzonaa' ? 'focus-within:border-amber-500/50' :
                                          selectedCompany === 'brinkaa' ? 'focus-within:border-blue-500/50' :
                                          'focus-within:border-gray-500/50'
                                        }`}
                                      >
                                        <button 
                                          type="button"
                                          onClick={() => removeElementOption(qIdx, elIdx, optIdx)}
                                          className="h-8 w-8 flex items-center justify-center rounded-lg bg-app-card text-app-dim hover:text-rose-500 transition-all"
                                        >
                                          <XCircle className="h-4 w-4" />
                                        </button>
                                        <input 
                                          type="text"
                                          value={opt}
                                          onChange={(e) => updateElementOption(qIdx, elIdx, optIdx, e.target.value)}
                                          className="flex-1 bg-transparent text-sm outline-none font-bold text-app-text"
                                        />
                                      </div>
                                    ))}
                                    <button 
                                      type="button"
                                      onClick={() => addElementOption(qIdx, elIdx)}
                                      className={`flex items-center justify-center gap-2 rounded-xl border border-dashed border-app-border p-3 text-xs font-bold text-app-dim transition-all ${
                                        selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30 hover:text-amber-500' :
                                        selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30 hover:text-blue-500' :
                                        'hover:border-gray-500/30 hover:text-gray-400'
                                      }`}
                                    >
                                      <Plus className="h-4 w-4" />
                                      {language === 'en' ? 'Add Option' : 'إضافة خيار'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Configuration Panel for Multi-Input Fields */}
                              {isMultiInput && (
                                <div className="mt-4 border-t border-app-border/40 pt-4 space-y-3">
                                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[1px] text-app-dim">
                                    <Columns className="h-3 w-3" />
                                    {language === 'en' ? 'Side-by-side Fields' : 'إعداد الحقول المتجاورة (Side-by-side Fields)'}
                                  </label>
                                  <div className="space-y-3">
                                    {(el.subFields || []).map((sub, subIdx) => (
                                      <div key={sub.id} className="space-y-3 bg-app-surface p-4 rounded-2xl border border-app-border relative group/sub">
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                                          <div className="space-y-1">
                                            <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Arabic Title' : 'العنوان بالعربية'}</span>
                                            <input 
                                              type="text"
                                              value={sub.labelAR}
                                              onChange={(e) => updateSubField(qIdx, elIdx, subIdx, 'labelAR', e.target.value)}
                                              className="w-full bg-app-card rounded-xl border border-app-border p-2.5 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text"
                                              placeholder={language === 'en' ? 'Arabic Title' : 'العنوان بالعربية'}
                                            />
                                          </div>
                                          <div className="space-y-1">
                                            <span className="text-[10px] font-bold text-app-dim">Title in English</span>
                                            <input 
                                              type="text"
                                              value={sub.labelEN}
                                              onChange={(e) => updateSubField(qIdx, elIdx, subIdx, 'labelEN', e.target.value)}
                                              className="w-full bg-app-card rounded-xl border border-app-border p-2.5 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text text-start"
                                              placeholder="Title in English"
                                            />
                                          </div>
                                          <div className="space-y-1">
                                            <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Field Type' : 'نوع الحقل (Type)'}</span>
                                            <select 
                                              value={sub.type}
                                              onChange={(e) => updateSubField(qIdx, elIdx, subIdx, 'type', e.target.value)}
                                              className="w-full bg-app-card rounded-xl border border-app-border p-2.5 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text"
                                            >
                                              <option value="text">{language === 'en' ? 'Text' : 'نص قصير (Text)'}</option>
                                              <option value="textarea">{language === 'en' ? 'Textarea' : 'نص طويل (Textarea)'}</option>
                                              <option value="number">{language === 'en' ? 'Number' : 'رقم (Number)'}</option>
                                              <option value="date">{language === 'en' ? 'Date' : 'تاريخ (Date)'}</option>
                                              <option value="link">{language === 'en' ? 'Link' : 'رابط (Link)'}</option>
                                              <option value="choice">{language === 'en' ? 'Choice' : 'اختيار من متعدد (Choice)'}</option>
                                              <option value="yesno">{language === 'en' ? 'Yes/No' : 'نعم / لا (Yes/No)'}</option>
                                              {/* Upload option removed as requested */}
                                              <option value="credentials">{language === 'en' ? 'Credentials' : 'بيانات حسابات (Credentials)'}</option>
                                              <option value="name_title">{language === 'en' ? 'Name & Title' : 'اسم ومسمى وظيفي (Name & Title)'}</option>
                                            </select>
                                          </div>
                                          <div className="flex items-center justify-end">
                                            <button 
                                              type="button"
                                              onClick={() => removeSubField(qIdx, elIdx, subIdx)}
                                              className="h-10 w-full md:w-12 flex items-center justify-center rounded-xl bg-app-card text-app-dim hover:text-rose-500 hover:bg-rose-500/10 transition-all font-bold text-xs gap-2"
                                            >
                                              <Trash2 className="h-4 w-4" />
                                              <span className="md:hidden">{language === 'en' ? 'Delete field' : 'حذف الحقل'}</span>
                                            </button>
                                          </div>
                                        </div>

                                        {sub.type === 'number' && (
                                          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-app-border/40">
                                            <div className="space-y-1">
                                              <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Min Limit' : 'الحد الأدنى (Min Limit)'}</span>
                                              <input 
                                                type="number"
                                                value={sub.min ?? ''}
                                                onChange={(e) => updateSubField(qIdx, elIdx, subIdx, 'min', e.target.value === '' ? '' : Number(e.target.value))}
                                                className="w-full bg-app-card rounded-xl border border-app-border p-2 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text"
                                                placeholder={language === 'en' ? 'Min' : 'الحد الأدنى'}
                                              />
                                            </div>
                                            <div className="space-y-1">
                                              <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Max Limit' : 'الحد الأقصى (Max Limit)'}</span>
                                              <input 
                                                type="number"
                                                value={sub.max ?? ''}
                                                onChange={(e) => updateSubField(qIdx, elIdx, subIdx, 'max', e.target.value === '' ? '' : Number(e.target.value))}
                                                className="w-full bg-app-card rounded-xl border border-app-border p-2 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text"
                                                placeholder={language === 'en' ? 'Max' : 'الحد الأقصى'}
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {/* Choice Options Editor for SubField */}
                                        {sub.type === 'choice' && (
                                          <div className="pt-2 border-t border-app-border/40 space-y-2">
                                            <span className="text-[10px] font-bold text-app-dim flex items-center gap-1.5">
                                              <LayoutGrid className="h-3 w-3" />
                                              {language === 'en' ? 'Choice Options' : 'خيارات الاختيار (Choice Options)'}
                                            </span>
                                            <div className="grid grid-cols-1 gap-2">
                                              {(sub.options || []).map((opt, optIdx) => (
                                                <div 
                                                  key={optIdx}
                                                  className="flex items-center gap-2 rounded-xl bg-app-card p-2 border border-app-border transition-all focus-within:border-blue-500/50"
                                                >
                                                  <button
                                                    type="button"
                                                    onClick={() => removeSubFieldOption(qIdx, elIdx, subIdx, optIdx)}
                                                    className="h-7 w-7 flex items-center justify-center rounded-lg bg-app-surface text-app-dim hover:text-rose-500 transition-all shrink-0"
                                                  >
                                                    <XCircle className="h-3.5 w-3.5" />
                                                  </button>
                                                  <input 
                                                    type="text"
                                                    value={opt}
                                                    onChange={(e) => updateSubFieldOption(qIdx, elIdx, subIdx, optIdx, e.target.value)}
                                                    className="flex-1 bg-transparent text-xs outline-none font-bold text-app-text"
                                                    placeholder={language === 'en' ? `Option ${optIdx + 1}` : `الخيار ${optIdx + 1}`}
                                                  />
                                                </div>
                                              ))}
                                              <button
                                                type="button"
                                                onClick={() => addSubFieldOption(qIdx, elIdx, subIdx)}
                                                className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-app-border p-2 text-[10px] font-bold text-app-dim hover:border-blue-500/30 hover:text-blue-500 transition-all"
                                              >
                                                <Plus className="h-3.5 w-3.5" />
                                                {language === 'en' ? 'Add Option' : 'إضافة خيار (Add Option)'}
                                              </button>
                                            </div>
                                          </div>
                                        )}

                                        {/* Credentials Platform Editor for SubField */}
                                        {sub.type === 'credentials' && (
                                          <div className="pt-2 border-t border-app-border/40 space-y-2">
                                            <span className="text-[10px] font-bold text-app-dim flex items-center gap-1.5">
                                              <KeyRound className="h-3 w-3" />
                                              {language === 'en' ? 'Platform Accounts' : 'حسابات المنصات (Platform Accounts)'}
                                            </span>
                                            <div className="space-y-3">
                                              {(sub.credentialEntries || []).map((cred, ceIdx) => {
                                                const isCustom = cred.platformType === 'custom' || !cred.platformType;
                                                return (
                                                  <div key={cred.id} className="bg-app-card p-3 rounded-xl border border-app-border space-y-2">
                                                    <div className="flex items-center justify-between">
                                                      <span className="text-[9px] font-bold text-app-dim">{language === 'en' ? 'Select Platform' : 'اختر المنصة'}</span>
                                                      <button
                                                        type="button"
                                                        onClick={() => removeSubFieldCredentialEntry(qIdx, elIdx, subIdx, ceIdx)}
                                                        className="h-6 flex items-center gap-1 px-2 rounded-lg text-app-dim hover:text-rose-500 hover:bg-rose-500/10 transition-all text-[9px] font-bold"
                                                      >
                                                        <Trash2 className="h-3 w-3" />
                                                        {language === 'en' ? 'Delete' : 'حذف'}
                                                      </button>
                                                    </div>
                                                    <select
                                                      value={cred.platformType || 'custom'}
                                                      onChange={(e) => {
                                                        const platformId = e.target.value;
                                                        const platform = SOCIAL_PLATFORMS.find(p => p.id === platformId);
                                                        if (platform) {
                                                          const newPages = [...pages];
                                                          const sf = newPages[activePageIdx].questions[qIdx].answerElements[elIdx].subFields?.[subIdx];
                                                          const entry = sf?.credentialEntries?.[ceIdx];
                                                          if (entry) {
                                                            entry.platformType = platformId;
                                                            if (platformId !== 'custom') {
                                                              entry.platformAR = platform.nameAR;
                                                              entry.platformEN = platform.nameEN;
                                                            }
                                                            updateBriefPages(newPages);
                                                          }
                                                        }
                                                      }}
                                                      className="w-full bg-app-surface rounded-xl border border-app-border p-2 text-xs font-bold outline-none text-app-text focus:border-blue-500/50"
                                                    >
                                                      {SOCIAL_PLATFORMS.map(p => (
                                                        <option key={p.id} value={p.id}>
                                                          {p.icon} {p.nameAR} — {p.nameEN}
                                                        </option>
                                                      ))}
                                                    </select>
                                                    {!isCustom && (
                                                      <div className="flex items-center gap-2 bg-app-surface rounded-lg p-2 border border-app-border/50">
                                                        {renderPlatformIcon(cred.platformType || 'custom', "h-4 w-4 shrink-0")}
                                                        <span className="text-[10px] font-bold text-app-text">{cred.platformEN}</span>
                                                      </div>
                                                    )}
                                                    {isCustom && (
                                                      <div className="grid grid-cols-2 gap-2">
                                                        <input
                                                          type="text"
                                                          value={cred.platformAR}
                                                          onChange={(e) => updateSubFieldCredentialEntry(qIdx, elIdx, subIdx, ceIdx, 'platformAR', e.target.value)}
                                                          className="w-full bg-app-surface rounded-lg border border-app-border p-2 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text"
                                                          placeholder={language === 'en' ? 'Platform name in Arabic' : 'اسم المنصة بالعربية'}
                                                        />
                                                        <input
                                                          type="text"
                                                          value={cred.platformEN}
                                                          onChange={(e) => updateSubFieldCredentialEntry(qIdx, elIdx, subIdx, ceIdx, 'platformEN', e.target.value)}
                                                          className="w-full bg-app-surface rounded-lg border border-app-border p-2 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text text-start"
                                                          placeholder="Platform name in English"
                                                        />
                                                      </div>
                                                    )}
                                                  </div>
                                                );
                                              })}
                                              <button
                                                type="button"
                                                onClick={() => addSubFieldCredentialEntry(qIdx, elIdx, subIdx)}
                                                className="flex items-center justify-center gap-1.5 w-full rounded-xl border border-dashed border-app-border p-2 text-[10px] font-bold text-app-dim hover:border-blue-500/30 hover:text-blue-500 transition-all"
                                              >
                                                <Plus className="h-3.5 w-3.5" />
                                                {language === 'en' ? 'Add Platform' : 'إضافة منصة (Add Platform)'}
                                              </button>
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                    <button 
                                      type="button"
                                      onClick={() => addSubField(qIdx, elIdx)}
                                      className={`flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-app-border p-3 text-xs font-bold text-app-dim transition-all ${
                                        selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30 hover:text-amber-500' :
                                        selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30 hover:text-blue-500' :
                                        'hover:border-gray-500/30 hover:text-gray-400'
                                      }`}
                                    >
                                      <Plus className="h-4 w-4" />
                                      {language === 'en' ? 'Add Subfield' : 'إضافة حقل فرعي'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Configuration Panel for Credentials */}
                              {isCredentials && (
                                <div className="mt-4 border-t border-app-border/40 pt-4 space-y-3">
                                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[1px] text-app-dim">
                                    <KeyRound className="h-3 w-3" />
                                    {language === 'en' ? 'Social Media Accounts Setup' : 'إعداد حسابات السوشيال ميديا (Social Media Accounts)'}
                                  </label>
                                  <div className="space-y-4">
                                    {(el.credentialEntries || []).map((cred, credIdx) => {
                                      const isCustomPlatform = cred.platformType === 'custom' || !cred.platformType;
                                      const selectedPlatform = SOCIAL_PLATFORMS.find(p => p.id === cred.platformType);
                                      return (
                                        <div key={cred.id} className="bg-app-surface p-5 rounded-2xl border border-app-border space-y-4">
                                          <div className="flex items-center justify-between">
                                            <span className="text-[10px] font-bold text-app-dim uppercase tracking-wider">{language === 'en' ? 'Select Platform' : 'اختر المنصة'}</span>
                                            <button 
                                              type="button"
                                              onClick={() => removeCredentialEntry(qIdx, elIdx, credIdx)}
                                              className="h-8 flex items-center justify-center rounded-lg bg-app-card text-app-dim hover:text-rose-500 hover:bg-rose-500/10 transition-all text-[10px] font-bold gap-1.5 px-3 border border-app-border"
                                            >
                                              <Trash2 className="h-3.5 w-3.5" />
                                              {language === 'en' ? 'Delete' : 'حذف'}
                                            </button>
                                          </div>
                                          <select 
                                            value={cred.platformType || 'custom'}
                                            onChange={(e) => {
                                              const platformId = e.target.value;
                                              const platform = SOCIAL_PLATFORMS.find(p => p.id === platformId);
                                              if (platform) {
                                                const newPages = [...pages];
                                                const entry = newPages[activePageIdx].questions[qIdx].answerElements[elIdx].credentialEntries?.[credIdx];
                                                if (entry) {
                                                  entry.platformType = platformId;
                                                  if (platformId !== 'custom') {
                                                    entry.platformAR = platform.nameAR;
                                                    entry.platformEN = platform.nameEN;
                                                  }
                                                  updateBriefPages(newPages);
                                                }
                                              }
                                            }}
                                            className={`w-full bg-app-card rounded-xl border border-app-border p-3 text-sm font-bold outline-none text-app-text transition-all ${
                                              selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
                                              selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
                                              'focus:border-gray-500/50'
                                            }`}
                                          >
                                            {SOCIAL_PLATFORMS.map(p => (
                                              <option key={p.id} value={p.id}>
                                                {p.icon} {p.nameAR} — {p.nameEN}
                                              </option>
                                            ))}
                                          </select>
                                          {!isCustomPlatform && selectedPlatform && (
                                            <div className="flex items-center gap-3 bg-app-card rounded-xl p-3 border border-app-border/50">
                                              {renderPlatformIcon(cred.platformType || 'custom', "h-6 w-6 shrink-0")}
                                              <div>
                                                <p className="text-xs font-bold text-app-text">{cred.platformAR}</p>
                                                <p className="text-[10px] text-app-dim">{cred.platformEN}</p>
                                              </div>
                                            </div>
                                          )}
                                          {isCustomPlatform && (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                              <div className="space-y-1">
                                                <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Platform Name in Arabic' : 'اسم المنصة بالعربية'}</span>
                                                <input 
                                                  type="text"
                                                  value={cred.platformAR}
                                                  onChange={(e) => updateCredentialEntry(qIdx, elIdx, credIdx, 'platformAR', e.target.value)}
                                                  className="w-full bg-app-card rounded-xl border border-app-border p-2.5 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text"
                                                  placeholder={language === 'en' ? 'Enter platform name in Arabic' : 'أدخل اسم المنصة بالعربية'}
                                                />
                                              </div>
                                              <div className="space-y-1">
                                                <span className="text-[10px] font-bold text-app-dim">Platform Name in English</span>
                                                <input 
                                                  type="text"
                                                  value={cred.platformEN}
                                                  onChange={(e) => updateCredentialEntry(qIdx, elIdx, credIdx, 'platformEN', e.target.value)}
                                                  className="w-full bg-app-card rounded-xl border border-app-border p-2.5 text-xs font-bold outline-none focus:border-blue-500/50 text-app-text text-start"
                                                  placeholder="Enter platform name in English"
                                                />
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                    <button 
                                      type="button"
                                      onClick={() => addCredentialEntry(qIdx, elIdx)}
                                      className={`flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-app-border p-3 text-xs font-bold text-app-dim transition-all ${
                                        selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30 hover:text-amber-500' :
                                        selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30 hover:text-blue-500' :
                                        'hover:border-gray-500/30 hover:text-gray-400'
                                      }`}
                                    >
                                      <Plus className="h-4 w-4" />
                                      {language === 'en' ? 'Add Another Platform Account' : 'إضافة منصة حساب أخرى'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Configuration Panel for Number Limits */}
                              {isNumber && (
                                <div className="mt-4 border-t border-app-border/40 pt-4 space-y-3">
                                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[1px] text-app-dim">
                                    <Hash className="h-3 w-3" />
                                    {language === 'en' ? 'Number Limits - Optional' : 'حدود الأرقام — اختياري (Number Limits — Optional)'}
                                  </label>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="bg-app-surface p-4 rounded-2xl border border-app-border space-y-2">
                                      <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Minimum' : 'الحد الأدنى (Minimum)'}</span>
                                      <input 
                                        type="number"
                                        value={el.min ?? ''}
                                        onChange={(e) => updateNumberLimit(qIdx, elIdx, 'min', e.target.value)}
                                        className={`w-full bg-app-card rounded-xl border border-app-border p-2.5 text-xs font-bold outline-none text-app-text transition-all ${
                                          selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
                                          selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
                                          'focus:border-gray-500/50'
                                        }`}
                                        placeholder={language === 'en' ? 'Optional - e.g. 0' : 'اختياري — مثلاً: 0'}
                                      />
                                    </div>
                                    <div className="bg-app-surface p-4 rounded-2xl border border-app-border space-y-2">
                                      <span className="text-[10px] font-bold text-app-dim">{language === 'en' ? 'Maximum' : 'الحد الأقصى (Maximum)'}</span>
                                      <input 
                                        type="number"
                                        value={el.max ?? ''}
                                        onChange={(e) => updateNumberLimit(qIdx, elIdx, 'max', e.target.value)}
                                        className={`w-full bg-app-card rounded-xl border border-app-border p-2.5 text-xs font-bold outline-none text-app-text transition-all ${
                                          selectedCompany === 'adzonaa' ? 'focus:border-amber-500/50' :
                                          selectedCompany === 'brinkaa' ? 'focus:border-blue-500/50' :
                                          'focus:border-gray-500/50'
                                        }`}
                                        placeholder={language === 'en' ? 'Optional - e.g. 100' : 'اختياري — مثلاً: 100'}
                                      />
                                    </div>
                                  </div>
                                  {((el.min !== '' && el.min !== undefined) || (el.max !== '' && el.max !== undefined)) && (
                                    <div className="flex gap-2 text-[10px] font-bold text-app-dim px-1 mt-2">
                                      {el.min !== '' && el.min !== undefined && <span className="bg-app-card px-2.5 py-1 rounded-lg border border-app-border">{language === 'en' ? `Min: ${el.min}` : `الحد الأدنى: ${el.min}`}</span>}
                                      {el.max !== '' && el.max !== undefined && <span className="bg-app-card px-2.5 py-1 rounded-lg border border-app-border">{language === 'en' ? `Max: ${el.max}` : `الحد الأقصى: ${el.max}`}</span>}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Element Adder Buttons Bar */}
                      <div className="mt-6 border-t border-app-border/40 pt-6 space-y-3">
                        <label className="block text-xs font-black uppercase tracking-[1px] text-app-dim text-start">
                          {language === 'en' ? 'Add new answer field to this question (Add Answer Field)' : 'إضافة حقل إجابة جديد لهذا السؤال (Add Answer Field)'}
                        </label>
                        <div className="flex flex-wrap gap-2 justify-start">
                          {answerTypes.map((type) => {
                            const Icon = type.icon;
                            return (
                              <button
                                key={type.id}
                                type="button"
                                onClick={() => addAnswerElement(qIdx, type.id)}
                                className={`flex items-center gap-2 rounded-xl bg-app-card px-4 py-2.5 text-xs font-bold text-app-text ring-1 ring-app-border hover:bg-app-card2 transition-all border border-app-border ${
                                  selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30 hover:text-amber-500' :
                                  selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30 hover:text-blue-500' :
                                  'hover:border-gray-500/30 hover:text-gray-400'
                                }`}
                                title={type.desc}
                              >
                                <Icon className="h-4 w-4 shrink-0" />
                                <span>{type.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 flex items-center justify-between border-t border-app-border pt-6">
                      <div className="flex items-center gap-4">
                        <button 
                          type="button"
                          onClick={() => {
                            const newPages = [...pages];
                            newPages[activePageIdx].questions[qIdx].required = !newPages[activePageIdx].questions[qIdx].required;
                            updateBriefPages(newPages);
                          }}
                          className="flex items-center gap-2 group/req"
                        >
                          <div className={`h-5 w-5 rounded-lg border transition-all flex items-center justify-center ${q.required ? 'bg-blue-600 border-blue-600' : 'border-app-border bg-app-surface'}`}>
                             {q.required && <Plus className="h-3 w-3 rotate-45 text-white" />}
                          </div>
                          <span className={`text-xs font-bold transition-colors ${q.required ? 'text-app-text font-black' : 'text-app-dim'}`}>{language === 'en' ? 'Required' : 'مطلوب'}</span>
                        </button>
                      </div>
                      
                      <div className="flex items-center gap-3">
                        <button 
                          type="button"
                          onClick={() => duplicateQuestion(q)}
                          className={`h-10 w-10 flex items-center justify-center rounded-xl bg-app-surface text-app-muted hover:text-app-text transition-all opacity-0 group-hover:opacity-100 ring-1 ring-app-border ${
                            selectedCompany === 'adzonaa' ? 'hover:text-amber-500 hover:bg-amber-500/10' :
                            selectedCompany === 'brinkaa' ? 'hover:text-blue-500 hover:bg-blue-500/10' :
                            'hover:text-gray-400 hover:bg-gray-500/10'
                          }`}
                          title={language === 'en' ? 'Copy Question' : 'نسخ السؤال'}
                        >
                          <Copy className="h-5 w-5" />
                        </button>
                        <button 
                          type="button"
                          onClick={() => deleteQuestion(q.id)}
                          className="h-10 w-10 flex items-center justify-center rounded-xl bg-app-surface text-app-muted hover:text-rose-500 hover:bg-rose-500/10 transition-all opacity-0 group-hover:opacity-100 ring-1 ring-app-border"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {pages[activePageIdx]?.questions.length === 0 ? (
                <button 
                  type="button"
                  onClick={addNewQuestion}
                  className={`flex w-full flex-col items-center justify-center rounded-[3rem] border-2 border-dashed border-app-border py-24 text-center transition-all hover:bg-app-card2 ${
                    selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30' :
                    selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30' :
                    'hover:border-gray-500/30'
                  }`}
                >
                  <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-app-card text-app-dim shadow-xl ring-1 ring-app-border">
                    <Plus className={`h-10 w-10 ${
                      selectedCompany === 'adzonaa' ? 'text-amber-500' :
                      selectedCompany === 'brinkaa' ? 'text-blue-500' :
                      'text-gray-400'
                    }`} />
                  </div>
                  <h4 className="text-xl font-bold text-app-muted">{language === 'en' ? 'This page is empty' : 'هذه الصفحة فارغة'}</h4>
                  <p className="mt-2 text-app-dim text-sm">{language === 'en' ? 'Click here to add first question (Short Text)' : 'اضغط هنا لإضافة أول سؤال (نص قصير)'}</p>
                </button>
              ) : (
                <button 
                  type="button"
                  onClick={addNewQuestion}
                  className={`flex w-full items-center justify-center gap-3 rounded-[2rem] border-2 border-dashed border-app-border py-6 hover:bg-app-card transition-all ${
                    selectedCompany === 'adzonaa' ? 'hover:border-amber-500/30 text-amber-500/70 hover:text-amber-500' :
                    selectedCompany === 'brinkaa' ? 'hover:border-blue-500/30 text-blue-500/70 hover:text-blue-500' :
                    'hover:border-gray-500/30 text-gray-400/70 hover:text-gray-400'
                  }`}
                >
                  <Plus className="h-5 w-5" />
                  <span className="font-black text-base">{language === 'en' ? 'Add New Question' : 'إضافة سؤال جديد (Add New Question)'}</span>
                </button>
              )}
              <div ref={scrollRef} className="h-1" />
            </div>
          </div>
        </div>
      </div>
  );
}
