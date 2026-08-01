import React, { createContext, useContext, useState, useCallback, useEffect, useId, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle, AlertTriangle, Check, X } from "lucide-react";
import { useLanguage } from "./LanguageContext";

export type AlertType = "success" | "error" | "warning" | "info";

export const inferAlertType = (message: string): AlertType => {
  const normalized = message.toLowerCase();
  if (/تم .*(بنجاح|إنشاء|حذف|حفظ|تعديل|تحديث|إرسال|تحويل|قبول|اعتماد|أرشفة|فتح|إغلاق)|بنجاح|success|saved|created|updated|deleted|approved|completed|sent|restored|opened|closed/.test(normalized)) return "success";
  if (/عذراً|غير مسموح|فشل|خطأ|مسجل بالفعل|يجب أن|يرجى|لا توجد|لا يوجد|failed|sorry|not allowed|already registered|already exists|please|cannot|can't|error/.test(normalized)) return "error";
  if (/تنبيه|تحذير|الحد الأقصى|warning|maximum/.test(normalized)) return "warning";
  return "info";
};

interface AlertState {
  open: boolean;
  message: string;
  title?: string;
  type: AlertType;
}

interface AlertContextType {
  showAlert: (message: string, title?: string, type?: AlertType) => void;
  showConfirm: (message: string, onConfirm: () => void, title?: string) => void;
}

const AlertContext = createContext<AlertContextType>({ showAlert: () => {}, showConfirm: () => {} });

export const useAlert = () => useContext(AlertContext);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language } = useLanguage();
  const [state, setState] = useState<AlertState>({ open: false, message: "", type: "info" });
  const [confirmation, setConfirmation] = useState<{ message: string; title?: string; onConfirm: () => void } | null>(null);
  const alertTitleId = useId();
  const alertMessageId = useId();
  const confirmationTitleId = useId();
  const confirmationMessageId = useId();
  const alertButtonRef = useRef<HTMLButtonElement>(null);
  const confirmationCancelRef = useRef<HTMLButtonElement>(null);

  const showAlert = useCallback((message: string, title?: string, type?: AlertType) => {
    const inferredType = type || inferAlertType(message);
    setState({ open: true, message, title, type: inferredType });
  }, []);

  const handleClose = useCallback(() => {
    setState(current => ({ ...current, open: false, message: "" }));
  }, []);

  const showConfirm = useCallback((message: string, onConfirm: () => void, title?: string) => {
    setConfirmation({ message, onConfirm, title });
  }, []);

  const closeConfirmation = useCallback(() => setConfirmation(null), []);

  useEffect(() => {
    if (!state.open && !confirmation) return;

    const focusFrame = window.requestAnimationFrame(() => {
      if (confirmation) confirmationCancelRef.current?.focus();
      else alertButtonRef.current?.focus();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (confirmation) closeConfirmation();
      else handleClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeConfirmation, confirmation, handleClose, state.open]);

  return (
    <AlertContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      <AnimatePresence>
        {state.open && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={handleClose}
            dir={language === "en" ? "ltr" : "rtl"}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={alertTitleId}
              aria-describedby={alertMessageId}
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: "spring", duration: 0.4, bounce: 0.2 }}
              className={`bg-app-card border border-app-border rounded-[2rem] p-7 max-w-sm w-full shadow-2xl space-y-4 text-app-text relative overflow-hidden ${language === "en" ? "text-left" : "text-start"}`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top gradient accent */}
              <div className={`absolute top-0 left-0 right-0 h-1 ${state.type === "success" ? "bg-emerald-500" : state.type === "error" ? "bg-rose-500" : state.type === "warning" ? "bg-amber-500" : "bg-blue-500"}`} />

              {/* Icon + Title */}
              <div className="flex items-center gap-3 border-b border-app-border/40 pb-3">
                <div className={`h-10 w-10 rounded-full border flex items-center justify-center shrink-0 ${state.type === "success" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-500" : state.type === "error" ? "border-rose-500/20 bg-rose-500/10 text-rose-500" : state.type === "warning" ? "border-amber-500/20 bg-amber-500/10 text-amber-500" : "border-blue-500/20 bg-blue-500/10 text-blue-500"}`}>
                  {state.type === "success" ? <Check className="h-5 w-5" strokeWidth={3} /> : state.type === "warning" ? <AlertTriangle className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
                </div>
                <h4 id={alertTitleId} className="font-black text-sm text-app-text">
                  {state.title || (language === "en"
                    ? state.type === "success" ? "Success" : state.type === "error" ? "Action failed" : state.type === "warning" ? "Warning" : "Notice"
                    : state.type === "success" ? "تم بنجاح" : state.type === "error" ? "لم تتم العملية" : state.type === "warning" ? "تحذير" : "تنبيه")}
                </h4>
                <button
                  type="button"
                  aria-label={language === "en" ? "Close alert" : "إغلاق التنبيه"}
                  onClick={handleClose}
                  className={`${language === "en" ? "ml-auto" : "mr-auto"} p-1.5 rounded-lg hover:bg-app-surface text-app-muted hover:text-app-text transition-all cursor-pointer`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Message */}
              <p id={alertMessageId} className="text-xs font-bold leading-relaxed text-app-muted whitespace-pre-wrap px-1">
                {state.message}
              </p>

              {/* OK Button */}
              <button
                ref={alertButtonRef}
                type="button"
                onClick={handleClose}
                className={`w-full h-11 rounded-xl text-white font-black text-xs shadow-lg transition-all cursor-pointer active:scale-[0.98] ${state.type === "success" ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20" : state.type === "error" ? "bg-rose-600 hover:bg-rose-500 shadow-rose-500/20" : state.type === "warning" ? "bg-amber-600 hover:bg-amber-500 shadow-amber-500/20" : "bg-blue-600 hover:bg-blue-500 shadow-blue-500/20"}`}
              >
                {language === "en" ? "OK" : "موافق"}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {confirmation && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-4" dir={language === "en" ? "ltr" : "rtl"} onClick={closeConfirmation}>
            <motion.div role="alertdialog" aria-modal="true" aria-labelledby={confirmationTitleId} aria-describedby={confirmationMessageId} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} onClick={event => event.stopPropagation()} className={`relative max-h-[calc(100dvh-1.5rem)] w-full max-w-sm overflow-y-auto rounded-[2rem] border border-app-border bg-app-card p-5 text-app-text shadow-2xl sm:p-7 ${language === "en" ? "text-left" : "text-start"}`}>
              <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
              <div className="flex items-center gap-3 border-b border-app-border/40 pb-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-500/20 bg-amber-500/10 text-amber-500"><AlertTriangle className="h-5 w-5" /></div>
                <h4 id={confirmationTitleId} className="text-sm font-black text-app-text">{confirmation.title || (language === "en" ? "Confirm action" : "تأكيد الإجراء")}</h4>
              </div>
              <p id={confirmationMessageId} className="my-4 whitespace-pre-wrap px-1 text-xs font-bold leading-relaxed text-app-muted">{confirmation.message}</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => { const action = confirmation.onConfirm; closeConfirmation(); action(); }} className="h-11 flex-1 rounded-xl bg-amber-600 text-xs font-black text-white transition-colors hover:bg-amber-500">{language === "en" ? "Confirm" : "تأكيد"}</button>
                <button ref={confirmationCancelRef} type="button" onClick={closeConfirmation} className="h-11 flex-1 rounded-xl border border-app-border bg-app-surface text-xs font-black text-app-text transition-colors hover:bg-app-card2">{language === "en" ? "Cancel" : "إلغاء"}</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AlertContext.Provider>
  );
};
