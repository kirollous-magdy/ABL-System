import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check, X, AlertTriangle, HelpCircle } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { AlertType, inferAlertType } from "../context/AlertContext";

interface AlertProps {
  open: boolean;
  title?: string;
  message: string;
  onClose: () => void;
  type?: AlertType;
}

export const CustomAlert: React.FC<AlertProps> = ({ open, title, message, onClose, type }) => {
  const { language, t } = useLanguage();
  const alertType = type || inferAlertType(message);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className={`bg-app-card border border-app-border rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-8 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar shadow-2xl space-y-5 text-app-text ${language === 'en' ? 'text-left' : 'text-start'} relative`}
          >
            <div className={`absolute top-0 right-0 h-1.5 w-full ${alertType === 'success' ? 'bg-emerald-500' : alertType === 'error' ? 'bg-rose-500' : alertType === 'warning' ? 'bg-amber-500' : 'bg-blue-500'}`} />
            
            <div className="flex items-center gap-3 border-b border-app-border/40 pb-3">
              <div className={`h-9 w-9 rounded-full border flex items-center justify-center shrink-0 ${alertType === 'success' ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-500' : alertType === 'error' ? 'border-rose-500/20 bg-rose-500/10 text-rose-500' : alertType === 'warning' ? 'border-amber-500/20 bg-amber-500/10 text-amber-500' : 'border-blue-500/20 bg-blue-500/10 text-blue-500'}`}>
                {alertType === 'success' ? <Check className="h-5 w-5" /> : alertType === 'warning' ? <AlertTriangle className="h-5 w-5" /> : <X className="h-5 w-5" />}
              </div>
              <h4 className="font-extrabold text-sm text-app-text">
                {title || (language === 'en' ? alertType === 'success' ? 'Success' : alertType === 'error' ? 'Action failed' : alertType === 'warning' ? 'Warning' : 'Notice' : alertType === 'success' ? 'تم بنجاح' : alertType === 'error' ? 'لم تتم العملية' : alertType === 'warning' ? 'تحذير' : t("تنبيه"))}
              </h4>
            </div>

            <p className="text-xs font-bold leading-relaxed text-app-muted font-sans whitespace-pre-wrap">
              {message}
            </p>

            <div className="pt-2">
              <button
                onClick={onClose}
                className={`w-full h-11 rounded-xl text-white font-black text-xs shadow-lg transition-all cursor-pointer font-sans ${alertType === 'success' ? 'bg-emerald-600 hover:bg-emerald-500' : alertType === 'error' ? 'bg-rose-600 hover:bg-rose-500' : alertType === 'warning' ? 'bg-amber-600 hover:bg-amber-500' : 'bg-blue-600 hover:bg-blue-500'}`}
              >
                {t("موافق")}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

interface ConfirmProps {
  open: boolean;
  title?: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const CustomConfirm: React.FC<ConfirmProps> = ({ open, title, message, onConfirm, onCancel }) => {
  const { language, t } = useLanguage();
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className={`bg-app-card border border-app-border rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-8 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar shadow-2xl space-y-5 text-app-text ${language === 'en' ? 'text-left' : 'text-start'} relative`}
          >
            <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-amber-500 to-orange-500 opacity-80" />
            
            <div className="flex items-center gap-3 border-b border-app-border/40 pb-3">
              <div className="h-9 w-9 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h4 className="font-extrabold text-sm text-app-text">
                {title || t("تأكيد الإجراء")}
              </h4>
            </div>

            <p className="text-xs font-bold leading-relaxed text-app-muted font-sans whitespace-pre-wrap">
              {message}
            </p>

            <div className="flex gap-3 pt-2">
              <button
                onClick={onConfirm}
                className="flex-1 h-11 rounded-xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover font-black text-xs shadow-lg transition-all cursor-pointer font-sans"
              >
                {t("تأكيد")}
              </button>
              <button
                onClick={onCancel}
                className="flex-1 h-11 rounded-xl bg-app-surface border border-app-border text-app-text hover:bg-app-bg font-black text-xs transition-all cursor-pointer font-sans"
              >
                {t("إلغاء")}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

interface PromptProps {
  open: boolean;
  title?: string;
  message: string;
  placeholder?: string;
  defaultValue?: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

export const CustomPrompt: React.FC<PromptProps> = ({ open, title, message, placeholder, defaultValue = "", onConfirm, onCancel }) => {
  const { language, t } = useLanguage();
  const [val, setVal] = React.useState(defaultValue);

  React.useEffect(() => {
    if (open) setVal(defaultValue);
  }, [open, defaultValue]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className={`bg-app-card border border-app-border rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-8 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto custom-scrollbar shadow-2xl space-y-5 text-app-text ${language === 'en' ? 'text-left' : 'text-start'} relative`}
          >
            <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-indigo-500 to-purple-500 opacity-80" />
            
            <div className="flex items-center gap-3 border-b border-app-border/40 pb-3">
              <div className="h-9 w-9 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                <HelpCircle className="h-5 w-5" />
              </div>
              <h4 className="font-extrabold text-sm text-app-text">
                {title || t("مطلوب مدخلات")}
              </h4>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold leading-relaxed text-app-muted font-sans whitespace-pre-wrap">
                {message}
              </p>
              
              <input
                type="text"
                value={val}
                onChange={(e) => setVal(e.target.value)}
                placeholder={placeholder}
                className={`w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-indigo-500/30 transition-all font-sans ${language === 'en' ? 'text-left' : 'text-start'}`}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    onConfirm(val);
                  }
                }}
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => onConfirm(val)}
                className="flex-1 h-11 rounded-xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover font-black text-xs shadow-lg transition-all cursor-pointer font-sans"
              >
                {t("حفظ")}
              </button>
              <button
                onClick={onCancel}
                className="flex-1 h-11 rounded-xl bg-app-surface border border-app-border text-app-text hover:bg-app-bg font-black text-xs transition-all cursor-pointer font-sans"
              >
                {t("إلغاء")}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
