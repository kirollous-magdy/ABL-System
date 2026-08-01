import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  Clock, 
  Plus, 
  Settings, 
  Trash2, 
  MessageCircle, 
  Search,
  Filter,
  ArrowUpRight,
  Download
} from 'lucide-react';
import { apiService, ActivityData } from '@/src/services/api';
import { useLanguage } from '../context/LanguageContext';

export default function ActivityLog() {
  const { language, t } = useLanguage();
  const [activitiesList, setActivitiesList] = useState<ActivityData[]>([]);

  useEffect(() => {
    apiService.getActivities().then(data => {
      setActivitiesList(data);
    }).catch(error => {
      console.error('Unable to load activities.', error);
      setActivitiesList([]);
    });
  }, []);

  const getIcon = (type: string) => {
    switch (type) {
      case 'create': return <Plus className="h-4 w-4 text-emerald-500" />;
      case 'update': return <Settings className="h-4 w-4 text-blue-500" />;
      case 'delete': return <Trash2 className="h-4 w-4 text-rose-500" />;
      case 'comment': return <MessageCircle className="h-4 w-4 text-cyan-500" />;
      default: return <Clock className="h-4 w-4 text-amber-500" />;
    }
  };

  return (
    <div className="space-y-12" dir={language === 'en' ? 'ltr' : 'rtl'}>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-app-text">{t("سجل النشاط (Timeline)")}</h1>
          <p className="mt-2 text-lg text-app-muted">{t("متابعة وتسجيل كافة التحركات على النظام لضمان أعلى معايير الجودة.")}</p>
        </div>
        <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
          <div className="flex h-12 w-full items-center gap-3 rounded-2xl border border-app-border bg-app-card px-4 transition-all focus-within:bg-app-card2 sm:w-64">
             <Search className="h-4 w-4 text-app-dim" />
             <input type="text" placeholder={t("البحث في السجلات...")} className="bg-transparent text-sm outline-none text-app-text placeholder:text-app-dim" />
          </div>
          <button className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-app-surface px-6 font-bold text-app-muted transition-all hover:text-app-text ring-1 ring-app-border">
            <Download className="h-5 w-5" />
            {t("تحميل تقرير")}
          </button>
        </div>
      </div>

      <div className="relative">
        {/* Vertical Line */}
        <div className={`absolute top-0 ${language === 'en' ? 'left-10 md:left-12' : 'right-10 md:right-12'} bottom-0 w-px bg-app-border`} />
        
        <div className="space-y-10">
          {activitiesList.map((activity, i) => (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: language === 'en' ? -20 : 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className={`relative ${language === 'en' ? 'pl-20 md:pl-24' : 'pr-20 md:pr-24'}`}
            >
              {/* Timeline Dot */}
              <div className={`absolute ${language === 'en' ? 'left-7 md:left-9' : 'right-7 md:right-9'} top-0 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-app-bg ring-4 ring-app-border md:h-7 md:w-7`}>
                <div className={`h-2 w-2 rounded-full md:h-2.5 md:w-2.5 ${
                  activity.companyId === 'adzonaa' ? 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.8)]' :
                  activity.companyId === 'brinkaa' ? 'bg-blue-600 shadow-[0_0_12px_rgba(59,130,246,0.8)]' :
                  activity.companyId === 'logfilm' ? 'bg-gray-500 shadow-[0_0_12px_rgba(107,114,128,0.8)]' :
                  'bg-teal-500 shadow-[0_0_12px_rgba(20,184,166,0.8)]'
                }`} />
              </div>

              <div className={`group rounded-[3rem] border border-app-border bg-app-card p-8 transition-all hover:bg-app-card2 shadow-2xl relative overflow-hidden ${
                activity.companyId === 'adzonaa' ? 'hover:border-amber-500/20' :
                activity.companyId === 'brinkaa' ? 'hover:border-blue-500/20' :
                'hover:border-gray-500/20'
              }`}>
                 <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-6">
                       <div className="relative">
                          <div className={`h-16 w-16 rounded-2xl p-0.5 shadow-lg ${
                            activity.companyId === 'adzonaa' ? 'bg-gradient-to-br from-amber-400 to-amber-600' :
                            activity.companyId === 'brinkaa' ? 'bg-gradient-to-br from-blue-500 to-indigo-600' :
                            'bg-gradient-to-br from-gray-400 to-gray-600'
                          }`}>
                             <div className="h-full w-full rounded-[0.9rem] bg-app-surface p-0.5 overflow-hidden text-white flex items-center justify-center">
                                <img 
                                  src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${activity.user}`}
                                  className="h-full w-full rounded-[0.7rem] object-cover"
                                  referrerPolicy="no-referrer"
                                  alt={activity.user}
                                />
                             </div>
                          </div>
                          <div className={`absolute -bottom-2 ${language === 'en' ? '-left-2' : '-right-2'} flex h-9 w-9 items-center justify-center rounded-xl bg-app-surface border-2 border-app-card shadow-xl`}>
                             {getIcon(activity.type)}
                          </div>
                       </div>
                       
                       <div className="space-y-1">
                          <div className="flex items-center gap-3">
                             <h4 className="text-xl font-black text-app-text">{activity.user}</h4>
                             <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg border ${
                               activity.companyId === 'adzonaa' ? 'text-amber-500 bg-amber-500/5 border-amber-500/10' :
                               activity.companyId === 'brinkaa' ? 'text-blue-500 bg-blue-500/5 border-blue-400/10' :
                               'text-gray-400 bg-gray-500/5 border-gray-400/10'
                             }`}>{activity.type}</span>
                          </div>
                          <p className="text-lg text-app-muted">
                            {activity.action} <span className="font-bold text-app-text tracking-tight">[{activity.details}]</span>
                          </p>
                       </div>
                    </div>

                    <div className="flex items-center justify-between gap-8 border-t border-app-border pt-6 md:border-t-0 md:pt-0">
                       <div className="flex items-center gap-3 text-xs font-black uppercase tracking-widest text-app-dim">
                          <Clock className="h-4 w-4" />
                          {activity.time}
                       </div>
                       <button className="h-12 w-12 flex items-center justify-center rounded-2xl bg-app-surface text-app-muted hover:text-app-text hover:bg-app-bg transition-all opacity-0 group-hover:opacity-100">
                          <ArrowUpRight className="h-5 w-5" />
                       </button>
                    </div>
                 </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
