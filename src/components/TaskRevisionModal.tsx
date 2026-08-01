import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar, Check, Plus, X } from "lucide-react";

interface TaskRevisionModalProps {
  open: boolean;
  task: any | null;
  members: any[];
  language: "ar" | "en";
  onCancel: () => void;
  onConfirm: (data: { title: string; details: string; deadline: string; quantity: number; assigneeIds: number[]; assigneeQuantities: Record<string, number> }) => void;
}

export default function TaskRevisionModal({ open, task, members, language, onCancel, onConfirm }: TaskRevisionModalProps) {
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [deadline, setDeadline] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [assigneeIds, setAssigneeIds] = useState<number[]>([]);
  const [assigneeQuantities, setAssigneeQuantities] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open || !task) return;
    const knownTitles: Record<string, string> = {
      'تصميم هوية بصرية كاملة': 'Complete Visual Identity Design',
      'تصميم بوستات سوشيال ميديا (حزمة)': 'Social Media Posts Design Bundle',
      'تصميم الهوية البصرية وشعار جديد': 'Visual Identity Design and New Logo',
      'تحليل أداء الحملات الإعلانية للربع الأول': 'Q1 Advertising Campaign Performance Analysis',
      'تصميم منشورات منصة إكس والإنستغرام': 'X and Instagram Posts Design',
      'كتابة مقالات تسويقية للمدونة': 'Marketing Blog Articles Writing'
    };
    const sourceTitle = language === 'en'
      ? knownTitles[task.title] || String(task.title || 'Task').replace(/\s*\([^)]*[\u0600-\u06FF][^)]*\)/g, '').trim()
      : task.title || 'تاسك';
    const ids = (task.assigneeIds || []).map(Number);
    const progress = task.assigneeProgress || [];
    const quantities = ids.reduce((result: Record<string, number>, id: number) => {
      const saved = progress.find((item: any) => Number(item.memberId) === id);
      result[String(id)] = saved?.quantity ?? Math.ceil((task.quantity ?? 0) / Math.max(ids.length, 1));
      return result;
    }, {});
    setTitle(sourceTitle || (language === 'en' ? 'Task' : 'تاسك'));
    setDetails(task.editDetails || "");
    setDeadline(task.deadline ? task.deadline.substring(0, 16) : "");
    setQuantity(task.quantity ?? 1);
    setAssigneeIds(ids);
    setAssigneeQuantities(quantities);
  }, [open, task]);

  const assignedMembers = useMemo(
    () => members.filter(member => assigneeIds.includes(Number(member.id))),
    [members, assigneeIds]
  );

  const toggleAssignee = (id: number) => {
    setAssigneeIds(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
    setAssigneeQuantities(current => ({ ...current, [String(id)]: current[String(id)] ?? 0 }));
  };

  return (
    <AnimatePresence>
      {open && task && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-black/65 backdrop-blur-md" dir={language === "en" ? "ltr" : "rtl"}>
          <motion.div initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 12 }} className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-[2rem] border border-app-border bg-app-card p-6 md:p-8 shadow-2xl">
            <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-indigo-500 via-purple-500 to-amber-500" />
            <div className="flex items-start justify-between gap-4 border-b border-app-border/40 pb-5">
              <div>
                <h2 className="text-xl font-black text-app-text flex items-center gap-2"><Plus className="h-5 w-5 text-indigo-500" />{language === "en" ? "Create a new job request" : "إنشاء طلب عمل جديد"}</h2>
                <p className="mt-1 text-xs font-bold text-app-muted">{language === "en" ? "This creates a separate request. The original task and its progress remain unchanged." : "سيتم إنشاء طلب مستقل، وستظل التاسك الأصلية وتقدمها بدون تغيير."}</p>
              </div>
              <button onClick={onCancel} className="h-9 w-9 rounded-xl border border-app-border bg-app-surface flex items-center justify-center text-app-muted hover:text-app-text"><X className="h-4 w-4" /></button>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block space-y-1.5"><span className="text-[10px] font-black text-app-dim">{language === "en" ? "Task title" : "عنوان التاسك"}</span><input value={title} onChange={event => setTitle(event.target.value)} className="h-11 w-full rounded-xl border border-app-border bg-app-surface px-4 text-sm font-bold text-app-text outline-none focus:border-indigo-500/50" /></label>
              <label className="block space-y-1.5"><span className="text-[10px] font-black text-app-dim">{language === "en" ? "Job request details" : "تفاصيل طلب العمل"}</span><textarea value={details} onChange={event => setDetails(event.target.value)} rows={4} placeholder={language === "en" ? "Write each requested task on a separate line" : "اكتب كل مهمة مطلوبة في سطر منفصل"} className="w-full resize-none rounded-xl border border-app-border bg-app-surface px-4 py-3 text-sm font-bold text-app-text outline-none focus:border-indigo-500/50" /></label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5"><span className="text-[10px] font-black text-app-dim">Qty</span><input type="number" min="0" value={quantity} onChange={event => setQuantity(Math.max(0, Number(event.target.value) || 0))} className="h-11 w-full rounded-xl border border-app-border bg-app-surface px-4 text-sm font-bold text-app-text outline-none" /></label>
                <label className="block space-y-1.5"><span className="text-[10px] font-black text-app-dim">{language === "en" ? "Deadline" : "الديدلاين"}</span><span className="relative block"><Calendar className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-app-dim" /><input type="datetime-local" value={deadline} onChange={event => setDeadline(event.target.value)} className="h-11 w-full rounded-xl border border-app-border bg-app-surface pl-10 pr-3 text-xs font-bold text-app-text outline-none" /></span></label>
              </div>

              <div className="rounded-2xl border border-app-border bg-app-surface/50 p-4">
                <div className="mb-3 flex items-center justify-between"><span className="text-xs font-black text-app-text">{language === "en" ? "Assign crew and Qty per person" : "توزيع الأفراد والـ Qty لكل شخص"}</span><span className="text-[10px] font-bold text-app-muted">{assignedMembers.length} {language === "en" ? "assigned" : "أفراد"}</span></div>
                <div className="flex flex-wrap gap-2 mb-4">{members.filter(member => member.teamId === task.teamId && (member.role === "TEAM_MEMBER" || member.role === "TEAM_LEADER")).map(member => <button type="button" key={member.id} onClick={() => toggleAssignee(Number(member.id))} className={`rounded-xl border px-3 py-2 text-[10px] font-black transition-all ${assigneeIds.includes(Number(member.id)) ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500" : "border-app-border bg-app-card text-app-muted"}`}>{assigneeIds.includes(Number(member.id)) && <Check className="mr-1 inline h-3 w-3" />}{member.name}</button>)}</div>
                <div className="space-y-2">{assignedMembers.map(member => <div key={member.id} className="flex items-center justify-between gap-3 rounded-xl border border-app-border bg-app-card px-3 py-2"><span className="text-xs font-bold text-app-text">{member.name}</span><input type="number" min="0" value={assigneeQuantities[String(member.id)] ?? 0} onChange={event => setAssigneeQuantities(current => ({ ...current, [String(member.id)]: Math.max(0, Number(event.target.value) || 0) }))} className="h-8 w-20 rounded-lg border border-app-border bg-app-surface px-2 text-center text-xs font-bold text-app-text outline-none" /></div>)}</div>
              </div>
            </div>

            <div className="mt-6 flex gap-3 border-t border-app-border/40 pt-5"><button onClick={() => onConfirm({ title: title.trim() || task.title, details: details.trim(), deadline, quantity, assigneeIds, assigneeQuantities })} className="h-11 flex-1 rounded-xl bg-app-btn-bg text-app-btn-text font-black text-xs hover:bg-app-btn-hover"><Check className="mr-1 inline h-4 w-4" />{language === "en" ? "Submit job request" : "إرسال طلب العمل"}</button><button onClick={onCancel} className="h-11 rounded-xl border border-app-border bg-app-surface px-5 text-xs font-black text-app-text"><X className="mr-1 inline h-4 w-4" />{language === "en" ? "Cancel" : "إلغاء"}</button></div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
