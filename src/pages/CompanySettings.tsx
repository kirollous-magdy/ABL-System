import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileJson,
  HardDrive,
  History,
  Key,
  MessageCircle,
  RefreshCw,
  Save,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { CLIENTS, COMPANIES, TEAMS } from "@/src/constants";
import { useLanguage } from "../context/LanguageContext";
import { apiService, MemberData, OperationalDataBackup } from "../services/api";
import { CustomAlert, CustomConfirm } from "../components/CustomDialog";
import {
  getSettingsToolsAccess,
  SETTINGS_TOOLS_ACCESS_EVENT,
  SETTINGS_TOOLS_ACCESS_KEY,
} from "../utils/settingsToolsAccess";
import {
  getPasswordResetAccess,
  PASSWORD_RESET_ACCESS_EVENT,
  PASSWORD_RESET_ACCESS_KEY,
  PasswordResetAccess,
} from "../utils/passwordResetAccess";

interface CompanySettingsProps {
  currentUser?: any;
}

type DialogMessage = { title: string; message: string };
type ConfirmDialogMessage = DialogMessage & { onConfirm: () => void };
type OnlineBackupFile = {
  format: "adzona-online-backup";
  version: 1;
  exportedAt: string;
  data: OperationalDataBackup;
};

const LEGACY_LOCAL_BACKUP_KEYS = [
  "adzona_restore_safety_backup",
  "adzona_delete_all_safety_backup",
];

const bytes = (value: string | null) => new Blob([value || ""]).size;
const formatSize = (value: number) =>
  value < 1024
    ? `${value} B`
    : value < 1024 * 1024
      ? `${(value / 1024).toFixed(1)} KB`
      : `${(value / 1024 / 1024).toFixed(2)} MB`;
const parse = (value: string | null) => {
  try {
    return JSON.parse(value || "null");
  } catch {
    return null;
  }
};
const download = (name: string, value: unknown) => {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
};

export default function CompanySettings({ currentUser }: CompanySettingsProps) {
  const { language } = useLanguage();
  const [refreshToken, setRefreshToken] = useState(0);
  const [auditLog, setAuditLog] = useState<any[]>(
    () => parse(localStorage.getItem("adzona_settings_audit_log")) || [],
  );
  const [selectedChats, setSelectedChats] = useState<string[]>([]);
  const [chatTypeFilter, setChatTypeFilter] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [clientFilter, setClientFilter] = useState("all");
  const [members, setMembers] = useState<MemberData[]>(() =>
    apiService.getMembersSync().filter((member) => member.role !== "CLIENT"),
  );
  const [settingsAccess, setSettingsAccess] = useState(getSettingsToolsAccess);
  const [memberTeamFilter, setMemberTeamFilter] = useState("all");
  const [accessSaved, setAccessSaved] = useState(false);
  const [passwordResetAccess, setPasswordResetAccess] = useState(getPasswordResetAccess);
  const [passwordMemberTeamFilter, setPasswordMemberTeamFilter] = useState("all");
  const [passwordAccessSaved, setPasswordAccessSaved] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [isDataActionPending, setIsDataActionPending] = useState(false);
  const [alertDialog, setAlertDialog] = useState<DialogMessage | null>(null);
  const [confirmDialog, setConfirmDialog] =
    useState<ConfirmDialogMessage | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const isEnglish = language === "en";
  const label = (en: string, ar: string) => (isEnglish ? en : ar);
  const allKeys = Array.from({ length: localStorage.length }, (_, index) =>
    localStorage.key(index),
  ).filter((key): key is string => Boolean(key));
  const storageEntries = allKeys
    .map((key) => ({ key, size: bytes(localStorage.getItem(key)) }))
    .sort((a, b) => b.size - a.size);
  const totalSize = storageEntries.reduce(
    (total, entry) => total + entry.size,
    0,
  );
  const teamChats = TEAMS.map((team) => {
    const key = `adzona_team_chat_${team.id}`;
    const messages = parse(localStorage.getItem(key));
    return {
      id: team.id,
      name: `${team.name} ${label("team chat", "محادثة الفريق")}`,
      key,
      count: Array.isArray(messages) ? messages.length : 0,
      size: bytes(localStorage.getItem(key)),
      type: "team",
    };
  });
  const customGroups = Array.isArray(
    parse(localStorage.getItem("adzona_group_chats")),
  )
    ? parse(localStorage.getItem("adzona_group_chats"))
    : [];
  const groupChats = customGroups.map((group: any) => ({
    id: group.id,
    name: group.name || label("Untitled group", "جروب بدون اسم"),
    key: "adzona_group_chats",
    count: Array.isArray(group.messages) ? group.messages.length : 0,
    size: bytes(JSON.stringify(group)),
    type: "group",
    group,
  }));
  const storedClients = parse(localStorage.getItem("adzona_cache__clients"));
  const clients = Array.isArray(storedClients) ? storedClients : CLIENTS;
  const clientChats = allKeys
    .filter((key) => key.startsWith("adzona_cache_client_requests_"))
    .flatMap((key) => {
      const requests = parse(localStorage.getItem(key));
      return Array.isArray(requests)
        ? requests.map((request: any) => {
            const clientId =
              request.clientId ||
              key.replace("adzona_cache_client_requests_", "");
            const client = clients.find(
              (item: any) => String(item.id) === String(clientId),
            );
            const companyId = request.companyId || client?.companyId || "";
            const company = COMPANIES.find((item) => item.id === companyId);
            return {
              id: request.id,
              name:
                request.title ||
                label("Client request chat", "محادثة طلب عميل"),
              key,
              count: Array.isArray(request.messages)
                ? request.messages.length
                : 0,
              size: bytes(JSON.stringify(request)),
              type: "client",
              request,
              clientId,
              clientName: client?.name || clientId,
              companyId,
              companyName: company?.name || companyId,
            };
          })
        : [];
    });
  const chats: any[] = [...teamChats, ...groupChats, ...clientChats].sort(
    (a, b) => b.size - a.size,
  );
  const filteredChats = chats.filter((chat) => {
    if (chatTypeFilter !== "all" && chat.type !== chatTypeFilter) return false;
    if (companyFilter !== "all" && chat.companyId !== companyFilter)
      return false;
    if (clientFilter !== "all" && String(chat.clientId) !== clientFilter)
      return false;
    return true;
  });

  useEffect(() => {
    setAuditLog(parse(localStorage.getItem("adzona_settings_audit_log")) || []);
  }, [refreshToken]);

  useEffect(() => {
    LEGACY_LOCAL_BACKUP_KEYS.forEach((key) => localStorage.removeItem(key));
  }, []);

  useEffect(() => {
    apiService
      .getMembers()
      .then((list) =>
        setMembers(list.filter((member) => member.role !== "CLIENT")),
      )
      .catch(() => setMembers([]));
  }, []);

  const refresh = () => setRefreshToken((value) => value + 1);
  const showAlert = (title: string, message: string) =>
    setAlertDialog({ title, message });
  const showConfirm = (title: string, message: string, onConfirm: () => void) =>
    setConfirmDialog({ title, message, onConfirm });
  const writeAudit = (action: string, details: string) => {
    const next = [
      {
        id: `audit_${Date.now()}`,
        action,
        details,
        at: new Date().toISOString(),
        actor:
          currentUser?.name || label("System administrator", "مسؤول النظام"),
      },
      ...auditLog,
    ].slice(0, 100);
    localStorage.setItem("adzona_settings_audit_log", JSON.stringify(next));
    setAuditLog(next);
  };

  const exportOnlineBackup = async () => {
    setIsDataActionPending(true);
    try {
      const data = await apiService.exportOperationalData(true);
      const backup: OnlineBackupFile = {
        format: "adzona-online-backup",
        version: 1,
        exportedAt: new Date().toISOString(),
        data,
      };
      download(`adzona-online-data-${new Date().toISOString().slice(0, 10)}.json`, backup);
      writeAudit("Online data exported", `${data.tasks.length} tasks, ${data.briefs.length} briefs, ${data.activities.length} activities, ${data.teamAccounts?.length || 0} team accounts, ${data.clientAccounts?.length || 0} client accounts`);
    } catch (error) {
      console.error(error);
      showAlert(label("Export failed", "فشل التصدير"), label("The server could not export the online data.", "تعذر على الخادم تصدير البيانات الأونلاين."));
    } finally {
      setIsDataActionPending(false);
    }
  };

  const readOnlineBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const backup = parse(String(reader.result)) as OnlineBackupFile | null;
      if (!backup || backup.format !== "adzona-online-backup" || backup.version !== 1 || !backup.data) {
        showAlert(label("Invalid backup", "نسخة غير صالحة"), label("Choose an Adzona online-data JSON backup.", "اختر ملف JSON صحيحاً لبيانات Adzona الأونلاين."));
        return;
      }
      showConfirm(label("Restore online data", "استرداد البيانات الأونلاين"), label("Add missing records from this JSON backup? Existing records with the same ID or email will be skipped and never overwritten.", "إضافة السجلات غير الموجودة من ملف JSON؟ سيتم تجاهل السجلات التي لها نفس الـID أو الإيميل ولن يتم استبدالها أبداً."), () => {
        void (async () => {
          setIsDataActionPending(true);
          try {
            const result = await apiService.importOperationalData(backup.data);
            writeAudit("Online data restored", `${result.added} added, ${result.skipped} existing records skipped`);
            showAlert(label("Restore completed", "تم الاسترداد"), label(`${result.added} records added. ${result.skipped} existing records skipped without update or duplication.`, `تمت إضافة ${result.added} سجل. تم تجاهل ${result.skipped} سجل موجود بدون تحديث أو تكرار.`));
          } catch (error) {
            console.error(error);
            showAlert(label("Restore failed", "فشل الاسترداد"), label("The server rejected or could not restore this backup.", "رفض الخادم النسخة أو تعذر استردادها."));
          } finally {
            setIsDataActionPending(false);
          }
        })();
      });
    };
    reader.readAsText(file);
  };

  const deleteOnlineData = () => {
    if (deleteConfirmation !== "DELETE ALL") {
      showAlert(label("Confirmation required", "التأكيد مطلوب"), label("Type DELETE ALL exactly first.", "اكتب DELETE ALL بالضبط أولاً."));
      return;
    }
    showConfirm(label("Delete online operational data", "مسح بيانات التشغيل الأونلاين"), label("First confirmation: delete online tasks, briefs, and activities while preserving all accounts and passwords?", "التأكيد الأول: مسح التاسكات والبريفات والأنشطة الأونلاين مع الحفاظ على كل الحسابات وكلمات المرور؟"), () => {
      showConfirm(label("Final confirmation", "التأكيد النهائي"), label("This cannot be undone unless you exported a JSON backup. Continue?", "لا يمكن التراجع إلا إذا صدرت نسخة JSON. هل تريد المتابعة؟"), () => {
        void (async () => {
          setIsDataActionPending(true);
          try {
            await apiService.deleteOperationalData();
            setDeleteConfirmation("");
            writeAudit("Online operational data deleted", "Accounts, clients, companies, teams, and password hashes preserved");
            showAlert(label("Online data deleted", "تم مسح البيانات الأونلاين"), label("Operational data was deleted. Accounts and passwords were preserved.", "تم مسح بيانات التشغيل مع الحفاظ على الحسابات وكلمات المرور."));
          } catch (error) {
            console.error(error);
            showAlert(label("Delete failed", "فشل المسح"), label("The server could not delete the operational data.", "تعذر على الخادم مسح بيانات التشغيل."));
          } finally {
            setIsDataActionPending(false);
          }
        })();
      });
    });
  };
  const toggleSettingsAccess = (id: string) => {
    setAccessSaved(false);
    setSettingsAccess((current) => ({
      ...current,
      memberIds: current.memberIds.includes(id)
        ? current.memberIds.filter((value) => value !== id)
        : [...current.memberIds, id],
    }));
  };
  const saveSettingsAccess = async () => {
    const selectedIds = new Set(settingsAccess.memberIds);
    try {
      const updatedMembers = await Promise.all(
        members.map(async (member) => {
          const shouldAccess =
            member.role === "CEO" || selectedIds.has(String(member.id));
          if (member.canAccessSettingsTools === shouldAccess) return member;
          const updated = { ...member, canAccessSettingsTools: shouldAccess };
          await apiService.updateMember(updated);
          return updated;
        }),
      );
      setMembers(updatedMembers);
      localStorage.setItem(
        SETTINGS_TOOLS_ACCESS_KEY,
        JSON.stringify(settingsAccess),
      );
      window.dispatchEvent(new Event(SETTINGS_TOOLS_ACCESS_EVENT));
      writeAudit(
        "Settings access updated",
        `${settingsAccess.memberIds.length} individuals`,
      );
      setAccessSaved(true);
    } catch {
      showAlert(
        label("Access update failed", "فشل تحديث الصلاحيات"),
        label(
          "The server did not save all access changes.",
          "لم يحفظ الخادم كل تغييرات الصلاحيات.",
        ),
      );
    }
  };
  const togglePasswordResetAccess = (id: string) => {
    setPasswordAccessSaved(false);
    setPasswordResetAccess((current) => ({
      ...current,
      memberIds: current.memberIds.includes(id)
        ? current.memberIds.filter((value) => value !== id)
        : [...current.memberIds, id],
    }));
  };
  const savePasswordResetAccess = async () => {
    try {
      localStorage.setItem(
        PASSWORD_RESET_ACCESS_KEY,
        JSON.stringify(passwordResetAccess),
      );
      window.dispatchEvent(new Event(PASSWORD_RESET_ACCESS_EVENT));
      writeAudit(
        "Password reset access updated",
        `${passwordResetAccess.memberIds.length} individuals`,
      );
      setPasswordAccessSaved(true);
    } catch {
      showAlert(
        label("Access update failed", "فشل تحديث الصلاحيات"),
        label(
          "Could not save password reset access changes.",
          "لم يتم حفظ تغييرات صلاحية تعديل كلمة المرور.",
        ),
      );
    }
  };
  const exportChat = (chat: any) => {
    const payload =
      chat.type === "group"
        ? chat.group
        : chat.type === "client"
          ? chat.request
          : parse(localStorage.getItem(chat.key));
    download(`adzona-chat-${chat.id}-${Date.now()}.json`, {
      exportedAt: new Date().toISOString(),
      chat: payload,
    });
    writeAudit("Chat exported", chat.name);
  };
  const deleteChat = (chat: any) => {
    showConfirm(
      label("Delete chat", "حذف المحادثة"),
      label(
        `Delete "${chat.name}" permanently?`,
        `حذف "${chat.name}" نهائياً؟`,
      ),
      () => {
        if (chat.type === "group") {
          localStorage.setItem(
            "adzona_group_chats",
            JSON.stringify(
              customGroups.filter((group: any) => group.id !== chat.id),
            ),
          );
        } else if (chat.type === "client") {
          const requests = parse(localStorage.getItem(chat.key));
          localStorage.setItem(
            chat.key,
            JSON.stringify(
              Array.isArray(requests)
                ? requests.filter((request: any) => request.id !== chat.id)
                : [],
            ),
          );
        } else {
          localStorage.removeItem(chat.key);
        }
        writeAudit("Chat deleted", `${chat.name} (${formatSize(chat.size)})`);
        refresh();
      },
    );
  };
  const clearChatData = (chat: any) => {
    if (chat.type === "group") {
      localStorage.setItem(
        "adzona_group_chats",
        JSON.stringify(
          customGroups.map((group: any) =>
            group.id === chat.id ? { ...group, messages: [] } : group,
          ),
        ),
      );
    } else if (chat.type === "client") {
      const requests = parse(localStorage.getItem(chat.key));
      localStorage.setItem(
        chat.key,
        JSON.stringify(
          Array.isArray(requests)
            ? requests.map((request: any) =>
                request.id === chat.id ? { ...request, messages: [] } : request,
              )
            : [],
        ),
      );
    } else {
      localStorage.setItem(chat.key, JSON.stringify([]));
    }
    writeAudit("Chat cleared", `${chat.name} (${formatSize(chat.size)})`);
    refresh();
  };
  const clearChat = (chat: any) => {
    showConfirm(
      label("Clear chat messages", "تفريغ رسائل المحادثة"),
      label(
        `Clear messages in "${chat.name}" and keep the chat?`,
        `تفريغ رسائل "${chat.name}" مع إبقاء الشات؟`,
      ),
      () => clearChatData(chat),
    );
  };
  const selectionKey = (chat: any) => `${chat.type}:${chat.id}`;
  const selectedChatItems = chats.filter((chat) =>
    selectedChats.includes(selectionKey(chat)),
  );
  const exportSelectedChats = () => {
    if (selectedChatItems.length === 0) return;
    download(`adzona-selected-chats-${Date.now()}.json`, {
      exportedAt: new Date().toISOString(),
      chats: selectedChatItems.map((chat) => ({
        meta: {
          id: chat.id,
          name: chat.name,
          type: chat.type,
          companyId: chat.companyId,
          clientId: chat.clientId,
        },
        data:
          chat.type === "group"
            ? chat.group
            : chat.type === "client"
              ? chat.request
              : parse(localStorage.getItem(chat.key)),
      })),
    });
    writeAudit("Selected chats exported", `${selectedChatItems.length} chats`);
  };
  const clearSelectedChats = () => {
    if (selectedChatItems.length === 0) return;
    showConfirm(
      label("Clear selected chats", "تفريغ المحادثات المحددة"),
      label(
        `Clear messages in ${selectedChatItems.length} selected chats?`,
        `تفريغ رسائل ${selectedChatItems.length} شات محدد؟`,
      ),
      () => {
        const groupIds = new Set(
          selectedChatItems
            .filter((chat) => chat.type === "group")
            .map((chat) => chat.id),
        );
        if (groupIds.size)
          localStorage.setItem(
            "adzona_group_chats",
            JSON.stringify(
              customGroups.map((group: any) =>
                groupIds.has(group.id) ? { ...group, messages: [] } : group,
              ),
            ),
          );
        selectedChatItems
          .filter((chat) => chat.type === "team")
          .forEach((chat) =>
            localStorage.setItem(chat.key, JSON.stringify([])),
          );
        const selectedClientIds = new Set(
          selectedChatItems
            .filter((chat) => chat.type === "client")
            .map((chat) => chat.id),
        );
        new Set(
          selectedChatItems
            .filter((chat) => chat.type === "client")
            .map((chat) => chat.key),
        ).forEach((key) => {
          const requests = parse(localStorage.getItem(key));
          localStorage.setItem(
            key,
            JSON.stringify(
              Array.isArray(requests)
                ? requests.map((request: any) =>
                    selectedClientIds.has(request.id)
                      ? { ...request, messages: [] }
                      : request,
                  )
                : [],
            ),
          );
        });
        writeAudit(
          "Selected chats cleared",
          `${selectedChatItems.length} chats`,
        );
        setSelectedChats([]);
        refresh();
      },
    );
  };
  const deleteSelectedChats = () => {
    if (selectedChatItems.length === 0) return;
    showConfirm(
      label("Delete selected chats", "حذف المحادثات المحددة"),
      label(
        `Delete ${selectedChatItems.length} selected chats permanently?`,
        `حذف ${selectedChatItems.length} شات محدد نهائياً؟`,
      ),
      () => {
        const selected = new Set(selectedChats);
        const groupIds = new Set(
          selectedChatItems
            .filter((chat) => chat.type === "group")
            .map((chat) => chat.id),
        );
        if (groupIds.size)
          localStorage.setItem(
            "adzona_group_chats",
            JSON.stringify(
              customGroups.filter((group: any) => !groupIds.has(group.id)),
            ),
          );
        selectedChatItems
          .filter((chat) => chat.type === "team")
          .forEach((chat) => localStorage.removeItem(chat.key));
        const clientKeys = new Set(
          selectedChatItems
            .filter((chat) => chat.type === "client")
            .map((chat) => chat.key),
        );
        clientKeys.forEach((key) => {
          const requests = parse(localStorage.getItem(key));
          localStorage.setItem(
            key,
            JSON.stringify(
              Array.isArray(requests)
                ? requests.filter(
                    (request: any) => !selected.has(`client:${request.id}`),
                  )
                : [],
            ),
          );
        });
        writeAudit(
          "Selected chats deleted",
          `${selectedChatItems.length} chats`,
        );
        setSelectedChats([]);
        refresh();
      },
    );
  };
  return (
    <div className="space-y-8 pb-12" dir={isEnglish ? "ltr" : "rtl"}>
      <CustomAlert
        open={Boolean(alertDialog)}
        title={alertDialog?.title}
        message={alertDialog?.message || ""}
        type="warning"
        onClose={() => setAlertDialog(null)}
      />
      <CustomConfirm
        open={Boolean(confirmDialog)}
        title={confirmDialog?.title}
        message={confirmDialog?.message || ""}
        onCancel={() => setConfirmDialog(null)}
        onConfirm={() => {
          const action = confirmDialog?.onConfirm;
          setConfirmDialog(null);
          action?.();
        }}
      />
      <header className="flex flex-col gap-4 border-b border-app-border/40 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-black text-app-text md:text-4xl">
            {label("Settings & Tools", "الإعدادات والأدوات")}
          </h1>
          <p className="mt-2 text-sm font-bold text-app-muted">
            {label(
              "Manage access and the currently stored chat data.",
              "إدارة الصلاحيات وبيانات المحادثات المخزنة حالياً.",
            )}
          </p>
        </div>
        <button
          onClick={refresh}
          className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-app-border bg-app-card px-5 text-xs font-black text-app-text hover:bg-app-card2"
        >
          <RefreshCw className="h-4 w-4" />
          {label("Refresh measurements", "تحديث القياسات")}
        </button>
      </header>

      {currentUser?.role === "CEO" && (
        <section className="rounded-[2rem] border border-app-border bg-app-card p-5 shadow-xl md:p-8">
          <h2 className="flex items-center gap-2 text-xl font-black text-app-text">
            <FileJson className="h-5 w-5 text-violet-500" />
            {label("Online JSON data", "بيانات JSON الأونلاين")}
          </h2>
          <p className="mt-2 text-xs font-bold leading-relaxed text-app-muted">
            {label("Export full SQL Server data (tasks, briefs, requests, calendar, and account credentials) or restore a previously exported JSON backup file. Restore only adds missing records and skips existing IDs or emails.", "تصدير جميع بيانات SQL Server بالكامل (التاسكات، البريفات، الطلبات، الكاليندر، وحسابات المستخدمين) أو استرداد ملف JSON تم تصديره سابقاً. الاسترداد يضيف السجلات غير الموجودة فقط ويتجاهل الـIDs أو الإيميلات الموجودة.")}
          </p>
          <input ref={importRef} type="file" accept="application/json" onChange={readOnlineBackup} className="hidden" />
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button disabled={isDataActionPending} onClick={() => void exportOnlineBackup()} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 text-xs font-black text-white hover:bg-blue-700 disabled:opacity-50">
              <Download className="h-4 w-4" />{label("Export online JSON", "تصدير JSON الأونلاين")}
            </button>
            <button disabled={isDataActionPending} onClick={() => importRef.current?.click()} className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 text-xs font-black text-violet-500 hover:bg-violet-500/20 disabled:opacity-50">
              <Upload className="h-4 w-4" />{label("Restore JSON to server", "استرداد JSON إلى السيرفر")}
            </button>
          </div>
        </section>
      )}

      {currentUser?.role === "CEO" && (
        <section className="rounded-[2rem] border border-rose-500/30 bg-rose-500/5 p-5 shadow-xl md:p-8">
          <h2 className="flex items-center gap-2 text-xl font-black text-rose-500">
            <ShieldAlert className="h-5 w-5" />
            {label("Delete online operational data", "مسح بيانات التشغيل الأونلاين")}
          </h2>
          <p className="mt-2 text-xs font-bold leading-relaxed text-app-muted">
            {label("Deletes only operational data (tasks, briefs, requests, calendar, and activities). Team accounts, client accounts, companies, teams, emails, and passwords are completely preserved.", "يمسح البيانات التشغيلية فقط (التاسكات، البريفات، الطلبات، الكاليندر، والأنشطة). ويتم الحفاظ بالكامل على حسابات التيم والعملاء والايميلات وكلمات المرور بدون مسحها.")}
          </p>
          <div className="mt-3 flex items-center gap-2 text-[11px] font-black text-emerald-500">
            <CheckCircle2 className="h-4 w-4" />
            {label("All user accounts & passwords will remain safe and unaffected.", "جميع حسابات التيم والعملاء وكلمات المرور محفوطة وآمنة ولن تمس الممسوحات أيا منها.")}
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
            <input value={deleteConfirmation} onChange={event => setDeleteConfirmation(event.target.value)} placeholder="DELETE ALL" className="h-12 rounded-2xl border border-rose-500/30 bg-app-card px-4 text-center text-sm font-black text-app-text outline-none placeholder:text-app-dim" />
            <button disabled={isDataActionPending || deleteConfirmation !== "DELETE ALL"} onClick={deleteOnlineData} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-6 text-xs font-black text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40">
              <Trash2 className="h-4 w-4" />{label("Delete online data", "مسح البيانات الأونلاين")}
            </button>
          </div>
        </section>
      )}

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-app-border bg-app-card p-6 shadow-xl">
          <HardDrive className="h-6 w-6 text-indigo-500" />
          <p className="mt-4 text-xs font-bold text-app-muted">
            {label("Temporary browser data", "بيانات المتصفح المؤقتة")}
          </p>
          <strong className="mt-1 block text-3xl font-black text-app-text">
            {formatSize(totalSize)}
          </strong>
          <p className="mt-2 text-[10px] font-bold text-app-dim">
            {storageEntries.length}{" "}
            {label("temporary browser stores", "مصدر مؤقت داخل المتصفح")}
          </p>
        </div>
        <div className="rounded-3xl border border-app-border bg-app-card p-6 shadow-xl">
          <MessageCircle className="h-6 w-6 text-emerald-500" />
          <p className="mt-4 text-xs font-bold text-app-muted">
            {label("Chat storage", "مساحة المحادثات")}
          </p>
          <strong className="mt-1 block text-3xl font-black text-app-text">
            {formatSize(chats.reduce((sum, chat) => sum + chat.size, 0))}
          </strong>
          <p className="mt-2 text-[10px] font-bold text-app-dim">
            {chats.length} {label("saved chats", "محادثة محفوظة")}
          </p>
        </div>
      </section>

      {currentUser?.role === "CEO" && (
        <section className="rounded-[2rem] border border-app-border bg-app-card p-5 shadow-xl md:p-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-black text-app-text">
                <ShieldCheck className="h-5 w-5 text-emerald-500" />
                {label("Settings & Tools access", "صلاحية الإعدادات والأدوات")}
              </h2>
              <p className="mt-2 max-w-3xl text-xs font-bold leading-relaxed text-app-muted">
                {label(
                  "The CEO always has access. Filter members by team, then grant access to specific individuals.",
                  "الـCEO لديه الصلاحية دائماً. استخدم فلتر التيم للوصول إلى الأشخاص بسرعة، ثم امنح الصلاحية لأفراد محددين.",
                )}
              </p>
            </div>
            <button
              onClick={saveSettingsAccess}
              className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 text-xs font-black text-white hover:bg-emerald-700"
            >
              <Save className="h-4 w-4" />
              {accessSaved
                ? label("Access saved", "تم حفظ الصلاحيات")
                : label("Save access", "حفظ الصلاحيات")}
            </button>
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-app-border bg-app-surface/40 p-4">
              <h3 className="flex items-center gap-2 text-sm font-black text-app-text">
                <Users className="h-4 w-4 text-blue-500" />
                {label("Filter by team", "فلترة حسب التيم")}
              </h3>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button
                  onClick={() => setMemberTeamFilter("all")}
                  className={`flex items-center rounded-xl border p-3 text-xs font-black transition-colors ${memberTeamFilter === "all" ? "border-blue-500 bg-blue-500/10 text-blue-500" : "border-app-border bg-app-card text-app-text"}`}
                >
                  {label("All teams", "كل التيمات")}
                </button>
                {TEAMS.map((team) => (
                  <button
                    key={team.id}
                    onClick={() => setMemberTeamFilter(String(team.id))}
                    className={`flex items-center rounded-xl border p-3 text-xs font-black transition-colors ${memberTeamFilter === String(team.id) ? "border-blue-500 bg-blue-500/10 text-blue-500" : "border-app-border bg-app-card text-app-text"}`}
                  >
                    {team.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-app-border bg-app-surface/40 p-4">
              <h3 className="flex items-center gap-2 text-sm font-black text-app-text">
                <Users className="h-4 w-4 text-violet-500" />
                {label("Individuals", "الأفراد")}
              </h3>
              <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
                {members
                  .filter(
                    (member) =>
                      memberTeamFilter === "all" ||
                      String(member.teamId) === memberTeamFilter,
                  )
                  .map((member) => {
                    const isCeo = member.role === "CEO";
                    return (
                      <label
                        key={member.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${isCeo ? "cursor-not-allowed border-emerald-500/25 bg-emerald-500/5" : "cursor-pointer border-app-border bg-app-card"}`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-black text-app-text">
                            {member.name}
                          </span>
                          <span className="mt-1 block truncate text-[10px] font-bold text-app-muted">
                            {member.teamName || member.teamId} ·{" "}
                            {isCeo
                              ? label("Always allowed", "مسموح دائماً")
                              : member.role}
                          </span>
                        </span>
                        <input
                          type="checkbox"
                          disabled={isCeo}
                          checked={
                            isCeo ||
                            settingsAccess.memberIds.includes(String(member.id))
                          }
                          onChange={() =>
                            toggleSettingsAccess(String(member.id))
                          }
                          className="h-5 w-5 shrink-0 accent-violet-500"
                        />
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-[2rem] border border-app-border bg-app-card p-5 shadow-xl md:p-8">
        <div className="mb-5">
          <h2 className="flex items-center gap-2 text-xl font-black text-app-text">
            <MessageCircle className="h-5 w-5 text-emerald-500" />
            {label("Chat archive manager", "إدارة أرشيف الشاتات")}
          </h2>
          <p className="mt-1 text-xs font-bold text-app-muted">
            {label(
              "Manage team chats, custom groups, and every client request chat across all companies.",
              "إدارة شاتات الفرق والجروبات وكل محادثات طلبات العملاء في جميع الشركات.",
            )}
          </p>
        </div>
        <div className="mb-4 grid gap-3 rounded-2xl border border-app-border bg-app-surface/30 p-4 sm:grid-cols-3">
          <select
            value={chatTypeFilter}
            onChange={(event) => setChatTypeFilter(event.target.value)}
            className="h-10 rounded-xl border border-app-border bg-app-card px-3 text-xs font-bold text-app-text"
          >
            <option value="all">
              {label("All chat types", "كل أنواع الشات")}
            </option>
            <option value="team">{label("Team chats", "شاتات الفرق")}</option>
            <option value="group">
              {label("Custom groups", "الجروبات المخصصة")}
            </option>
            <option value="client">
              {label("Client request chats", "شاتات طلبات العملاء")}
            </option>
          </select>
          <select
            value={companyFilter}
            onChange={(event) => {
              setCompanyFilter(event.target.value);
              setClientFilter("all");
            }}
            className="h-10 rounded-xl border border-app-border bg-app-card px-3 text-xs font-bold text-app-text"
          >
            <option value="all">{label("All companies", "كل الشركات")}</option>
            {COMPANIES.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
          <select
            value={clientFilter}
            onChange={(event) => setClientFilter(event.target.value)}
            className="h-10 rounded-xl border border-app-border bg-app-card px-3 text-xs font-bold text-app-text"
          >
            <option value="all">{label("All clients", "كل العملاء")}</option>
            {clients
              .filter(
                (client: any) =>
                  companyFilter === "all" || client.companyId === companyFilter,
              )
              .map((client: any) => (
                <option key={client.id} value={String(client.id)}>
                  {client.name}
                </option>
              ))}
          </select>
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              const visible = filteredChats.map(selectionKey);
              const allSelected = visible.every((key) =>
                selectedChats.includes(key),
              );
              setSelectedChats((current) =>
                allSelected
                  ? current.filter((key) => !visible.includes(key))
                  : Array.from(new Set([...current, ...visible])),
              );
            }}
            className="h-9 rounded-xl border border-app-border bg-app-surface px-3 text-[10px] font-black text-app-text"
          >
            {label("Select visible", "تحديد الظاهر")}
          </button>
          <span className="text-[10px] font-bold text-app-muted">
            {selectedChatItems.length} {label("selected", "محدد")}
          </span>
          <button
            disabled={!selectedChatItems.length}
            onClick={exportSelectedChats}
            className="h-9 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 text-[10px] font-black text-blue-500 disabled:opacity-40"
          >
            {label("Export selected", "تصدير المحدد")}
          </button>
          <button
            disabled={!selectedChatItems.length}
            onClick={clearSelectedChats}
            className="h-9 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 text-[10px] font-black text-amber-500 disabled:opacity-40"
          >
            {label("Clear messages", "تفريغ الرسائل")}
          </button>
          <button
            disabled={!selectedChatItems.length}
            onClick={deleteSelectedChats}
            className="h-9 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 text-[10px] font-black text-rose-500 disabled:opacity-40"
          >
            {label("Delete selected", "حذف المحدد")}
          </button>
        </div>
        <div className="space-y-3">
          {filteredChats.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-app-border p-8 text-center text-xs font-bold text-app-muted">
              {label(
                "No chats match these filters.",
                "لا توجد شاتات مطابقة للفلاتر.",
              )}
            </p>
          ) : (
            filteredChats.map((chat) => (
              <div
                key={selectionKey(chat)}
                className="flex flex-col gap-3 rounded-2xl border border-app-border bg-app-surface/40 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedChats.includes(selectionKey(chat))}
                    onChange={() =>
                      setSelectedChats((current) =>
                        current.includes(selectionKey(chat))
                          ? current.filter((key) => key !== selectionKey(chat))
                          : [...current, selectionKey(chat)],
                      )
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-emerald-500"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-app-text">
                      {chat.name}
                    </p>
                    <p className="mt-1 text-[10px] font-bold text-app-muted">
                      {chat.count} {label("messages", "رسالة")} ·{" "}
                      {formatSize(chat.size)} ·{" "}
                      {chat.type === "group"
                        ? label("Custom group", "جروب مخصص")
                        : chat.type === "client"
                          ? label("Client request", "طلب عميل")
                          : label("Team chat", "شات فريق")}
                      {chat.companyName ? ` · ${chat.companyName}` : ""}
                      {chat.clientName ? ` · ${chat.clientName}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => exportChat(chat)}
                    className="flex h-9 items-center gap-1.5 rounded-xl border border-app-border bg-app-card px-3 text-[10px] font-black text-app-text"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JSON
                  </button>
                  <button
                    onClick={() => clearChat(chat)}
                    className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 text-[10px] font-black text-amber-500"
                  >
                    {label("Clear", "تفريغ")}
                  </button>
                  <button
                    onClick={() => deleteChat(chat)}
                    className="flex h-9 items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 text-[10px] font-black text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {label("Delete", "حذف")}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-[2rem] border border-app-border bg-app-card p-5 shadow-xl md:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-xl font-black text-app-text">
            <History className="h-5 w-5 text-indigo-500" />
            {label("Audit Log", "سجل العمليات")}
          </h2>
          <button
            onClick={() =>
              download(`adzona-audit-${Date.now()}.json`, {
                exportedAt: new Date().toISOString(),
                entries: auditLog,
              })
            }
            className="flex h-9 items-center justify-center gap-2 rounded-xl border border-app-border bg-app-surface px-4 text-[10px] font-black text-app-text"
          >
            <Download className="h-3.5 w-3.5" />
            {label("Export log", "تصدير السجل")}
          </button>
        </div>
        <div className="mt-5 space-y-2">
          {auditLog.length === 0 ? (
            <p className="text-xs font-bold text-app-muted">
              {label(
                "No settings operations recorded yet.",
                "لا توجد عمليات مسجلة بعد.",
              )}
            </p>
          ) : (
            auditLog.slice(0, 15).map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-1 rounded-xl border border-app-border bg-app-surface/40 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-xs font-black text-app-text">
                  {item.action}
                </span>
                <span className="text-[10px] font-bold text-app-muted">
                  {item.details} ·{" "}
                  {new Date(item.at).toLocaleString(
                    isEnglish ? "en-GB" : "ar-EG",
                  )}{" "}
                  · {item.actor}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
