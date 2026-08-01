import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileText, Clock, Search, ExternalLink, Calendar, Users, Sliders } from 'lucide-react';
import { apiService, BriefSubmissionData, MemberData } from '../services/api';
import { COMPANIES } from '../constants';
import { useLanguage } from '../context/LanguageContext';
import { useAlert } from '../context/AlertContext';
import { escapeHtml, linkifyHtml, sanitizeHttpUrl } from '../utils/safeContent';

interface TeamBriefsProps {
  currentUser: MemberData | null;
}

export default function TeamBriefs({ currentUser }: TeamBriefsProps) {
  const { language, t } = useLanguage();
  const { showAlert } = useAlert();
  const [activeCompanyTab, setActiveCompanyTab] = useState("adzonaa");
  const [submissions, setSubmissions] = useState<BriefSubmissionData[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<BriefSubmissionData | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const userTeamId = currentUser?.teamId || ""; 

  useEffect(() => {
    let lastSubmissionsRaw: string | null | undefined;
    const loadSubmissions = async () => {
      const raw = localStorage.getItem('adzona_cache_brief_submissions');
      if (raw === lastSubmissionsRaw) return;
      lastSubmissionsRaw = raw;
      const allSubs = await apiService.getBriefSubmissions();
      // Filter submissions that were forwarded to this user's team
      const teamSubs = allSubs.filter(sub => 
        sub.forwardedTo && sub.forwardedTo.includes(userTeamId)
      );
      setSubmissions(teamSubs);
    };

    loadSubmissions();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'adzona_cache_brief_submissions') loadSubmissions();
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) loadSubmissions();
    };
    const interval = setInterval(() => {
      if (!document.hidden) loadSubmissions();
    }, 10000);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [userTeamId]);

  const getPlatformLabel = (teamId: string) => {
    switch (teamId) {
      case 'studio': return 'Studio';
      case 'videos': return 'Videos';
      case 'content': return 'Content';
      case 'media-buyers': return 'Media Buyers';
      default: return teamId;
    }
  };

  const filteredSubs = submissions.filter(sub => {
    // Company tab filter
    if (sub.companyId !== activeCompanyTab) return false;
    // Search query filter
    const matchesSearch = 
      sub.briefTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.clientName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const getThemeColors = (companyId: string) => {
    switch (companyId) {
      case "adzonaa":
        return {
          primary: "amber-500",
          bg: "bg-amber-500",
          text: "text-amber-500",
          border: "border-amber-500/30",
          accentShadow: "shadow-amber-500/10",
        };
      case "brinkaa":
        return {
          primary: "blue-500",
          bg: "bg-blue-500",
          text: "text-blue-500",
          border: "border-blue-500/30",
          accentShadow: "shadow-blue-500/10",
        };
      default:
        return {
          primary: "gray-500",
          bg: "bg-gray-500",
          text: "text-gray-500",
          border: "border-gray-500/30",
          accentShadow: "shadow-gray-500/10",
        };
    }
  };

  const theme = getThemeColors(activeCompanyTab);

  const handleDownloadBriefWord = (sub: any) => {
    if (!sub) return;
    const answersHtml = Object.entries(sub.answers).map(([key, val]) => {
      let displayVal = "";
      if (typeof val === 'object' && val !== null) {
        displayVal = Object.entries(val).map(([k, v]) => `${k}: ${v}`).join("\n");
      } else {
        displayVal = String(val);
      }

      const displayValWithLinks = linkifyHtml(displayVal).replaceAll('\n', '<br/>');

      return `
        <div style="margin-bottom: 20px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
          <div style="font-size: 10px; font-weight: bold; color: #64748b; margin-bottom: 5px; text-transform: uppercase;">
            ${escapeHtml(key.replace(/_/g, " ").toUpperCase())}
          </div>
          <div style="font-size: 14px; font-weight: bold; color: #1e293b; line-height: 1.6; white-space: pre-wrap;">
            ${displayValWithLinks}
          </div>
        </div>
      `;
    }).join("");

    const htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40' dir="rtl">
      <head>
         <title>بريف: ${escapeHtml(sub.briefTitle)}</title>
        <meta charset="utf-8">
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 40px;
            background: #ffffff;
            color: #0f172a;
          }
          .header {
            border-bottom: 3px solid #3b82f6;
            padding-bottom: 15px;
            margin-bottom: 30px;
          }
          .title {
            font-size: 24px;
            font-weight: bold;
            color: #1e3a8a;
            margin: 0;
          }
          .meta {
            font-size: 12px;
            color: #64748b;
            margin-top: 5px;
            font-weight: bold;
          }
          a {
            color: #2563eb;
            text-decoration: underline;
          }
        </style>
      </head>
      <body>
        <div class="header">
           <h1 class="title">بريف: ${escapeHtml(sub.briefTitle)}</h1>
          <div class="meta">
             العميل: ${escapeHtml(sub.clientName)} &nbsp;|&nbsp; تاريخ التقديم: ${escapeHtml(new Date(sub.submittedAt).toLocaleString('ar-EG'))}
          </div>
        </div>
        <div>
          ${answersHtml}
        </div>
      </body>
      </html>
    `;

    const blob = new Blob([String.fromCharCode(0xFEFF) + htmlContent], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Brief_${sub.clientName.replace(/\s+/g, '_')}_${sub.briefTitle.replace(/\s+/g, '_')}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadBriefPDF = async (sub: BriefSubmissionData) => {
    if (!sub) return;
    const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
      import('jspdf'),
      import('html2canvas'),
    ]);

    // Create a temporary container offscreen
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.top = '-9999px';
    container.style.left = '-9999px';
    container.style.width = '700px';
    container.style.padding = '40px';
    container.style.backgroundColor = '#0b0f19'; // App-card-like dark color
    container.style.color = '#ffffff';
    container.style.fontFamily = 'Cairo, sans-serif';
    container.dir = language === 'en' ? 'ltr' : 'rtl';
    container.className = 'rounded-[2rem] border border-gray-800';

    const headerHtml = `
      <div style="border-bottom: 2px solid #3b82f6; padding-bottom: 15px; margin-bottom: 30px;">
        <h1 style="font-size: 24px; font-weight: 900; margin: 0; color: #3b82f6;">
          ${language === 'en' ? `Brief: ${escapeHtml(sub.briefTitle)}` : `بريف: ${escapeHtml(sub.briefTitle)}`}
        </h1>
        <div style="font-size: 12px; color: #94a3b8; margin-top: 5px; font-weight: 700;">
          ${language === 'en' 
            ? `Client: ${escapeHtml(sub.clientName)} | Submitted At: ${escapeHtml(new Date(sub.submittedAt).toLocaleString('en-US'))}` 
            : `العميل: ${escapeHtml(sub.clientName)} | تاريخ التقديم: ${escapeHtml(new Date(sub.submittedAt).toLocaleString('ar-EG'))}`}
        </div>
      </div>
    `;

    const answersHtml = Object.entries(sub.answers).map(([key, val]: [string, any]) => {
      let displayVal = "";
      if (typeof val === 'object' && val !== null) {
        displayVal = Object.entries(val).map(([k, v]) => `${k}: ${v}`).join("\n");
      } else {
        displayVal = String(val);
      }

      return `
        <div style="margin-bottom: 20px; padding: 15px; border: 1px solid #1e293b; border-radius: 12px; background-color: #0f172a;">
          <div style="font-size: 10px; font-weight: 800; color: #94a3b8; margin-bottom: 5px; text-transform: uppercase;">
            ${escapeHtml(key.replace(/_/g, " ").toUpperCase())}
          </div>
          <div style="font-size: 13px; font-weight: 700; color: #f1f5f9; line-height: 1.6; white-space: pre-wrap;">
            ${escapeHtml(displayVal)}
          </div>
        </div>
      `;
    }).join("");

    container.innerHTML = headerHtml + `<div>${answersHtml}</div>`;
    document.body.appendChild(container);

    try {
      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#0b0f19'
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      pdf.save(`Brief_${sub.clientName.replace(/\s+/g, '_')}_${sub.briefTitle.replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error(err);
      showAlert('Failed to generate PDF. Please try again.');
    } finally {
      document.body.removeChild(container);
    }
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
            href={sanitizeHttpUrl(part) || undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:text-blue-400 hover:underline break-all inline-flex items-center gap-0.5 font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            {part} <ExternalLink className="h-3 w-3 shrink-0 inline" />
          </a>
        );
      }
      return part;
    });
  };

  return (
    <div className="space-y-8 text-start" dir={language === 'en' ? 'ltr' : 'rtl'}>
      {/* Header */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-app-text italic">
            {t("بريفات العملاء (Client Briefs)")}
          </h1>
          <p className="mt-2 text-base text-app-muted">
            {t("مستودع البريفات المرسلة من العملاء لشركة")} <span className="font-extrabold text-app-text">{getPlatformLabel(userTeamId)}</span> {t("للمراجعة والتنفيذ.")}
          </p>
        </div>

        <div className="flex w-full items-center gap-3 lg:w-auto">
          <div className="flex h-12 w-full items-center gap-3 rounded-2xl border border-app-border bg-app-card px-4 focus-within:ring-2 focus-within:ring-app-text/10 transition-all sm:w-80 lg:w-64">
            <Search className="h-4 w-4 text-app-dim" />
            <input
              type="text"
              placeholder={t("ابحث عن بريف أو عميل...")}
              className="bg-transparent text-sm font-bold outline-none text-app-text placeholder:text-app-dim w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Primary Tabs */}
      <div className="grid grid-cols-1 gap-4 border-b border-app-border pb-6 sm:grid-cols-3">
        {COMPANIES.map((company) => {
          const isSelected = activeCompanyTab === company.id;
          const companyTheme = getThemeColors(company.id);
          
          return (
            <button
              key={company.id}
              onClick={() => setActiveCompanyTab(company.id)}
              className={`py-4 rounded-2xl font-black text-sm uppercase tracking-wider transition-all flex flex-col items-center justify-center gap-2 border ${
                isSelected
                  ? `${companyTheme.bg} text-app-bg ${companyTheme.border} shadow-lg scale-[1.02]`
                  : "bg-app-card text-app-muted border-app-border hover:text-app-text hover:bg-app-card2"
              }`}
            >
              <div className="flex items-center gap-2">
                <img src={company.logo} alt={company.name} className="h-8 w-8 object-contain rounded scale-125 bg-slate-950 border border-slate-800 p-1 rounded-xl shadow-md" />
                <span>{company.name}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Grid of forwarded Briefs */}
      {filteredSubs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSubs.map((sub) => (
            <motion.div
              key={sub.id}
              whileHover={{ y: -5 }}
              className="rounded-[2.5rem] border border-app-border bg-app-card p-6 flex flex-col justify-between gap-5 shadow-lg relative overflow-hidden transition-all hover:bg-app-card2"
            >
              <div className="absolute top-0 right-0 h-1.5 w-full bg-indigo-500 opacity-80" />
              
              <div className="space-y-3">
                <span className="inline-block text-[9px] font-black uppercase bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-0.5 rounded-lg">
                  {sub.clientName}
                </span>
                <h4 className="font-extrabold text-base text-app-text line-clamp-2">
                  {sub.briefTitle}
                </h4>
              </div>

              <div className="border-t border-app-border/45 pt-4 text-xs text-app-muted font-bold font-sans space-y-1">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4.5 w-4.5 text-indigo-400" />
                  <span>{t("تاريخ التقديم:")} {new Date(sub.submittedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-EG', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-app-border/20">
                <button
                  onClick={() => setSelectedSubmission(sub)}
                  className="flex-1 h-11 rounded-xl bg-app-surface border border-app-border hover:bg-app-bg text-[11px] font-black text-app-text flex items-center justify-center gap-1.5 transition-all shadow-sm"
                >
                  <Search className="h-4 w-4" />
                  {t("عرض الإجابات")}
                </button>
                <button
                  onClick={() => handleDownloadBriefPDF(sub)}
                  className="px-3.5 h-11 rounded-xl bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition-all"
                >
                  <FileText className="h-4 w-4" />
                  PDF
                </button>
                <button
                  onClick={() => handleDownloadBriefWord(sub)}
                  className="px-3.5 h-11 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition-all"
                >
                  <FileText className="h-4 w-4" />
                  Word
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="py-32 text-center rounded-[2.5rem] border-2 border-dashed border-app-border opacity-50 bg-app-card/30">
          <FileText className="h-14 w-14 mx-auto mb-4 text-app-dim" />
          <p className="text-lg font-black text-app-muted uppercase tracking-[2px]">
            {t("لا يوجد بريفات موجهة لهذا القسم حالياً")}
          </p>
        </div>
      )}

      {/* Answers Display Modal */}
      <AnimatePresence>
        {selectedSubmission && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xl" dir={language === 'en' ? 'ltr' : 'rtl'}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedSubmission(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.96, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 15 }}
              className="relative w-full max-w-2xl rounded-[2rem] border border-app-border bg-app-card p-5 sm:rounded-[3rem] sm:p-8 md:p-10 shadow-2xl text-app-text text-start overflow-y-auto max-h-[calc(100dvh-1.5rem)]"
            >
              <div>
                <h3 className="text-2xl font-black text-app-text">{t("إجابات البريف:")} {selectedSubmission.briefTitle}</h3>
                <p className="text-xs text-app-muted mt-1">{t("المقدم من العميل:")} {selectedSubmission.clientName} {t("في")} {new Date(selectedSubmission.submittedAt).toLocaleString(language === 'en' ? 'en-US' : 'ar-EG')}</p>

                <div className="mt-6 space-y-6 border-t border-app-border/40 pt-6">
                  {Object.entries(selectedSubmission.answers).map(([key, val]: [string, any]) => {
                    let displayVal = "";
                    if (typeof val === 'object' && val !== null) {
                      displayVal = JSON.stringify(val, null, 2);
                    } else {
                      displayVal = String(val);
                    }

                    return (
                      <div key={key} className="space-y-1.5 p-4 rounded-xl bg-app-surface/45 border border-app-border/40 text-start">
                        <label className="text-[10px] font-black uppercase tracking-wider text-app-dim block">
                          {t("حقل إجابة:")} {key.replace(/_/g, " ").toUpperCase()}
                        </label>
                        {typeof val === 'object' && val !== null ? (
                          <div className="text-xs font-mono bg-slate-950 p-3 rounded-lg text-left" dir="ltr">
                            {Object.entries(val).map(([subK, subV]: [string, any]) => (
                              <div key={subK}>
                                {subK}: {typeof subV === 'object' ? JSON.stringify(subV) : String(subV)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm font-bold text-app-text whitespace-pre-wrap leading-relaxed">{renderTextWithLinks(displayVal)}</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-3 pt-6 border-t border-app-border/40 mt-8">
                  <button
                    type="button"
                    onClick={() => setSelectedSubmission(null)}
                    className="w-full h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                  >
                    {t("إغلاق المراجعة")}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
