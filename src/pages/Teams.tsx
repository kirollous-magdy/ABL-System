import React, { useState, useEffect } from "react";
import { useAlert } from '../context/AlertContext';
import { motion, AnimatePresence } from "motion/react";
import {
  Users,
  Briefcase,
  MoreHorizontal,
  Mail,
  Plus,
  ShieldCheck,
  Palette,
  Video,
  FileText,
  BarChart,
  PieChart,
  Search,
  MessageCircle,
  Clock,
  ArrowUpRight,
  ArrowLeft,
  Check,
  CheckCheck,
  Lock,
  Settings,
  AlertCircle,
  CheckCircle2,
  Bookmark,
  ChevronDown,
  ToggleLeft,
  UserCheck,
  Trash2,
  Download,
  Eye,
  EyeOff,
  Edit3,
  Table2,
  Upload,
  Link,
  XCircle
} from "lucide-react";

import { TEAMS, UserRole, COMPANIES, CLIENTS, getRoleLabel } from "@/src/constants";
import { apiService, MemberData, getCachedLocalStorage, loadClientData, saveClientData, saveTasksCache } from "@/src/services/api";
import ClientRequests, { TEAM_TASK_TEMPLATES } from "./ClientRequests";
import TeamWorkRequests from "./TeamWorkRequests";
import ClientReports from "./ClientReports";
import { useLanguage } from "../context/LanguageContext";
import { escapeHtml, linkifyHtml, sanitizeHttpUrl } from "../utils/safeContent";

const TEAM_ICONS: Record<string, any> = {
  Palette,
  Video,
  FileText,
  BarChart,
  PieChart,
  Users,
  ShieldCheck,
};

const getRoleForTeam = (teamId: string) => {
  if (teamId === "account-manager") return UserRole.ACCOUNT_MANAGER;
  if (teamId === "gm") return UserRole.CEO;
  return null;
};

export interface AnalysisRecord {
  id: string;
  taskId: string;
  title: string;
  clientId: string;
  companyId: string;
  teamId: string;
  accountManagerId: number;
  createdAt: string;
  deadline: string;
  assignedToIds: number[];
  assigneesCount: number;
  startTaskDate: string;
  receiveDate: string;
  amReceiveStatus: 'Approved' | 'Pending' | 'Needs Review';
  version: number;
  notes: string;
  timestamp: string;
  quantity?: number;
  assigneeProgress?: any[];
  approvedAt?: string;
  reviewedAt?: string;
  reviewAction?: 'Approved' | 'Edit';
  requestNumber?: string;
  revisionOfTaskId?: string;
}

interface TeamsProps {
  currentUser: MemberData | null;
}

// Checklist Sub-item interface
interface ChecklistSubItem {
  id: string;
  name: string;
  duration: string;
  completed: boolean;
  completedBy?: { name: string; avatar: string };
  completedAt?: string;
}

// Checklist Main Item interface
interface ChecklistItem {
  id: string;
  name: string;
  duration: string;
  isOptional?: boolean;
  included?: boolean; // relevant if isOptional is true
  completed: boolean;
  completedBy?: { name: string; avatar: string };
  completedAt?: string;
  subItems?: ChecklistSubItem[];
}

// Avatar Categories & Seeds for the Avatar Picker
const CATEGORIES = [
  { id: 'micah', label: 'ميكا كرتون (Micah)', icon: '🧑' },
  { id: 'adventurer', label: 'مغامر (Adventurer)', icon: '🧗' },
  { id: 'avataaars', label: 'كلاسيك (Avataaars)', icon: '👨' },
  { id: 'big-smile', label: 'ابتسامة عريضة (Big Smile)', icon: '😀' }
];

const SEEDS = [
  'mina', 'ahmed', 'sara', 'alex', 'marie', 'rocky', 'leo', 'max', 'luna', 'chloe',
  'creative', 'happy', 'cool', 'smile', 'smart', 'super', 'champion', 'star', 'spark', 'glow',
  'explorer', 'hiker', 'gamer', 'snow', 'matrix', 'neon', 'cyber', 'retro', 'future', 'quantum',
  'coder', 'hacker', 'ninja', 'samurai', 'viking', 'knight', 'king', 'queen', 'alpha', 'omega'
];

const AVATAR_LIST = CATEGORIES.flatMap(cat => 
  SEEDS.map((seed, index) => ({
    id: `${cat.id}:${seed}`,
    style: cat.id,
    seed: seed,
    label: `${cat.label} ${index + 1}`
  }))
);

// Helper to get beautiful, dynamic avatar URLs
const getAvatarUrl = (avatar: string) => {
  if (!avatar) return "https://api.dicebear.com/7.x/avataaars/svg?seed=user";
  if (avatar.includes(':')) {
    const [style, seed] = avatar.split(':');
    return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`;
  }
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${avatar}`;
};

const getTeamHandle = (teamId: string) => (teamId === "gm" ? "ceo" : teamId);

// Builder for Studio Checklist based on the uploaded images
const buildDefaultStudioChecklist = (includeLogo = true): ChecklistItem[] => [
  {
    id: "step1",
    name: "Art Direction (التوجيه الفني)",
    duration: "4 h",
    completed: false,
    subItems: [
      { id: "sub1_1", name: "C.I & Page analysis", duration: "5 mins", completed: false },
      { id: "sub1_2", name: "Comp. analysis", duration: "15 mins", completed: false },
      { id: "sub1_3", name: "Watching general ideas", duration: "10 mins", completed: false },
      { id: "sub1_4", name: "Images for branding", duration: "10 mins", completed: false },
      { id: "sub1_5", name: "Typography – patterns - colors", duration: "15 mins", completed: false },
      { id: "sub1_6", name: "sketching", duration: "40 mins", completed: false },
      { id: "sub1_7", name: "applying", duration: "100 mins", completed: false },
      { id: "sub1_8", name: "presentation", duration: "45 mins", completed: false },
    ]
  },
  {
    id: "step2",
    name: "logo (الشعار والمخطط الفني)",
    duration: "16 h",
    isOptional: true,
    included: includeLogo,
    completed: false
  },
  {
    id: "step3",
    name: "Project – hotel (مشروع الفندق)",
    duration: "20 min",
    completed: false,
    subItems: [
      { id: "sub3_1", name: "Search for data", duration: "5 mins", completed: false },
      { id: "sub3_2", name: "applying", duration: "15 mins", completed: false },
    ]
  },
  {
    id: "step4",
    name: "Design / Ad Design (التصميم الإعلاني)",
    duration: "60 min",
    completed: false,
    subItems: [
      { id: "sub4_1", name: "sketching", duration: "15 mins", completed: false },
      { id: "sub4_2", name: "Stocks + prompt", duration: "10 mins", completed: false },
      { id: "sub4_3", name: "Designing", duration: "30 mins", completed: false },
      { id: "sub4_4", name: "Final touch", duration: "5 mins", completed: false },
    ]
  },
  {
    id: "step5",
    name: "Ad table (جدول الإعلانات)",
    duration: "50 min",
    completed: false,
    subItems: [
      { id: "sub5_1", name: "sketching", duration: "5 mins", completed: false },
      { id: "sub5_2", name: "Stocks + prompt", duration: "5 mins", completed: false },
      { id: "sub5_3", name: "Table designing", duration: "15 mins", completed: false },
      { id: "sub5_4", name: "Text", duration: "20 mins", completed: false },
      { id: "sub5_5", name: "final", duration: "5 mins", completed: false },
    ]
  },
  {
    id: "step6",
    name: "Layout (تنسيق الصفحات)",
    duration: "3h",
    completed: false
  },
  {
    id: "step7",
    name: "Printing (الطباعة والتسليم)",
    duration: "5h",
    completed: false
  },
  {
    id: "step8",
    name: "Ad hotels max 10 pic (إعلانات الفنادق 10 صور)",
    duration: "65 min",
    completed: false,
    subItems: [
      { id: "sub8_1", name: "Search + upscaling", duration: "15 mins", completed: false },
      { id: "sub8_2", name: "Sketching layout", duration: "5 mins", completed: false },
      { id: "sub8_3", name: "Layout applying", duration: "15 mins", completed: false },
      { id: "sub8_4", name: "10 photos", duration: "30 mins", completed: false },
    ]
  },
  {
    id: "step9",
    name: "Ad carousel 4:5 Design (تصميم دوار 4:5)",
    duration: "240:300 min",
    completed: false
  },
  {
    id: "step10",
    name: "Stories temp - quote (قالب استوري واقتباس)",
    duration: "15 min",
    completed: false
  }
];

// Builder for Videos Team Checklist based on the uploaded images
const buildDefaultVideosChecklist = (): ChecklistItem[] => [
  {
    id: "vStep1",
    name: "Shooting epi. (حلقة التصوير)",
    duration: "100:120 min",
    completed: false,
    subItems: [
      { id: "vSub1_1", name: "Watching & cutting", duration: "15:45 min", completed: false },
      { id: "vSub1_2", name: "Montage", duration: "50 mins", completed: false },
      { id: "vSub1_3", name: "Caption", duration: "5 min", completed: false },
      { id: "vSub1_4", name: "Finalling", duration: "20 min", completed: false },
    ]
  },
  {
    id: "vStep2",
    name: "Stock video (فيديو ستوك)",
    duration: "90 min",
    completed: false,
    subItems: [
      { id: "vSub2_1", name: "Collecting stocks", duration: "30 min", completed: false },
      { id: "vSub2_2", name: "V.O AI Generation", duration: "10 min", completed: false },
      { id: "vSub2_3", name: "Montage", duration: "30 min", completed: false },
      { id: "vSub2_4", name: "Caption", duration: "5 min", completed: false },
      { id: "vSub2_5", name: "Finalling", duration: "15 min", completed: false },
    ]
  },
  {
    id: "vStep3",
    name: "Project ad v.o (فيديو إعلاني)",
    duration: "60:90 min",
    completed: false,
    subItems: [
      { id: "vSub3_1", name: "Material", duration: "15 min", completed: false },
      { id: "vSub3_2", name: "Montage", duration: "45 min", completed: false },
      { id: "vSub3_3", name: "Caption", duration: "15 min", completed: false },
      { id: "vSub3_4", name: "Finalling", duration: "15 min", completed: false },
    ]
  },
  {
    id: "vStep4",
    name: "Motion (موشن جرافيك)",
    duration: "4 h",
    completed: false,
    subItems: [
      { id: "vSub4_1", name: "Animation", duration: "3:30 h", completed: false },
      { id: "vSub4_2", name: "Sound", duration: "30 mins", completed: false },
    ]
  },
  {
    id: "vStep5",
    name: "BTS (كواليس)",
    duration: "45 min",
    completed: false,
    subItems: [
      { id: "vSub5_1", name: "Watching", duration: "10 min", completed: false },
      { id: "vSub5_2", name: "Montage", duration: "25 min", completed: false },
      { id: "vSub5_3", name: "Finalling", duration: "10 min", completed: false },
    ]
  },
  {
    id: "vStep6",
    name: "Vibes (shooting & final)",
    duration: "30 min",
    completed: false,
  },
  {
    id: "vStep7",
    name: "Script V.o (سكريبت صوتي)",
    duration: "15 min",
    completed: false,
  },
];

// Builder for Content Team Checklist based on the uploaded images
const buildDefaultContentChecklist = (): ChecklistItem[] => [
  {
    id: "cStep1",
    name: "Analysis (تحليل وتحضير العميل)",
    duration: "350 mins",
    completed: false,
    subItems: [
      { id: "cSub1_1", name: "Brief reading", duration: "30 mins", completed: false },
      { id: "cSub1_2", name: "Identity", duration: "30 mins", completed: false },
      { id: "cSub1_3", name: "Service – product - projects", duration: "40 mins", completed: false },
      { id: "cSub1_4", name: "Page analysis", duration: "30 mins", completed: false },
      { id: "cSub1_5", name: "SWOT", duration: "60 mins", completed: false },
      { id: "cSub1_6", name: "Persona (3)", duration: "90 mins", completed: false },
      { id: "cSub1_7", name: "Competitors (3)", duration: "60 mins", completed: false },
      { id: "cSub1_8", name: "Over view", duration: "10 mins", completed: false },
    ]
  },
  {
    id: "cStep2",
    name: "Strategy (الاستراتيجية والخطة)",
    duration: "280:350 mins",
    completed: false,
    subItems: [
      { id: "cSub2_1", name: "Platforms & freq", duration: "15 mins", completed: false },
      { id: "cSub2_2", name: "TOV & Language", duration: "15 mins", completed: false },
      { id: "cSub2_3", name: "Sales funnel (3)", duration: "45 mins", completed: false },
      { id: "cSub2_4", name: "Content directions", duration: "90:120 mins", completed: false },
      { id: "cSub2_5", name: "Main idea", duration: "40:60 mins", completed: false },
      { id: "cSub2_6", name: "Quarter outline", duration: "15 mins", completed: false },
      { id: "cSub2_7", name: "Quarter topics", duration: "60:80 mins", completed: false },
    ]
  },
  {
    id: "cStep3",
    name: "Script writing (كتابة السيناريو)",
    duration: "35:50 mins",
    completed: false,
    subItems: [
      { id: "cSub3_1", name: "References & reading", duration: "15 mins", completed: false },
      { id: "cSub3_2", name: "writing", duration: "15:30 mins", completed: false },
      { id: "cSub3_3", name: "reviewing", duration: "5 mins", completed: false },
    ]
  },
  {
    id: "cStep4",
    name: "Pic of content / Post (منشور محتوى)",
    duration: "40:55 mins",
    completed: false,
    subItems: [
      { id: "cSub4_1", name: "References & reading", duration: "15 mins", completed: false },
      { id: "cSub4_2", name: "writing", duration: "10:20 mins", completed: false },
      { id: "cSub4_3", name: "reviewing", duration: "5 mins", completed: false },
      { id: "cSub4_4", name: "visual", duration: "10:15 mins", completed: false },
    ]
  },
  {
    id: "cStep5",
    name: "Hotel - project (مشروع الفندق)",
    duration: "20:25 mins",
    completed: false,
    subItems: [
      { id: "cSub5_1", name: "Search", duration: "5:10 mins", completed: false },
      { id: "cSub5_2", name: "writing", duration: "10 mins", completed: false },
      { id: "cSub5_3", name: "reviewing", duration: "5 mins", completed: false },
    ]
  },
  {
    id: "cStep6",
    name: "Video caption (كابشن الفيديو)",
    duration: "20 mins",
    completed: false,
    subItems: [
      { id: "cSub6_1", name: "Watching - reading", duration: "5 mins", completed: false },
      { id: "cSub6_2", name: "writing", duration: "10 mins", completed: false },
      { id: "cSub6_3", name: "reviewing", duration: "5 mins", completed: false },
    ]
  },
  {
    id: "cStep7",
    name: "Ad copy & idea (فكرة ونص إعلاني)",
    duration: "40:55 mins",
    completed: false,
    subItems: [
      { id: "cSub7_1", name: "References & reading", duration: "15 mins", completed: false },
      { id: "cSub7_2", name: "writing", duration: "10:20 mins", completed: false },
      { id: "cSub7_3", name: "reviewing", duration: "5 mins", completed: false },
      { id: "cSub7_4", name: "visual", duration: "10:15 mins", completed: false },
    ]
  },
  {
    id: "cStep8",
    name: "Hotel ad copy (نص إعلاني فندق)",
    duration: "20:25 mins",
    completed: false,
    subItems: [
      { id: "cSub8_1", name: "Search", duration: "5:10 mins", completed: false },
      { id: "cSub8_2", name: "writing", duration: "10 mins", completed: false },
      { id: "cSub8_3", name: "reviewing", duration: "5 mins", completed: false },
    ]
  },
  {
    id: "cStep9",
    name: "Ad script (سيناريو إعلاني)",
    duration: "30 mins",
    completed: false,
    subItems: [
      { id: "cSub9_1", name: "search", duration: "5 mins", completed: false },
      { id: "cSub9_2", name: "writing", duration: "25 mins", completed: false },
      { id: "cSub9_3", name: "reviewing", duration: "5 mins", completed: false },
    ]
  }
];

// Builder for Media Buyers Team Checklist based on the uploaded images
const buildDefaultMediaBuyersChecklist = (): ChecklistItem[] => [
  {
    id: "mStep1",
    name: "Analysis (التحليل)",
    duration: "250 mins",
    completed: false,
    subItems: [
      { id: "mSub1_1", name: "Page analysis", duration: "30 mins", completed: false },
      { id: "mSub1_2", name: "SWOT", duration: "60 mins", completed: false },
      { id: "mSub1_3", name: "Persona (3)", duration: "90 mins", completed: false },
      { id: "mSub1_4", name: "Compatitors (3)", duration: "60 mins", completed: false },
      { id: "mSub1_5", name: "Over view", duration: "10 mins", completed: false },
    ]
  },
  {
    id: "mStep2",
    name: "Strategy (الاستراتيجية)",
    duration: "280:350 mins",
    completed: false,
    subItems: [
      { id: "mSub2_1", name: "Platforms & freq", duration: "15 mins", completed: false },
      { id: "mSub2_2", name: "TOV & Langauage", duration: "15 mins", completed: false },
      { id: "mSub2_3", name: "Sales funnel (3)", duration: "45 mins", completed: false },
      { id: "mSub2_4", name: "Content directions", duration: "90:120 mins", completed: false },
    ]
  },
  {
    id: "mStep3",
    name: "Media plan Branding (خطة الوعي بالعلامة)",
    duration: "120 min",
    completed: false
  },
  {
    id: "mStep4",
    name: "Media plan Salles (خطة المبيعات)",
    duration: "120 min",
    completed: false
  },
  {
    id: "mStep5",
    name: "New ad idea (فكرة إعلانية جديدة)",
    duration: "60 min",
    completed: false
  },
  {
    id: "mStep6",
    name: "New ad creation (إنشاء الإعلان الجديد)",
    duration: "30 min",
    completed: false,
    subItems: [
      { id: "mSub6_1", name: "Page like", duration: "5 mins", completed: false },
      { id: "mSub6_2", name: "Video Views Camp", duration: "5 mins", completed: false },
      { id: "mSub6_3", name: "whats app Camp", duration: "5 mins", completed: false },
      { id: "mSub6_4", name: "Lead Generation Camp", duration: "5 mins", completed: false },
      { id: "mSub6_5", name: "Messages Camp", duration: "5 mins", completed: false },
      { id: "mSub6_6", name: "visit profile", duration: "5 mins", completed: false },
    ]
  },
  {
    id: "mStep7",
    name: "Daily reports (التقارير اليومية)",
    duration: "30:60 min / day",
    completed: false
  },
  {
    id: "mStep8",
    name: "Weekly reports (التقارير الأسبوعية)",
    duration: "30 min / client",
    completed: false
  },
  {
    id: "mStep9",
    name: "Mothly reports (التقارير الشهرية)",
    duration: "30:60 min / client",
    completed: false
  },
  {
    id: "mStep10",
    name: "Results Matching with media plan (مطابقة النتائج)",
    duration: "min 70%",
    completed: false
  }
];

// Media Buyer Report Interface
interface MediaBuyerReport {
  id: string;
  companyId: string;
  clientId: string;
  day: string; // YYYY-MM-DD
  adName: string;
  adType: string; // Page like, Video Views Camp, etc.
  platforms: string[]; // ['facebook', 'tiktok', etc.]
  results: string; // text/number
  currency: 'USD' | 'EGP';
  costPerResult: number;
  amountSpent: number;
  amountSpentManual?: boolean;
  isClosed: boolean;
  needsNewCreative: boolean;
  needsNewCopywrite: boolean;
  action?: string;
  photoUrl?: string;
  createdAt?: string;
  createdBy?: string;
}

// Shooting Day interface
interface ShootingDay {
  id: string;
  clientId: string;
  companyId: string;
  locations: Record<string, string>; // date -> location mapping (per-day, optional)
  dates: string[];       // Array of YYYY-MM-DD strings
  assigneeIds: number[];
  notes?: string;
  createdAt?: string;
}


const getChecklistStats = (checklist?: ChecklistItem[]) => {
  if (!checklist) return { total: 0, completed: 0, percentage: 0 };
  let total = 0;
  let completed = 0;
  checklist.forEach(step => {
    if (step.isOptional && !step.included) return; // Skip if logo is optional and excluded
    if (step.subItems && step.subItems.length > 0) {
      step.subItems.forEach(sub => {
        total++;
        if (sub.completed) completed++;
      });
    } else {
      total++;
      if (step.completed) completed++;
    }
  });
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percentage };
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
          {part}
        </a>
      );
    }
    return part;
  });
};

const getCurrentStepName = (task: any) => {
  if (!task.checklist || task.checklist.length === 0) {
    return task.status === "completed" ? "مكتمل بالكامل" : "قيد التنفيذ";
  }
  const currentStep = task.checklist.find((step: any) => {
    if (step.isOptional && !step.included) return false;
    return !step.completed;
  });
  return currentStep ? currentStep.name : "مكتمل بالكامل";
};

const SEEDED_TASK_EN_COPY: Record<string, { title: string; note: string }> = {
  t1: {
    title: "Visual identity design and new logo",
    note: "We are working on the initial logo concepts and have finished choosing the color palette."
  },
  t2: {
    title: "Shoot and edit the main advertising video",
    note: "We are adjusting colors, adding sound effects, and have finished cutting and assembling the scenes."
  },
  t3: {
    title: "Write the Ramadan campaign script",
    note: "Waiting to start the first workshop for writing the promotional series concepts."
  },
  t4: {
    title: "Launch and manage the Snapchat sales campaign",
    note: "We are improving targeting, increasing the budget, and have finished preparing the ad account and creatives."
  },
  t5: {
    title: "Analyze Q1 advertising campaign performance",
    note: "Data extraction, final report preparation, and management presentation have been completed."
  },
  t6: {
    title: "Design X and Instagram posts",
    note: "Ten Instagram posts were designed, X platform sizes were adjusted, and the designs were approved."
  },
  t7: {
    title: "Write marketing blog articles",
    note: "We are working on the second article about modern marketing strategies, and the first article is complete."
  },
  t8: {
    title: "Edit promotional video for the new product",
    note: "Waiting to receive the raw footage from the client."
  }
};

const hasLocalizedText = (value: string) => /[\u0600-\u06FF]|[ØÙÚÛ]|â[^\s]*/.test(value);

const displayEnglishSafeText = (value: any, fallback: string) => {
  const raw = String(value || "").trim();
  if (!raw) return fallback;
  const cleaned = raw
    .replace(/\s*\([^)]*[\u0600-\u06FFØÙÚÛ][^)]*\)/g, "")
    .replace(/â€“|â€”/g, "-")
    .replace(/ØŒ/g, ",")
    .trim();
  if (!hasLocalizedText(cleaned)) return cleaned;
  const leadingEnglish = cleaned.match(/[A-Za-z0-9][A-Za-z0-9\s/&+.,:'-]*/)?.[0]?.trim();
  return leadingEnglish || fallback;
};

const getTaskDisplayTitle = (task: any, language: string) => {
  if (language !== "en") return task.title;
  return SEEDED_TASK_EN_COPY[task.id]?.title || displayEnglishSafeText(task.title, "Task details pending English copy");
};

const getTaskDisplayNote = (task: any, language: string) => {
  if (language !== "en") return task.progressNote;
  return SEEDED_TASK_EN_COPY[task.id]?.note || displayEnglishSafeText(task.progressNote, "No English progress note added for this task yet.");
};

const getChecklistDisplayText = (value: any, language: string) => {
  if (language !== "en") return value;
  return displayEnglishSafeText(value, "Checklist step");
};

const getDeliveryStatus = (task: any, language = 'ar') => {
  if (task.status !== "completed") return null;
  const deadlineDateStr = task.originalDeadline || task.deadline;
  const completionDateStr = task.completedAt || task.receiveDate || new Date().toISOString();
  
  const deadlineDate = new Date(deadlineDateStr);
  const completionDate = new Date(completionDateStr);
  
  if (isNaN(deadlineDate.getTime()) || isNaN(completionDate.getTime())) {
    return { isLate: false, label: language === 'en' ? 'Delivered' : "تم التسليم" };
  }
  
  const diffMs = completionDate.getTime() - deadlineDate.getTime();
  if (diffMs > 0) {
    const diffHours = Math.round(diffMs / (1000 * 60 * 60));
    return {
      isLate: true,
      label: language === 'en' ? `Late by ${diffHours}h` : `متأخر بـ ${diffHours} س`
    };
  } else {
    return {
      isLate: false,
      label: language === 'en' ? 'Delivered on time' : "تم التسليم في الموعد"
    };
  }
};

const getCreativeType = (value: string): 'image' | 'link' | 'text' | 'empty' => {
  if (!value) return 'empty';
  const valTrimmed = value.trim();
  if (valTrimmed.startsWith('data:image/') || valTrimmed.match(/\.(jpeg|jpg|gif|png|webp|svg)($|\?)/i)) {
    return 'image';
  }
  if (valTrimmed.startsWith('http://') || valTrimmed.startsWith('https://')) {
    return 'link';
  }
  return 'text';
};

const formatDateISO = (d: Date) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const getDaysInMonth = (date: Date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const days = [];
  
  const firstDay = new Date(year, month, 1);
  const startDayOfWeek = firstDay.getDay(); 
  
  const prevMonthEnd = new Date(year, month, 0).getDate();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const padDate = new Date(year, month - 1, prevMonthEnd - i);
    days.push({
      date: padDate,
      isCurrentMonth: false,
      dateString: formatDateISO(padDate)
    });
  }
  
  const currentMonthEnd = new Date(year, month + 1, 0).getDate();
  for (let i = 1; i <= currentMonthEnd; i++) {
    const currentDay = new Date(year, month, i);
    days.push({
      date: currentDay,
      isCurrentMonth: true,
      dateString: formatDateISO(currentDay)
    });
  }
  
  const remainingCells = 42 - days.length;
  for (let i = 1; i <= remainingCells; i++) {
    const padDate = new Date(year, month + 1, i);
    days.push({
      date: padDate,
      isCurrentMonth: false,
      dateString: formatDateISO(padDate)
    });
  }
  
  return days;
};

export default function Teams({ currentUser }: TeamsProps) {
  const { language, t } = useLanguage();
  const { showAlert, showConfirm } = useAlert();
  const showLegacyAnalysisTable = false;
  const showLegacyMessageModal = false;
  // Navigation & View Mode State
  const [viewMode, setViewMode] = useState<"list" | "detail" | "group-chat">("list");
  const [activeTeamId, setActiveTeamId] = useState("studio");
  const [subTab, setSubTab] = useState<"tasks" | "reports" | "custom" | "briefs">("tasks");

  // Client Requests & AM Weekly Reports States
  const [clientRequests, setClientRequests] = useState<any[]>([]);
  const [amWeeklyReport, setAmWeeklyReport] = useState<any>({ rows: [] });
  const [amAutoGen, setAmAutoGen] = useState(false);
  const [amWeeklyFrom, setAmWeeklyFrom] = useState("");
  const [amWeeklyTo, setAmWeeklyTo] = useState("");
  const [activeMediaBuyerReportTab, setActiveMediaBuyerReportTab] = useState<'daily' | 'weekly'>('daily');
  const [amAutoGenChoiceMode, setAmAutoGenChoiceMode] = useState<'enable' | 'disable' | null>(null);
  const [amAutoGenEnableAction, setAmAutoGenEnableAction] = useState<'replace-live' | 'replace-period' | 'keep-period' | 'keep-live' | null>(null);

  // Members state
  const [allMembers, setAllMembers] = useState<MemberData[]>(() => apiService.getMembersSync());
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // all, active

  // Tasks state (Simulated database with LocalStorage persistence)
  // Synchronous initializer: seed tasks + assign default checklists on first load
  const [teamTasks, setTeamTasks] = useState<any[]>(() => {
    const cached = localStorage.getItem("adzona_team_tasks");
    let loadedTasks: any[];
    if (cached) {
      loadedTasks = getCachedLocalStorage("adzona_team_tasks", []);
    } else {
      // Seed initial tasks inline (seedInitialTasks will also write to localStorage)
      loadedTasks = []; // will be populated by seedInitialTasks below
    }

    // Assign default checklists to tasks missing them
    const withChecklists = loadedTasks.map((t: any) => {
      if (t.teamId === "studio" && !t.checklist) return { ...t, checklist: buildDefaultStudioChecklist(true) };
      if (t.teamId === "videos" && !t.checklist) return { ...t, checklist: buildDefaultVideosChecklist() };
      if (t.teamId === "content" && !t.checklist) return { ...t, checklist: buildDefaultContentChecklist() };
      if (t.teamId === "media-buyers" && !t.checklist) return { ...t, checklist: buildDefaultMediaBuyersChecklist() };
      return t;
    });

    // Write back if checklists were added
    if (cached) {
      const updatedStr = JSON.stringify(withChecklists);
      if (updatedStr !== cached) {
        saveTasksCache(withChecklists);
      }
    }

    return withChecklists;
  });

  // Studio Checklist Modal State
  const [isChecklistModalOpen, setIsChecklistModalOpen] = useState(false);
  const [checklistTaskId, setChecklistTaskId] = useState<string | null>(null);
  const [expandedStepId, setExpandedStepId] = useState<string | null>("step1");

  // Step Completer Picker State (popup when leader completes a task)
  const [isCompleterPickerOpen, setIsCompleterPickerOpen] = useState(false);
  const [pickerStepId, setPickerStepId] = useState<string | null>(null);
  const [pickerSubId, setPickerSubId] = useState<string | null>(null);
  const [showAllTeamInPicker, setShowAllTeamInPicker] = useState(false);

  // New Client Task Modal State
  const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskClientId, setNewTaskClientId] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState("P2");
  const [newTaskAssigneeIds, setNewTaskAssigneeIds] = useState<number[]>([]);
  const [newTaskJobType, setNewTaskJobType] = useState<'normal' | 'custom'>('normal');
  const [newTaskTeamId, setNewTaskTeamId] = useState("studio");
  const [newTaskDeadline, setNewTaskDeadline] = useState("");
  const [newTaskDetails, setNewTaskDetails] = useState("");
  const [newTaskQuantity, setNewTaskQuantity] = useState(1);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [revisionSourceTask, setRevisionSourceTask] = useState<any | null>(null);

  // Add Member Modal State
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberPassword, setNewMemberPassword] = useState("");
  const [showNewMemberPassword, setShowNewMemberPassword] = useState(false);
  const [newMemberRole, setNewMemberRole] = useState<UserRole>(UserRole.TEAM_MEMBER);
  const [newMemberTeamId, setNewMemberTeamId] = useState("studio");
  const [newMemberEmailPrefixOverride, setNewMemberEmailPrefixOverride] = useState("");
  const [isSubmittingMember, setIsSubmittingMember] = useState(false);
  const [addMemberError, setAddMemberError] = useState<string | null>(null);
  const isSubmittingMemberRef = React.useRef(false);
  
  // Custom permissions for the new member
  const [permissionViewTeam, setPermissionViewTeam] = useState(true);
  const [permissionCreateAccounts, setPermissionCreateAccounts] = useState(false);
  const [permissionViewAllTeams, setPermissionViewAllTeams] = useState(false);
  const [permissionManageTeam, setPermissionManageTeam] = useState(false);
  const [permissionManageAllTeams, setPermissionManageAllTeams] = useState(false);

  // Avatar picker inside Add Member
  const [selectedAvatarId, setSelectedAvatarId] = useState("avataaars:mina");
  const [activeAvatarCategory, setActiveAvatarCategory] = useState("micah");

  // Assign Task Modal State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [modalTaskStatus, setModalTaskStatus] = useState("pending");
  const [modalProgressNote, setModalProgressNote] = useState("");

  const [shootingDays, setShootingDays] = useState<ShootingDay[]>(() => getCachedLocalStorage("adzona_shooting_days", []));
  const [isShootingDayModalOpen, setIsShootingDayModalOpen] = useState(false);
  const [newShootClientId, setNewShootClientId] = useState("");
  const [newShootCompanyId, setNewShootCompanyId] = useState("adzonaa");
  const [newShootLocations, setNewShootLocations] = useState<Record<string, string>>({});
  const [newShootDates, setNewShootDates] = useState<string[]>([]);
  const [newShootAssigneeIds, setNewShootAssigneeIds] = useState<number[]>([]);
  const [newShootNotes, setNewShootNotes] = useState("");
  const [modalCalendarMonth, setModalCalendarMonth] = useState(new Date());

  // Main Calendar State (Right Side Calendar)
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(formatDateISO(new Date()));

  // Edit Crew Modal State
  const [editingShootId, setEditingShootId] = useState<string | null>(null);
  const [isEditShootCrewModalOpen, setIsEditShootCrewModalOpen] = useState(false);

  // Other modals
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [leftPanelTab, setLeftPanelTab] = useState<"members" | "chat">("members");
  const [isTeamChatOpen, setIsTeamChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [newChatMessage, setNewChatMessage] = useState("");
  const [activeReactionPickerMsgId, setActiveReactionPickerMsgId] = useState<string | null>(null);
  const [groupChats, setGroupChats] = useState<any[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  
  // Group creation modal states
  const [isCreateGroupModalOpen, setIsCreateGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupSelectedMembers, setNewGroupSelectedMembers] = useState<number[]>([]);
  const [newGroupSelectedAdmins, setNewGroupSelectedAdmins] = useState<number[]>([]);
  const [groupMemberSearch, setGroupMemberSearch] = useState("");
  const [groupTeamFilter, setGroupTeamFilter] = useState("all");
  
  // Group edit modal states
  const [isEditGroupModalOpen, setIsEditGroupModalOpen] = useState(false);

  const [briefSubmissions, setBriefSubmissions] = useState<any[]>([]);
  const [selectedBriefSub, setSelectedBriefSub] = useState<any | null>(null);
  const chatContainerRef = React.useRef<HTMLDivElement>(null);

  // Postpone deadline modal state
  const [isPostponeModalOpen, setIsPostponeModalOpen] = useState(false);
  const [postponeTaskId, setPostponeTaskId] = useState<string | null>(null);
  const [postponeDeadline, setPostponeDeadline] = useState("");

  // Message read receipts modal state
  const [isMessageReceiptsModalOpen, setIsMessageReceiptsModalOpen] = useState(false);
  const [selectedMessageForReceipts, setSelectedMessageForReceipts] = useState<any | null>(null);

  // Filters for shooting days (new full-width calendar)
  const [shootFilterCompanyId, setShootFilterCompanyId] = useState("all");
  const [shootFilterClientId, setShootFilterClientId] = useState("all");

  // Account Manager sub-tab under reports
  const [activeReportSubTab, setActiveReportSubTab] = useState<'campaign' | 'qualitative'>('campaign');
  const [questionnaire, setQuestionnaire] = useState<any>({
    fromStr: "",
    toStr: "",
    weekConclusion: "",
    objKpiBranding: "",
    brandingAchieved: "",
    brandingNotes: "",
    objKpiConversions: "",
    conversionsAchieved: "",
    conversionsNotes: "",
    satisfactionRate: 7,
    satisfactionNotes: "",
    strengthPoints: "",
    weaknessPoints: "",
    recommendations: "",
    problemsClient: "",
    problemsTeams: "",
    generalNotes: "",
    isSentToClient: false,
    updatedAt: new Date().toISOString()
  });

  const [modalTaskDeadline, setModalTaskDeadline] = useState("");

  // Media Buyer Reports State
  const [mediaBuyerReports, setMediaBuyerReports] = useState<MediaBuyerReport[]>([]);
  const [isAddReportModalOpen, setIsAddReportModalOpen] = useState(false);
  const [isSetBudgetModalOpen, setIsSetBudgetModalOpen] = useState(false);
  const [clientBudgets, setClientBudgets] = useState<Record<string, { amount: number; currency: 'USD' | 'EGP' }>>({});

  // Add Report Form State
  const [newReportAdName, setNewReportAdName] = useState("");
  const [newReportAdType, setNewReportAdType] = useState("Page like");
  const [newReportPlatforms, setNewReportPlatforms] = useState<string[]>([]);
  const [newReportResults, setNewReportResults] = useState("");
  const [newReportCostPerResult, setNewReportCostPerResult] = useState("");
  const [newReportAmountSpent, setNewReportAmountSpent] = useState("");
  const [newReportAmountSpentManual, setNewReportAmountSpentManual] = useState(false);
  const [newReportNeedsCreative, setNewReportNeedsCreative] = useState(false);
  const [newReportNeedsCopywrite, setNewReportNeedsCopywrite] = useState(false);
  const [newReportAction, setNewReportAction] = useState("");
  const [newReportPhotoUrl, setNewReportPhotoUrl] = useState("");
  const [newReportDay, setNewReportDay] = useState(formatDateISO(new Date(Date.now() - 24 * 60 * 60 * 1000)));

  // Set Budget Form State
  const [budgetInputAmount, setBudgetInputAmount] = useState("");
  const [budgetInputCurrency, setBudgetInputCurrency] = useState<'USD' | 'EGP'>("USD");

  // Filtering task by company and client
  const [activeCompanyTab, setActiveCompanyTab] = useState("adzonaa");
  const [selectedClientId, setSelectedClientId] = useState("all");

  // Filtering media buyer reports by company and client
  const [reportCompanyTab, setReportCompanyTab] = useState("adzonaa");
  const [reportClientId, setReportClientId] = useState("all");

  // ===== Analysis Data Dashboard State =====
  const [analysisRecords, setAnalysisRecords] = useState<AnalysisRecord[]>([]);
  const seedAnalysisRecords: AnalysisRecord[] = [
      { id: "ar_1", taskId: "t1", title: t("تصميم الهوية البصرية وشعار جديد"), clientId: "c1", companyId: "adzonaa", teamId: "studio", accountManagerId: 3, createdAt: "2026-06-01T09:00", deadline: "2026-06-08T18:00", assignedToIds: [1, 2], assigneesCount: 2, startTaskDate: "", receiveDate: "", amReceiveStatus: "Pending", version: 1, notes: "تم إنشاء المهمة وتكليف الكوادر", timestamp: "2026-06-01T09:00" },
      { id: "ar_2", taskId: "t1", title: t("تصميم الهوية البصرية وشعار جديد"), clientId: "c1", companyId: "adzonaa", teamId: "studio", accountManagerId: 3, createdAt: "2026-06-01T09:00", deadline: "2026-06-08T18:00", assignedToIds: [1, 2], assigneesCount: 2, startTaskDate: "2026-06-02T10:00", receiveDate: "", amReceiveStatus: "Pending", version: 2, notes: "بدأ العمل على المهمة - شغالين في رسم الأفكار الأولية", timestamp: "2026-06-02T10:00" },
      { id: "ar_3", taskId: "t2", title: t("تصوير ومونتاج الفيديو الإعلاني الرئيسي"), clientId: "c5", companyId: "logfilm", teamId: "videos", accountManagerId: 3, createdAt: "2026-06-02T11:00", deadline: "2026-06-12T18:00", assignedToIds: [3], assigneesCount: 1, startTaskDate: "2026-06-03T09:30", receiveDate: "", amReceiveStatus: "Pending", version: 1, notes: "تم إنشاء المهمة وبدأ العمل", timestamp: "2026-06-02T11:00" },
      { id: "ar_4", taskId: "t3", title: t("كتابة سيناريو الحملة الرمضانية"), clientId: "c3", companyId: "brinkaa", teamId: "content", accountManagerId: 3, createdAt: "2026-06-03T10:00", deadline: "2026-06-15T18:00", assignedToIds: [], assigneesCount: 0, startTaskDate: "", receiveDate: "", amReceiveStatus: "Pending", version: 1, notes: "تم إنشاء المهمة - في الانتظار لبدء ورشة العمل", timestamp: "2026-06-03T10:00" },
      { id: "ar_5", taskId: "t4", title: t("إطلاق وإدارة حملة المبيعات على سناب شات"), clientId: "c2", companyId: "adzonaa", teamId: "media-buyers", accountManagerId: 3, createdAt: "2026-06-01T08:30", deadline: "2026-06-06T18:00", assignedToIds: [1], assigneesCount: 1, startTaskDate: "2026-06-01T14:00", receiveDate: "", amReceiveStatus: "Pending", version: 1, notes: "تم إنشاء المهمة وبدأ العمل", timestamp: "2026-06-01T08:30" },
      { id: "ar_6", taskId: "t5", title: t("تحليل أداء الحملات الإعلانية للربع الأول"), clientId: "c1", companyId: "adzonaa", teamId: "data-analysis", accountManagerId: 3, createdAt: "2026-05-28T10:00", deadline: "2026-06-04T18:00", assignedToIds: [3], assigneesCount: 1, startTaskDate: "2026-05-29T09:00", receiveDate: "", amReceiveStatus: "Pending", version: 1, notes: "تم إنشاء المهمة وبدأ العمل", timestamp: "2026-05-28T10:00" },
      { id: "ar_7", taskId: "t5", title: t("تحليل أداء الحملات الإعلانية للربع الأول"), clientId: "c1", companyId: "adzonaa", teamId: "data-analysis", accountManagerId: 3, createdAt: "2026-05-28T10:00", deadline: "2026-06-04T18:00", assignedToIds: [3], assigneesCount: 1, startTaskDate: "2026-05-29T09:00", receiveDate: "2026-06-03T16:00", amReceiveStatus: "Approved", version: 2, notes: "تم الانتهاء واعتماد التقرير النهائي", timestamp: "2026-06-03T16:00" },
      { id: "ar_8", taskId: "t6", title: t("تصميم منشورات منصة إكس والإنستغرام"), clientId: "c2", companyId: "adzonaa", teamId: "studio", accountManagerId: 3, createdAt: "2026-06-02T13:00", deadline: "2026-06-07T18:00", assignedToIds: [2], assigneesCount: 1, startTaskDate: "2026-06-03T09:00", receiveDate: "2026-06-07T15:00", amReceiveStatus: "Approved", version: 1, notes: "تم الانتهاء واعتماد التصميمات", timestamp: "2026-06-07T15:00" },
      { id: "ar_9", taskId: "t7", title: t("كتابة مقالات تسويقية للمدونة"), clientId: "c1", companyId: "adzonaa", teamId: "content", accountManagerId: 3, createdAt: "2026-06-03T09:00", deadline: "2026-06-10T18:00", assignedToIds: [1], assigneesCount: 1, startTaskDate: "2026-06-04T11:00", receiveDate: "", amReceiveStatus: "Pending", version: 1, notes: "تم إنشاء المهمة وبدأ العمل", timestamp: "2026-06-03T09:00" },
      { id: "ar_10", taskId: "t8", title: t("مونتاج فيديو ترويجي للمنتج الجديد"), clientId: "c4", companyId: "brinkaa", teamId: "videos", accountManagerId: 3, createdAt: "2026-06-04T12:00", deadline: "2026-06-14T18:00", assignedToIds: [], assigneesCount: 0, startTaskDate: "", receiveDate: "", amReceiveStatus: "Pending", version: 1, notes: "تم إنشاء المهمة - ننتظر استلام المواد", timestamp: "2026-06-04T12:00" },
    ];
  const [analysisSearchQuery, setAnalysisSearchQuery] = useState("");
  const [analysisCompanyTab, setAnalysisCompanyTab] = useState("all");
  const [analysisClientId, setAnalysisClientId] = useState("all");
  const [analysisTeamFilter, setAnalysisTeamFilter] = useState("all");
  const [isAnalysisPreviewOpen, setIsAnalysisPreviewOpen] = useState(false);
  const [previewingAnalysisRecord, setPreviewingAnalysisRecord] = useState<AnalysisRecord | null>(null);

  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [editingAnalysisRecord, setEditingAnalysisRecord] = useState<AnalysisRecord | null>(null);

  const [analysisRecordMode, setAnalysisRecordMode] = useState<'new_task' | 'new_version'>('new_task');
  const [selectedParentTaskId, setSelectedParentTaskId] = useState<string>('');

  const generatedTaskIds = [...new Set([
    ...analysisRecords.map(record => record.taskId),
    ...teamTasks.map(task => task.id),
  ].filter(taskId => taskId && (taskId.startsWith("t_") || taskId.length > 5)))].sort();
  const cleanTaskIdMap = new Map(generatedTaskIds.map((taskId, index) => [taskId, `t${index + 9}`]));
  const getCleanTaskId = (taskId: string): string => {
    if (!taskId) return "";
    if (/^t\d+$/.test(taskId) || /^\d+$/.test(taskId)) {
      return taskId;
    }
    if (taskId.startsWith("t_") || taskId.length > 5) {
      return cleanTaskIdMap.get(taskId) || taskId;
    }
    return taskId;
  };

  const getTaskNumber = (taskId: string): number => {
    if (!taskId) return 0;
    const num = parseInt(taskId.replace(/\D/g, ''), 10);
    return isNaN(num) ? 0 : num;
  };

  const getNextTaskId = (records: AnalysisRecord[]): string => {
    let maxNum = 0;
    records.forEach(r => {
      const num = getTaskNumber(r.taskId);
      if (num > maxNum) maxNum = num;
    });
    return `t${maxNum + 1}`;
  };

  // Form states for manual additions/edits of analysis history records
  const [analysisFormTaskId, setAnalysisFormTaskId] = useState("");
  const [analysisFormTitle, setAnalysisFormTitle] = useState("");
  const [analysisFormClientId, setAnalysisFormClientId] = useState("");
  const [analysisFormCompanyId, setAnalysisFormCompanyId] = useState("adzonaa");
  const [analysisFormTeamId, setAnalysisFormTeamId] = useState("studio");
  const [analysisFormAMId, setAnalysisFormAMId] = useState<number>(3);
  const [analysisFormCreatedAt, setAnalysisFormCreatedAt] = useState("");
  const [analysisFormDeadline, setAnalysisFormDeadline] = useState("");
  const [analysisFormAssignedToIds, setAnalysisFormAssignedToIds] = useState<number[]>([]);
  const [analysisFormStartTaskDate, setAnalysisFormStartTaskDate] = useState("");
  const [analysisFormReceiveDate, setAnalysisFormReceiveDate] = useState("");
  const [analysisFormAmReceiveStatus, setAnalysisFormAmReceiveStatus] = useState<'Approved' | 'Pending' | 'Needs Review'>("Pending");
  const [analysisFormNotes, setAnalysisFormNotes] = useState("");

  // Determine permissions of current logged-in user
  const isCEO = currentUser?.role === UserRole.CEO;
  const isAccountManager = currentUser?.role === UserRole.ACCOUNT_MANAGER;
  const isSuperAdminOrGM = isCEO;
  const canViewAll = isSuperAdminOrGM || isAccountManager || currentUser?.canViewAllTeams === true;
  const canManageTeamStructure = isCEO;
  const canEditTaskDates = canManageTeamStructure;
  const canManageActiveTeamWorkflow = isCEO ||
    (currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId === activeTeamId) ||
    (isCEO && activeTeamId === 'gm') ||
    (isAccountManager && activeTeamId === 'account-manager');
  const canAssignActiveTeamWorkers = canManageActiveTeamWorkflow;
  const isReviewOnlyRole = !canManageActiveTeamWorkflow &&
    (isCEO || isAccountManager || currentUser?.teamId === 'account-manager' || currentUser?.teamId === 'gm');
  const canReviewTasks =
    currentUser?.role === UserRole.ACCOUNT_MANAGER ||
    currentUser?.role === UserRole.CEO;
  const canCreateGroupChats =
    canManageTeamStructure ||
    (currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId === activeTeamId);
  // AM cannot view/access the CEO (gm) team page
  const canViewActiveTeam = (() => {
    if (currentUser?.role === UserRole.CEO) return true;
    if (activeTeamId === 'gm') return false; // Only the CEO can view the CEO team.
    if (currentUser?.role === UserRole.ACCOUNT_MANAGER) return true;
    return currentUser?.teamId === activeTeamId;
  })();
  const canAddMember = canManageTeamStructure;
  const canCreateTask = canManageTeamStructure || (currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId === activeTeamId);
  const isMediaBuyerStaff =
    currentUser?.teamId === "media-buyers" ||
    currentUser?.teamName?.toLowerCase().includes("media buyer") ||
    currentUser?.teamName?.toLowerCase().includes("media buyers");
  const canEditMediaBuyerReports =
    activeTeamId === "media-buyers" &&
    (isCEO || (isMediaBuyerStaff && !isCEO && !isAccountManager));
  const canEditAnalysisRecords = isCEO ||
    (currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId === "data-analysis" && activeTeamId === "data-analysis");
  const canManageShootDays = canManageTeamStructure ||
    (currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId === "videos");

  useEffect(() => {
    const legacy = localStorage.getItem("adzona_analysis_records");
    void loadClientData<AnalysisRecord[]>("teams.analysis", {}, seedAnalysisRecords, canEditAnalysisRecords ? {
      keys: ["adzona_analysis_records"],
      read: () => {
        if (!legacy) return seedAnalysisRecords;
        try { return JSON.parse(legacy); } catch { return seedAnalysisRecords; }
      }
    } : undefined).then(setAnalysisRecords).catch(() => setAnalysisRecords([]));
  }, [canEditAnalysisRecords]);

  useEffect(() => {
    const legacy = localStorage.getItem("adzona_group_chats");
    void loadClientData<any[]>("teams.groups", {}, [], canCreateGroupChats ? {
      keys: ["adzona_group_chats"],
      read: () => {
        if (!legacy) return undefined;
        try { return JSON.parse(legacy); } catch { return []; }
      }
    } : undefined).then(setGroupChats).catch(() => setGroupChats([]));
  }, [canCreateGroupChats]);

  useEffect(() => {
    const legacyReports = getCachedLocalStorage<MediaBuyerReport[]>("adzona_media_buyer_reports", []);
    const legacyBudgets = getCachedLocalStorage<Record<string, { amount: number; currency: 'USD' | 'EGP' }>>("adzona_client_budgets", {});
    void Promise.all(CLIENTS.map(async client => {
      const reports = await loadClientData<MediaBuyerReport[]>("reports.daily", { clientId: client.id }, [], canEditMediaBuyerReports ? {
        keys: [],
        read: () => legacyReports.filter(report => report.clientId === client.id)
      } : undefined);
      const budget = await loadClientData<{ amount: number; currency: 'USD' | 'EGP' } | null>("reports.budget", { clientId: client.id }, null, canEditMediaBuyerReports ? {
        keys: [],
        read: () => legacyBudgets[`${client.companyId}_${client.id}`]
      } : undefined);
      return { client, reports, budget };
    })).then(rows => {
      setMediaBuyerReports(rows.flatMap(row => row.reports));
      setClientBudgets(Object.fromEntries(rows.filter(row => row.budget).map(row => [`${row.client.companyId}_${row.client.id}`, row.budget!])))
    }).catch(() => undefined);
  }, [canEditMediaBuyerReports]);

  const persistAnalysisRecords = (records: AnalysisRecord[]) => {
    setAnalysisRecords(records);
    void saveClientData("teams.analysis", {}, records);
  };

  const persistMediaBuyerReports = (records: MediaBuyerReport[]) => {
    setMediaBuyerReports(records);
    const clientIds = new Set(records.map(report => report.clientId));
    CLIENTS.forEach(client => {
      if (clientIds.has(client.id) || mediaBuyerReports.some(report => report.clientId === client.id)) {
        void saveClientData("reports.daily", { clientId: client.id }, records.filter(report => report.clientId === client.id));
      }
    });
  };

  useEffect(() => {
    const syncMembers = () => setAllMembers(apiService.getMembersSync());
    syncMembers();
    window.addEventListener('adzona_members_updated', syncMembers);
    return () => window.removeEventListener('adzona_members_updated', syncMembers);
  }, []);

  const lastTeamsTasksStrRef = React.useRef<string | null>(localStorage.getItem("adzona_team_tasks"));
  const lastShootsStrRef = React.useRef<string | null>(localStorage.getItem("adzona_shooting_days"));

  // Seed tasks on mount if localStorage was empty
  useEffect(() => {
    if (teamTasks.length === 0 && !localStorage.getItem("adzona_team_tasks")) {
      seedInitialTasks();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync external localStorage changes, with polling as a fallback.
  useEffect(() => {
    const syncAll = () => {
      const cachedTasks = localStorage.getItem("adzona_team_tasks");
      if (cachedTasks !== lastTeamsTasksStrRef.current) {
        setTeamTasks(getCachedLocalStorage("adzona_team_tasks", []));
        lastTeamsTasksStrRef.current = cachedTasks;
      }
      const cachedShoots = localStorage.getItem("adzona_shooting_days");
      if (cachedShoots !== lastShootsStrRef.current) {
        setShootingDays(getCachedLocalStorage("adzona_shooting_days", []));
        lastShootsStrRef.current = cachedShoots;
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (["adzona_team_tasks", "adzona_shooting_days"].includes(event.key || "")) {
        syncAll();
      }
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) syncAll();
    };
    const interval = setInterval(() => {
      if (!document.hidden) syncAll();
    }, 10000);
    window.addEventListener('adzona_team_tasks_updated', syncAll);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('adzona_team_tasks_updated', syncAll);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Reset left panel tab when teamId changes
  useEffect(() => {
    setLeftPanelTab("members");
    setIsTeamChatOpen(false);
    setSubTab("tasks");
  }, [activeTeamId]);

  // Load and sync forwarded brief submissions
  useEffect(() => {
    let lastSubmissionsRaw: string | null | undefined;
    const loadSubmissions = async () => {
      const raw = localStorage.getItem('adzona_cache_brief_submissions');
      if (raw === lastSubmissionsRaw) return;
      lastSubmissionsRaw = raw;
      const allSubs = await apiService.getBriefSubmissions();
      // Filter by team forwarded to
      const teamSubs = allSubs.filter(sub => 
        sub.forwardedTo && sub.forwardedTo.includes(activeTeamId)
      );
      setBriefSubmissions(teamSubs);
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
  }, [activeTeamId]);

  // Load group chat messages and poll
  useEffect(() => {
    const chatKey = `adzona_team_chat_${activeTeamId}`;
    let lastMessagesRaw: string | null | undefined;
    const loadMessages = () => {
      const cached = localStorage.getItem(chatKey);
      if (cached === lastMessagesRaw) return;
      lastMessagesRaw = cached;
      if (cached) {
        try {
          const list = JSON.parse(cached);
          let changed = false;
          const updated = list.map((msg: any) => {
            if (msg.senderId !== currentUser?.id) {
              msg.readBy = msg.readBy || [];
              if (!msg.readBy.some((r: any) => r.userId === currentUser?.id)) {
                msg.readBy.push({
                  userId: currentUser?.id,
                  userName: currentUser?.name,
                  at: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                });
                changed = true;
              }
            }
            return msg;
          });
          if (changed) {
            const updatedRaw = JSON.stringify(updated);
            lastMessagesRaw = updatedRaw;
            localStorage.setItem(chatKey, updatedRaw);
            setChatMessages(updated);
          } else {
            setChatMessages(list);
          }
        } catch (e) {
          console.error(e);
          setChatMessages([]);
        }
      } else {
        setChatMessages([]);
      }
    };
    loadMessages();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === chatKey) loadMessages();
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) loadMessages();
    };
    const interval = setInterval(() => {
      if (!document.hidden) loadMessages();
    }, 10000);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeTeamId, currentUser]);

  // Auto scroll chat to bottom
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatMessages, leftPanelTab]);

  // Load AM Weekly Questionnaire
  useEffect(() => {
    if (selectedClientId && selectedClientId !== "all") {
      const questionnaireKey = `adzona_weekly_questionnaires_${selectedClientId}`;
      const questionnaireSaved = localStorage.getItem(questionnaireKey);
      if (questionnaireSaved) {
        try {
          setQuestionnaire(JSON.parse(questionnaireSaved));
        } catch (e) {
          console.error(e);
        }
      } else {
        setQuestionnaire({
          fromStr: "",
          toStr: "",
          weekConclusion: "",
          objKpiBranding: "",
          brandingAchieved: "",
          brandingNotes: "",
          objKpiConversions: "",
          conversionsAchieved: "",
          conversionsNotes: "",
          satisfactionRate: 7,
          satisfactionNotes: "",
          strengthPoints: "",
          weaknessPoints: "",
          recommendations: "",
          problemsClient: "",
          problemsTeams: "",
          generalNotes: "",
          isSentToClient: false,
          updatedAt: new Date().toISOString()
        });
      }
    }
  }, [selectedClientId]);

  const getActiveWeeklyReportClientId = () => {
    if (activeTeamId === "media-buyers") {
      const reportCompanyClients = CLIENTS.filter(c => c.companyId === reportCompanyTab);
      return reportClientId === "all" ? (reportCompanyClients[0]?.id || "") : reportClientId;
    }
    return selectedClientId;
  };

  // Load client requests and weekly reports when AM/Media Buyer client changes
  useEffect(() => {
    if (activeTeamId !== "account-manager" && activeTeamId !== "media-buyers") return;

    const companyClients = CLIENTS.filter(c => c.companyId === activeCompanyTab);
    
    // Fetch requests
    const fetchRequests = async () => {
      if (activeTeamId !== "account-manager") return;
      if (selectedClientId === "all") {
        const reqPromises = companyClients.map(c => apiService.getClientRequests(c.id));
        const results = await Promise.all(reqPromises);
        setClientRequests(results.flat());
      } else {
        const reqs = await apiService.getClientRequests(selectedClientId);
        setClientRequests(reqs);
      }
    };
    fetchRequests();

    // Fetch weekly report if a specific client is selected
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (weeklyClientId && weeklyClientId !== "all") {
      const weeklyKey = `adzona_weekly_campaign_reports_${weeklyClientId}`;
      const weeklySaved = localStorage.getItem(weeklyKey);
      if (weeklySaved) {
        try {
          setAmWeeklyReport(JSON.parse(weeklySaved));
        } catch {
          setAmWeeklyReport({ rows: [] });
        }
      } else {
        setAmWeeklyReport({ rows: [] });
      }

      const autoGenKey = `adzona_weekly_auto_gen_${weeklyClientId}`;
      const autoGenSaved = localStorage.getItem(autoGenKey);
      if (autoGenSaved) {
        try {
          const parsed = JSON.parse(autoGenSaved);
          setAmAutoGen(parsed.autoGenWeekly || false);
          setAmWeeklyFrom(parsed.weeklyFromStr || "");
          setAmWeeklyTo(parsed.weeklyToStr || "");
        } catch {
          setAmAutoGen(false);
          setAmWeeklyFrom("");
          setAmWeeklyTo("");
        }
      } else {
        setAmAutoGen(activeTeamId === "media-buyers");
        setAmWeeklyFrom("");
        setAmWeeklyTo("");
      }
    }
  }, [activeTeamId, selectedClientId, activeCompanyTab, reportClientId, reportCompanyTab, subTab]);

  const calculateAmountSpent = (results: string | number, costPerResult: string | number) => {
    const resultCount = parseFloat(String(results)) || 0;
    const cost = parseFloat(String(costPerResult)) || 0;
    const amount = resultCount * cost;
    return Number.isFinite(amount) ? Number(amount.toFixed(2)) : 0;
  };

  const handleUpdateAMAdRowField = (rowId: string, field: string, val: any) => {
    if (activeTeamId === "media-buyers" && !canEditMediaBuyerReports) return;
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (!weeklyClientId || weeklyClientId === "all") return;
    const rowsBeforeEdit = amAutoGen ? getAMWeeklyRows() : null;
    if (amAutoGen) {
      setAmAutoGen(false);
      saveAMAutoGenConfig(false, amWeeklyFrom, amWeeklyTo);
    }

    setAmWeeklyReport((prev: any) => {
      const sourceRows = rowsBeforeEdit || prev.rows || [];
      const updatedRows = sourceRows.map((r: any) => {
        if (r.id === rowId) {
          let updatedRow = { ...r, [field]: val };
          if ((field === 'costPerResult' || field === 'results') && !updatedRow.amountSpentManual) {
            updatedRow.amountSpent = String(calculateAmountSpent(updatedRow.results, updatedRow.costPerResult));
          }
          if (field === 'amountSpent') {
            updatedRow.amountSpentManual = true;
          }
          return updatedRow;
        }
        return r;
      });
      const updated = {
        ...prev,
        rows: updatedRows,
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
      return updated;
    });
  };

  const handleToggleAMPlatform = (rowId: string, platform: string) => {
    const row = getAMWeeklyRows().find((r: any) => r.id === rowId);
    if (!row) return;
    const isPresent = (row.platforms || []).includes(platform);
    const updatedPlatforms = isPresent
      ? row.platforms.filter((p: string) => p !== platform)
      : [...(row.platforms || []), platform];
    handleUpdateAMAdRowField(rowId, 'platforms', updatedPlatforms);
  };

  const handleAddAMWeeklyAdRow = () => {
    if (activeTeamId === "media-buyers" && !canEditMediaBuyerReports) return;
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (!weeklyClientId || weeklyClientId === "all") return;
    const rowsBeforeAdd = amAutoGen ? getAMWeeklyRows() : null;

    const newRow = {
      id: `row_${Date.now()}_${Math.random()}`,
      day: formatDateISO(new Date()),
      adName: '',
      adType: 'Page like',
      platforms: [],
      results: '',
      costPerResult: '',
      amountSpent: '',
      action: '',
      photoUrl: ''
    };
    if (amAutoGen) {
      setAmAutoGen(false);
      saveAMAutoGenConfig(false, amWeeklyFrom, amWeeklyTo);
    }
    setAmWeeklyReport((prev: any) => {
      const updated = {
        ...prev,
        rows: [...(rowsBeforeAdd || prev.rows || []), newRow],
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
      return updated;
    });
  };

  const handleRemoveAMWeeklyAdRow = (rowId: string) => {
    if (activeTeamId === "media-buyers" && !canEditMediaBuyerReports) return;
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (!weeklyClientId || weeklyClientId === "all") return;
    const rowsBeforeRemove = amAutoGen ? getAMWeeklyRows() : null;
    if (amAutoGen) {
      setAmAutoGen(false);
      saveAMAutoGenConfig(false, amWeeklyFrom, amWeeklyTo);
    }

    setAmWeeklyReport((prev: any) => {
      const updated = {
        ...prev,
        rows: (rowsBeforeRemove || prev.rows || []).filter((r: any) => r.id !== rowId),
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
      return updated;
    });
  };

  const getGeneratedAMWeeklyRows = (from = amWeeklyFrom, to = amWeeklyTo): any[] => {
    const weeklyClientId = getActiveWeeklyReportClientId();
    const weeklyCompanyId = activeTeamId === "media-buyers" ? reportCompanyTab : activeCompanyTab;

    const filteredDaily = mediaBuyerReports.filter((report) => {
      if (report.clientId !== weeklyClientId || report.companyId !== weeklyCompanyId) return false;
      if (!report.day) return false;
      if (from && report.day < from) return false;
      if (to && report.day > to) return false;
      return true;
    });

    return filteredDaily.map((report) => ({
      id: report.id,
      day: report.day,
      adName: report.adName || '',
      adType: report.adType || '',
      platforms: report.platforms || [],
      results: String(report.results || ''),
      costPerResult: String(report.costPerResult || ''),
      amountSpent: String(report.amountSpent || ''),
      amountSpentManual: report.amountSpentManual || false,
      action: report.action || '',
      photoUrl: report.photoUrl || ''
    }));
  };

  const getAMWeeklyRows = (): any[] => {
    if (!amAutoGen) {
      return amWeeklyReport.rows || [];
    }
    const currentRows = amWeeklyReport.rows || [];
    const currentIds = new Set(currentRows.map((row: any) => String(row.id)));
    const generatedRows = getGeneratedAMWeeklyRows();
    return [
      ...currentRows,
      ...generatedRows.filter((row: any) => !currentIds.has(String(row.id)))
    ];
  };

  const saveAMAutoGenConfig = (autoGen: boolean, from: string, to: string) => {
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (!weeklyClientId || weeklyClientId === "all") return;

    localStorage.setItem(
      `adzona_weekly_auto_gen_${weeklyClientId}`,
      JSON.stringify({ autoGenWeekly: autoGen, weeklyFromStr: from, weeklyToStr: to })
    );
  };

  const handleToggleAMAutoGen = () => {
    if (activeTeamId === "media-buyers" && !canEditMediaBuyerReports) return;
    setAmAutoGenEnableAction(null);
    setAmAutoGenChoiceMode(amAutoGen ? 'disable' : 'enable');
  };

  const handleConfirmAMAutoGenToggleKeep = () => {
    const generated = getGeneratedAMWeeklyRows();
    const updated = {
      ...amWeeklyReport,
      rows: generated,
      updatedAt: new Date().toISOString()
    };
    setAmWeeklyReport(updated);
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (weeklyClientId && weeklyClientId !== "all") {
      localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
    }
    setAmAutoGen(false);
    saveAMAutoGenConfig(false, amWeeklyFrom, amWeeklyTo);
    setAmAutoGenChoiceMode(null);
    setAmAutoGenEnableAction(null);
  };

  const handleConfirmAMAutoGenToggleClear = () => {
    const updated = {
      ...amWeeklyReport,
      rows: [],
      updatedAt: new Date().toISOString()
    };
    setAmWeeklyReport(updated);
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (weeklyClientId && weeklyClientId !== "all") {
      localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
    }
    setAmAutoGen(false);
    saveAMAutoGenConfig(false, amWeeklyFrom, amWeeklyTo);
    setAmAutoGenChoiceMode(null);
    setAmAutoGenEnableAction(null);
  };

  const handleConfirmAMAutoGenEnableReplace = () => {
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (!weeklyClientId || weeklyClientId === "all") return;
    const updated = { ...amWeeklyReport, rows: [], updatedAt: new Date().toISOString() };
    setAmWeeklyReport(updated);
    localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
    setAmAutoGen(true);
    setAmWeeklyFrom("");
    setAmWeeklyTo("");
    saveAMAutoGenConfig(true, "", "");
    setAmAutoGenChoiceMode(null);
    setAmAutoGenEnableAction(null);
  };

  const handleConfirmAMAutoGenEnableWithPeriod = (mode: 'replace-period' | 'keep-period') => {
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (!weeklyClientId || weeklyClientId === "all") return;
    const generated = getGeneratedAMWeeklyRows(amWeeklyFrom, amWeeklyTo);
    const currentRows = mode === 'keep-period' ? (amWeeklyReport.rows || []) : [];
    const currentIds = new Set(currentRows.map((row: any) => String(row.id)));
    const mergedRows = [
      ...currentRows,
      ...generated.filter((row: any) => !currentIds.has(String(row.id)))
    ];
    const updated = {
      ...amWeeklyReport,
      rows: mergedRows,
      updatedAt: new Date().toISOString()
    };
    setAmWeeklyReport(updated);
    localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
    const ongoingFrom = amWeeklyFrom || "";
    setAmAutoGen(true);
    setAmWeeklyTo("");
    saveAMAutoGenConfig(true, ongoingFrom, "");
    setAmAutoGenChoiceMode(null);
    setAmAutoGenEnableAction(null);
  };

  const handleConfirmAMAutoGenEnableKeepLive = () => {
    const weeklyClientId = getActiveWeeklyReportClientId();
    if (!weeklyClientId || weeklyClientId === "all") return;
    const updated = {
      ...amWeeklyReport,
      rows: amWeeklyReport.rows || [],
      updatedAt: new Date().toISOString()
    };
    setAmWeeklyReport(updated);
    localStorage.setItem(`adzona_weekly_campaign_reports_${weeklyClientId}`, JSON.stringify(updated));
    setAmAutoGen(true);
    setAmWeeklyFrom("");
    setAmWeeklyTo("");
    saveAMAutoGenConfig(true, "", "");
    setAmAutoGenChoiceMode(null);
    setAmAutoGenEnableAction(null);
  };

  const handleUploadAMImageFile = (e: React.ChangeEvent<HTMLInputElement>, rowId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      handleUpdateAMAdRowField(rowId, 'photoUrl', reader.result as string);
    };
    reader.readAsDataURL(file);
  };


  // Enforce access control for team page
  useEffect(() => {
    if (currentUser) {
      const isSuperAdminOrGM = currentUser.role === UserRole.CEO;
      const isAccountManager = currentUser.role === UserRole.ACCOUNT_MANAGER || currentUser.teamId === "account-manager";

      if (!canViewAll && currentUser.teamId) {
        setActiveTeamId(currentUser.teamId);
        setViewMode("detail");
      } else {
        // Enforce protection for GM and AM teams
        if (activeTeamId === "gm" && !isSuperAdminOrGM) {
          setActiveTeamId(currentUser.teamId || "studio");
          setViewMode("detail");
        } else if (activeTeamId === "account-manager" && !isSuperAdminOrGM && !isAccountManager) {
          setActiveTeamId(currentUser.teamId || "studio");
          setViewMode("detail");
        }
      }
    }
  }, [canViewAll, currentUser, activeTeamId]);

  // ===== logTaskSnapshot: automatically logs an analysis record for any task change =====
  const logTaskSnapshot = (task: any, note?: string) => {
    // Exclude shooting companion tasks
    if (task.id?.includes("shoot") || task.shootId || task.title?.startsWith("Shooting:")) {
      return;
    }
    const now = new Date().toISOString();
    setAnalysisRecords(prev => {
      // Find the latest version for this task
      const existing = prev.filter(r => r.taskId === task.id);
      const latestVersion = existing.length > 0 ? Math.max(...existing.map(r => r.version)) : 0;
      const isApproved = task.amReceiveStatus === "Approved" || task.status === "completed" || task.status === "Completed";
      
      const newRecord: AnalysisRecord = {
        id: `ar_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        taskId: task.id,
        title: task.title || "",
        clientId: task.clientId || "",
        companyId: task.companyId || "",
        teamId: task.teamId || "",
        accountManagerId: task.accountManagerId || 3,
        createdAt: task.createdAt || now,
        deadline: task.deadline || "",
        assignedToIds: task.assigneeIds || [],
        assigneesCount: (task.assigneeIds || []).length,
        startTaskDate: task.startDate || "",
        receiveDate: task.receiveDate || "",
        amReceiveStatus: task.amReceiveStatus || (task.status === "completed" || task.status === "Completed" ? "Approved" : "Pending") as any,
        version: latestVersion + 1,
        notes: note || task.progressNote || "",
        timestamp: now,
        quantity: task.quantity ?? 1,
        assigneeProgress: task.assigneeProgress || [],
        approvedAt: task.reviewedAt || (isApproved ? now : undefined),
        reviewedAt: task.reviewedAt,
        reviewAction: task.reviewAction,
        requestNumber: task.requestNumber || task.requestId,
        revisionOfTaskId: task.revisionOfTaskId
      };
      const updated = [...prev, newRecord];
      localStorage.setItem("adzona_analysis_records", JSON.stringify(updated));
      return updated;
    });
  };

  // Delete an analysis record row
  const handleDeleteAnalysisRecord = (recordId: string) => {
    showConfirm(t("هل أنت متأكد من حذف هذا السجل؟"), () => {
      setAnalysisRecords(prev => {
        const updated = prev.filter(r => r.id !== recordId);
        localStorage.setItem("adzona_analysis_records", JSON.stringify(updated));
        return updated;
      });
    });
  };

  // Download the filtered analysis table as CSV for Power BI
  const handleDownloadAnalysisCSV = (filteredRecords: AnalysisRecord[]) => {
    const getClientName = (cid: string) => CLIENTS.find(c => c.id === cid)?.name || cid;
    const getCompanyName = (cid: string) => COMPANIES.find(c => c.id === cid)?.name || cid;
    const getTeamName = (tid: string) => TEAMS.find(t => t.id === tid)?.name || tid;
    const getMemberName = (mid: number) => allMembers.find(m => m.id === mid)?.name || String(mid);
    const getAMName = (amid: number) => allMembers.find(m => m.id === amid)?.name || String(amid);
    const fmtDate = (d: string) => d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

    const headers = ["Company","Request No","Request Type","Parent Request","Rework Round","Client","Task Type","Team","Total Qty","Qty Done","Account Manager","Request Date","Deadline","Assigned To","Start Date","Receive Date","End Task","AM Review","Notes"];
    const rows = analysisDisplayRows.map(row => [
      `"${getCompanyName(row.companyId).replace(/"/g, '""')}"`,
      `"${String(row.requestNumber).replace(/"/g, '""')}"`,
      `"${row.requestType}"`,
      `"${String(row.parentRequestNumber || '').replace(/"/g, '""')}"`,
      `"${row.reworkRound}"`,
      `"${getClientName(row.clientId).replace(/"/g, '""')}"`,
      `"${row.title.replace(/"/g, '""')}"`,
      `"${getTeamName(row.teamId).replace(/"/g, '""')}"`,
      `"${row.totalQty}"`,
      `"${row.completedQty}"`,
      `"${getAMName(row.accountManagerId).replace(/"/g, '""')}"`,
      `"${fmtDate(row.requestDate)}"`,
      `"${fmtDate(row.deadline)}"`,
      `"${row.memberId === null ? '' : getMemberName(row.memberId).replace(/"/g, '""')}"`,
      `"${fmtDate(row.startDate)}"`,
      `"${fmtDate(row.receiveDate)}"`,
      `"${fmtDate(row.endTask)}"`,
      `"${row.reviewStatus}"`,
      `"${(row.notes || '').replace(/"/g, '""')}"`
    ].join(","));

    const BOM = "\uFEFF";
    const csvContent = BOM + headers.join(",") + "\n" + rows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `analysis_data_${formatDateISO(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Open modal for manual add of analysis record
  const openAddAnalysisRecord = () => {
    setEditingAnalysisRecord(null);
    setAnalysisRecordMode('new_task');
    setSelectedParentTaskId('');
    const nextId = getNextTaskId(analysisRecords);
    setAnalysisFormTaskId(nextId);
    setAnalysisFormTitle("");
    setAnalysisFormClientId(CLIENTS[0]?.id || "");
    setAnalysisFormCompanyId("adzonaa");
    setAnalysisFormTeamId("studio");
    setAnalysisFormAMId(3);
    setAnalysisFormCreatedAt(new Date().toISOString().substring(0, 16));
    setAnalysisFormDeadline("");
    setAnalysisFormAssignedToIds([]);
    setAnalysisFormStartTaskDate("");
    setAnalysisFormReceiveDate("");
    setAnalysisFormAmReceiveStatus("Pending");
    setAnalysisFormNotes(t("سجل مضاف يدوياً"));
    setIsAnalysisModalOpen(true);
  };

  // Open modal for manual edit of analysis record
  const openEditAnalysisRecord = (record: AnalysisRecord) => {
    setEditingAnalysisRecord(record);
    setAnalysisFormTaskId(record.taskId);
    setAnalysisFormTitle(record.title);
    setAnalysisFormClientId(record.clientId);
    setAnalysisFormCompanyId(record.companyId);
    setAnalysisFormTeamId(record.teamId);
    setAnalysisFormAMId(record.accountManagerId);
    setAnalysisFormCreatedAt(record.createdAt ? record.createdAt.substring(0, 16) : "");
    setAnalysisFormDeadline(record.deadline ? record.deadline.substring(0, 16) : "");
    setAnalysisFormAssignedToIds(record.assignedToIds || []);
    setAnalysisFormStartTaskDate(record.startTaskDate ? record.startTaskDate.substring(0, 16) : "");
    setAnalysisFormReceiveDate(record.receiveDate ? record.receiveDate.substring(0, 16) : "");
    setAnalysisFormAmReceiveStatus(record.amReceiveStatus);
    setAnalysisFormNotes(record.notes);
    setIsAnalysisModalOpen(true);
  };

  // Save manual analysis record (create or update)
  const handleSaveAnalysisRecord = () => {
    if (!analysisFormTitle.trim()) {
      showAlert(t("يرجى إدخال عنوان المهمة"));
      return;
    }
    const now = new Date().toISOString();
    
    setAnalysisRecords(prev => {
      let updated: AnalysisRecord[];
      if (editingAnalysisRecord) {
        // Edit mode
        updated = prev.map(r => {
          if (r.id === editingAnalysisRecord.id) {
            return {
              ...r,
              taskId: analysisFormTaskId,
              title: analysisFormTitle,
              clientId: analysisFormClientId,
              companyId: analysisFormCompanyId,
              teamId: analysisFormTeamId,
              accountManagerId: analysisFormAMId,
              createdAt: analysisFormCreatedAt,
              deadline: analysisFormDeadline,
              assignedToIds: analysisFormAssignedToIds,
              assigneesCount: analysisFormAssignedToIds.length,
              startTaskDate: analysisFormStartTaskDate,
              receiveDate: analysisFormReceiveDate,
              amReceiveStatus: analysisFormAmReceiveStatus,
              notes: analysisFormNotes,
              timestamp: now
            };
          }
          return r;
        });
      } else {
        // Add mode: determine taskId based on record mode
        const currentTaskId = analysisRecordMode === 'new_version' ? selectedParentTaskId : analysisFormTaskId;
        const existing = prev.filter(r => r.taskId === currentTaskId);
        const latestVersion = existing.length > 0 ? Math.max(...existing.map(r => r.version)) : 0;
        
        const newRecord: AnalysisRecord = {
          id: `ar_${Date.now()}`,
          taskId: currentTaskId,
          title: analysisFormTitle,
          clientId: analysisFormClientId,
          companyId: analysisFormCompanyId,
          teamId: analysisFormTeamId,
          accountManagerId: analysisFormAMId,
          createdAt: analysisFormCreatedAt || now,
          deadline: analysisFormDeadline,
          assignedToIds: analysisFormAssignedToIds,
          assigneesCount: analysisFormAssignedToIds.length,
          startTaskDate: analysisFormStartTaskDate,
          receiveDate: analysisFormReceiveDate,
          amReceiveStatus: analysisFormAmReceiveStatus,
          version: latestVersion + 1,
          notes: analysisFormNotes,
          timestamp: now
        };
        updated = [...prev, newRecord];
      }
      localStorage.setItem("adzona_analysis_records", JSON.stringify(updated));
      return updated;
    });

    setIsAnalysisModalOpen(false);
  };



  // Analytics helper calculations
  const getAnalysisStats = () => {
    const memberTaskCounts: Record<number, number> = {};
    let singleAssigneeTasks = 0;
    let collaborativeTasks = 0;
    let noAssigneeTasks = 0;
    
    const latestTaskRecords: Record<string, AnalysisRecord> = {};
    analysisRecords.forEach(r => {
      if (!latestTaskRecords[r.taskId] || r.version > latestTaskRecords[r.taskId].version) {
        latestTaskRecords[r.taskId] = r;
      }
    });

    const uniqueTasks = Object.values(latestTaskRecords);
    let totalAssigneesSum = 0;
    let tasksWithAssigneesCount = 0;

    uniqueTasks.forEach(task => {
      const count = task.assignedToIds ? task.assignedToIds.length : 0;
      totalAssigneesSum += count;
      if (count > 0) tasksWithAssigneesCount++;

      if (count === 0) noAssigneeTasks++;
      else if (count === 1) singleAssigneeTasks++;
      else collaborativeTasks++;

      if (task.assignedToIds) {
        task.assignedToIds.forEach(memberId => {
          memberTaskCounts[memberId] = (memberTaskCounts[memberId] || 0) + 1;
        });
      }
    });

    const avgAssignees = tasksWithAssigneesCount > 0 ? (totalAssigneesSum / tasksWithAssigneesCount).toFixed(1) : "0";

    const leaderboard = Object.entries(memberTaskCounts)
      .map(([mid, count]) => {
        const member = allMembers.find(m => m.id === Number(mid));
        return {
          id: Number(mid),
          name: member ? member.name : (language === 'en' ? `Staff ${mid}` : `${t("كادر")} ${mid}`),
          avatar: member ? member.avatar : "",
          team: member ? member.teamName : "",
          count
        };
      })
      .sort((a, b) => b.count - a.count);

    return {
      leaderboard,
      singleAssigneeTasks,
      collaborativeTasks,
      noAssigneeTasks,
      avgAssignees,
      totalUniqueTasks: uniqueTasks.length
    };
  };

  const filteredAnalysisRecords = analysisRecords.filter(r => {
    // Exclude shooting companion tasks
    if (r.taskId?.includes("shoot") || r.title?.startsWith("Shooting:")) {
      return false;
    }
    const matchesSearch = 
      r.title.toLowerCase().includes(analysisSearchQuery.toLowerCase()) ||
      r.notes.toLowerCase().includes(analysisSearchQuery.toLowerCase()) ||
      r.taskId.toLowerCase().includes(analysisSearchQuery.toLowerCase());
      
    const matchesCompany = analysisCompanyTab === "all" || r.companyId === analysisCompanyTab;
    const matchesClient = analysisClientId === "all" || r.clientId === analysisClientId;
    const matchesTeam = analysisTeamFilter === "all" || r.teamId === analysisTeamFilter;
    
    return matchesSearch && matchesCompany && matchesClient && matchesTeam;
  });

  const analysisDisplayRows = (() => {
    const latestByTask = new Map<string, AnalysisRecord>();
    analysisRecords.forEach(record => {
      const current = latestByTask.get(record.taskId);
      if (!current || new Date(record.timestamp).getTime() >= new Date(current.timestamp).getTime()) latestByTask.set(record.taskId, record);
    });
    const taskIds = new Set([...latestByTask.keys(), ...teamTasks.map(task => task.id)]);
    const getBusinessVersion = (task: any, visited = new Set<string>()): number => {
      if (!task?.revisionOfTaskId || visited.has(task.id)) return 1;
      visited.add(task.id);
      const parent = teamTasks.find(item => item.id === task.revisionOfTaskId);
      return parent ? getBusinessVersion(parent, visited) + 1 : 2;
    };
    const getParentRequestNumber = (task: any) => {
      if (!task?.revisionOfTaskId) return '';
      const parentTask = teamTasks.find(item => item.id === task.revisionOfTaskId);
      const parentSnapshot = latestByTask.get(task.revisionOfTaskId);
      return parentTask?.requestNumber || parentTask?.requestId || parentSnapshot?.requestNumber || getCleanTaskId(task.revisionOfTaskId);
    };
    return Array.from(taskIds).flatMap(taskId => {
      const snapshot = latestByTask.get(taskId);
      const liveTask = teamTasks.find(task => task.id === taskId);
      const task: any = liveTask || snapshot;
      if (!task || task.id?.includes('shoot') || task.shootId || task.title?.startsWith('Shooting:')) return [];
      const title = task.title || snapshot?.title || '';
      const companyId = task.companyId || snapshot?.companyId || '';
      const clientId = task.clientId || snapshot?.clientId || '';
      const teamId = task.teamId || snapshot?.teamId || '';
      const searchValue = `${title} ${task.progressNote || snapshot?.notes || ''} ${task.requestNumber || task.requestId || taskId}`.toLowerCase();
      if (analysisSearchQuery && !searchValue.includes(analysisSearchQuery.toLowerCase())) return [];
      if (analysisCompanyTab !== 'all' && companyId !== analysisCompanyTab) return [];
      if (analysisClientId !== 'all' && clientId !== analysisClientId) return [];
      if (analysisTeamFilter !== 'all' && teamId !== analysisTeamFilter) return [];
      const assignedIds: number[] = task.assigneeIds || snapshot?.assignedToIds || [];
      const progressItems: any[] = task.assigneeProgress || snapshot?.assigneeProgress || [];
      const rowAssignees: Array<number | null> = assignedIds.length > 0 ? assignedIds : [null];
      return rowAssignees.map(memberId => ({
        key: `${taskId}_${memberId ?? 'unassigned'}`,
        record: snapshot,
        task,
        taskId,
        title,
        companyId,
        clientId,
        teamId,
        memberId,
        progress: memberId === null ? null : progressItems.find(item => Number(item.memberId) === Number(memberId)),
        requestType: task.revisionOfTaskId || snapshot?.revisionOfTaskId ? 'Rework' : 'Original',
        parentRequestNumber: getParentRequestNumber(task),
        reworkRound: Math.max(0, (liveTask ? getBusinessVersion(liveTask) : (snapshot?.revisionOfTaskId ? 2 : 1)) - 1),
        accountManagerId: task.accountManagerId || snapshot?.accountManagerId || 3,
        requestDate: task.createdAt || snapshot?.createdAt || '',
        deadline: task.deadline || snapshot?.deadline || '',
        startDate: task.assignedAt || task.startDate || snapshot?.startTaskDate || '',
        receiveDate: memberId === null
          ? (task.receiveDate || snapshot?.receiveDate || '')
          : (progressItems.find(item => Number(item.memberId) === Number(memberId))?.finishedAt || task.receiveDate || snapshot?.receiveDate || ''),
        endTask: task.reviewedAt || snapshot?.reviewedAt || snapshot?.approvedAt || '',
        reviewStatus: task.reviewAction || task.amReceiveStatus || snapshot?.reviewAction || snapshot?.amReceiveStatus || 'Pending',
        notes: task.progressNote || snapshot?.notes || '',
        requestNumber: task.requestNumber || task.requestId || snapshot?.requestNumber || getCleanTaskId(taskId),
        totalQty: task.quantity ?? snapshot?.quantity ?? 0,
        completedQty: memberId === null ? 0 : (progressItems.find(item => Number(item.memberId) === Number(memberId))?.completedCount || 0)
      }));
    });
  })();

  const seedInitialTasks = () => {
    const defaultTasks = [
      {
        id: "t1",
        title: t("تصميم الهوية البصرية وشعار جديد"),
        teamId: "studio",
        companyId: "adzonaa",
        priority: "P1",
        assigneeIds: [1, 2],
        status: "in-progress",
        clientId: "c1", // Al Marai
        progressNote: t("شغالين في رسم الأفكار الأولية للشعار، وخلصنا اختيار لوحة الألوان."),
        createdAt: "2026-06-01T09:00",
        deadline: "2026-06-08T18:00",
        startDate: "2026-06-02T10:00",
        receiveDate: "",
        accountManagerId: 3,
        amReceiveStatus: "Pending"
      },
      {
        id: "t2",
        title: t("تصوير ومونتاج الفيديو الإعلاني الرئيسي"),
        teamId: "videos",
        companyId: "logfilm",
        priority: "P1",
        assigneeIds: [3],
        status: "in-progress",
        clientId: "c5", // Emaar
        progressNote: t("شغالين في مرحلة تعديل الألوان وإضافة المؤثرات الصوتية، وخلصنا قص وتركيب المشاهد."),
        createdAt: "2026-06-02T11:00",
        deadline: "2026-06-12T18:00",
        startDate: "2026-06-03T09:30",
        receiveDate: "",
        accountManagerId: 3,
        amReceiveStatus: "Pending"
      },
      {
        id: "t3",
        title: t("كتابة سيناريو الحملة الرمضانية"),
        teamId: "content",
        companyId: "brinkaa",
        priority: "P2",
        assigneeIds: [],
        status: "pending",
        clientId: "c3", // Netflix
        progressNote: t("في الانتظار لبدء ورشة العمل الأولى لكتابة الأفكار للمسلسل الترويجي."),
        createdAt: "2026-06-03T10:00",
        deadline: "2026-06-15T18:00",
        startDate: "",
        receiveDate: "",
        accountManagerId: 3,
        amReceiveStatus: "Pending"
      },
      {
        id: "t4",
        title: t("إطلاق وإدارة حملة المبيعات على سناب شات"),
        teamId: "media-buyers",
        companyId: "adzonaa",
        priority: "P1",
        assigneeIds: [1],
        status: "in-progress",
        clientId: "c2", // Pepsi Co
        progressNote: t("شغالين في تحسين الاستهداف ورفع الميزانية، وخلصنا إعداد الحساب الإعلاني وتصميم الإعلانات."),
        createdAt: "2026-06-01T08:30",
        deadline: "2026-06-06T18:00",
        startDate: "2026-06-01T14:00",
        receiveDate: "",
        accountManagerId: 3,
        amReceiveStatus: "Pending"
      },
      {
        id: "t5",
        title: t("تحليل أداء الحملات الإعلانية للربع الأول"),
        teamId: "data-analysis",
        companyId: "adzonaa",
        priority: "P2",
        assigneeIds: [3],
        status: "completed",
        clientId: "c1", // Al Marai
        progressNote: t("خلصنا استخراج البيانات وإعداد التقرير النهائي وعرضه على الإدارة العليا."),
        createdAt: "2026-05-28T10:00",
        deadline: "2026-06-04T18:00",
        startDate: "2026-05-29T09:00",
        receiveDate: "2026-06-03T16:00",
        accountManagerId: 3,
        amReceiveStatus: "Approved"
      },
      {
        id: "t6",
        title: t("تصميم منشورات منصة إكس والإنستغرام"),
        teamId: "studio",
        companyId: "adzonaa",
        priority: "P2",
        assigneeIds: [2],
        status: "completed",
        clientId: "c2", // Pepsi Co
        progressNote: t("خلصنا تصميم 10 بوستات للإنستجرام وتعديل الأحجام لمنصة إكس وتم اعتمادها."),
        createdAt: "2026-06-02T13:00",
        deadline: "2026-06-07T18:00",
        startDate: "2026-06-03T09:00",
        receiveDate: "2026-06-07T15:00",
        accountManagerId: 3,
        amReceiveStatus: "Approved"
      },
      {
        id: "t7",
        title: t("كتابة مقالات تسويقية للمدونة"),
        teamId: "content",
        companyId: "adzonaa",
        priority: "P3",
        assigneeIds: [1],
        status: "in-progress",
        clientId: "c1", // Al Marai
        progressNote: t("شغالين في المقالة الثانية حول استراتيجيات التسويق الحديثة، وخلصنا المقالة الأولى."),
        createdAt: "2026-06-03T09:00",
        deadline: "2026-06-10T18:00",
        startDate: "2026-06-04T11:00",
        receiveDate: "",
        accountManagerId: 3,
        amReceiveStatus: "Pending"
      },
      {
        id: "t8",
        title: t("مونتاج فيديو ترويجي للمنتج الجديد"),
        teamId: "videos",
        companyId: "brinkaa",
        priority: "P1",
        assigneeIds: [],
        status: "pending",
        clientId: "c4", // Spotify
        progressNote: t("ننتظر استلام المواد المصورة الخام من العميل."),
        createdAt: "2026-06-04T12:00",
        deadline: "2026-06-14T18:00",
        startDate: "",
        receiveDate: "",
        accountManagerId: 3,
        amReceiveStatus: "Pending"
      }
    ];

    const withChecklists = defaultTasks.map(t => {
      if (t.teamId === "studio") {
        return { ...t, checklist: buildDefaultStudioChecklist(true) };
      }
      if (t.teamId === "videos") {
        return { ...t, checklist: buildDefaultVideosChecklist() };
      }
      if (t.teamId === "content") {
        return { ...t, checklist: buildDefaultContentChecklist() };
      }
      if (t.teamId === "media-buyers") {
        return { ...t, checklist: buildDefaultMediaBuyersChecklist() };
      }
      return t;
    });

    setTeamTasks(withChecklists);
    saveTasksCache(withChecklists);
    return withChecklists;
  };

  // Add a new member to the team
  const handleAddMember = async () => {
    if (!canManageTeamStructure && currentUser?.role !== UserRole.TEAM_LEADER) return;
    if (isSubmittingMember || isSubmittingMemberRef.current) return;
    if (!newMemberName.trim() || !newMemberPassword.trim()) return;

    // Resolve team name and domain
    const canSelectAnyTeam = isSuperAdminOrGM || currentUser?.role === UserRole.ACCOUNT_MANAGER || currentUser?.teamId === "account-manager";
    const targetTeamId = canSelectAnyTeam ? newMemberTeamId : (currentUser?.teamId || "studio");
    const effectiveRole = getRoleForTeam(targetTeamId) || newMemberRole;
    const selectedTeam = TEAMS.find((t) => t.id === targetTeamId);
    const teamName = selectedTeam ? selectedTeam.name : "Studio";
    const teamDomain = teamName.toLowerCase().replace(/\s+/g, '');
    const defaultPrefix = newMemberName.trim().toLowerCase().replace(/\s+/g, "");
    const effectivePrefix = (newMemberEmailPrefixOverride.trim() || defaultPrefix).toLowerCase().replace(/[^a-z0-9._-]/g, "") || "user";
    const autoEmail = `${effectivePrefix}@${teamDomain}.com`;

    // Validate unique email only (same name is allowed, different people can share names)
    const emailExists = allMembers.some(
      (m) => m.email.trim().toLowerCase() === autoEmail.toLowerCase()
    );

    if (emailExists) {
      setAddMemberError(language === 'en'
        ? `The email "${autoEmail}" is already registered. Please use a different name or edit the email.`
        : `البريد الإلكتروني "${autoEmail}" مسجل بالفعل. يمكنك تعديل الاسم أو البريد الإلكتروني.`);
      return;
    }

    isSubmittingMemberRef.current = true;
    setIsSubmittingMember(true);
    setAddMemberError(null);
    try {
            // Automatic role-based permissions (no manual checkboxes needed)
      const isFullAccessRole = effectiveRole === UserRole.ACCOUNT_MANAGER || effectiveRole === UserRole.CEO;
      const isLeaderRole = effectiveRole === UserRole.TEAM_LEADER;
      const added = await apiService.addMember({
        name: newMemberName.trim(),
        role: effectiveRole,
        teamId: targetTeamId,
        teamName: teamName,
        email: autoEmail,
        workload: 0,
        avatar: selectedAvatarId,
        status: "offline",
        password: newMemberPassword.trim(),
        canViewTeamPage: true, // Everyone can view their own team page
        canCreateTeamAccounts: effectiveRole === UserRole.CEO || effectiveRole === UserRole.ACCOUNT_MANAGER,
        canViewAllTeams: isFullAccessRole, // AM/CEO/SuperAdmin see all teams
        canManageTeam: isLeaderRole || isFullAccessRole, // Leaders manage their team; full-access roles manage their own
        canManageAllTeams: effectiveRole === UserRole.CEO || effectiveRole === UserRole.ACCOUNT_MANAGER
      });

      setAllMembers((prev) => [...prev, added]);

      // Reset Form
      setNewMemberName("");
      setNewMemberPassword("");
      setNewMemberRole(UserRole.TEAM_MEMBER);
      setNewMemberEmailPrefixOverride("");
      setPermissionViewTeam(true);
      setPermissionCreateAccounts(false);
      setPermissionViewAllTeams(false);
      setPermissionManageTeam(false);
      setPermissionManageAllTeams(false);
      setSelectedAvatarId("avataaars:mina");
      setIsAddMemberModalOpen(false);
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || (language === 'en' ? 'Failed to create account. Please check the server connection and try again.' : 'فشل إنشاء الحساب. تحقق من الاتصال بالخادم وحاول مرة أخرى.');
      setAddMemberError(msg);
    } finally {
      isSubmittingMemberRef.current = false;
      setIsSubmittingMember(false);
    }
  };

  // Reset password of a member
  const handleResetPassword = async () => {
    if (!canManageTeamStructure || !selectedMember || !resetPasswordVal.trim()) return;
    try {
      const success = await apiService.resetMemberPassword(selectedMember.id, resetPasswordVal.trim());
      if (!success) return;
      setResetPasswordVal("");
      showAlert(t("تم تحديث كلمة المرور بنجاح!"));
    } catch (error) {
      console.error(error);
      showAlert(t("فشل تحديث البيانات في الخادم. يرجى المحاولة لاحقاً."));
    }
  };

  // Toggle archive status of a member
  const handleToggleArchiveMember = async () => {
    if (!canManageTeamStructure || !selectedMember) return;
    const updated = { ...selectedMember, isArchived: !selectedMember.isArchived };
    const success = await apiService.updateMember(updated);
    if (success) {
      setAllMembers(prev => prev.map(m => m.id === selectedMember.id ? updated : m));
      setSelectedMember(updated);
      showAlert(updated.isArchived ? t("تم أرشفة العضو بنجاح!") : "تم إلغاء أرشفة العضو بنجاح!");
    }
  };

  const handleUpdateSelectedMemberRole = async (role: UserRole.TEAM_MEMBER | UserRole.TEAM_LEADER) => {
    if (!canManageTeamStructure || !selectedMember) return;
    const updated = {
      ...selectedMember,
      role,
      canViewTeamPage: true,
      canViewAllTeams: false,
      canManageTeam: role === UserRole.TEAM_LEADER,
      canManageAllTeams: false,
      canCreateTeamAccounts: false
    };
    const success = await apiService.updateMember(updated);
    if (success) {
      setAllMembers(prev => prev.map(m => m.id === selectedMember.id ? updated : m));
      setSelectedMember(updated);
      showAlert(role === UserRole.TEAM_LEADER ? t("تم تحويل العضو إلى مسئول فريق.") : t("تم تحويل العضو إلى عضو فريق."));
    }
  };

  // Delete a member completely from cache list
  const handleDeleteMember = async () => {
    if (!canManageTeamStructure || !selectedMember) return;
    showConfirm(t("هل أنت متأكد من حذف هذا العضو نهائياً؟ سيتم حذف حسابه وتفاصيله ولكن لن يتم مسح إنجازاته وتكليفاته."), () => {
      void apiService.deleteMemberAccount(selectedMember.id).then(() => {
      const cacheKey = 'adzona_cache__members';
      const existing = localStorage.getItem(cacheKey);
      if (existing) {
        try {
          const list = JSON.parse(existing) as MemberData[];
          const filtered = list.filter(m => m.id !== selectedMember.id);
          localStorage.setItem(cacheKey, JSON.stringify(filtered));
          const deletedEmails = new Set<string>(getCachedLocalStorage<string[]>('adzona_deleted_member_emails', []));
          deletedEmails.add(selectedMember.email.toLowerCase());
          localStorage.setItem('adzona_deleted_member_emails', JSON.stringify(Array.from(deletedEmails)));
          window.dispatchEvent(new Event('adzona_members_updated'));
          setAllMembers(filtered);
          setIsProfileModalOpen(false);
          setSelectedMember(null);
          showAlert(t("تم حذف العضو بنجاح!"));
        } catch (e) {
          console.error(e);
        }
      } else {
        setAllMembers(current => current.filter(member => member.id !== selectedMember.id));
        setIsProfileModalOpen(false);
        setSelectedMember(null);
        showAlert(t("تم حذف العضو بنجاح!"));
      }
      }).catch(() => showAlert(t("فشل حذف الحساب من الخادم.")));
    });
  };

  const pushNotifications = (recipientIds: number[], title: string, body: string, meta: Record<string, any> = {}) => {
    const uniqueRecipients = Array.from(new Set(recipientIds))
      .filter((id) => Number.isFinite(id) && id !== Number(currentUser?.id));
    if (uniqueRecipients.length === 0) return;

    const createdAt = new Date().toISOString();
    const newNotifications = uniqueRecipients.map((recipientId) => ({
      id: `notif_${Date.now()}_${recipientId}_${Math.random().toString(36).slice(2, 7)}`,
      recipientId,
      title,
      body,
      meta,
      createdAt,
      isRead: false
    }));

    const currentNotifications = getCachedLocalStorage("adzona_notifications", []);
    const updated = [...newNotifications, ...currentNotifications].slice(0, 100);
    localStorage.setItem("adzona_notifications", JSON.stringify(updated));
    window.dispatchEvent(new Event("adzona_notifications_update"));
  };

  const notifyTeamLeadersForTask = (task: any) => {
    const leaderIds = allMembers
      .filter((member) => member.teamId === task.teamId && member.role === UserRole.TEAM_LEADER)
      .map((member) => member.id);
    pushNotifications(
      leaderIds,
      "New team task",
      `${currentUser?.name || "Manager"} created a task for ${task.team || task.teamId}: ${task.title}`,
      { type: "task", taskId: task.id, teamId: task.teamId }
    );
  };

  const notifyAssigneesForTask = (task: any, assigneeIds: number[] = task?.assigneeIds || []) => {
    pushNotifications(
      assigneeIds,
      "Task assigned",
      `${currentUser?.name || "Manager"} assigned you to: ${task.title}`,
      { type: "assignment", taskId: task.id, teamId: task.teamId }
    );
  };

  // ====== GROUP CHAT HANDLERS ======
  const handleCreateGroupChat = () => {
    if (!newGroupName.trim()) {
      showAlert(language === 'en' ? "Please write group name" : "يرجى كتابة اسم الجروب");
      return;
    }
    const adminIds = Array.from(new Set([...newGroupSelectedAdmins, Number(currentUser?.id)]));
    const memberIds = Array.from(new Set([...newGroupSelectedMembers, Number(currentUser?.id)]));
    
    const newGroup = {
      id: `group_${Date.now()}`,
      name: newGroupName.trim(),
      memberIds,
      adminIds,
      isLocked: false,
      messages: [],
      createdAt: new Date().toISOString()
    };
    
    const updated = [newGroup, ...groupChats];
    setGroupChats(updated);
    localStorage.setItem("adzona_group_chats", JSON.stringify(updated));
    
    setNewGroupName("");
    setNewGroupSelectedMembers([]);
    setNewGroupSelectedAdmins([]);
    setIsCreateGroupModalOpen(false);
    showAlert(language === 'en' ? "Group created successfully!" : "تم إنشاء الجروب بنجاح!");
  };

  const getFilteredGroupMembers = (members: any[]) => {
    const query = groupMemberSearch.trim().toLowerCase();
    return members.filter(member => {
      const matchesTeam = groupTeamFilter === "all" || member.teamId === groupTeamFilter;
      const matchesSearch = !query ||
        member.name?.toLowerCase().includes(query) ||
        member.email?.toLowerCase().includes(query) ||
        member.role?.toLowerCase().includes(query);
      return matchesTeam && matchesSearch;
    });
  };

  const handleUpdateGroupChat = (groupId: string, updates: Partial<any>) => {
    const updated = groupChats.map(g => {
      if (g.id === groupId) {
        return { ...g, ...updates };
      }
      return g;
    });
    setGroupChats(updated);
    localStorage.setItem("adzona_group_chats", JSON.stringify(updated));
  };

  const handleDeleteGroupChat = (groupId: string) => {
    showConfirm(language === 'en' ? "Are you sure you want to delete this group?" : "هل أنت متأكد من حذف هذا الجروب؟", () => {
      const updated = groupChats.filter(g => g.id !== groupId);
      setGroupChats(updated);
      localStorage.setItem("adzona_group_chats", JSON.stringify(updated));
      setActiveGroupId(null);
      setViewMode("list");
    });
  };

  const handleSendGroupMessage = (groupId: string, text: string) => {
    if (!text.trim() || !currentUser) return;
    const group = groupChats.find(g => g.id === groupId);
    if (!group) return;
    
    const isAdmin = group.adminIds.includes(Number(currentUser.id));
    if (group.isLocked && !isAdmin) {
      showAlert(language === 'en' ? "Only admins can send messages in this group." : "عذراً، هذا الجروب مغلق للمشرفين فقط.");
      return;
    }
    
    const newMsg = {
      id: Math.random().toString(36).substring(2, 9),
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      content: text.trim(),
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    };
    
    const updatedMessages = [...(group.messages || []), newMsg];
    handleUpdateGroupChat(groupId, { messages: updatedMessages });
    pushNotifications(
      (group.memberIds || []).filter((id: number) => id !== Number(currentUser.id)),
      `New message in ${group.name}`,
      `${currentUser.name}: ${text.trim()}`,
      { type: "group-message", groupId }
    );
  };
  // ==================================

  // Send message in group chat
  const handleSendChatMessage = () => {
    if (!newChatMessage.trim() || !currentUser) return;
    const newMsg = {
      id: Math.random().toString(36).substring(2, 9),
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      content: newChatMessage.trim(),
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      readBy: [{
        userId: currentUser.id,
        userName: currentUser.name,
        at: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
      }]
    };
    const updated = [...chatMessages, newMsg];
    setChatMessages(updated);
    localStorage.setItem(`adzona_team_chat_${activeTeamId}`, JSON.stringify(updated));
    pushNotifications(
      allMembers
        .filter((member) => member.teamId === activeTeamId)
        .map((member) => member.id),
      `New message in ${activeTeam.name}`,
      `${currentUser.name}: ${newChatMessage.trim()}`,
      { type: "team-chat", teamId: activeTeamId }
    );
    setNewChatMessage("");
  };

  const handleReactToMessage = (msgId: string, emoji: string) => {
    const updated = chatMessages.map((msg: any) => {
      if (msg.id === msgId) {
        msg.reactions = msg.reactions || [];
        const existingIdx = msg.reactions.findIndex((r: any) => r.userId === currentUser?.id);
        if (existingIdx !== -1) {
          if (msg.reactions[existingIdx].emoji === emoji) {
            msg.reactions.splice(existingIdx, 1);
          } else {
            msg.reactions[existingIdx].emoji = emoji;
          }
        } else {
          msg.reactions.push({
            emoji,
            userId: currentUser?.id,
            userName: currentUser?.name
          });
        }
      }
      return msg;
    });
    setChatMessages(updated);
    localStorage.setItem(`adzona_team_chat_${activeTeamId}`, JSON.stringify(updated));
    setActiveReactionPickerMsgId(null);
  };

  // Save Account Manager weekly questionnaire
  const handleSaveQuestionnaire = () => {
    if (!selectedClientId || selectedClientId === "all") return;
    const updated = {
      ...questionnaire,
      updatedAt: new Date().toISOString()
    };
    setQuestionnaire(updated);
    localStorage.setItem(`adzona_weekly_questionnaires_${selectedClientId}`, JSON.stringify(updated));
    showAlert(t("تم حفظ التقرير الأسبوعي والاستقصائي للأكونت مانجر بنجاح!"));
  };

  // Accept and close task
  const handleAcceptTask = (taskId: string) => {
    if (!canReviewTasks) return;
    const reviewedAt = new Date().toISOString();
    let reviewedTask: any = null;
    const updated = teamTasks.map(t => {
      if (t.id === taskId) {
        reviewedTask = {
          ...t,
          status: 'completed',
          amApproved: true,
          needsEdit: false,
          amReceiveStatus: 'Approved' as const,
          reviewAction: 'Approved' as const,
          reviewedAt
        };
        return reviewedTask;
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
    if (reviewedTask) logTaskSnapshot(reviewedTask, language === 'en' ? 'Approved by Account Manager' : 'تم اعتماد التاسك بواسطة الأكونت مانجر');
    showAlert(t("تم قبول وإغلاق المهمة بنجاح!"));
  };

  const handleUndoApproveTask = (taskId: string) => {
    if (!canReviewTasks) return;
    const updated = teamTasks.map(task => task.id === taskId ? { ...task, amApproved: false, amReceiveStatus: 'Pending' as const, reviewAction: undefined, reviewedAt: undefined } : task);
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
    showAlert(language === "en" ? "Approval was undone." : "تم إلغاء الاعتماد.");
  };

  const handleUpdateTaskMetadata = (taskId: string, changes: { quantity?: number; deadline?: string }) => {
    if (changes.deadline !== undefined && !canEditTaskDates) return;
    if (changes.quantity !== undefined && !canAssignActiveTeamWorkers) return;
    const updated = teamTasks.map(task => {
      if (task.id !== taskId) return task;
      const quantity = changes.quantity ?? task.quantity ?? 0;
      const assigneeIds = task.assigneeIds || [];
      const share = Math.ceil(quantity / Math.max(assigneeIds.length, 1));
      return {
        ...task,
        ...changes,
        assigneeProgress: changes.quantity === undefined ? task.assigneeProgress : assigneeIds.map((memberId: number) => {
          const existing = (task.assigneeProgress || []).find((item: any) => item.memberId === memberId);
          return { ...existing, memberId, quantity: share, completedCount: existing?.completedCount || 0, isFinished: existing?.isFinished || false };
        })
      };
    });
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
  };

  // Edit opens the standard job-request form and creates a separate task.
  const handleRequestEdit = (taskId: string) => {
    if (!canReviewTasks) return;
    const sourceTask = teamTasks.find(t => t.id === taskId);
    if (!sourceTask) return;
    const reviewedAt = new Date().toISOString();
    const reviewedTasks = teamTasks.map(task => task.id === taskId ? {
      ...task,
      status: 'completed',
      needsEdit: true,
      amApproved: false,
      amReceiveStatus: 'Edit',
      reviewAction: 'Edit',
      reviewedAt
    } : task);
    setTeamTasks(reviewedTasks);
    saveTasksCache(reviewedTasks);
    logTaskSnapshot({ ...sourceTask, needsEdit: true, amReceiveStatus: 'Edit', reviewAction: 'Edit', reviewedAt }, language === 'en' ? 'Edit requested by Account Manager' : 'طلب الأكونت مانجر إنشاء طلب عمل جديد');
    setRevisionSourceTask(sourceTask);
    setActiveCompanyTab(sourceTask.companyId || activeCompanyTab);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
  };

  // Submit edit changes back to AM review
  const handleFinishEdit = (taskId: string) => {
    const updated = teamTasks.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          status: 'completed',
          needsEdit: false,
          editCompletedByTeam: true,
          amReceiveStatus: 'Pending' as const
        };
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
    showAlert(t("تم تقديم التعديل للأكونت مانجر للمراجعة!"));
  };

  // Create client project task
  const handleCreateClientTask = () => {
    if (!newTaskClientId) return;
    const client = CLIENTS.find(c => c.id === newTaskClientId);
    const clientName = client ? client.name : "Al Marai";

    let finalTitle = newTaskTitle.trim();
    if (newTaskJobType === 'normal') {
      finalTitle = language === 'en' ? `Core Work - ${finalTitle}` : `${t("شغل أساسي")} - ${finalTitle}`;
    }

    if (!finalTitle) {
      showAlert(t("يرجى إدخال عنوان للمشروع أو اختيار نوع الطلب."));
      return;
    }

    const teamLabel = newTaskTeamId === 'studio' ? 'Studio' :
                      newTaskTeamId === 'videos' ? 'Videos' :
                      newTaskTeamId === 'content' ? 'Content' :
                      newTaskTeamId === 'media-buyers' ? 'Media Buyers' : 'Account Manager';

    const assignedMembers = allMembers.filter(m => newTaskAssigneeIds.includes(m.id));
    const assignees = assignedMembers.map(m => m.name);

    const deadlineVal = newTaskDeadline || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    if (editingTaskId) {
      // Edit Task / Request Modifications mode
      const updated = teamTasks.map(t => {
        if (t.id === editingTaskId) {
          let finalChecklist = t.checklist;
          if (t.title !== finalTitle || t.taskType !== newTaskJobType || t.teamId !== newTaskTeamId) {
            finalChecklist = newTaskTeamId === "studio" 
              ? buildDefaultStudioChecklist(true) 
              : newTaskTeamId === "videos" 
                ? buildDefaultVideosChecklist() 
                : newTaskTeamId === "content"
                  ? buildDefaultContentChecklist()
                  : newTaskTeamId === "media-buyers"
                    ? buildDefaultMediaBuyersChecklist()
                    : undefined;
          }

          const updatedTask = {
            ...t,
            title: finalTitle,
            team: teamLabel,
            teamId: newTaskTeamId,
            companyId: activeCompanyTab,
            priority: newTaskPriority,
            assignees: assignees,
            assigneeIds: newTaskAssigneeIds,
            status: "Pending", // reset back to Pending
            clientId: newTaskClientId,
            progressNote: newTaskDetails.trim() || t.progressNote,
            deadline: deadlineVal,
            quantity: newTaskQuantity,
            checklist: finalChecklist,
            needsEdit: true,
            amReceiveStatus: 'Needs Review' as const,
            amApproved: false,
            // Reset assignee progress counts
            assigneeProgress: (t.assigneeProgress || []).map((p: any) => ({
              ...p,
              completedCount: 0,
              isFinished: false,
              finishedAt: undefined
            }))
          };
          return updatedTask;
        }
        return t;
      });

      setTeamTasks(updated);
      saveTasksCache(updated);

      const taskObj = updated.find(t => t.id === editingTaskId);
      if (taskObj) {
        notifyTeamLeadersForTask(taskObj);
        notifyAssigneesForTask(taskObj, newTaskAssigneeIds);
      }
      logTaskSnapshot(taskObj, newTaskDetails.trim() || t("تم طلب تعديلات وتحديث تفاصيل المهمة"));

      // Reset
      setEditingTaskId(null);
      setNewTaskTitle("");
      setNewTaskClientId("");
      setNewTaskPriority("P2");
      setNewTaskAssigneeIds([]);
      setNewTaskDetails("");
      setNewTaskDeadline("");
      setNewTaskQuantity(1);
      setIsCreateTaskModalOpen(false);

      showAlert(t("تم تحديث المهمة وإرسالها للفريق بنجاح!"));
      return;
    }

    // Find next task ID
    let maxTaskNum = 0;
    teamTasks.forEach(t => {
      if (t.id && t.id.startsWith("t")) {
        const num = parseInt(t.id.replace(/\D/g, ""), 10);
        if (!isNaN(num) && num > maxTaskNum) {
          maxTaskNum = num;
        }
      }
    });
    const nextTaskId = `t${maxTaskNum + 1}`;
    const newTask = {
      id: nextTaskId,
      title: finalTitle,
      team: teamLabel,
      teamId: newTaskTeamId,
      companyId: activeCompanyTab,
      priority: newTaskPriority,
      assignees: assignees,
      assigneeIds: newTaskAssigneeIds,
      status: "Pending", // Set as Pending like Create Work Request
      clientId: newTaskClientId,
      progressNote: newTaskDetails.trim() || (language === 'en' ? `Integrated design & production project for client: ${clientName}` : `${t("مشروع تصميم وإنتاج فني متكامل للعميل")}: ${clientName}`),
      createdAt: new Date().toISOString(),
      deadline: deadlineVal,
      originalDeadline: deadlineVal,
      assignedAt: newTaskAssigneeIds.length > 0 ? new Date().toISOString() : "",
      startDate: newTaskAssigneeIds.length > 0 ? new Date().toISOString() : "",
      receiveDate: "",
      accountManagerId: currentUser?.id || 3,
      amReceiveStatus: "Pending" as const,
      taskType: newTaskJobType,
      quantity: newTaskQuantity,
      requestNumber: `REQ-${Date.now().toString().slice(-8)}`,
      revisionOfTaskId: revisionSourceTask?.id,
      assigneeProgress: newTaskAssigneeIds.map(memberId => ({ memberId, quantity: 0, completedCount: 0, isFinished: false })),
      checklist: newTaskTeamId === "studio" 
        ? buildDefaultStudioChecklist(true) 
        : newTaskTeamId === "videos" 
          ? buildDefaultVideosChecklist() 
          : newTaskTeamId === "content"
            ? buildDefaultContentChecklist()
            : newTaskTeamId === "media-buyers"
              ? buildDefaultMediaBuyersChecklist()
              : undefined
    };

    const updated = [newTask, ...teamTasks];
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
    notifyTeamLeadersForTask(newTask);
    notifyAssigneesForTask(newTask, newTaskAssigneeIds);

    // Log analysis snapshot
    logTaskSnapshot(newTask, t("تم إنشاء المهمة وتكليف الكوادر"));

    // Reset task form
    setEditingTaskId(null);
    setNewTaskTitle("");
    setNewTaskClientId("");
    setNewTaskPriority("P2");
    setNewTaskAssigneeIds([]);
    setNewTaskDetails("");
    setNewTaskDeadline("");
    setNewTaskQuantity(1);
    setRevisionSourceTask(null);
    setIsCreateTaskModalOpen(false);
  };




  // Create new Shooting Day session and its corresponding Videos task
  const handleCreateShootingDay = () => {
    if (!canManageShootDays) return;
    if (!newShootClientId || newShootDates.length === 0) {
      showAlert(t("يرجى ملء الحقول الأساسية: العميل، وتحديد يوم واحد على الأقل من التقويم."));
      return;
    }

    const client = CLIENTS.find(c => c.id === newShootClientId);
    const clientName = client ? client.name : "Pepsi";

    // Sort dates chronologically
    const sortedDates = [...newShootDates].sort();

    // Build cleaned locations map (only keep non-empty entries for selected dates)
    const cleanedLocations: Record<string, string> = {};
    sortedDates.forEach(d => {
      const loc = (newShootLocations[d] || "").trim();
      if (loc) cleanedLocations[d] = loc;
    });

    const newShoot: ShootingDay = {
      id: `shoot_${Date.now()}`,
      clientId: newShootClientId,
      companyId: newShootCompanyId,
      locations: cleanedLocations,
      dates: sortedDates,
      assigneeIds: newShootAssigneeIds,
      notes: newShootNotes.trim(),
      createdAt: new Date().toISOString()
    };

    const updatedShooting = [newShoot, ...shootingDays];
    setShootingDays(updatedShooting);
    localStorage.setItem("adzona_shooting_days", JSON.stringify(updatedShooting));

    // Build location summary for companion task
    const locationSummary = Object.values(cleanedLocations).filter(Boolean).join(" / ") || t("لم يحدد بعد");

    // Create a companion task of type 'Shooting' for the Videos Team
    const companionTask = {
      id: `t_shoot_${Date.now()}`,
      title: `Shooting: ${clientName}`,
      teamId: "videos",
      companyId: newShootCompanyId,
      priority: "P1",
      assigneeIds: newShootAssigneeIds,
      status: "in-progress",
      clientId: newShootClientId,
      shootId: newShoot.id,
      progressNote: language === 'en' ? `Photoshoot day scheduled on dates: ${sortedDates.join(", ")}. Locations: ${locationSummary}. Notes: ${newShootNotes.trim()}` : `يوم تصوير مجدول في التواريخ: ${sortedDates.join(", ")}. الأماكن: ${locationSummary}. ملاحظات: ${newShootNotes.trim()}`,
      createdAt: new Date().toISOString(),
      deadline: sortedDates[sortedDates.length - 1] ? `${sortedDates[sortedDates.length - 1]}T18:00` : "",
      startDate: sortedDates[0] ? `${sortedDates[0]}T09:00` : "",
      receiveDate: "",
      accountManagerId: currentUser?.id || 3,
      amReceiveStatus: "Pending" as const,
    };

    const updatedTasks = [companionTask, ...teamTasks];
    setTeamTasks(updatedTasks);
    saveTasksCache(updatedTasks);
    notifyTeamLeadersForTask(companionTask);
    notifyAssigneesForTask(companionTask, newShootAssigneeIds);

    // Log analysis snapshot
    logTaskSnapshot(companionTask, language === 'en' ? `Photoshoot day scheduled - Locations: ${locationSummary}` : `يوم تصوير مجدول - الأماكن: ${locationSummary}`);

    // Reset Form
    setNewShootClientId("");
    setNewShootCompanyId("adzonaa");
    setNewShootLocations({});
    setNewShootDates([]);
    setNewShootAssigneeIds([]);
    setNewShootNotes("");
    setIsShootingDayModalOpen(false);
  };

  // Delete Shooting Day session
  const handleDeleteShootingDay = (shootId: string) => {
    if (!canManageShootDays) return;
    showConfirm(t("هل أنت متأكد من رغبتك في حذف يوم التصوير هذا؟"), () => {
      const updated = shootingDays.filter(s => s.id !== shootId);
      setShootingDays(updated);
      localStorage.setItem("adzona_shooting_days", JSON.stringify(updated));

      // Also clean up companion task
      const updatedTasks = teamTasks.filter(t => t.shootId !== shootId);
      setTeamTasks(updatedTasks);
      saveTasksCache(updatedTasks);
    });
  };

  // Toggle assignee selection inside shooting day creation modal
  const toggleShootAssignee = (memberId: number) => {
    if (!canManageShootDays) return;
    setNewShootAssigneeIds(prev => 
      prev.includes(memberId) ? prev.filter(id => id !== memberId) : [...prev, memberId]
    );
  };

  // Toggle calendar date selection inside modal calendar
  const toggleModalCalendarDate = (dateStr: string) => {
    setNewShootDates(prev => 
      prev.includes(dateStr) ? prev.filter(d => d !== dateStr) : [...prev, dateStr]
    );
  };

  const handleSaveShootCrew = () => {
    if (!canManageShootDays || !editingShootId) return;
    const updated = shootingDays.map(sd => {
      if (sd.id === editingShootId) {
        // Clean locations: only keep non-empty
        const cleanedLocs: Record<string, string> = {};
        sd.dates.forEach(d => {
          const loc = (newShootLocations[d] || "").trim();
          if (loc) cleanedLocs[d] = loc;
        });
        return { ...sd, assigneeIds: newShootAssigneeIds, locations: cleanedLocs, notes: newShootNotes.trim() };
      }
      return sd;
    });
    setShootingDays(updated);
    localStorage.setItem("adzona_shooting_days", JSON.stringify(updated));

    // Also update companion task assigneeIds and progressNote
    let modifiedTask: any = null;
    const updatedTasks = teamTasks.map(t => {
      if (t.shootId === editingShootId) {
        const matchingShoot = updated.find(sd => sd.id === editingShootId);
        const locSummary = matchingShoot ? Object.values(matchingShoot.locations).filter(Boolean).join(" / ") : t("لم يحدد بعد");
        const datesSummary = matchingShoot ? matchingShoot.dates.join(", ") : "";
        const notesSummary = matchingShoot?.notes ? (language === 'en' ? `. Notes: ${matchingShoot.notes}` : `. {t("ملاحظات")}: ${matchingShoot.notes}`) : "";
        modifiedTask = {
          ...t,
          assigneeIds: newShootAssigneeIds,
          progressNote: language === 'en' ? `Photoshoot day scheduled on dates: ${datesSummary}. Locations: ${locSummary}${notesSummary}` : `يوم تصوير مجدول في التواريخ: ${datesSummary}. الأماكن: ${locSummary}${notesSummary}`
        };
        return modifiedTask;
      }
      return t;
    });
    setTeamTasks(updatedTasks);
    saveTasksCache(updatedTasks);

    if (modifiedTask) {
      logTaskSnapshot(modifiedTask, t("تم تعديل تفاصيل وملاحظات وأماكن يوم التصوير"));
    }

    setIsEditShootCrewModalOpen(false);
    setEditingShootId(null);
    setNewShootAssigneeIds([]);
    setNewShootLocations({});
    setNewShootNotes("");
  };

  // Open Edit Crew dialog (adapted for details & notes)
  const openEditCrewModal = (shoot: ShootingDay) => {
    if (!canManageShootDays) return;
    setEditingShootId(shoot.id);
    setNewShootAssigneeIds(shoot.assigneeIds || []);
    setNewShootLocations(shoot.locations || {});
    setNewShootNotes(shoot.notes || "");
    setIsEditShootCrewModalOpen(true);
  };

  // Delete project task
  const handleDeleteTask = (taskId: string) => {
    if (!canManageTeamStructure && !isLeaderForActiveTeam) return;
    showConfirm(t("هل أنت متأكد من رغبتك في حذف هذا المشروع نهائياً؟"), () => {
      const updated = teamTasks.filter(t => t.id !== taskId);
      setTeamTasks(updated);
      saveTasksCache(updated);
    });
  };
  const handleUploadNewReportImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewReportPhotoUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Add new Media Buyer Report row
  const handleAddMediaBuyerReport = () => {
    if (!canEditMediaBuyerReports) return;
    if (!newReportAdName.trim()) {
      showAlert("Please enter Ad Name.");
      return;
    }

    const reportCompanyClients = CLIENTS.filter((c) => c.companyId === reportCompanyTab);
    const targetClientId = reportClientId === "all" ? reportCompanyClients[0]?.id : reportClientId;
    if (!targetClientId) {
      showAlert("Please select or create a client for this company first.");
      return;
    }

    const yesterdayDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const resolvedDay = newReportDay || formatDateISO(yesterdayDate);

    // Resolve target currency dynamically based on client's configured budget
    const budgetKey = `${reportCompanyTab}_${targetClientId}`;
    const clientBudgetVal = clientBudgets[budgetKey];
    const targetCurrency = clientBudgetVal ? clientBudgetVal.currency : "USD";

    const newReport: MediaBuyerReport = {
      id: `report_${Date.now()}`,
      companyId: reportCompanyTab,
      clientId: targetClientId,
      day: resolvedDay,
      adName: newReportAdName.trim(),
      adType: newReportAdType,
      platforms: newReportPlatforms,
      results: newReportResults.trim() || "0",
      currency: targetCurrency,
      costPerResult: parseFloat(newReportCostPerResult) || 0,
      amountSpent: parseFloat(newReportAmountSpent) || 0,
      amountSpentManual: newReportAmountSpentManual,
      isClosed: false,
      needsNewCreative: newReportNeedsCreative,
      needsNewCopywrite: newReportNeedsCopywrite,
      action: newReportAction,
      photoUrl: newReportPhotoUrl,
      createdAt: new Date().toISOString(),
      createdBy: currentUser?.name || "Team Member"
    };

    const updated = [newReport, ...mediaBuyerReports];
    setMediaBuyerReports(updated);
    localStorage.setItem("adzona_media_buyer_reports", JSON.stringify(updated));

    // Reset Form
    setNewReportAdName("");
    setNewReportAdType("Page like");
    setNewReportPlatforms([]);
    setNewReportResults("");
    setNewReportCostPerResult("");
    setNewReportAmountSpent("");
    setNewReportAmountSpentManual(false);
    setNewReportAction("");
    setNewReportPhotoUrl("");
    setNewReportNeedsCreative(false);
    setNewReportNeedsCopywrite(false);
    setNewReportDay(formatDateISO(yesterdayDate));
    setIsAddReportModalOpen(false);
  };

  // Delete Media Buyer Report row
  const handleDeleteMediaBuyerReport = (reportId: string) => {
    if (!canEditMediaBuyerReports) return;
    showConfirm(t("هل أنت متأكد من حذف تقرير الحملة هذا؟"), () => {
      const updated = mediaBuyerReports.filter(r => r.id !== reportId);
      setMediaBuyerReports(updated);
      localStorage.setItem("adzona_media_buyer_reports", JSON.stringify(updated));
    });
  };

  // Update a media buyer report field inline
  const handleUpdateMediaBuyerReportField = (reportId: string, field: keyof MediaBuyerReport, value: any) => {
    if (!canEditMediaBuyerReports) return;
    const updated = mediaBuyerReports.map(r => {
      if (r.id === reportId) {
        let updatedReport = {
          ...r,
          [field]: field === 'costPerResult' || field === 'amountSpent'
            ? (parseFloat(value) || 0)
            : value
        };
        if ((field === 'costPerResult' || field === 'results') && !r.amountSpentManual) {
          updatedReport.amountSpent = calculateAmountSpent(updatedReport.results, updatedReport.costPerResult);
        }
        if (field === 'amountSpent') {
          updatedReport.amountSpentManual = true;
        }
        return updatedReport;
      }
      return r;
    });
    setMediaBuyerReports(updated);
    localStorage.setItem("adzona_media_buyer_reports", JSON.stringify(updated));
  };

  // Toggle platform select for daily reports
  const handleToggleMediaBuyerPlatform = (reportId: string, platform: string) => {
    if (!canEditMediaBuyerReports) return;
    const updated = mediaBuyerReports.map(r => {
      if (r.id === reportId) {
        const platforms = r.platforms || [];
        const nextPlatforms = platforms.includes(platform)
          ? platforms.filter(p => p !== platform)
          : [...platforms, platform];
        return { ...r, platforms: nextPlatforms };
      }
      return r;
    });
    setMediaBuyerReports(updated);
    localStorage.setItem("adzona_media_buyer_reports", JSON.stringify(updated));
  };

  // Toggle a boolean field on a media buyer report
  const toggleReportField = (reportId: string, field: keyof MediaBuyerReport) => {
    if (!canEditMediaBuyerReports) return;
    const updated = mediaBuyerReports.map(r => {
      if (r.id === reportId) {
        return { ...r, [field]: !(r as any)[field] };
      }
      return r;
    });
    setMediaBuyerReports(updated);
    localStorage.setItem("adzona_media_buyer_reports", JSON.stringify(updated));
  };

  // Upload creative image file for daily report row
  const handleUploadMediaBuyerImageFile = (e: React.ChangeEvent<HTMLInputElement>, reportId: string) => {
    if (!canEditMediaBuyerReports) return;
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        handleUpdateMediaBuyerReportField(reportId, 'photoUrl', reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Save/Set Client budget for current active company + selected client
  const handleSaveClientBudget = () => {
    const reportCompanyClients = CLIENTS.filter((c) => c.companyId === reportCompanyTab);
    const targetClientId = reportClientId === "all" ? reportCompanyClients[0]?.id : reportClientId;
    if (!targetClientId) {
      showAlert(t("يرجى اختيار عميل أولاً."));
      return;
    }

    const budgetKey = `${reportCompanyTab}_${targetClientId}`;
    const amount = parseFloat(budgetInputAmount) || 0;

    const updated = {
      ...clientBudgets,
      [budgetKey]: { amount, currency: budgetInputCurrency }
    };
    setClientBudgets(updated);
    localStorage.setItem("adzona_client_budgets", JSON.stringify(updated));

    setIsSetBudgetModalOpen(false);
    setBudgetInputAmount("");
  };

  // Task assignment helper
  const openAssignModal = (taskId: string) => {
    if (!canAssignActiveTeamWorkers) return;
    const task = teamTasks.find((t) => t.id === taskId);
    if (!task) return;

    setSelectedTaskId(taskId);
    setModalTaskStatus(task.status || "pending");
    setModalProgressNote(task.progressNote || "");
    setModalTaskDeadline(task.deadline || "");
    setIsAssignModalOpen(true);
  };

  // Separate task postponement helpers
  const openPostponeModal = (taskId: string) => {
    if (!canEditTaskDates) return;
    const task = teamTasks.find((t) => t.id === taskId);
    if (!task) return;
    setPostponeTaskId(taskId);
    setPostponeDeadline(task.deadline || "");
    setIsPostponeModalOpen(true);
  };

  const confirmPostpone = () => {
    if (!postponeTaskId) return;
    let modifiedTask: any = null;
    let limitExceeded = false;
    let isP3Task = false;
    let diffHoursCalculated = 0;
    
    const updated = teamTasks.map((t) => {
      if (t.id === postponeTaskId) {
        const original = t.originalDeadline || t.deadline || postponeDeadline;
        let pVal = t.postponedHours || 0;
        let pBy = t.postponedBy;
        const priority = t.priority || "P2";
        if (postponeDeadline && original && postponeDeadline !== original) {
          const tOrig = new Date(original);
          const tNew = new Date(postponeDeadline);
          if (tNew.getTime() > tOrig.getTime()) {
            if (priority === "P3") {
              isP3Task = true;
              return t;
            }
            const diffHours = (tNew.getTime() - tOrig.getTime()) / (1000 * 60 * 60);
            if (diffHours > 6) {
              limitExceeded = true;
              return t;
            }
            pVal = Math.round(diffHours);
            pBy = currentUser?.name || t("مدير");
          }
        }
        modifiedTask = {
          ...t,
          deadline: postponeDeadline,
          originalDeadline: original,
          postponedHours: pVal,
          postponedBy: pBy
        };
        return modifiedTask;
      }
      return t;
    });

    if (isP3Task) {
      showAlert(t("غير مسموح بتأجيل هذه المهمة لأن أولويتها P3."));
      return;
    }

    if (limitExceeded) {
      showAlert(t("تنبيه: الحد الأقصى المسموح به للتأجيل هو 6 ساعات فقط للمهام P1 و P2."));
      return;
    }

    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));

    if (modifiedTask) {
      logTaskSnapshot(modifiedTask, language === 'en' ? `Task delivery deadline postponed to: ${postponeDeadline}` : `تم تأجيل موعد تسليم المهمة إلى: ${postponeDeadline}`);
    }
    setIsPostponeModalOpen(false);
    setPostponeTaskId(null);
    showAlert(t("تم تأجيل موعد تسليم المهمة بنجاح!"));
  };

  const handleDownloadBriefWord = (sub: any) => {
    if (!sub) return;
    const isExportValueEmpty = (val: any): boolean => {
      if (val === null || val === undefined) return true;
      if (typeof val === 'string') return val.trim() === '';
      if (Array.isArray(val)) return val.length === 0 || val.every(isExportValueEmpty);
      if (typeof val === 'object') return Object.values(val).every(isExportValueEmpty);
      return false;
    };

    const answersHtml = Object.entries(sub.answers || {}).filter(([, val]) => !isExportValueEmpty(val)).map(([key, val]) => {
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

  const handleDownloadBriefPDF = (sub: any) => {
    if (!sub) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.opener = null;

    const isExportValueEmpty = (val: any): boolean => {
      if (val === null || val === undefined) return true;
      if (typeof val === 'string') return val.trim() === '';
      if (Array.isArray(val)) return val.length === 0 || val.every(isExportValueEmpty);
      if (typeof val === 'object') return Object.values(val).every(isExportValueEmpty);
      return false;
    };

    const answersHtml = Object.entries(sub.answers || {}).filter(([, val]) => !isExportValueEmpty(val)).map(([key, val]: [string, any]) => {
      let displayVal = "";
      if (typeof val === 'object' && val !== null) {
        displayVal = Object.entries(val).map(([k, v]) => `${k}: ${v}`).join("\n");
      } else {
        displayVal = String(val);
      }

      const displayValWithLinks = linkifyHtml(displayVal).replaceAll('\n', '<br/>');

      return `
        <div style="margin-bottom: 20px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
          <div style="font-size: 10px; font-weight: 800; color: #64748b; margin-bottom: 5px; text-transform: uppercase;">
            ${escapeHtml(key.replace(/_/g, " ").toUpperCase())}
          </div>
          <div style="font-size: 14px; font-weight: 700; color: #1e293b; line-height: 1.6; white-space: pre-wrap;">
            ${displayValWithLinks}
          </div>
        </div>
      `;
    }).join("");

    printWindow.document.write(`
      <html dir="rtl">
      <head>
        <title>{t("إجابات بريف")}: ${escapeHtml(sub.briefTitle)}</title>
        <meta name="referrer" content="no-referrer">
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet">
        <style>
          body {
            font-family: 'Cairo', sans-serif;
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
            font-weight: 900;
            color: #1e3a8a;
            margin: 0;
          }
          .meta {
            font-size: 12px;
            color: #64748b;
            margin-top: 5px;
            font-weight: 700;
          }
          a {
            color: #2563eb;
            text-decoration: underline;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 class="title">{t("بريف")}: ${escapeHtml(sub.briefTitle)}</h1>
          <div class="meta">
            {t("العميل")}: ${escapeHtml(sub.clientName)} &nbsp;|&nbsp; تاريخ التقديم: ${escapeHtml(new Date(sub.submittedAt).toLocaleString('ar-EG'))}
          </div>
        </div>
        <div>
          ${answersHtml}
        </div>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 500);
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Toggle user assignment in task
  const toggleAssignee = (memberId: number) => {
    if (!canAssignActiveTeamWorkers || !selectedTaskId) return;
    let modifiedTask: any = null;
    let addedAssigneeId: number | null = null;
    const updated = teamTasks.map((t) => {
      if (t.id === selectedTaskId) {
        const ids = t.assigneeIds || [];
        const isAssigned = ids.includes(memberId);
        if (!isAssigned) addedAssigneeId = memberId;
        const nextIds = isAssigned ? ids.filter((id: number) => id !== memberId) : [...ids, memberId];
        const currentProgress = t.assigneeProgress || [];
        modifiedTask = {
          ...t,
          assigneeIds: nextIds,
          assignees: nextIds.map((id: number) => allMembers.find(member => member.id === id)?.name || String(id)),
          assignedAt: !t.assignedAt && nextIds.length > 0 ? new Date().toISOString() : t.assignedAt,
          startDate: !t.startDate && nextIds.length > 0 ? new Date().toISOString() : t.startDate,
          assigneeProgress: nextIds.map((id: number) => currentProgress.find((item: any) => item.memberId === id) || {
            memberId: id,
            memberName: allMembers.find(member => member.id === id)?.name || String(id),
            quantity: 0,
            completedCount: 0,
            isFinished: false
          })
        };
        return modifiedTask;
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));

    if (modifiedTask) {
      logTaskSnapshot(modifiedTask, t("تم تعديل تكليف الموظفين للمهمة"));
      if (addedAssigneeId) {
        notifyAssigneesForTask(modifiedTask, [addedAssigneeId]);
      }
    }
  };

  // Toggle assignee selection inside task creation modal
  const toggleCreateAssignee = (memberId: number) => {
    if (!canAssignActiveTeamWorkers) return;
    setNewTaskAssigneeIds(prev => 
      prev.includes(memberId) ? prev.filter(id => id !== memberId) : [...prev, memberId]
    );
  };

  // Track individual assignee progress count
  const handleUpdateAssigneeProgressCount = (taskId: string, memberId: number, count: number) => {
    if (!canAssignActiveTeamWorkers) return;
    const updated = teamTasks.map((t) => {
      if (t.id === taskId) {
        const progress = t.assigneeProgress || [];
        const index = progress.findIndex((p: any) => p.memberId === memberId);
        let newProgress = [...progress];
        const member = allMembers.find(m => m.id === memberId);
        const name = member ? member.name : String(memberId);
        if (index === -1) {
          newProgress.push({ memberId, memberName: name, completedCount: count, isFinished: false });
        } else {
          newProgress[index] = { ...newProgress[index], completedCount: count };
        }
        return { ...t, assigneeProgress: newProgress };
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
  };

  // Toggle individual assignee finished status
  const handleToggleAssigneeFinished = (taskId: string, memberId: number) => {
    if (!canAssignActiveTeamWorkers) return;
    let modifiedTask: any = null;
    const updated = teamTasks.map((t) => {
      if (t.id === taskId) {
        const progress = t.assigneeProgress || [];
        const index = progress.findIndex((p: any) => p.memberId === memberId);
        let newProgress = [...progress];
        const member = allMembers.find(m => m.id === memberId);
        const name = member ? member.name : String(memberId);
        let nextFinished = true;
        if (index === -1) {
          newProgress.push({ memberId, memberName: name, quantity: 0, completedCount: 0, isFinished: true, finishedAt: new Date().toISOString() });
        } else {
          nextFinished = !newProgress[index].isFinished;
          newProgress[index] = { ...newProgress[index], isFinished: nextFinished, finishedAt: nextFinished ? new Date().toISOString() : undefined };
        }
        modifiedTask = { ...t, assigneeProgress: newProgress };
        return modifiedTask;
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
    if (modifiedTask) logTaskSnapshot(modifiedTask, nextFinishedLabel(modifiedTask, memberId));
  };

  const nextFinishedLabel = (task: any, memberId: number) => {
    const memberName = allMembers.find(member => member.id === memberId)?.name || String(memberId);
    const progress = (task.assigneeProgress || []).find((item: any) => item.memberId === memberId);
    return progress?.isFinished
      ? (language === 'en' ? `${memberName} was marked finished.` : `تم إنهاء عمل ${memberName}.`)
      : (language === 'en' ? `${memberName} completion was reopened.` : `تم إعادة فتح عمل ${memberName}.`);
  };

  const handleFinishWholeTask = (taskId: string) => {
    if (!isLeaderForActiveTeam || isReviewOnlyRole) return;
    let modifiedTask: any = null;
    const updated = teamTasks.map(task => {
      if (task.id !== taskId) return task;
      modifiedTask = {
        ...task,
        status: 'completed',
        receiveDate: new Date().toISOString(),
        amApproved: false,
        amReceiveStatus: 'Pending',
        reviewAction: undefined,
        reviewedAt: undefined
      };
      return modifiedTask;
    });
    setTeamTasks(updated);
    saveTasksCache(updated);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
    if (modifiedTask) logTaskSnapshot(modifiedTask, language === 'en' ? 'The team leader finished and submitted the whole task.' : 'أنهى مسؤول الفريق التاسك بالكامل وأرسلها للمراجعة.');
    showAlert(language === 'en' ? 'The whole task was submitted for AM review.' : 'تم إنهاء التاسك بالكامل وإرسالها لمراجعة الأكونت مانجر.');
  };

  // Confirm task changes (Status & Note & Deadline)
  const saveTaskDetails = () => {
    if (!selectedTaskId) return;
    let modifiedTask: any = null;
    const updated = teamTasks.map((t) => {
      if (t.id === selectedTaskId) {
        const isCompleted = modalTaskStatus === "completed";
        const original = t.originalDeadline || t.deadline || modalTaskDeadline;
        let pVal = t.postponedHours || 0;
        let pBy = t.postponedBy;
        if (modalTaskDeadline && original && modalTaskDeadline !== original) {
          const tOrig = new Date(original);
          const tNew = new Date(modalTaskDeadline);
          if (tNew.getTime() > tOrig.getTime()) {
            pVal = Math.round((tNew.getTime() - tOrig.getTime()) / (1000 * 60 * 60));
            pBy = currentUser?.name || t("مدير");
          }
        }
        modifiedTask = {
          ...t,
          status: modalTaskStatus,
          progressNote: modalProgressNote,
          deadline: modalTaskDeadline,
          originalDeadline: original,
          postponedHours: pVal,
          postponedBy: pBy,
          receiveDate: isCompleted ? new Date().toISOString() : t.receiveDate,
          startDate: (modalTaskStatus === "in-progress" && !t.startDate) ? new Date().toISOString() : t.startDate
        };
        return modifiedTask;
      }
      return t;
    });
    setTeamTasks(updated);
    saveTasksCache(updated);

    if (modifiedTask) {
      logTaskSnapshot(modifiedTask, language === 'en' ? `Task status updated to: ${modalTaskStatus}. Note: ${modalProgressNote}` : `${t("تعديل حالة المهمة إلى")}: ${modalTaskStatus}. ملاحظة: ${modalProgressNote}`);
    }

    setIsAssignModalOpen(false);
  };

  // Checklist interactive functions
  const openChecklistModal = (taskId: string) => {
    setChecklistTaskId(taskId);
    setIsChecklistModalOpen(true);
  };

  // Triggered when clicking a step checkbox. Toggles if member, opens picker if leader/admin
  const handleStepCheckboxClick = (stepId: string, subId: string | null) => {
    if (!canManageActiveTeamWorkflow) return;
    if (!checklistTaskId || !currentUser) return;
    if (isReviewOnlyRole) return;

    const task = teamTasks.find(t => t.id === checklistTaskId);
    if (!task) return;

    // Check if step is already completed
    let isAlreadyDone = false;
    if (subId) {
      const step = task.checklist.find((s: any) => s.id === stepId);
      const sub = step?.subItems?.find((su: any) => su.id === subId);
      isAlreadyDone = sub ? sub.completed : false;
    } else {
      const step = task.checklist.find((s: any) => s.id === stepId);
      isAlreadyDone = step ? step.completed : false;
    }

    // Toggling off (Unchecking) does not require user picker, we uncheck immediately
    if (isAlreadyDone) {
      performItemToggle(stepId, subId, null);
      return;
    }

    // If it's a leader or admin, they must SELECT who completed it
    const isLeader = currentUser.role === UserRole.CEO || (currentUser.role === UserRole.TEAM_LEADER && currentUser.teamId === activeTeamId);
    
    if (isLeader) {
      setPickerStepId(stepId);
      setPickerSubId(subId);
      setShowAllTeamInPicker(false);
      setIsCompleterPickerOpen(true);
    } else {
      // If a standard assignee is logged in, they check it off under their own name!
      const isAssigned = (task.assigneeIds || []).includes(currentUser.id);
      if (!isAssigned) {
        showAlert(t("عذراً، يجب أن تكون مكلفاً بهذه المهمة لتتمكن من إنجاز خطواتها."));
        return;
      }
      performItemToggle(stepId, subId, currentUser);
    }
  };

  // Perform the actual checklist item toggle in state & localStorage
  const performItemToggle = (stepId: string, subId: string | null, completerUser: any | null) => {
    if (!canManageActiveTeamWorkflow || !checklistTaskId) return;
    const task = teamTasks.find(t => t.id === checklistTaskId);
    if (!task) return;

    const formattedTime = new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) + " - " + new Date().toLocaleDateString("ar-EG", { month: "short", day: "numeric" });
    const completerData = completerUser ? { name: completerUser.name, avatar: completerUser.avatar } : undefined;

    const updatedChecklist = task.checklist.map((step: ChecklistItem) => {
      // Case A: Toggle sub item
      if (step.id === stepId && subId && step.subItems) {
        const updatedSubItems = step.subItems.map((sub: ChecklistSubItem) => {
          if (sub.id === subId) {
            const nextCompleted = completerUser !== null;
            return {
              ...sub,
              completed: nextCompleted,
              completedBy: nextCompleted ? completerData : undefined,
              completedAt: nextCompleted ? formattedTime : undefined
            };
          }
          return sub;
        });

        const allCompleted = updatedSubItems.every(sub => sub.completed);
        return {
          ...step,
          subItems: updatedSubItems,
          completed: allCompleted,
          completedBy: allCompleted ? (completerData || step.completedBy) : undefined,
          completedAt: allCompleted ? (formattedTime || step.completedAt) : undefined
        };
      }

      // Case B: Toggle main item
      if (step.id === stepId && !subId && (!step.subItems || step.subItems.length === 0)) {
        const nextCompleted = completerUser !== null;
        return {
          ...step,
          completed: nextCompleted,
          completedBy: nextCompleted ? completerData : undefined,
          completedAt: nextCompleted ? formattedTime : undefined
        };
      }
      return step;
    });

    saveChecklistState(checklistTaskId, updatedChecklist);
  };

  // Toggle logo inclusion (Leader / Admin only)
  const handleToggleLogoIncluded = (included: boolean) => {
    if (!canManageActiveTeamWorkflow || !checklistTaskId) return;

    const isLeader = currentUser?.role === UserRole.CEO || (currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId === activeTeamId);
    if (!isLeader) {
      showAlert(t("عذراً، مسئول الفريق أو المدير فقط من يمكنه تعديل إجبارية خطوة اللوجو."));
      return;
    }

    const task = teamTasks.find(t => t.id === checklistTaskId);
    if (!task) return;

    const updatedChecklist = task.checklist.map((step: ChecklistItem) => {
      if (step.id === "step2") {
        return { ...step, included };
      }
      return step;
    });

    saveChecklistState(checklistTaskId, updatedChecklist);
  };

  // Common saver for checklist changes
  const saveChecklistState = (taskId: string, updatedChecklist: ChecklistItem[]) => {
    // Calculate if overall task is completed based on required steps
    const stats = getChecklistStats(updatedChecklist);
    const isFullyDone = stats.percentage === 100 && stats.total > 0;

    let modifiedTask: any = null;
    const updated = teamTasks.map(t => {
      if (t.id === taskId) {
        modifiedTask = {
          ...t,
          checklist: updatedChecklist,
          status: isFullyDone ? "completed" : t.status === "completed" ? "in-progress" : t.status,
          completedAt: isFullyDone ? new Date().toLocaleDateString("ar-EG", { month: "short", day: "numeric" }) : undefined,
          receiveDate: isFullyDone ? new Date().toISOString() : t.receiveDate,
          startDate: (!isFullyDone && t.status !== "completed" && !t.startDate) ? new Date().toISOString() : t.startDate
        };
        return modifiedTask;
      }
      return t;
    });

    setTeamTasks(updated);
    saveTasksCache(updated);

    if (modifiedTask) {
      logTaskSnapshot(modifiedTask, isFullyDone ? t("اكتملت جميع بنود قائمة المهام (Checklist)") : "تحديث حالة بنود قائمة المهام (Checklist)");
    }
  };

  const openProfile = (member: any) => {
    setSelectedMember(member);
    setIsProfileModalOpen(true);
  };

  const openMessage = (member: any) => {
    setSelectedMember(member);
    setIsMessageModalOpen(true);
  };

  // Filter members list based on active team, search, and online tab
  const filteredMembers = allMembers.filter((member) => {
    const matchesTeam = member.teamId === activeTeamId;
    const matchesSearch =
      member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab =
      activeTab === "all" ||
      (activeTab === "active" && member.status === "active");
    return matchesTeam && matchesSearch && matchesTab;
  });

  const activeTeam = TEAMS.find((t) => t.id === activeTeamId) || TEAMS[0];
  const activeCompany = COMPANIES.find((c) => c.id === activeCompanyTab);
  const activeCompanyClients = CLIENTS.filter((c) => c.companyId === activeCompanyTab);

  // Filter tasks for active team + company + client
  const filteredTasks = teamTasks.filter((t) => {
    const matchesTeam = t.teamId === activeTeamId;
    const matchesCompany = t.companyId === activeCompanyTab;
    const matchesClient = selectedClientId === "all" || t.clientId === selectedClientId;
    return matchesTeam && matchesCompany && matchesClient;
  });



  // Calculate statistics for team lists
  const getTeamStats = (teamId: string) => {
    const teamMembers = allMembers.filter((m) => m.teamId === teamId);
    const total = teamMembers.length;
    const online = teamMembers.filter((m) => m.status === "active").length;
    return { total, online, members: teamMembers };
  };

  // Determine if active user can manage the team they are viewing (role-based, automatic)
  const isLeaderForActiveTeam = canManageActiveTeamWorkflow;

  // Find the selected checklist task
  const activeChecklistTask = teamTasks.find(t => t.id === checklistTaskId);
  const activeChecklistStats = activeChecklistTask ? getChecklistStats(activeChecklistTask.checklist) : { total: 0, completed: 0, percentage: 0 };
  const canUseChecklistControls = canManageActiveTeamWorkflow;

  return (
    <div className={`space-y-12 ${language === 'en' ? 'text-left' : 'text-start'}`} dir={language === 'en' ? 'ltr' : 'rtl'}>
      {/* 1. Header Area */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-app-text flex items-center gap-3">
            <Users className="h-9 w-9 text-app-text" />
            {viewMode === "list" ? t("إدارة فرق العمل") : (language === 'en' ? `${activeTeam.name} Team` : `فريق ${activeTeam.name}`)}
          </h1>
          <p className="mt-2 text-lg text-app-muted">
            {viewMode === "list" 
              ? t("متابعة توزيع الموارد، الصلاحيات، وحالة أعضاء الفرق عبر جميع التخصصات.")
              : (language === 'en' ? `Manage assignments, track tasks, and direct communication with members of team ${activeTeam.name}.` : `${t("إدارة التكليفات، متابعة المهام، والتواصل المباشر مع أعضاء فريق")} ${activeTeam.name}.`)
            }
          </p>
        </div>
        <div className="flex items-center gap-2 self-end lg:self-auto flex-wrap">
          {viewMode === "detail" && canViewAll && (
            <button
              onClick={() => setViewMode("list")}
              className="flex h-12 items-center gap-2 rounded-2xl bg-app-card border border-app-border text-app-text hover:bg-app-card2 px-5 font-bold shadow-md transition-all font-sans"
            >
              <ArrowLeft className="h-5 w-5 rotate-180" />
              {t("العودة للفرق")}
            </button>
          )}


          {viewMode === "detail" && canAddMember && (

            <button
              onClick={() => {
                setNewMemberTeamId(activeTeamId);
                setNewMemberRole(getRoleForTeam(activeTeamId) || UserRole.TEAM_MEMBER);
                setIsAddMemberModalOpen(true);
              }}
              className="flex h-12 items-center gap-2 rounded-2xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover px-6 font-bold shadow-xl transition-all font-sans"
            >
              <Plus className="h-5 w-5" />
              {t("إضافة عضو للفريق")}
            </button>
          )}
        </div>
      </div>

      {/* 2. TEAMS LIST VIEW (Show all teams) */}
      {viewMode === "list" && (
        <div className="space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {TEAMS.filter((t) => {
              if (t.id === "gm") {
                return isSuperAdminOrGM;
              }
              if (t.id === "account-manager") {
                return isSuperAdminOrGM || currentUser?.role === UserRole.ACCOUNT_MANAGER || currentUser?.teamId === "account-manager";
              }
              return true;
            }).map((team) => {
              const Icon = TEAM_ICONS[team.icon] || Users;
              const stats = getTeamStats(team.id);
              
              return (
                <motion.div
                  key={team.id}
                  whileHover={{ y: -6, scale: 1.01 }}
                  transition={{ duration: 0.2 }}
                  className="group relative flex min-h-[240px] flex-col justify-between overflow-hidden rounded-[2rem] border border-app-border bg-app-card p-5 shadow-lg sm:h-[280px] sm:rounded-[3rem] sm:p-8 cursor-pointer"
                  onClick={() => {
                    setActiveTeamId(team.id);
                    setViewMode("detail");
                  }}
                >
                  <div className="absolute top-0 right-0 h-1 w-full bg-gradient-to-r from-emerald-500/40 via-teal-500/30 to-transparent" />
                  <div>
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500 shadow-md">
                      <Icon className="h-7 w-7" />
                    </div>
                    <h3 className="text-xl font-black text-app-text">{team.name}</h3>
                    <p className="mt-1 text-xs text-app-muted font-bold font-mono">@{getTeamHandle(team.id)}.com</p>
                  </div>
                  <div className="flex items-center justify-between border-t border-app-border/30 pt-4">
                    <span className="text-sm font-black text-app-text">{stats.total} {t("عضو")}</span>
                    <span className={`text-xs font-black px-2.5 py-1 rounded-full ${stats.online > 0 ? "bg-emerald-500/10 text-emerald-500" : "bg-app-surface text-app-dim"}`}>
                      {stats.online} {t("متصل")}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* GROUP CHAT DETAIL VIEW */}
      {viewMode === "group-chat" && activeGroupId && (() => {
        const group = groupChats.find((g) => g.id === activeGroupId);
        if (!group) return null;

        const isGroupAdmin = group.adminIds.includes(Number(currentUser?.id));
        const canDeleteGroup = currentUser?.role === UserRole.CEO || currentUser?.role === UserRole.ACCOUNT_MANAGER;
        const canManageGroup = currentUser?.role === UserRole.CEO || currentUser?.role === UserRole.ACCOUNT_MANAGER || isGroupAdmin;
        const groupMembers = allMembers.filter((m) => group.memberIds.includes(m.id));
        const groupAdmins = allMembers.filter((m) => group.adminIds.includes(m.id));

        return (
          <div className="space-y-6" dir={language === 'en' ? 'ltr' : 'rtl'}>
            {/* Top Navigation & Info Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-app-card border border-app-border rounded-[2rem] p-5 shadow-xl">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className="flex h-10 items-center gap-2 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-black text-app-text hover:bg-app-card2 transition-all cursor-pointer font-sans"
                >
                  ← {t("العودة للفرق")}
                </button>
                <div>
                  <h2 className="text-xl font-black text-app-text flex items-center gap-2">
                    <MessageCircle className="h-5 w-5 text-emerald-500" />
                    {group.name}
                  </h2>
                  <p className="text-[10px] text-app-muted font-bold font-mono mt-0.5">
                    {groupMembers.length} {t("عضو")} • {groupAdmins.length} {t("مشرف")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {canManageGroup && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextLocked = !group.isLocked;
                      handleUpdateGroupChat(group.id, { isLocked: nextLocked });
                      showAlert(nextLocked ? t("تم قفل الشات للمشرفين فقط!") : t("تم فتح الشات لجميع الأعضاء!"));
                    }}
                    className={`h-9 px-3.5 rounded-xl text-xs font-black transition-all cursor-pointer border font-sans ${
                      group.isLocked 
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-500' 
                        : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500'
                    }`}
                  >
                    {group.isLocked ? t("🔓 فتح للجميع") : t("🔒 قفل للأعضاء")}
                  </button>
                )}

                {canManageGroup && (
                  <button
                    type="button"
                    onClick={() => {
                      setGroupMemberSearch("");
                      setGroupTeamFilter("all");
                      setIsEditGroupModalOpen(true);
                    }}
                    className="h-9 px-3.5 rounded-xl bg-app-surface border border-app-border text-xs font-black text-app-text hover:bg-app-card2 transition-all cursor-pointer font-sans"
                  >
                    {t("إدارة الأعضاء")}
                  </button>
                )}

                {canDeleteGroup && (
                  <button
                    type="button"
                    onClick={() => handleDeleteGroupChat(group.id)}
                    className="h-9 px-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-black text-rose-500 hover:bg-rose-600 hover:text-white transition-all cursor-pointer font-sans"
                  >
                    {t("حذف الجروب")}
                  </button>
                )}
              </div>
            </div>

            {/* Chat Messages & Inputs Area */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Members Sidebar (4 cols) */}
              <div className="lg:col-span-4 bg-app-card border border-app-border rounded-[2rem] p-5 shadow-xl space-y-4 max-h-[550px] overflow-y-auto custom-scrollbar">
                <h3 className="font-black text-sm text-app-text flex items-center justify-between border-b border-app-border/40 pb-3">
                  <span>👥 {t("أعضاء الجروب")}</span>
                  <span className="text-xs text-app-muted">({groupMembers.length})</span>
                </h3>
                <div className="space-y-2">
                  {groupMembers.map((m) => {
                    const isAdmin = group.adminIds.includes(m.id);
                    return (
                      <div key={m.id} className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-app-surface/60 border border-app-border/30 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img src={getAvatarUrl(m.avatar)} className="h-8 w-8 rounded-full object-cover border border-app-border shrink-0" alt="" />
                          <div className="min-w-0 text-right">
                            <span className="font-extrabold text-app-text text-xs block truncate">{m.name}</span>
                            <span className="text-[9px] text-app-muted font-medium block truncate">{m.role}</span>
                          </div>
                        </div>
                        {isAdmin && (
                          <span className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 text-[9px] font-black px-2 py-0.5 rounded-lg shrink-0">
                            {t("مشرف")}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Chat Viewport & Messages (8 cols) */}
              <div className="lg:col-span-8 flex flex-col h-[550px] bg-app-card border border-app-border rounded-[2rem] shadow-xl overflow-hidden relative">
                <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-emerald-500 to-teal-500" />
                
                {/* Messages Container */}
                <div ref={chatContainerRef} className="flex-1 p-5 overflow-y-auto space-y-4 custom-scrollbar bg-app-card">
                  {group.messages && group.messages.length > 0 ? (
                    group.messages.map((msg: any) => {
                      const isMe = String(msg.senderId) === String(currentUser?.id);
                      return (
                        <div key={msg.id} className={`flex flex-col max-w-[80%] ${isMe ? 'mr-auto items-start' : 'ml-auto items-end'}`}>
                          <span className="text-[10px] text-app-muted font-black px-2 mb-1">
                            {msg.senderName}
                          </span>
                          <div className={`p-3.5 rounded-2xl text-xs font-bold leading-relaxed border shadow-sm ${
                            isMe 
                              ? 'bg-emerald-600 border-emerald-500 text-white rounded-tl-none' 
                              : 'bg-app-surface border-app-border text-app-text rounded-tr-none'
                          }`}>
                            <p className="whitespace-pre-wrap">{renderTextWithLinks(msg.content)}</p>
                            <span className={`block text-[8px] text-right mt-1 font-mono ${isMe ? 'text-white/70' : 'text-app-dim'}`}>
                              {msg.timestamp}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-24 text-app-muted space-y-3">
                      <MessageCircle className="h-12 w-12 mx-auto opacity-30 text-app-dim" />
                      <p className="text-sm font-black text-app-text">{t("لا يوجد رسائل في هذا الجروب بعد.")}</p>
                      <p className="text-xs text-app-muted font-bold">{t("اكتب أول رسالة لبدء النقاش والتواصل مع الفريق!")}</p>
                    </div>
                  )}
                </div>

                {/* Input Bar */}
                {group.isLocked && !canManageGroup ? (
                  <div className="p-4 border-t border-app-border/40 bg-app-surface text-center text-rose-500 font-black text-xs">
                    🔒 {t("هذه المحادثة مغلقة حالياً بواسطة المشرفين. يمكن فقط للمشرفين كتابة الرسائل.")}
                  </div>
                ) : (
                  <div className="p-3.5 border-t border-app-border/40 bg-app-surface flex items-center gap-3">
                    <input
                      type="text"
                      placeholder={t("اكتب رسالتك هنا...")}
                      value={newChatMessage}
                      onChange={(e) => setNewChatMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleSendGroupMessage(group.id, newChatMessage);
                          setNewChatMessage("");
                        }
                      }}
                      className="flex-1 h-11 rounded-xl bg-app-card border border-app-border px-4 text-xs font-bold text-app-text placeholder:text-app-dim outline-none focus:border-emerald-500/40 font-sans"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        handleSendGroupMessage(group.id, newChatMessage);
                        setNewChatMessage("");
                      }}
                      className="h-11 px-5 rounded-xl bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover font-black text-xs transition-all shadow-md cursor-pointer font-sans shrink-0"
                    >
                      {t("إرسال")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3. TEAM DETAIL VIEW */}
      {viewMode === "detail" && (
        <React.Fragment>
          <div className={`grid grid-cols-1 gap-8 items-start ${activeTeamId === "media-buyers" ? "xl:grid-cols-12" : "lg:grid-cols-12 lg:gap-10"}`}>
          {/* Left Panel: Members & Filters (Takes 5 columns) */}
          <div className={`${activeTeamId === "media-buyers" ? "xl:col-span-4" : "lg:col-span-5"} min-w-0 space-y-8`}>
            <div className="rounded-[2rem] border border-app-border bg-app-card p-4 shadow-2xl relative overflow-hidden sm:p-6 xl:rounded-[3rem] xl:p-10">
              <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-emerald-500 to-teal-500" />
              
              <div className="mb-6 flex flex-col gap-4 border-b border-app-border/40 pb-5 sm:flex-row sm:items-center sm:justify-between sm:pb-6">
                <div>
                  <h2 className="text-2xl font-black text-app-text">{t("كوادر الفريق")}</h2>
                  <p className="text-xs text-app-muted mt-1 font-bold font-mono">@{getTeamHandle(activeTeam.id)}.com</p>
                </div>

                {/* Members vs Chat Tab */}
                <div className="flex w-full shrink-0 rounded-xl border border-app-border/50 bg-app-surface p-1 sm:w-auto">
                  <button
                    onClick={() => setLeftPanelTab("members")}
                    className={`flex-1 rounded-lg px-4 py-1.5 text-xs font-black transition-all sm:flex-none ${
                      leftPanelTab === "members"
                        ? "bg-app-bg text-app-btn-bg shadow-sm"
                        : "text-app-muted hover:text-app-text"
                    }`}
                  >
                    {t("الأعضاء")}
                  </button>
                  <button
                    onClick={() => setLeftPanelTab("chat")}
                    className={`flex-1 rounded-lg px-4 py-1.5 text-xs font-black transition-all sm:flex-none ${
                      leftPanelTab === "chat"
                        ? "bg-app-bg text-app-btn-bg shadow-sm"
                        : "text-app-muted hover:text-app-text"
                    }`}
                  >
                    💬 {t("المحادثة")}
                  </button>
                </div>
              </div>

              {leftPanelTab === "members" ? (
              <>
              {/* Members sub-filters */}
              <div className="flex items-center gap-2 mb-4">
                <div className="flex p-1 bg-app-surface rounded-xl border border-app-border/50 shrink-0">
                  <button
                    onClick={() => setActiveTab("all")}
                    className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                      activeTab === "all"
                        ? "bg-app-bg text-app-btn-bg shadow-sm"
                        : "text-app-muted hover:text-app-text"
                    }`}
                  >
                    {t("الكل")}
                  </button>
                  <button
                    onClick={() => setActiveTab("active")}
                    className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                      activeTab === "active"
                        ? "bg-app-bg text-app-btn-bg shadow-sm"
                        : "text-app-muted hover:text-app-text"
                    }`}
                  >
                    {t("متصل")}
                  </button>
                </div>
              </div>

              {/* Members search bar */}
              <div className="flex h-12 w-full items-center gap-3 rounded-2xl border border-app-border bg-app-surface px-4 mb-6 focus-within:ring-2 focus-within:ring-emerald-500/20 transition-all">
                <Search className="h-4 w-4 text-app-dim" />
                <input
                  type="text"
                  placeholder={t("ابحث بالاسم أو البريد...")}
                  className="bg-transparent text-sm outline-none text-app-text placeholder:text-app-dim w-full font-bold"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Dynamic members list */}
              <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
                <AnimatePresence mode="popLayout">
                  {filteredMembers.map((member) => {
                    const isUserLeader = member.role === UserRole.TEAM_LEADER;
                    
                    return (
                      <motion.div
                        key={member.id}
                        layout
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: member.isArchived ? 0.55 : 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        className={`group relative flex items-center justify-between gap-2 p-3 sm:p-4 rounded-3xl border border-app-border bg-app-surface/40 hover:bg-app-surface/80 transition-all ${member.isArchived ? "ring-1 ring-amber-500/20" : ""}`}
                      >
                        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                          <div className="relative">
                            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 p-0.5 shadow-md">
                              <div className="h-full w-full rounded-[0.9rem] bg-app-surface p-0.5 overflow-hidden">
                                <img
                                  src={getAvatarUrl(member.avatar)}
                                  className="h-full w-full object-cover rounded-[0.75rem]"
                                  alt={member.name}
                                />
                              </div>
                            </div>
                            <div
                              className={`absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-app-card ${
                                member.status === "active"
                                  ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"
                                  : member.status === "busy"
                                    ? "bg-amber-500"
                                    : "bg-app-dim"
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-app-text text-sm truncate max-w-[140px]">
                                {member.name}
                              </h4>
                              {member.role === UserRole.CEO && (
                                <span className="bg-teal-500/10 text-teal-600 border border-teal-500/20 text-[8px] font-black uppercase px-2.5 py-0.5 rounded-lg shrink-0">
                                  {"CEO"}
                                </span>
                              )}
                              {member.role === UserRole.ACCOUNT_MANAGER && (
                                <span className="bg-indigo-500/10 text-indigo-600 border border-indigo-500/20 text-[8px] font-black uppercase px-2.5 py-0.5 rounded-lg shrink-0">
                                  {t("مدير حسابات")}
                                </span>
                              )}
                              {member.role === UserRole.TEAM_LEADER && (
                                <span className="bg-amber-500/10 text-amber-600 border border-amber-500/20 text-[8px] font-black uppercase px-2.5 py-0.5 rounded-lg shrink-0">
                                  {t("مسئول الفريق")}
                                </span>
                              )}
                              {member.role === UserRole.TEAM_MEMBER && (
                                <span className="bg-blue-500/10 text-blue-600 border border-blue-500/20 text-[8px] font-black uppercase px-2.5 py-0.5 rounded-lg shrink-0">
                                  {t("عضو فريق")}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-app-muted mt-0.5 truncate font-mono">
                              {member.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                          <button
                            onClick={() => openProfile(member)}
                            className="h-9 w-9 flex items-center justify-center rounded-xl bg-app-surface border border-app-border text-app-muted hover:text-app-text hover:border-app-muted transition-all"
                            title={t("الملف الشخصي")}
                          >
                            <ArrowUpRight className="h-4 w-4" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {filteredMembers.length === 0 && (
                  <div className="py-12 text-center">
                    <Users className="h-10 w-10 text-app-dim mx-auto mb-3 opacity-25" />
                    <p className="text-app-muted text-xs font-bold">
                      {t("لا يوجد أعضاء يطابقون فلتر البحث الحالي")}.
                    </p>
                  </div>
                )}
              </div>
              </>
              ) : isTeamChatOpen ? (
                <div className="relative flex h-[calc(100dvh-12rem)] min-h-[480px] max-h-[580px] flex-col overflow-hidden rounded-3xl border border-app-border/40 bg-app-surface/20">
                  <div className="p-4 bg-app-surface/80 border-b border-app-border/40 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-xs font-black text-app-text">{t("المحادثة الجماعية للفريق")}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsTeamChatOpen(false)}
                      className="h-8 rounded-xl border border-app-border bg-app-card px-3 text-[10px] font-black text-app-text hover:bg-app-card2 transition-all"
                    >
                      {t("العودة")}
                    </button>
                  </div>

                  <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                    {chatMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
                        <MessageCircle className="h-10 w-10 mb-3 text-app-dim" />
                        <p className="text-xs text-app-muted font-bold">{t("المحادثة فارغة حالياً. ابدأ المحادثة الآن")}!</p>
                      </div>
                    ) : (
                      chatMessages.map((msg) => {
                        const isSelf = msg.senderId === currentUser?.id;
                        return (
                          <div key={msg.id} className={`flex gap-3 max-w-[85%] ${isSelf ? "mr-auto flex-row-reverse text-left" : "ml-auto text-start"}`}>
                            <img src={getAvatarUrl(msg.senderAvatar)} alt={msg.senderName} className="h-8 w-8 rounded-xl object-cover border border-app-border shrink-0" />
                            <div>
                              <div className={`flex items-center gap-1.5 mb-1 ${isSelf ? "justify-start" : "justify-end"}`}>
                                <span className="text-[10px] font-black text-app-text">{msg.senderName}</span>
                                <span className="text-[9px] text-app-muted font-mono">{msg.timestamp}</span>
                              </div>
                              <div className={`p-3 rounded-2xl text-xs font-bold leading-relaxed break-words ${
                                isSelf
                                  ? "bg-blue-600 text-white rounded-tl-none"
                                  : "bg-app-surface border border-app-border text-app-text rounded-tr-none"
                              }`}>
                                {renderTextWithLinks(msg.content)}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="p-3 bg-app-surface/60 border-t border-app-border/40 flex gap-2">
                    <input
                      type="text"
                      placeholder={t("اكتب رسالة...")}
                      value={newChatMessage}
                      onChange={(e) => setNewChatMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSendChatMessage();
                      }}
                      className="flex-1 h-10 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/50 transition-all"
                    />
                    <button
                      onClick={handleSendChatMessage}
                      className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all cursor-pointer"
                    >
                      {t("إرسال")}
                    </button>
                  </div>
                </div>
              ) : (
                (() => {
                  const userGroupChats = groupChats.filter(group => group.memberIds.includes(Number(currentUser?.id)));
                  return (
                    <div className="relative flex h-[calc(100dvh-12rem)] min-h-[480px] max-h-[580px] flex-col overflow-hidden rounded-3xl border border-app-border/40 bg-app-surface/20">
                      <div className="p-4 bg-app-surface/80 border-b border-app-border/40 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <MessageCircle className="h-4 w-4 text-app-muted" />
                          <span className="text-xs font-black text-app-text">{t("جروبات الدردشة")}</span>
                        </div>
                        {canCreateGroupChats && (
                          <button
                            onClick={() => {
                              setNewGroupSelectedMembers([]);
                              setNewGroupSelectedAdmins([]);
                              setIsCreateGroupModalOpen(true);
                            }}
                            className="flex h-9 items-center gap-1.5 rounded-xl bg-app-btn-bg px-3 text-[10px] font-black text-app-btn-text hover:bg-app-btn-hover transition-all font-sans"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {t("إنشاء جروب")}
                          </button>
                        )}
                      </div>

                      <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                        <button
                          type="button"
                          onClick={() => setIsTeamChatOpen(true)}
                          className="w-full rounded-2xl border border-app-border bg-app-card p-4 text-start hover:bg-app-card2 transition-all group"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h4 className="text-sm font-black text-app-text truncate">{t("المحادثة الجماعية للفريق")}</h4>
                              <p className="mt-1 text-[10px] text-app-muted font-bold truncate">
                                {chatMessages.length > 0
                                  ? `${chatMessages[chatMessages.length - 1].senderName}: ${chatMessages[chatMessages.length - 1].content}`
                                  : t("المحادثة فارغة حالياً. ابدأ المحادثة الآن")}
                              </p>
                            </div>
                            <span className="text-[9px] font-black text-app-dim shrink-0">{chatMessages.length} {t("رسالة")}</span>
                          </div>
                        </button>

                        {userGroupChats.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-app-border p-8 text-center opacity-50">
                            <MessageCircle className="h-9 w-9 mx-auto mb-3 text-app-dim" />
                            <p className="text-xs text-app-muted font-bold">{t("لا يوجد جروبات دردشة حالية مسجل بها.")}</p>
                          </div>
                        ) : (
                          userGroupChats.map((group) => {
                            const isAdmin = group.adminIds.includes(Number(currentUser?.id));
                            const lastMessage = group.messages?.[group.messages.length - 1];
                            return (
                              <button
                                key={group.id}
                                onClick={() => {
                                  setActiveGroupId(group.id);
                                  setViewMode("group-chat");
                                }}
                                className="w-full rounded-2xl border border-app-border bg-app-card p-4 text-start hover:bg-app-card2 transition-all group"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <h4 className="text-sm font-black text-app-text truncate">{group.name}</h4>
                                    <p className="mt-1 text-[10px] text-app-muted font-bold truncate">
                                      {lastMessage ? `${lastMessage.senderName}: ${lastMessage.content}` : t("لا يوجد رسائل في الجروب بعد.")}
                                    </p>
                                  </div>
                                  <div className="flex flex-col items-end gap-1 shrink-0">
                                    <span className="text-[9px] font-black text-app-dim">{group.memberIds.length} {t("عضو")}</span>
                                    {isAdmin && (
                                      <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[8px] font-black text-emerald-500">
                                        {t("مشرف")}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            {(activeTeamId === "account-manager" || activeTeamId === "gm") && (
              <TeamWorkRequests
                currentUser={currentUser}
                overrideClientId={selectedClientId}
                overrideCompanyId={activeCompanyTab}
                hideSelectors={true}
                mode="form"
              />
            )}
          </div>

          {/* Right Panel: Tasks & Allocation (Takes 7 columns) */}
          <div className={`${activeTeamId === "media-buyers" ? "xl:contents" : "lg:col-span-7"} min-w-0 space-y-8`}>
            {(activeTeamId === "account-manager" || activeTeamId === "gm") ? (
                <div className="rounded-[3rem] border border-app-border bg-app-card p-6 md:p-8 xl:p-10 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-amber-500 via-blue-600 to-indigo-600" />
                
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between mb-8 border-b border-app-border/40 pb-6">
                  <div>
                    <h2 className="text-2xl font-black text-app-text flex items-center gap-2">
                      <span className="p-2 bg-indigo-500/10 rounded-xl text-indigo-500">👔</span>
                      {activeTeamId === "gm" ? "CEO Review Dashboard" : `${t("لوحة تحكم الأكونت مانجر")} (AM Dashboard)`}
                    </h2>
                    <p className="text-xs text-app-muted mt-1 font-bold">
                      {activeTeamId === "gm"
                        ? (language === "en" ? "Monitor team work, approve completed tasks, or create a separate new job request." : "متابعة عمل الفرق واعتماد المهام المكتملة أو إنشاء طلب عمل جديد مستقل.")
                        : `${t("متابعة طلبات ومهام العملاء، وتعديل التقارير الأسبوعية")}.`}
                    </p>
                  </div>

                  <div className="flex p-1 bg-app-surface rounded-xl border border-app-border/50 shrink-0 self-start sm:self-auto font-sans">
                    <button
                      onClick={() => setSubTab("tasks")}
                      className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                        subTab === "tasks"
                          ? "bg-app-bg text-app-btn-bg shadow-sm"
                          : "text-app-muted hover:text-app-text"
                      }`}
                    >
                      {t("المهام والطلبات")}
                    </button>
                    <button
                      onClick={() => setSubTab("reports")}
                      className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                        subTab === "reports"
                          ? "bg-app-bg text-app-btn-bg shadow-sm"
                          : "text-app-muted hover:text-app-text"
                      }`}
                    >
                      {t("التقارير الأسبوعية")}
                    </button>
                  </div>
                </div>

                <div className="mb-6 flex flex-col gap-4 p-5 rounded-3xl border border-app-border bg-app-surface/30">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-xs font-black text-app-text flex items-center gap-1.5">
                      🏢 {t("الشركة")} (Company):
                    </span>
                    <div className="flex p-1 bg-app-card rounded-xl border border-app-border/50 shrink-0 self-start sm:self-auto font-sans">
                      {COMPANIES.map((c) => {
                        const isActive = activeCompanyTab === c.id;
                        return (
                          <button
                            key={c.id}
                            onClick={() => {
                              setActiveCompanyTab(c.id);
                              setSelectedClientId("all");
                            }}
                            className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                              isActive
                                ? "bg-app-bg text-app-btn-bg shadow-sm"
                                : "text-app-muted hover:text-app-text"
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-app-border/40 pt-4">
                    <span className="text-[10px] font-black uppercase text-app-dim tracking-wider block mb-2.5">
                      👥 {t("العميل")} (Client):
                    </span>
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none font-sans">
                      <button
                        onClick={() => setSelectedClientId("all")}
                        className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                          selectedClientId === "all"
                            ? "bg-app-bg text-app-btn-bg border-app-bg shadow-sm"
                            : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                        }`}
                      >
                        {t("كل العملاء")}
                      </button>
                      {activeCompanyClients.map((client) => {
                        const isSelected = selectedClientId === client.id;
                        return (
                          <button
                            key={client.id}
                            onClick={() => setSelectedClientId(client.id)}
                            className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                              isSelected
                                ? "bg-app-bg text-app-btn-bg border-app-bg shadow-sm"
                                : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                            }`}
                          >
                            {client.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {subTab === "tasks" ? (
                  <TeamWorkRequests
                    currentUser={currentUser}
                    overrideClientId={selectedClientId}
                    overrideCompanyId={activeCompanyTab}
                    hideSelectors={true}
                    mode="list"
                  />
                ) : (
                  <div className={`${language === 'en' ? 'text-left' : 'text-start'} font-sans`} dir={language === 'en' ? 'ltr' : 'rtl'}>
                    {selectedClientId === "all" ? (
                      <div className="py-16 border border-dashed border-app-border rounded-[2rem] text-center text-app-muted text-sm font-bold bg-app-surface/10">
                        {t("الرجاء اختيار عميل محدد لعرض وتعديل التقارير الأسبوعية")}.
                      </div>
                    ) : (
                      <ClientReports
                        currentUser={currentUser}
                        overrideClientId={selectedClientId}
                      />
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className={`rounded-[3rem] border border-app-border bg-app-card p-6 md:p-8 xl:p-10 shadow-2xl relative overflow-hidden ${activeTeamId === "media-buyers" ? "xl:col-span-8" : ""}`}>
                <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-blue-600 to-cyan-500" />
                
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between mb-8 border-b border-app-border/40 pb-6">
                  <div>
                    <h2 className="text-2xl font-black text-app-text">
                      {subTab === "briefs" ? t("البريفات الموجهة للقسم") : t("مهام العمل والمشروعات")}
                    </h2>
                    <p className="text-xs text-app-muted mt-1 font-bold">
                      {subTab === "briefs" 
                        ? (language === 'en' ? `Review briefs sent and directed to team ${activeTeam.name}` : `استعراض البريفات المرسلة والموجهة لفريق ${activeTeam.name}`)
                        : (language === 'en' ? `Track and distribute tasks for team ${activeTeam.name}` : `${t("متابعة وتوزيع المهام الخاصة بفريق")} ${activeTeam.name}`)
                      }
                    </p>
                  </div>


                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center font-sans">
                    <div className="flex p-1 bg-app-surface rounded-xl border border-app-border/50">
                      <button
                        onClick={() => setSubTab("tasks")}
                        className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                          subTab === "tasks"
                            ? "bg-app-bg text-app-btn-bg shadow-sm"
                            : "text-app-muted hover:text-app-text"
                        }`}
                      >
                        {t("المهام")}
                      </button>
                      <button
                          onClick={() => setSubTab("briefs")}
                        className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                            subTab === "briefs"
                            ? "bg-app-bg text-app-btn-bg shadow-sm"
                            : "text-app-muted hover:text-app-text"
                        }`}
                      >
                        {t("البريفات المرسلة")}
                      </button>
                    </div>
                    <div className="flex p-1 bg-app-surface rounded-xl border border-app-border/50">
                      {COMPANIES.map((c) => {
                        const isActive = activeCompanyTab === c.id;
                        return (
                          <button
                            key={c.id}
                            onClick={() => {
                              setActiveCompanyTab(c.id);
                              setSelectedClientId("all");
                            }}
                            className={`rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                              isActive
                                ? "bg-app-bg text-app-btn-bg shadow-sm"
                                : "text-app-muted hover:text-app-text"
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Client filter sub-tabs */}
                <div className="space-y-3 mb-6">
                  <span className="text-[10px] font-black uppercase text-app-dim tracking-wider block">{t("فلتر بحسب العميل")}:</span>
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none font-sans">
                    <button
                      onClick={() => setSelectedClientId("all")}
                      className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                        selectedClientId === "all"
                          ? "bg-app-bg text-app-btn-bg border-app-bg shadow-sm"
                          : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                      }`}
                    >
                      {t("كل العملاء")}
                    </button>
                    {activeCompanyClients.map((client) => {
                      const isSelected = selectedClientId === client.id;
                      return (
                        <button
                          key={client.id}
                          onClick={() => setSelectedClientId(client.id)}
                          className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                            isSelected
                              ? "bg-app-bg text-app-btn-bg border-app-bg shadow-sm"
                              : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                          }`}
                        >
                          {client.name}
                        </button>
                      );
                    })}
                  </div>
                </div>


                {subTab === "briefs" ? (
                  <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
                    {briefSubmissions.filter(sub => {
                      if (sub.companyId !== activeCompanyTab) return false;
                      if (selectedClientId !== "all" && sub.clientId !== selectedClientId) return false;
                      return true;
                    }).map((sub) => (
                      <div
                        key={sub.id}
                        className="p-5 rounded-3xl border border-app-border bg-app-surface/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-app-surface/60 transition-all group text-start"
                      >
                        <div className="space-y-1">
                          <span className="inline-block text-[9px] font-black uppercase bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-0.5 rounded-lg">
                            {sub.clientName}
                          </span>
                          <h4 className="font-extrabold text-sm text-app-text">
                            {sub.briefTitle}
                          </h4>
                          <p className="text-[10px] text-app-muted font-bold font-sans">
                            {t("تاريخ التقديم")}: {new Date(sub.submittedAt).toLocaleDateString("ar-EG", { month: "short", day: "numeric", year: "numeric" })}
                          </p>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() => setSelectedBriefSub(sub)}
                            className="h-10 px-4 rounded-xl bg-app-surface border border-app-border hover:bg-app-bg text-[11px] font-black text-app-text flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
                          >
                            <Search className="h-4 w-4" />
                            {t("عرض الإجابات")}
                          </button>
                          <button
                            onClick={() => handleDownloadBriefPDF(sub)}
                            className="h-10 px-4 rounded-xl bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          >
                            <FileText className="h-4 w-4" />
                            PDF
                          </button>
                          <button
                            onClick={() => handleDownloadBriefWord(sub)}
                            className="h-10 px-4 rounded-xl bg-blue-600/10 border border-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          >
                            <FileText className="h-4 w-4" />
                            Word
                          </button>
                        </div>
                      </div>
                    ))}
                    {briefSubmissions.filter(sub => {
                      if (sub.companyId !== activeCompanyTab) return false;
                      if (selectedClientId !== "all" && sub.clientId !== selectedClientId) return false;
                      return true;
                    }).length === 0 && (
                      <div className="py-16 text-center border border-dashed border-app-border rounded-3xl opacity-60 bg-app-surface/5">
                        <FileText className="h-10 w-10 mx-auto mb-3 text-app-dim" />
                        <p className="text-sm font-black text-app-muted uppercase tracking-widest font-sans">
                          {t("لا توجد بريفات موجهة لهذا القسم حالياً")}.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
                  <AnimatePresence mode="popLayout">
                    {filteredTasks.map((task) => {
                      const client = CLIENTS.find((cl) => cl.id === task.clientId);
                      const assignedMembers = allMembers.filter((m) =>
                        (task.assigneeIds || []).includes(m.id)
                      );

                      // Checklist Progress metrics for Studio, Videos, Content and Media Buyers Teams
                      const hasChecklist = (activeTeamId === "studio" || activeTeamId === "videos" || activeTeamId === "content" || activeTeamId === "media-buyers") && task.checklist;
                      const stats = hasChecklist ? getChecklistStats(task.checklist) : { total: 0, completed: 0, percentage: 0 };
                      
                      return (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="rounded-3xl border border-app-border bg-app-surface/30 p-6 flex flex-col gap-5 hover:bg-app-surface/60 transition-all group"
                        >
                          {/* Upper row: Title, client, and Priority */}
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                              <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-blue-500" />
                                <h4 className="font-bold text-app-text text-md transition-colors group-hover:text-blue-500">
                                  {getTaskDisplayTitle(task, language)}
                                </h4>
                              </div>
                              <div className="flex items-center gap-2.5 mt-2 flex-wrap">
                                {client && (
                                  <span className="bg-app-surface border border-app-border text-[9px] font-black uppercase px-2.5 py-0.5 rounded-lg text-app-dim flex items-center gap-1 font-sans">
                                    <Bookmark className="h-3.5 w-3.5 text-app-dim" />
                                    {client.name}
                                  </span>
                                )}
                                <span
                                  className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg border ${
                                    task.priority === "High" || task.priority === "P1"
                                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                      : task.priority === "Low" || task.priority === "P3"
                                        ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                                        : "bg-blue-500/10 text-blue-500 border-blue-500/20"
                                  }`}
                                >
                                  {task.priority === "High" || task.priority === "P1"
                                    ? "P1"
                                    : task.priority === "Low" || task.priority === "P3"
                                      ? "P3"
                                      : "P2"}
                                </span>
                                <span
                                  className={`text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg border ${
                                    task.status === "completed"
                                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                      : task.status === "in-progress"
                                        ? "bg-cyan-500/10 text-cyan-500 border-cyan-500/20 animate-pulse"
                                        : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                  }`}
                                >
                                  {task.status === "completed" 
                                    ? t("مكتملة") 
                                    : task.status === "in-progress" 
                                      ? t("قيد التنفيذ") 
                                      : t("قيد الانتظار")
                                  }
                                </span>
                                {task.postponedHours ? (
                                  <span className="bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                                    ⏰ {language === 'en' ? 'Postponed' : t('مؤجل')} (+{task.postponedHours}{language === 'en' ? 'h' : 'س'}) {task.postponedBy ? `${language === 'en' ? 'by' : 'بواسطة'} ${task.postponedBy}` : ''}
                                  </span>
                                ) : null}
                              </div>
                            </div>
   
                            {/* Delete Project Task Button */}
                            {isLeaderForActiveTeam && (
                              <button
                                onClick={() => handleDeleteTask(task.id)}
                                className="text-rose-500 bg-rose-500/5 hover:bg-rose-500 hover:text-white p-2 rounded-xl border border-rose-500/25 transition-all opacity-0 group-hover:opacity-100"
                                title={t("حذف هذا المشروع")}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>

                          {/* Mid Row: Work Progress Note (t("شغالين في إيه وخلصوا إيه")) */}
                          <div className="bg-app-surface/50 border border-app-border/40 rounded-2xl p-4 text-xs font-bold text-app-text">
                            <span className="text-[10px] font-black uppercase text-app-dim block mb-1">{t("ما تم إنجازه وحالة العمل")}:</span>
                            <p className="leading-relaxed">
                              {task.progressNote ? getTaskDisplayNote(task, language) : t("لا يوجد ملاحظات عمل مضافة لهذه المهمة حالياً.")}
                            </p>
                          </div>

                          {/* AM Needs Edit Banner */}
                          {task.needsEdit && (
                            <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-2xl text-xs font-bold text-rose-400 space-y-1 text-start">
                              <span className="font-black text-[10px] uppercase text-rose-500 block">⚠️ {t("طلب تعديل من مدير الحسابات")} (AM):</span>
                              <p className="leading-relaxed font-sans">{task.editDetails || t("يرجى مراجعة المهمة وتعديلها وفقاً للتوجيهات.")}</p>
                            </div>
                          )}
                          
                          {/* Lower row: Assignees & Assignment actions */}
                          <div className="flex flex-col gap-4 border-t border-app-border/20 pt-4 text-start">
                            <span className="text-[10px] font-black uppercase text-app-dim block mb-1">{t("تتبع إنجاز المكلفين بالعمل")}:</span>
                            {assignedMembers.length > 0 ? (
                              <div className="space-y-2">
                                {assignedMembers.map((m) => {
                                  const progress = (task.assigneeProgress || []).find((p: any) => p.memberId === m.id) || { quantity: Math.ceil((task.quantity ?? 0) / Math.max(assignedMembers.length, 1)), completedCount: 0, isFinished: false };
                                  const isCurrentUser = currentUser?.id === m.id;
                                   const canEditProgress = !isReviewOnlyRole && isLeaderForActiveTeam;
                                  return (
                                    <div key={m.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-app-surface border border-app-border/50 text-xs font-bold text-app-text">
                                      <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-lg bg-app-surface p-0.5 border border-app-border overflow-hidden shrink-0">
                                          <img src={getAvatarUrl(m.avatar)} className="h-full w-full object-cover rounded-md" alt="" />
                                        </div>
                                        <div className="text-start">
                                          <span className="block font-black text-xs">{m.name}</span>
                                          <span className="text-[9px] text-app-muted">{m.email} | Qty: {progress.quantity ?? 0}</span>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-3 self-end sm:self-auto">
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-[10px] text-app-muted font-bold">{t("العدد المنجز:")}</span>
                                          {canEditProgress ? (
                                            <input
                                              type="number"
                                              min={0}
                                              value={progress.completedCount}
                                              onChange={(e) => handleUpdateAssigneeProgressCount(task.id, m.id, Math.max(0, parseInt(e.target.value) || 0))}
                                              className="w-12 h-7 bg-app-card border border-app-border rounded-lg text-center text-xs text-app-text font-bold"
                                            />
                                          ) : (
                                            <span className="font-bold text-app-text">{progress.completedCount}</span>
                                          )}
                                        </div>
                                        {canEditProgress ? (
                                          <button
                                            type="button"
                                            onClick={() => handleToggleAssigneeFinished(task.id, m.id)}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider transition-all cursor-pointer ${
                                              progress.isFinished 
                                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white' 
                                                : 'bg-app-card border border-app-border text-app-text hover:bg-app-bg'
                                            }`}
                                          >
                                            {progress.isFinished ? t("مكتمل ✓") : t("تحديد كمكتمل")}
                                          </button>
                                        ) : (
                                          <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black ${
                                            progress.isFinished 
                                              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                                              : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                                          }`}>
                                            {progress.isFinished ? t("مكتمل ✓") : t("قيد العمل")}
                                          </span>
                                        )}
                                        {progress.isFinished && progress.finishedAt && (
                                          <span className="text-[9px] text-app-dim font-mono">(تاريخ الانتهاء: {progress.finishedAt})</span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1.5 rounded-xl border border-amber-500/10 italic block text-center w-full">
                                {t("لم يتم توزيعها لأي شخص بعد")}
                              </span>
                            )}
                          </div>
                          
                          {/* AM Approved Banner */}
                          {task.amApproved && (
                            <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-2xl text-xs font-bold text-emerald-400 flex items-center gap-2 text-start">
                              <span className="text-sm">🟢</span>
                              <div>
                                <span className="font-black block text-[10px] uppercase text-emerald-500">{t("تم القبول والاعتماد النهائي")}</span>
                                <p className="text-[10px] text-app-muted mt-0.5 font-sans">{t("تمت مراجعة هذه المهمة واعتمادها بواسطة الأكونت مانجر")}.</p>
                              </div>
                            </div>
                          )}
   
                          {/* Checklist Progress Bar */}
                          {hasChecklist && (
                            <div className="bg-app-surface/30 border border-app-border/30 rounded-2xl p-4 space-y-2">
                              <div className="flex justify-between items-center text-xs font-bold">
                                <span className="text-app-text flex items-center gap-1">
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                  {activeTeamId === "studio" 
                                    ? t("خطوات تتبع الاستوديو:") 
                                    : activeTeamId === "videos" 
                                      ? t("خطوات تتبع الفيديو والمونتاج:") 
                                      : activeTeamId === "content"
                                        ? t("خطوات تتبع كتابة وتخطيط المحتوى:")
                                        : t("خطوات تتبع الميديا بايرز والحملات:")}
                                </span>
                                <span className="text-app-muted">
                                  {stats.completed} {t("من")} {stats.total} خطوة مكتملة ({stats.percentage}%)
                                </span>
                              </div>
                              <div className="h-2 w-full bg-app-surface rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                                  style={{ width: `${stats.percentage}%` }}
                                />
                              </div>
                            </div>
                          )}
   
                          {/* Lower row: Assignees & Assignment actions */}
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-t border-app-border/20 pt-4">
                            <div className="flex items-center gap-3">
                              <span className="text-[10px] font-black uppercase text-app-dim">{t("المكلفين")}:</span>
                              {assignedMembers.length > 0 ? (
                                <div className="flex flex-wrap items-center gap-2.5">
                                  {assignedMembers.map((m) => (
                                    <div key={m.id} className="flex items-center gap-1.5 bg-app-surface border border-app-border rounded-full py-0.5 pl-2.5 pr-1 text-[11px] font-bold text-app-text">
                                      <img
                                        src={getAvatarUrl(m.avatar)}
                                        className="h-6 w-6 rounded-full object-cover"
                                        alt={m.name}
                                      />
                                      <span>{m.name}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[10px] font-bold text-amber-500 bg-amber-500/5 px-2.5 py-1 rounded-lg border border-amber-500/10 italic">
                                  {t("لم يتم توزيعها لأي شخص بعد")}
                                </span>
                              )}
                            </div>
   
                            <div className="flex w-full sm:w-auto items-center gap-2 self-end sm:self-auto flex-wrap">
                              {(canEditTaskDates || canAssignActiveTeamWorkers) && (
                                <>
                                  {canAssignActiveTeamWorkers && (
                                  <label className="flex h-10 w-full sm:w-auto min-w-0 items-center gap-1.5 rounded-2xl border border-app-border bg-app-surface px-3 text-[9px] font-black text-app-dim">
                                    Qty
                                    <input
                                      type="number"
                                      min="0"
                                      value={task.quantity ?? 0}
                                      onChange={(event) => handleUpdateTaskMetadata(task.id, { quantity: Math.max(0, Number(event.target.value) || 0) })}
                                      className="w-12 bg-transparent text-center text-xs font-bold text-app-text outline-none"
                                    />
                                  </label>
                                  )}
                                  {canEditTaskDates && (
                                  <label className="flex h-10 items-center gap-1.5 rounded-2xl border border-app-border bg-app-surface px-3 text-[9px] font-black text-app-dim">
                                    {language === 'en' ? 'Deadline' : 'الديدلاين'}
                                    <input
                                      type="datetime-local"
                                      value={task.deadline ? task.deadline.substring(0, 16) : ''}
                                      onChange={(event) => handleUpdateTaskMetadata(task.id, { deadline: event.target.value })}
                                      className="w-full min-w-0 max-w-full bg-transparent text-[9px] font-bold text-app-text outline-none"
                                    />
                                  </label>
                                  )}
                                </>
                              )}

                              {hasChecklist && (
                                <button
                                  onClick={() => openChecklistModal(task.id)}
                                  className="h-10 px-5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs transition-all shadow-md font-sans flex items-center gap-1.5 cursor-pointer"
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                  {activeTeamId === "studio" 
                                    ? t("خطوات تدقيق الاستوديو") 
                                    : activeTeamId === "videos" 
                                      ? t("خطوات تدقيق الفيديو") 
                                      : activeTeamId === "content"
                                        ? t("خطوات تدقيق المحتوى")
                                        : t("خطوات تدقيق الميديا بايرز")}
                                </button>
                              )}
  
                              {canAssignActiveTeamWorkers && (
                                <button
                                  onClick={() => openAssignModal(task.id)}
                                  className="h-10 px-5 rounded-2xl bg-app-surface border border-app-border hover:bg-app-bg text-app-text font-black text-xs transition-all shadow-sm font-sans cursor-pointer"
                                >
                                  {t("إدارة وتوزيع المهمة")}
                                </button>
                              )}

                              {canEditTaskDates && (
                                <button
                                  onClick={() => openPostponeModal(task.id)}
                                  className="h-10 px-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-amber-500 font-black text-xs transition-all shadow-sm font-sans flex items-center gap-1 cursor-pointer"
                                >
                                  ⏰ {t("تأجيل الموعد")}
                                </button>
                              )}

                              {/* AM/CEO/Admin Verification Buttons */}
                              {canReviewTasks && (task.status === "completed" || (hasChecklist && stats.percentage === 100)) && (
                                <>
                                  {!task.amApproved && (
                                    <button
                                      onClick={() => handleAcceptTask(task.id)}
                                      className="h-10 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-all shadow-md font-sans flex items-center gap-1 cursor-pointer"
                                    >
                                      🟢 {language === "en" ? "Approve" : "Approve - اعتماد"}
                                    </button>
                                  )}
                                  {!task.amApproved && (
                                    <button
                                      onClick={() => handleRequestEdit(task.id)}
                                      className="h-10 px-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-amber-500 font-black text-xs transition-all font-sans flex items-center gap-1 cursor-pointer"
                                    >
                                      ⚠️ {language === "en" ? "Edit" : "Edit - تاسك جديدة"}
                                    </button>
                                  )}
                                </>
                              )}

                              {isLeaderForActiveTeam && !isReviewOnlyRole && task.status !== 'completed' && task.status !== 'Completed' && (
                                <button
                                  onClick={() => handleFinishWholeTask(task.id)}
                                  className="h-10 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-all shadow-md font-sans flex items-center gap-1.5 cursor-pointer"
                                >
                                  <CheckCheck className="h-4 w-4" />
                                  {language === 'en' ? 'Finish whole task' : 'إنهاء التاسك بالكامل'}
                                </button>
                              )}
                              {canReviewTasks && task.amApproved && (
                                <button onClick={() => handleUndoApproveTask(task.id)} className="h-10 px-5 rounded-2xl border border-rose-500/20 bg-rose-500/10 text-rose-500 font-black text-xs hover:bg-rose-500/20">{language === "en" ? "Undo Approve" : "إلغاء الاعتماد"}</button>
                              )}

                              {/* Team Member Finish Edit Button */}
                              {task.needsEdit && !isReviewOnlyRole && (isLeaderForActiveTeam || assignedMembers.some((m) => m.id === currentUser?.id)) && (
                                <button
                                  onClick={() => handleFinishEdit(task.id)}
                                  className="h-10 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition-all shadow-md font-sans flex items-center gap-1 cursor-pointer"
                                >
                                  ✅ {t("إنهاء التعديل وتقديمه للمراجعة")}
                                </button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
  
                  {filteredTasks.length === 0 && (
                    <div className="py-16 text-center border border-dashed border-app-border rounded-3xl opacity-60">
                      <Clock className="h-10 w-10 mx-auto mb-3 text-app-dim" />
                      <p className="text-sm font-black text-app-muted uppercase tracking-widest font-sans">
                        {t("لا يوجد مهام حالية لشركة")} {activeCompany?.name} للعميل المختار.
                      </p>
                    </div>
                  )}
                </div>
                )}
              </div>
            )}

            {/* Shooting Days Section */}
            {activeTeamId === "videos" && (
              <div className="rounded-[2rem] border border-app-border bg-app-card p-4 sm:p-5 md:p-7 shadow-2xl relative overflow-hidden text-start">
                <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-rose-500 to-amber-500" />
                
                <div className="grid gap-4 border-b border-app-border/40 pb-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                  <div className="min-w-0">
                    <h2 className="flex items-start gap-3 text-xl font-black leading-tight text-app-text md:text-2xl">
                      <span className="shrink-0 rounded-xl bg-rose-500/10 p-2 text-rose-500">🎬</span>
                      <span className="min-w-0">{t("أيام وجلسات التصوير المشتركة")} (Shoot Days Calendar)</span>
                    </h2>
                    <p className="mt-2 max-w-3xl text-xs font-bold leading-relaxed text-app-muted">
                      {t("عرض وجدولة مواعيد وأماكن جلسات التصوير لجميع العملاء في تقويم موحد")}.
                    </p>
                  </div>

                  {/* Action Button to schedule shoot */}
                  {canManageShootDays && (
                    <button
                      onClick={() => {
                        setNewShootClientId(activeCompanyClients[0]?.id || "");
                        setNewShootDates([selectedCalendarDate]);
                        setIsShootingDayModalOpen(true);
                      }}
                      className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-rose-500 to-amber-500 px-4 text-xs font-black text-white shadow-lg transition-all hover:from-rose-600 hover:to-amber-600 font-sans cursor-pointer lg:self-start"
                    >
                      <Plus className="h-4.5 w-4.5" />
                      {t("جدولة يوم تصوير جديد")}
                    </button>
                  )}
                </div>

                {/* Filters Row */}
                <div className="mb-5 mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-app-border/40 bg-app-surface/20 p-4">
                  <div className="space-y-1.5 text-start">
                    <label className="text-[10px] font-black uppercase text-app-dim block">{t("تصفية بالشركة")}</label>
                    <select
                      value={shootFilterCompanyId}
                      onChange={(e) => {
                        setShootFilterCompanyId(e.target.value);
                        setShootFilterClientId("all");
                      }}
                      className="h-10 min-w-[150px] rounded-xl border border-app-border bg-app-surface px-3 text-xs font-bold text-app-text outline-none focus:border-rose-500/50 text-start"
                    >
                      <option value="all">{t("الكل (جميع الشركات")})</option>
                      {COMPANIES.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5 text-start">
                    <label className="text-[10px] font-black uppercase text-app-dim block">{t("تصفية بالعميل")}</label>
                    <select
                      value={shootFilterClientId}
                      onChange={(e) => setShootFilterClientId(e.target.value)}
                      className="h-10 min-w-[170px] rounded-xl border border-app-border bg-app-surface px-3 text-xs font-bold text-app-text outline-none focus:border-rose-500/50 text-start"
                    >
                      <option value="all">{t("الكل (جميع العملاء")})</option>
                      {CLIENTS.filter(c => shootFilterCompanyId === "all" || c.companyId === shootFilterCompanyId).map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Full-width Calendar Grid Widget */}
                <div className="mb-5 rounded-2xl border border-app-border bg-app-surface/20 p-3 sm:p-4 md:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-black text-sm text-app-text">{t("تقويم التصوير الشامل")}</h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setCurrentCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                        className="rounded-lg border border-app-border bg-app-surface p-1.5 text-[10px] font-black text-app-text transition-all hover:bg-app-card2 cursor-pointer"
                      >
                        {t("السابق")}
                      </button>
                      <span className="text-xs font-black text-app-text min-w-[100px] text-center">
                        {currentCalendarMonth.toLocaleString(language === 'en' ? 'en-GB' : 'ar-EG', { month: "long", year: "numeric" })}
                      </span>
                      <button
                        onClick={() => setCurrentCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                        className="rounded-lg border border-app-border bg-app-surface p-1.5 text-[10px] font-black text-app-text transition-all hover:bg-app-card2 cursor-pointer"
                      >
                        {t("التالي")}
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto pb-1">
                  {/* Calendar Grid Header */}
                  <div className="grid min-w-[650px] grid-cols-7 gap-1.5 mb-3 text-center text-[11px] font-black text-app-dim">
                    {[t("الأحد"), "الأثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"].map((dayName, idx) => (
                      <div key={idx} className="py-1">{dayName}</div>
                    ))}
                  </div>

                  {/* Calendar Grid Cells */}
                  <div className="grid min-w-[650px] grid-cols-7 gap-1.5 sm:gap-2">
                    {getDaysInMonth(currentCalendarMonth).map((cell, idx) => {
                      const isSelected = cell.dateString === selectedCalendarDate;
                      const cellDate = new Date(cell.date);
                      const isToday = formatDateISO(new Date()) === cell.dateString;
                      
                      // Find shoots happening on this day matching the filters
                      const dayShoots = shootingDays.filter(sd => {
                        const matchesDate = sd.dates.includes(cell.dateString);
                        const matchesCompany = shootFilterCompanyId === "all" || sd.companyId === shootFilterCompanyId;
                        const matchesClient = shootFilterClientId === "all" || sd.clientId === shootFilterClientId;
                        return matchesDate && matchesCompany && matchesClient;
                      });

                      return (
                        <div
                          key={idx}
                          onClick={() => setSelectedCalendarDate(cell.dateString)}
                          className={`relative flex min-h-[84px] flex-col items-stretch justify-start rounded-xl border p-2 transition-all text-start cursor-pointer md:min-h-[100px] xl:min-h-[112px] ${
                            isSelected
                              ? "bg-rose-500/10 border-rose-500 text-rose-500 scale-[1.02] shadow-md z-10"
                              : cell.isCurrentMonth
                                ? isToday
                                  ? "bg-blue-600/10 border-blue-500 text-blue-500"
                                  : "bg-app-card hover:bg-app-card2 border-app-border text-app-text"
                                : "bg-app-card/30 border-app-border/40 text-app-muted/40"
                          }`}
                        >
                          <span className="text-xs font-black self-end mb-1">{cellDate.getDate()}</span>
                          
                          {/* List of session micro tags inside cell */}
                            <div className="flex max-h-[72px] w-full flex-col gap-1 overflow-y-auto text-start custom-scrollbar md:max-h-[82px]">
                            {dayShoots.map((sd) => {
                              const client = CLIENTS.find(c => c.id === sd.clientId);
                              const noteText = sd.notes || sd.locations?.[cell.dateString] || "";
                              return (
                                <div
                                  key={sd.id}
                                  className={`text-[8.5px] p-1 rounded font-bold border leading-tight ${
                                    sd.companyId === "adzonaa"
                                      ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                                      : sd.companyId === "brinkaa"
                                        ? "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                                        : "bg-gray-500/10 text-gray-400 border border-gray-500/20"
                                  }`}
                                >
                                  <div className="font-extrabold truncate">🎬 {client ? client.name : t("عميل")}</div>
                                  {noteText && <div className="text-[7.5px] text-app-muted truncate mt-0.5">{noteText}</div>}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                </div>

                {/* Shooting day details list (Full width below calendar) */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-border/40 pb-4">
                    <h3 className="font-black text-base text-app-text flex items-center gap-2">
                      <span>📅</span>
                      {t("جلسات يوم")}: <span className="text-rose-500 font-sans">{selectedCalendarDate}</span>
                    </h3>
                    <span className="text-xs text-app-muted font-bold">
                      {shootingDays.filter(sd => {
                        const matchesDate = sd.dates.includes(selectedCalendarDate);
                        const matchesCompany = shootFilterCompanyId === "all" || sd.companyId === shootFilterCompanyId;
                        const matchesClient = shootFilterClientId === "all" || sd.clientId === shootFilterClientId;
                        return matchesDate && matchesCompany && matchesClient;
                      }).length} {t("جلسة مجدولة")}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {(() => {
                      const filteredShoots = shootingDays.filter(sd => {
                        const matchesDate = sd.dates.includes(selectedCalendarDate);
                        const matchesCompany = shootFilterCompanyId === "all" || sd.companyId === shootFilterCompanyId;
                        const matchesClient = shootFilterClientId === "all" || sd.clientId === shootFilterClientId;
                        return matchesDate && matchesCompany && matchesClient;
                      });

                      if (filteredShoots.length === 0) {
                        return (
                          <div className="col-span-full rounded-2xl border border-dashed border-app-border bg-app-surface/5 py-10 text-center opacity-60">
                            <span className="text-3xl block mb-2">🎥</span>
                            <p className="text-xs font-black text-app-muted uppercase tracking-widest font-sans">
                              {t("لا توجد جلسات تصوير مجدولة مطابقة لهذا اليوم")}.
                            </p>
                          </div>
                        );
                      }

                      return filteredShoots.map((sd) => {
                        const client = CLIENTS.find(c => c.id === sd.clientId);
                        const company = COMPANIES.find(c => c.id === sd.companyId);
                        
                        return (
                          <div
                            key={sd.id}
                            className="relative flex flex-col justify-between gap-4 rounded-2xl border border-app-border bg-app-card p-4 text-start transition-all hover:bg-app-card2 group"
                          >
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                                  sd.companyId === "adzonaa"
                                    ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                    : sd.companyId === "brinkaa"
                                      ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                                      : "bg-gray-500/10 text-gray-400 border-gray-500/20"
                                }`}>
                                  {company?.name}
                                </span>
                                <h4 className="font-black text-sm text-app-text mt-2">{client ? client.name : "Pepsi"}</h4>
                              </div>
                              
                              {/* Action Buttons (Edit / Delete) */}
                              {canManageShootDays && (
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => openEditCrewModal(sd)}
                                    className="text-blue-500 bg-blue-500/5 hover:bg-blue-500 hover:text-white p-1.5 rounded-lg border border-blue-500/25 transition-all cursor-pointer"
                                    title={t("تعديل التفاصيل والأماكن")}
                                  >
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteShootingDay(sd.id)}
                                    className="text-rose-500 bg-rose-500/5 hover:bg-rose-500 hover:text-white p-1.5 rounded-lg border border-rose-500/25 transition-all cursor-pointer"
                                    title={t("حذف الجلسة")}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="space-y-2 text-xs text-app-muted font-bold font-sans">
                              {(sd.locations?.[selectedCalendarDate] || (sd as any).location) && (
                                <div className="flex items-center gap-1.5">
                                  <span>📍</span>
                                  <span className="text-app-text truncate" title={sd.locations?.[selectedCalendarDate] || (sd as any).location || ""}>
                                    {t("المكان")}: {sd.locations?.[selectedCalendarDate] || (sd as any).location || ""}
                                  </span>
                                </div>
                              )}
                              {sd.notes && (
                                <div className="text-[11px] text-app-dim leading-relaxed bg-app-surface/40 p-3 rounded-xl border border-app-border/40">
                                  {t("الملاحظات")}: {sd.notes}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}

            {/* Media Buyers Report & Budgets Section */}
            {activeTeamId === "media-buyers" && (() => {
              const reportCompany = COMPANIES.find(c => c.id === reportCompanyTab) || COMPANIES[0];
              const reportCompanyClients = CLIENTS.filter(c => c.companyId === reportCompanyTab);
              const budgetClientId = reportClientId === "all" ? reportCompanyClients[0]?.id : reportClientId;
              const budgetClientName = CLIENTS.find(c => c.id === budgetClientId)?.name || t("كل العملاء");
              const clientBudgetKey = budgetClientId ? `${reportCompanyTab}_${budgetClientId}` : "";
              const clientBudgetVal = clientBudgetKey ? clientBudgets[clientBudgetKey] : null;
              const budgetAmount = clientBudgetVal ? clientBudgetVal.amount : 0;
              const budgetCurrency = clientBudgetVal ? clientBudgetVal.currency : "USD";

              const activeClientReports = mediaBuyerReports.filter(r => 
                r.companyId === reportCompanyTab && 
                (reportClientId === "all" || r.clientId === reportClientId)
              );

              let spentUSD = 0;
              let spentEGP = 0;
              activeClientReports.forEach(r => {
                if (r.currency === "USD") {
                  spentUSD += r.costPerResult;
                } else {
                  spentEGP += r.costPerResult;
                }
              });

              const EGP_USD_RATE = 50;
              let totalSpentInBudgetCurrency = 0;
              if (budgetCurrency === "USD") {
                totalSpentInBudgetCurrency = spentUSD + (spentEGP / EGP_USD_RATE);
              } else {
                totalSpentInBudgetCurrency = spentEGP + (spentUSD * EGP_USD_RATE);
              }

              const budgetRemaining = budgetAmount - totalSpentInBudgetCurrency;
              const spentPercentage = budgetAmount > 0 ? (totalSpentInBudgetCurrency / budgetAmount) * 100 : 0;

              const isMediaBuyerOrAdmin = canEditMediaBuyerReports;
              const canManageBudget = currentUser?.role === UserRole.CEO ||
                currentUser?.teamId === "media-buyers";

              return (
                <div className="w-full min-w-0 rounded-[2rem] border border-app-border bg-app-card p-4 sm:p-5 md:p-7 shadow-2xl relative overflow-hidden mt-8 xl:mt-0 text-start space-y-6 md:space-y-8 xl:col-span-full">
                  <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-indigo-500 via-purple-500 to-pink-500" />
                  
                  {/* Header Area */}
                  <div className="grid gap-5 border-b border-app-border/40 pb-6 xl:grid-cols-[1fr_auto] xl:items-start">
                    <div className="min-w-0 text-center xl:text-start">
                      <h2 className="text-xl md:text-2xl font-black text-app-text flex items-start justify-center gap-3 leading-tight xl:justify-start">
                        <span className="shrink-0 p-2 bg-indigo-500/10 rounded-xl text-indigo-500">📈</span>
                        <span className="min-w-0">{t("لوحة تقارير وميزانيات الحملات الإعلانية")} (Media Buyers Report)</span>
                      </h2>
                      <p className="text-xs text-app-muted mt-1 font-bold max-w-3xl mx-auto xl:mx-0">
                        {t("تتبع أداء الحملات اليومي، نسب الصرف للميزانية وحالة الإعلانات لعملاء شركة")} {reportCompany?.name}.
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-2.5 flex-wrap xl:justify-end">
                      {canManageBudget && (
                        <button
                          onClick={() => {
                            const targetClientId = reportClientId === "all" ? reportCompanyClients[0]?.id : reportClientId;
                            if (targetClientId) {
                              const budgetKey = `${reportCompanyTab}_${targetClientId}`;
                              const existing = clientBudgets[budgetKey];
                              setBudgetInputAmount(existing ? String(existing.amount) : "");
                              setBudgetInputCurrency(existing ? existing.currency : "USD");
                            } else {
                              setBudgetInputAmount("");
                              setBudgetInputCurrency("USD");
                            }
                            setIsSetBudgetModalOpen(true);
                          }}
                          className="flex h-11 items-center gap-2 rounded-2xl bg-app-surface border border-app-border hover:bg-app-bg text-app-text px-4 text-xs font-black shadow-sm transition-all font-sans"
                        >
                          ⚙️ {t("ضبط ميزانية العميل")}
                        </button>
                      )}

                      {isMediaBuyerOrAdmin && (
                        <button
                          onClick={() => {
                            setNewReportAdName("");
                            setNewReportAdType("Page like");
                            setNewReportPlatforms([]);
                            setNewReportResults("");
                            setNewReportCostPerResult("");
                            setNewReportAmountSpent("");
                            setNewReportAmountSpentManual(false);
                            setNewReportNeedsCreative(false);
                            setNewReportNeedsCopywrite(false);
                            setIsAddReportModalOpen(true);
                          }}
                          className="flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-l from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 text-white px-5 text-xs font-black shadow-lg transition-all font-sans"
                        >
                          <Plus className="h-4.5 w-4.5" />
                          {t("إضافة تقرير حملة")}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Dedicated Company and Client Filters for Reports */}
                  <div className="grid gap-5 p-5 rounded-2xl border border-app-border bg-app-surface/30 xl:grid-cols-[0.9fr_1.1fr] xl:items-start">
                    <div className="flex flex-col gap-3">
                      <span className="text-xs font-black text-app-text flex items-center gap-1.5">
                        🏢 {t("فلتر الشركات")} (Company Filter):
                      </span>
                      <div className="flex w-full p-1 bg-app-card rounded-xl border border-app-border/50 font-sans">
                        {COMPANIES.map((c) => {
                          const isActive = reportCompanyTab === c.id;
                          return (
                            <button
                              key={c.id}
                              onClick={() => {
                                setReportCompanyTab(c.id);
                                setReportClientId("all");
                              }}
                              className={`flex-1 rounded-lg px-4 py-1.5 text-xs font-black transition-all ${
                                isActive
                                  ? "bg-indigo-500 text-white shadow-sm"
                                  : "text-app-muted hover:text-app-text"
                              }`}
                            >
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="border-t border-app-border/40 pt-4 xl:border-t-0 xl:border-s xl:pt-0 xl:ps-5">
                      <span className="text-[10px] font-black uppercase text-app-dim tracking-wider block mb-2.5">
                        👥 {t("فلتر العملاء")} (Client Filter):
                      </span>
                      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none font-sans">
                        <button
                          onClick={() => setReportClientId("all")}
                          className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                            reportClientId === "all"
                              ? "bg-indigo-500/20 text-indigo-400 border-indigo-500/30 shadow-sm"
                              : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                          }`}
                        >
                          {t("كل العملاء")}
                        </button>
                        {reportCompanyClients.map((client) => {
                          const isSelected = reportClientId === client.id;
                          return (
                            <button
                              key={client.id}
                              onClick={() => setReportClientId(client.id)}
                              className={`px-4 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all border ${
                                isSelected
                                  ? "bg-indigo-500/20 text-indigo-400 border-indigo-500/30 shadow-sm"
                                  : "bg-app-surface text-app-muted border-app-border hover:text-app-text"
                              }`}
                            >
                              {client.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Budget Tracker Widget */}
                  {budgetClientId ? (
                    <div className="p-5 rounded-2xl border border-app-border bg-app-surface/50 relative overflow-hidden">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-1">
                          <span className="text-[10px] font-black uppercase text-indigo-400 tracking-widest block">{t("العميل الحالي")}</span>
                          <h3 className="text-lg font-black text-app-text flex items-center gap-1.5">
                            {budgetClientName}
                          </h3>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-app-muted mt-1.5">
                            <div>
                              الميزانية: <span className="text-app-text font-mono">{budgetAmount > 0 ? `${budgetAmount.toLocaleString()} ${budgetCurrency === "USD" ? "$" : "EGP"}` : t("غير محددة")}</span>
                            </div>
                            <div>
                              {t("المنصرف الإجمالي")}: <span className="text-app-text font-mono">
                                {spentUSD > 0 ? `${spentUSD.toLocaleString()} $` : ""}
                                {spentUSD > 0 && spentEGP > 0 ? " + " : ""}
                                {spentEGP > 0 ? `${spentEGP.toLocaleString()} EGP` : ""}
                                {spentUSD === 0 && spentEGP === 0 ? "0" : ""}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Remaining and Percentage Widget */}
                        <div className="flex flex-col items-start text-start md:min-w-[200px] md:items-end md:text-end">
                          <span className="text-xs font-black text-app-muted">{t("المتبقي من الميزانية")}</span>
                          <strong className="text-xl font-black font-sans mt-0.5" style={{ color: budgetRemaining < 0 ? '#ef4444' : spentPercentage > 90 ? '#f97316' : '#10b981' }}>
                            {budgetAmount > 0 
                              ? `${budgetRemaining.toLocaleString()} ${budgetCurrency === "USD" ? "$" : "EGP"}` 
                              : "—"
                            }
                          </strong>
                          <span className="text-[10px] text-app-dim font-bold mt-1">
                            {t("نسبة استهلاك الميزانية")}: {spentPercentage.toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      {budgetAmount > 0 && (
                        <div className="mt-5 space-y-2">
                          <div className="h-3 w-full bg-app-card rounded-full overflow-hidden border border-app-border/40 relative">
                            <div 
                              className="h-full rounded-full transition-all duration-500 relative"
                              style={{ 
                                width: `${spentPercentage}%`,
                                backgroundColor: budgetRemaining < 0 ? '#ef4444' : spentPercentage > 90 ? '#f97316' : spentPercentage > 70 ? '#eab308' : '#10b981'
                              }}
                            />
                          </div>
                          
                          {/* Flashing Exceeded Warning */}
                          {budgetRemaining < 0 && (
                            <div className="text-[11px] font-black text-rose-500 flex items-center gap-1 bg-rose-500/5 p-2 rounded-xl border border-rose-500/10 animate-pulse mt-2 self-start">
                              ⚠️ {t("تنبيه: تم تجاوز الميزانية المحددة للعميل بمقدار")} {Math.abs(budgetRemaining).toLocaleString()} {budgetCurrency === "USD" ? "$" : "EGP"}!
                            </div>
                          )}
                          {budgetRemaining >= 0 && spentPercentage > 90 && (
                            <div className="text-[11px] font-black text-amber-500 flex items-center gap-1 bg-amber-500/5 p-2 rounded-xl border border-amber-500/10 animate-pulse mt-2 self-start">
                              ⚠️ {t("تحذير: الميزانية شارفت على الانتهاء (متبقي")} {budgetRemaining.toLocaleString()} {budgetCurrency === "USD" ? "$" : "EGP"})!
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl border border-app-border bg-app-surface/50 text-center text-app-muted text-xs font-bold">
                      {t("يرجى اختيار عميل من قائمة التقارير بالأعلى لعرض بيانات الميزانية والتقارير")}.
                    </div>
                  )}

                  {/* Media Buyer Report Tabs */}
                  <div className="grid w-full grid-cols-1 gap-1 rounded-2xl border border-app-border bg-app-surface/40 p-1 font-sans sm:grid-cols-2 xl:max-w-2xl">
                    <button
                      type="button"
                      onClick={() => setActiveMediaBuyerReportTab("daily")}
                      className={`flex-1 rounded-xl px-4 py-2 text-xs font-black transition-all ${
                        activeMediaBuyerReportTab === "daily"
                          ? "bg-app-btn-bg text-app-btn-text shadow"
                          : "text-app-muted hover:text-app-text"
                      }`}
                    >
                      Daily report
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveMediaBuyerReportTab("weekly")}
                      className={`flex-1 rounded-xl px-4 py-2 text-xs font-black transition-all ${
                        activeMediaBuyerReportTab === "weekly"
                          ? "bg-app-btn-bg text-app-btn-text shadow"
                          : "text-app-muted hover:text-app-text"
                      }`}
                    >
                      Weekly ad performance
                    </button>
                  </div>

                  {/* Daily Reports Table */}
                  {activeMediaBuyerReportTab === "daily" && (
                    <div className="rounded-[2rem] border border-app-border bg-app-card p-5 md:p-6 shadow-2xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 h-1.5 w-full bg-app-btn-bg" />

                      <div className="mb-5 rounded-2xl border border-app-border bg-app-surface px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-start">
                          <h3 className="text-lg md:text-xl font-black text-app-text font-sans">{language === 'en' ? 'Daily report for client' : 'التقرير اليومي للعميل'}</h3>
                          <p className="text-xs font-extrabold text-app-muted font-sans">Campaign Performance - {budgetClientName}</p>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-app-dim">
                          {isMediaBuyerOrAdmin ? "Editable by Media Buyers" : "View only"}
                        </span>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-app-border bg-app-surface/40 custom-scrollbar">
                        <table className="w-full min-w-[920px] border-collapse text-xs text-center font-bold font-sans">
                          <thead>
                            <tr className="bg-app-surface text-app-text border-b border-app-border text-sm font-black">
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Day' : 'اليوم'}</th>
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Ad Name' : 'اسم الإعلان'}</th>
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Ad Type' : 'نوع الإعلان'}</th>
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Platforms' : 'المنصات'}</th>
                              <th className="py-4 px-3 border-l border-app-border min-w-[120px]">{language === 'en' ? 'Results' : 'النتائج'}</th>
                              <th className="py-4 px-3 border-l border-app-border">Cost/Result ({budgetCurrency})</th>
                              <th className="py-4 px-3 border-l border-app-border">Amount Spent ({budgetCurrency})</th>
                              <th className="py-4 px-3 border-l border-app-border min-w-[150px]">{language === 'en' ? 'Action' : 'الإجراء'}</th>
                              {isMediaBuyerOrAdmin && <th className="py-4 px-3">{language === 'en' ? 'Delete' : 'حذف'}</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-app-border/40 text-app-text">
                            {activeClientReports.map((report) => (
                              <tr key={report.id} className="hover:bg-white/[0.02] transition-colors align-middle">
                                <td className="p-3 border-l border-app-border font-mono">
                                  {!isMediaBuyerOrAdmin ? (
                                    report.day || "-"
                                  ) : (
                                    <input
                                      type="date"
                                      value={report.day || ""}
                                      onChange={(e) => handleUpdateMediaBuyerReportField(report.id, "day", e.target.value)}
                                      className="w-28 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border min-w-[150px] text-start">
                                  {!isMediaBuyerOrAdmin ? (
                                    report.adName || "-"
                                  ) : (
                                    <input
                                      type="text"
                                      value={report.adName || ""}
                                      onChange={(e) => handleUpdateMediaBuyerReportField(report.id, "adName", e.target.value)}
                                      className="w-full rounded bg-app-card border border-app-border px-3 py-1 text-xs text-app-text"
                                      placeholder={language === 'en' ? 'Ad name' : 'اسم الإعلان'}
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border">
                                  {!isMediaBuyerOrAdmin ? (
                                    <div className="flex justify-center gap-1 flex-wrap">
                                      {(report.adType ? report.adType.split(",").map((s: string) => s.trim()).filter(Boolean) : []).map((type: string) => (
                                        <span key={type} className="rounded bg-app-surface border border-app-border px-2 py-0.5 text-[10px] text-app-text">
                                          {type}
                                        </span>
                                      ))}
                                      {(!report.adType || !report.adType.trim()) && <span className="text-app-dim">-</span>}
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-1 items-start text-[10px]">
                                      {["Page like", "Visit profile", "Engagement", "Send messages", "Whatsapp campaign", "Lead generation"].map((type) => {
                                        const activeTypes = report.adType ? report.adType.split(",").map((s: string) => s.trim()) : [];
                                        const active = activeTypes.includes(type);
                                        return (
                                          <label key={type} className="flex items-center gap-1.5 cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={active}
                                              onChange={() => {
                                                const nextTypes = active
                                                  ? activeTypes.filter((item: string) => item !== type)
                                                  : [...activeTypes, type];
                                                handleUpdateMediaBuyerReportField(report.id, "adType", nextTypes.filter(Boolean).join(", "));
                                              }}
                                              className="h-3 w-3 rounded bg-app-card border-app-border text-app-btn-bg focus:ring-0"
                                            />
                                            <span className={active ? "text-app-text font-bold" : "text-app-muted"}>{type}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border">
                                  {!isMediaBuyerOrAdmin ? (
                                    <div className="flex justify-center gap-1 flex-wrap">
                                      {(report.platforms || []).map((p) => (
                                        <span key={p} className="rounded bg-indigo-900/40 border border-indigo-500/25 px-2 py-0.5 text-[10px] text-indigo-300">
                                          {p}
                                        </span>
                                      ))}
                                      {(!report.platforms || report.platforms.length === 0) && <span className="text-app-dim">-</span>}
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-1 items-start text-[10px]">
                                      {["facebook", "TikTok", "insta", "youtube", "whats app"].map((platform) => {
                                        const active = (report.platforms || []).includes(platform);
                                        return (
                                          <label key={platform} className="flex items-center gap-1.5 cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={active}
                                              onChange={() => handleToggleMediaBuyerPlatform(report.id, platform)}
                                              className="h-3 w-3 rounded bg-app-card border-app-border text-app-btn-bg focus:ring-0"
                                            />
                                            <span className={active ? "text-app-text font-bold" : "text-app-muted"}>{platform}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border font-mono">
                                  {!isMediaBuyerOrAdmin ? (
                                    report.results || "-"
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      value={report.results || ""}
                                      onChange={(e) => handleUpdateMediaBuyerReportField(report.id, "results", e.target.value)}
                                      className="w-24 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                      dir="ltr"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border font-mono text-emerald-400">
                                  {!isMediaBuyerOrAdmin ? (
                                    report.costPerResult || "-"
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      value={report.costPerResult || ""}
                                      onChange={(e) => handleUpdateMediaBuyerReportField(report.id, "costPerResult", e.target.value)}
                                      className="w-24 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                      dir="ltr"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border font-mono text-amber-500">
                                  {!isMediaBuyerOrAdmin ? (
                                    report.amountSpent || "-"
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      value={report.amountSpent || ""}
                                      onChange={(e) => handleUpdateMediaBuyerReportField(report.id, "amountSpent", e.target.value)}
                                      className="w-24 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                      dir="ltr"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border min-w-[150px]">
                                  {!isMediaBuyerOrAdmin ? (
                                    report.action || "-"
                                  ) : (
                                    <select
                                      value={report.action || ""}
                                      onChange={(e) => handleUpdateMediaBuyerReportField(report.id, "action", e.target.value)}
                                      className="rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text"
                                    >
                                      <option value="">{language === 'en' ? 'Action' : 'الإجراء'}</option>
                                      <option value="Closed">{language === 'en' ? 'Closed' : 'مغلق'}</option>
                                      <option value="New Creative">{language === 'en' ? 'New Creative' : 'تصميم جديد'}</option>
                                      <option value="New Copy Write">{language === 'en' ? 'New Copy' : 'نص إعلاني جديد'}</option>
                                      <option value="Budget">{language === 'en' ? 'Budget' : 'الميزانية'}</option>
                                    </select>
                                  )}
                                </td>
                                {isMediaBuyerOrAdmin && (
                                  <td className="p-3">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMediaBuyerReport(report.id)}
                                      className="rounded-xl p-2 text-app-dim hover:bg-rose-500/10 hover:text-rose-500 transition-all"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            ))}

                            {activeClientReports.length === 0 && (
                              <tr>
                                <td colSpan={isMediaBuyerOrAdmin ? 9 : 8} className="p-10 text-center text-app-dim text-xs">
                                  There are no daily campaign reports added for this client yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      {isMediaBuyerOrAdmin && (
                        <div className="mt-4 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setNewReportAdName("");
                              setNewReportAdType("Page like");
                              setNewReportPlatforms([]);
                              setNewReportResults("");
                              setNewReportCostPerResult("");
                              setNewReportAmountSpent("");
                              setNewReportAmountSpentManual(false);
                              setNewReportNeedsCreative(false);
                              setNewReportNeedsCopywrite(false);
                              setIsAddReportModalOpen(true);
                            }}
                            className="flex h-10 items-center gap-2 rounded-xl bg-app-btn-bg hover:bg-app-btn-hover border border-app-border px-4 text-xs font-black text-app-btn-text transition-all"
                          >
                            <Plus className="h-4 w-4" />
                            Add campaign report
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Legacy analysis table - hidden from Media Buyers daily reports */}
                  {showLegacyAnalysisTable && activeMediaBuyerReportTab === "daily" && (
                  <div className="overflow-x-auto rounded-2xl border border-app-border bg-app-surface/40 custom-scrollbar">
                    <table className="w-full min-w-[760px] text-start border-collapse text-xs font-bold font-sans">
                <thead>
                  <tr className="bg-app-card border-b border-app-border text-[10px] font-black uppercase text-app-dim tracking-wider">
                    <th className="p-4 text-start">{t("العميل")}</th>
                    <th className="p-4 text-start">{t("اسم التاسك")}</th>
                    <th className="p-4 text-start">{t("القسم")}</th>
                    <th className="p-4 text-start">{t("المنجز")} (NO)</th>
                    <th className="p-4 text-start">{t("رقم المهمة")} (Task ID)</th>
                    <th className="p-4 text-center">{t("العدد المطلوب")}</th>
                    <th className="p-4 text-center">{t("الإصدار")}</th>
                    <th className="p-4 text-start">{t("مدير الحساب")}</th>
                    <th className="p-4 text-start">{t("تاريخ الطلب")}</th>
                    <th className="p-4 text-start">{t("الديدلاين")}</th>
                    <th className="p-4 text-start">{t("المكلف بالعمل")}</th>
                    <th className="p-4 text-start">{t("تاريخ البدء")}</th>
                    <th className="p-4 text-start">{t("تاريخ التسليم")}</th>
                    <th className="p-4 text-start">{t("تاريخ الاعتماد")}</th>
                    <th className="p-4 text-center">{t("حالة الاعتماد")}</th>
                    <th className="p-4 text-start">{t("ملاحظات")}</th>
                    <th className="p-4 text-center">{t("إجراء")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-app-border/40 text-app-text">
                  {filteredAnalysisRecords.flatMap((record) => {
                    const clientName = CLIENTS.find(c => c.id === record.clientId)?.name || record.clientId;
                    const companyName = COMPANIES.find(c => c.id === record.companyId)?.name || record.companyId;
                    const teamName = TEAMS.find(t => t.id === record.teamId)?.name || record.teamId;
                    const amName = allMembers.find(m => m.id === record.accountManagerId)?.name || String(record.accountManagerId);
                    const taskQty = record.quantity ?? 1;
                    
                    const fmtDate = (dStr: string) => {
                      if (!dStr) return "—";
                      const date = new Date(dStr);
                      return date.toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
                    };

                    const handleShowRecordDetails = () => {
                      setPreviewingAnalysisRecord(record);
                      setIsAnalysisPreviewOpen(true);
                    };

                    // If no one is assigned, render exactly 1 row
                    if (!record.assignedToIds || record.assignedToIds.length === 0) {
                      return [
                        <tr key={`${record.id}_none`} className="hover:bg-app-card/30 transition-all group border-b border-app-border/40">
                          <td className="p-4 text-blue-500 whitespace-nowrap">{clientName}</td>
                          <td className="p-4 font-black max-w-[180px] truncate" title={record.title}>{record.title}</td>
                          <td className="p-4 text-app-muted whitespace-nowrap">{teamName}</td>
                          {/* NO Column */}
                          <td className="p-4 text-app-dim text-center">—</td>
                          {/* Task ID */}
                          <td className="p-4 text-app-muted font-mono font-black whitespace-nowrap">
                            {getCleanTaskId(record.taskId)}
                          </td>
                          {/* Task Required Count */}
                          <td className="p-4 text-center text-app-muted font-bold">{taskQty}</td>
                          {/* Version */}
                          <td className="p-4 text-center font-mono">
                            <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded text-[10px] font-black">
                              V{record.version}
                            </span>
                          </td>
                          {/* AM */}
                          <td className="p-4 text-app-muted whitespace-nowrap">{amName}</td>
                          {/* Request Date */}
                          <td className="p-4 whitespace-nowrap text-app-muted font-sans">{fmtDate(record.createdAt)}</td>
                          {/* Deadline */}
                          <td className="p-4 whitespace-nowrap text-rose-500 font-sans">{fmtDate(record.deadline)}</td>
                          {/* Assigned To */}
                          <td className="p-4 text-app-dim whitespace-nowrap">—</td>
                          {/* Start Task */}
                          <td className="p-4 whitespace-nowrap text-cyan-500 font-sans">{fmtDate(record.startTaskDate)}</td>
                          {/* Receive Date */}
                          <td className="p-4 whitespace-nowrap text-emerald-500 font-sans">{fmtDate(record.receiveDate)}</td>
                          {/* End Task Date */}
                          <td className="p-4 whitespace-nowrap text-indigo-400 font-sans">
                            {record.amReceiveStatus === 'Approved' ? fmtDate(record.approvedAt || record.timestamp) : "—"}
                          </td>
                          {/* AM Receive Status */}
                          <td className="p-4 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                              record.amReceiveStatus === 'Approved'
                                ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                                : record.amReceiveStatus === 'Needs Review'
                                  ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                                  : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                            }`}>
                              {record.amReceiveStatus}
                            </span>
                          </td>
                          {/* Notes */}
                          <td className="p-4 max-w-[150px] truncate text-app-muted font-sans" title={record.notes}>{record.notes || "—"}</td>
                          {/* Actions */}
                          <td className="p-4 text-center">
                            <div className="flex items-center gap-1.5 justify-center">
                              <button
                                onClick={handleShowRecordDetails}
                                className="p-1.5 text-app-dim hover:text-indigo-400 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                                title={t("عرض التفاصيل")}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {isMediaBuyerOrAdmin && (
                                <>
                                  <button
                                    onClick={() => openEditAnalysisRecord(record)}
                                    className="p-1.5 text-app-dim hover:text-amber-400 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                                    title={t("تعديل السجل")}
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteAnalysisRecord(record.id)}
                                    className="p-1.5 text-app-dim hover:text-rose-500 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                                    title={t("حذف السجل")}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ];
                    }

                    // Render a separate row for each assignee member
                    return record.assignedToIds.map((memberId) => {
                      const member = allMembers.find(m => m.id === memberId);
                      const mName = member ? member.name : String(memberId);
                      const progress = (record.assigneeProgress || []).find((p: any) => p.memberId === memberId) || { completedCount: 0, isFinished: false };

                      return (
                        <tr key={`${record.id}_${memberId}`} className="hover:bg-app-card/30 transition-all group border-b border-app-border/40">
                          <td className="p-4 text-blue-500 whitespace-nowrap">{clientName}</td>
                          <td className="p-4 font-black max-w-[180px] truncate" title={record.title}>{record.title}</td>
                          <td className="p-4 text-app-muted whitespace-nowrap">{teamName}</td>
                          {/* NO Column showing assignee and completed count */}
                          <td className="p-4 whitespace-nowrap">
                            <div className="flex items-center gap-2 justify-end">
                              <span className="text-[10px] text-app-muted font-bold">{mName}</span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-black font-sans ${progress.isFinished ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                                {progress.completedCount}
                              </span>
                            </div>
                          </td>
                          {/* Task ID */}
                          <td className="p-4 text-app-muted font-mono font-black whitespace-nowrap">
                            {getCleanTaskId(record.taskId)}
                          </td>
                          {/* Task Required Count */}
                          <td className="p-4 text-center text-app-muted font-bold">{taskQty}</td>
                          {/* Version */}
                          <td className="p-4 text-center font-mono">
                            <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded text-[10px] font-black">
                              V{record.version}
                            </span>
                          </td>
                          {/* AM */}
                          <td className="p-4 text-app-muted whitespace-nowrap">{amName}</td>
                          {/* Request Date */}
                          <td className="p-4 whitespace-nowrap text-app-muted font-sans">{fmtDate(record.createdAt)}</td>
                          {/* Deadline */}
                          <td className="p-4 whitespace-nowrap text-rose-500 font-sans">{fmtDate(record.deadline)}</td>
                          {/* Assigned To (specific to this row) */}
                          <td className="p-4 text-app-text whitespace-nowrap font-black">{mName}</td>
                          {/* Start Task */}
                          <td className="p-4 whitespace-nowrap text-cyan-500 font-sans">{fmtDate(record.startTaskDate)}</td>
                          {/* Receive Date: specific to individual completion if finished */}
                          <td className="p-4 whitespace-nowrap text-emerald-500 font-sans">
                            {progress.isFinished && progress.finishedAt ? progress.finishedAt : fmtDate(record.receiveDate)}
                          </td>
                          {/* End Task Date */}
                          <td className="p-4 whitespace-nowrap text-indigo-400 font-sans">
                            {record.amReceiveStatus === 'Approved' ? fmtDate(record.approvedAt || record.timestamp) : "—"}
                          </td>
                          {/* AM Receive Status */}
                          <td className="p-4 text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                              record.amReceiveStatus === 'Approved'
                                ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                                : record.amReceiveStatus === 'Needs Review'
                                  ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                                  : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                            }`}>
                              {record.amReceiveStatus}
                            </span>
                          </td>
                          {/* Notes */}
                          <td className="p-4 max-w-[150px] truncate text-app-muted font-sans" title={record.notes}>{record.notes || "—"}</td>
                          {/* Actions */}
                          <td className="p-4 text-center">
                            <div className="flex items-center gap-1.5 justify-center">
                              <button
                                onClick={handleShowRecordDetails}
                                className="p-1.5 text-app-dim hover:text-indigo-400 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                                title={t("عرض التفاصيل")}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {isMediaBuyerOrAdmin && (
                                <>
                                  <button
                                    onClick={() => openEditAnalysisRecord(record)}
                                    className="p-1.5 text-app-dim hover:text-amber-400 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                                    title={t("تعديل السجل")}
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteAnalysisRecord(record.id)}
                                    className="p-1.5 text-app-dim hover:text-rose-500 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                                    title={t("حذف السجل")}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    });
                  })}
                  {filteredAnalysisRecords.length === 0 && (
                    <tr>
                      <td colSpan={17} className="p-12 text-center text-app-muted text-xs font-bold italic">
                        {t("لا توجد سجلات تاريخية مطابقة للتصفية")}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
                  </div>
                  )}

                  {/* Weekly Ad Performance Table */}
                  {activeMediaBuyerReportTab === "weekly" && (
                    <div className="rounded-[2rem] border border-app-border bg-app-card p-5 md:p-6 shadow-2xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 h-1.5 w-full bg-app-btn-bg" />

                      <div className="mb-5 rounded-2xl border border-app-border bg-app-surface px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-start">
                          <h3 className="text-lg md:text-xl font-black text-app-text font-sans">{language === 'en' ? 'Weekly report for client' : 'التقرير الأسبوعي للعميل'}</h3>
                          <p className="text-xs font-extrabold text-app-muted font-sans">Ads Performance - {budgetClientName}</p>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-app-dim">
                          {isMediaBuyerOrAdmin ? "Editable by Media Buyers" : "View only"}
                        </span>
                      </div>

                      {isMediaBuyerOrAdmin && (
                        <div className="mb-5 rounded-2xl border border-app-border bg-app-surface/60 p-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between font-sans">
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-app-muted">Automatically generate weekly report:</span>
                            <button
                              type="button"
                              onClick={handleToggleAMAutoGen}
                              dir="ltr"
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                amAutoGen ? "bg-app-btn-bg" : "bg-app-muted"
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition ${
                                  amAutoGen ? "translate-x-5" : "translate-x-0"
                                }`}
                              />
                            </button>
                            <span className="text-xs font-bold text-app-text">
                              {amAutoGen ? "Generated from daily media buyer reports" : "Manual adjustment"}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 font-mono">
                            <span className="text-xs font-black text-app-muted font-sans">Period from:</span>
                            <input
                              type="date"
                              value={amWeeklyFrom}
                              onChange={(e) => {
                                setAmWeeklyFrom(e.target.value);
                                saveAMAutoGenConfig(amAutoGen, e.target.value, amWeeklyTo);
                              }}
                              className="bg-app-card border border-app-border rounded-xl px-3 py-1.5 text-xs text-app-text font-bold text-center outline-none"
                            />
                            <span className="text-xs text-app-muted font-sans font-bold">to:</span>
                            <input
                              type="date"
                              value={amWeeklyTo}
                              onChange={(e) => {
                                setAmWeeklyTo(e.target.value);
                                saveAMAutoGenConfig(amAutoGen, amWeeklyFrom, e.target.value);
                              }}
                              className="bg-app-card border border-app-border rounded-xl px-3 py-1.5 text-xs text-app-text font-bold text-center outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <div className="overflow-x-auto rounded-2xl border border-app-border bg-app-surface/40 custom-scrollbar">
                        <table className="w-full min-w-[1040px] border-collapse text-xs text-center font-bold font-sans">
                          <thead>
                            <tr className="bg-app-surface text-app-text border-b border-app-border text-sm font-black">
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Day From' : 'من يوم'}</th>
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Day To' : 'إلى يوم'}</th>
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Ad Name' : 'اسم الإعلان'}</th>
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Ad Type' : 'نوع الإعلان'}</th>
                              <th className="py-4 px-3 border-l border-app-border">{language === 'en' ? 'Platforms' : 'المنصات'}</th>
                              <th className="py-4 px-3 border-l border-app-border min-w-[120px]">{language === 'en' ? 'Results' : 'النتائج'}</th>
                              <th className="py-4 px-3 border-l border-app-border">Cost/Result ({budgetCurrency})</th>
                              <th className="py-4 px-3 border-l border-app-border">Amount Spent ({budgetCurrency})</th>
                              <th className="py-4 px-3 border-l border-app-border min-w-[150px]">{language === 'en' ? 'Action' : 'الإجراء'}</th>
                              {isMediaBuyerOrAdmin && <th className="py-4 px-3">{language === 'en' ? 'Delete' : 'حذف'}</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-app-border/40 text-app-text">
                            {getAMWeeklyRows().map((row) => (
                              <tr key={row.id} className="hover:bg-white/[0.02] transition-colors align-middle">
                                <td className="p-3 border-l border-app-border font-mono">
                                  {!isMediaBuyerOrAdmin ? (
                                    row.dayFrom || row.day || "-"
                                  ) : (
                                    <input
                                      type="date"
                                      value={row.dayFrom || row.day || ""}
                                      onChange={(e) => handleUpdateAMAdRowField(row.id, "dayFrom", e.target.value)}
                                      className="w-28 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border font-mono">
                                  {!isMediaBuyerOrAdmin ? (
                                    row.dayTo || row.day || "-"
                                  ) : (
                                    <input
                                      type="date"
                                      value={row.dayTo || row.day || ""}
                                      onChange={(e) => handleUpdateAMAdRowField(row.id, "dayTo", e.target.value)}
                                      className="w-28 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border min-w-[150px] text-start">
                                  {!isMediaBuyerOrAdmin ? (
                                    row.adName || "-"
                                  ) : (
                                    <input
                                      type="text"
                                      value={row.adName || ""}
                                      onChange={(e) => handleUpdateAMAdRowField(row.id, "adName", e.target.value)}
                                      className="w-full rounded bg-app-card border border-app-border px-3 py-1 text-xs text-app-text"
                                      placeholder={language === 'en' ? 'Ad name' : 'اسم الإعلان'}
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border">
                                  {!isMediaBuyerOrAdmin ? (
                                    <div className="flex justify-center gap-1 flex-wrap">
                                      {(row.adType ? row.adType.split(",").map((s: string) => s.trim()).filter(Boolean) : []).map((type: string) => (
                                        <span key={type} className="rounded bg-app-surface border border-app-border px-2 py-0.5 text-[10px] text-app-text">
                                          {type}
                                        </span>
                                      ))}
                                      {(!row.adType || !row.adType.trim()) && <span className="text-app-dim">-</span>}
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-1 items-start text-[10px]">
                                      {["Page like", "Visit profile", "Engagement", "Send messages", "Whatsapp campaign", "Lead generation"].map((type) => {
                                        const activeTypes = row.adType ? row.adType.split(",").map((s: string) => s.trim()) : [];
                                        const active = activeTypes.includes(type);
                                        return (
                                          <label key={type} className="flex items-center gap-1.5 cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={active}
                                              onChange={() => {
                                                const nextTypes = active
                                                  ? activeTypes.filter((item: string) => item !== type)
                                                  : [...activeTypes, type];
                                                handleUpdateAMAdRowField(row.id, "adType", nextTypes.filter(Boolean).join(", "));
                                              }}
                                              className="h-3 w-3 rounded bg-app-card border-app-border text-app-btn-bg focus:ring-0"
                                            />
                                            <span className={active ? "text-app-text font-bold" : "text-app-muted"}>{type}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border">
                                  {!isMediaBuyerOrAdmin ? (
                                    <div className="flex justify-center gap-1 flex-wrap">
                                      {(row.platforms || []).map((p: string) => (
                                        <span key={p} className="rounded bg-indigo-900/40 border border-indigo-500/25 px-2 py-0.5 text-[10px] text-indigo-300">
                                          {p}
                                        </span>
                                      ))}
                                      {(!row.platforms || row.platforms.length === 0) && <span className="text-app-dim">-</span>}
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-1 items-start text-[10px]">
                                      {["facebook", "TikTok", "insta", "youtube", "whats app"].map((platform) => {
                                        const active = (row.platforms || []).includes(platform);
                                        return (
                                          <label key={platform} className="flex items-center gap-1.5 cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={active}
                                              onChange={() => handleToggleAMPlatform(row.id, platform)}
                                              className="h-3 w-3 rounded bg-app-card border-app-border text-app-btn-bg focus:ring-0"
                                            />
                                            <span className={active ? "text-app-text font-bold" : "text-app-muted"}>{platform}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border font-mono">
                                  {!isMediaBuyerOrAdmin ? (
                                    row.results || "-"
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      value={row.results || ""}
                                      onChange={(e) => handleUpdateAMAdRowField(row.id, "results", e.target.value)}
                                      className="w-24 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                      dir="ltr"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border font-mono text-emerald-400">
                                  {!isMediaBuyerOrAdmin ? (
                                    row.costPerResult || "-"
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      value={row.costPerResult || ""}
                                      onChange={(e) => handleUpdateAMAdRowField(row.id, "costPerResult", e.target.value)}
                                      className="w-24 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                      dir="ltr"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border font-mono text-amber-500">
                                  {!isMediaBuyerOrAdmin ? (
                                    row.amountSpent || "-"
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      value={row.amountSpent || ""}
                                      onChange={(e) => handleUpdateAMAdRowField(row.id, "amountSpent", e.target.value)}
                                      className="w-24 rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text text-center"
                                      dir="ltr"
                                    />
                                  )}
                                </td>
                                <td className="p-3 border-l border-app-border min-w-[150px]">
                                  {!isMediaBuyerOrAdmin ? (
                                    row.action || "-"
                                  ) : (
                                    <select
                                      value={row.action || ""}
                                      onChange={(e) => handleUpdateAMAdRowField(row.id, "action", e.target.value)}
                                      className="rounded bg-app-card border border-app-border px-2 py-1 text-xs text-app-text"
                                    >
                                      <option value="">{language === 'en' ? 'Action' : 'الإجراء'}</option>
                                      <option value="Closed">{language === 'en' ? 'Closed' : 'مغلق'}</option>
                                      <option value="New Creative">{language === 'en' ? 'New Creative' : 'تصميم جديد'}</option>
                                      <option value="New Copy Write">{language === 'en' ? 'New Copy' : 'نص إعلاني جديد'}</option>
                                      <option value="Budget">{language === 'en' ? 'Budget' : 'الميزانية'}</option>
                                    </select>
                                  )}
                                </td>
                                {isMediaBuyerOrAdmin && (
                                  <td className="p-3">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveAMWeeklyAdRow(row.id)}
                                      className="rounded-xl p-2 text-app-dim hover:bg-rose-500/10 hover:text-rose-500 transition-all"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            ))}

                            {getAMWeeklyRows().length === 0 && (
                              <tr>
                                <td colSpan={isMediaBuyerOrAdmin ? 10 : 9} className="p-10 text-center text-app-dim text-xs">
                                  There are no weekly campaigns added for this client yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      {isMediaBuyerOrAdmin && (
                        <div className="mt-4 flex justify-end">
                          <button
                            type="button"
                            onClick={handleAddAMWeeklyAdRow}
                            className="flex h-10 items-center gap-2 rounded-xl bg-app-btn-bg hover:bg-app-btn-hover border border-app-border px-4 text-xs font-black text-app-btn-text transition-all"
                          >
                            <Plus className="h-4 w-4" />
                            {amAutoGen ? "Switch to manual and add row" : "Add an ad row"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        {/* ===== Automated Analysis Dashboard & Historical Snapshot Table ===== */}
        {activeTeamId === "data-analysis" && (
          <div className="rounded-[2rem] border border-app-border bg-app-card p-4 sm:p-5 md:p-7 shadow-2xl relative overflow-hidden text-start space-y-5">
            <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-pink-500 via-purple-600 to-indigo-600" />
            
            {/* Header */}
            <div className="grid gap-4 border-b border-app-border/40 pb-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
              <div className="min-w-0">
                <h2 className="flex items-start gap-3 text-xl font-black leading-tight text-app-text md:text-2xl">
                  <span className="shrink-0 rounded-xl bg-purple-500/10 p-2 text-purple-500">📊</span>
                  <span className="min-w-0">{t("لوحة تحليلات وسجلات المهام")} (Data Analysis Dashboard)</span>
                </h2>
                <p className="mt-2 max-w-3xl text-xs font-bold leading-relaxed text-app-muted">
                  {t("مراقبة توزيع المهام، إنتاجية الكوادر، وتحليل الجهد التاريخي عبر الأقسام والعملاء")}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
                {canEditAnalysisRecords && <button
                  onClick={openAddAnalysisRecord}
                  className="flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-l from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-5 text-xs font-black shadow-lg transition-all font-sans"
                >
                  <Plus className="h-4.5 w-4.5" />
                  {t("إضافة سجل يدوياً")}
                </button>}
                <button
                  onClick={() => handleDownloadAnalysisCSV(filteredAnalysisRecords)}
                  className="flex h-11 items-center gap-2 rounded-2xl bg-app-surface border border-app-border hover:bg-app-card2 text-app-text px-4 text-xs font-black shadow-sm transition-all font-sans"
                >
                  <Download className="h-4.5 w-4.5" />
                  {t("تنزيل")} CSV للـ Power BI
                </button>
              </div>
            </div>


            {/* Advanced Filter Bar for Analysis Records */}
            <div className="mb-4 flex flex-col gap-4 p-5 rounded-3xl border border-app-border bg-app-surface/30">
              <span className="text-xs font-black text-app-text">🔍 {t("أدوات التصفية والبحث المتقدم")}:</span>
              <p className="text-[10px] font-bold leading-relaxed text-app-muted">
                {language === 'en'
                  ? 'Each row represents one assigned person. Rework identifies requests created after Edit, Parent Request links them to the previous request, and Rework Round measures how many edit cycles occurred.'
                  : 'كل صف يمثل شخصاً مكلفاً بالتاسك. إعادة العمل توضح الطلب الناتج بعد Edit، والطلب السابق يربطه بالطلب الأصلي، ورقم إعادة العمل يحسب عدد دورات التعديل.'}
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center font-sans">
                {/* Search Input */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("بحث بنص أو رقم المهمة")}</label>
                  <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-app-border bg-app-card px-3 focus-within:ring-2 focus-within:ring-purple-500/20">
                    <Search className="h-3.5 w-3.5 text-app-dim" />
                    <input
                      type="text"
                      placeholder={t("ابحث بالعنوان، الملاحظات...")}
                      className="bg-transparent text-xs outline-none text-app-text placeholder:text-app-dim w-full font-bold placeholder:text-app-dim/50"
                      value={analysisSearchQuery}
                      onChange={(e) => setAnalysisSearchQuery(e.target.value)}
                    />
                  </div>
                </div>

                {/* Company filter */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("الشركة")}</label>
                  <select
                    value={analysisCompanyTab}
                    onChange={(e) => setAnalysisCompanyTab(e.target.value)}
                    className="w-full h-10 rounded-xl bg-app-card border border-app-border px-3 font-bold text-xs text-app-text outline-none text-start"
                  >
                    <option value="all">{t("كل الشركات")}</option>
                    {COMPANIES.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Client filter */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("العميل")}</label>
                  <select
                    value={analysisClientId}
                    onChange={(e) => setAnalysisClientId(e.target.value)}
                    className="w-full h-10 rounded-xl bg-app-card border border-app-border px-3 font-bold text-xs text-app-text outline-none text-start"
                  >
                    <option value="all">{t("كل العملاء")}</option>
                    {CLIENTS.filter(c => analysisCompanyTab === "all" || c.companyId === analysisCompanyTab).map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Team Filter */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("القسم")} (Department)</label>
                  <select
                    value={analysisTeamFilter}
                    onChange={(e) => setAnalysisTeamFilter(e.target.value)}
                    className="w-full h-10 rounded-xl bg-app-card border border-app-border px-3 font-bold text-xs text-app-text outline-none text-start"
                  >
                    <option value="all">{t("كل الأقسام")}</option>
                    {TEAMS.filter(t => ["studio", "videos", "content", "media-buyers", "data-analysis"].includes(t.id)).map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Snapshot Table */}
            <div className="overflow-x-auto rounded-3xl border border-app-border bg-app-surface/40 custom-scrollbar">
              <table className="w-full min-w-[2150px] text-start border-collapse text-xs font-bold font-sans">
                <thead>
                  <tr className="bg-app-card border-b border-app-border text-[10px] font-black uppercase text-app-dim tracking-wider">
                    <th className="p-4 text-start">{language === 'en' ? 'Company' : 'الشركة'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Request No.' : 'رقم الطلب'}</th>
                    <th className="p-4 text-center">{language === 'en' ? 'Request Type' : 'نوع الطلب'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Parent Request' : 'الطلب السابق'}</th>
                    <th className="p-4 text-center">{language === 'en' ? 'Rework Round' : 'رقم إعادة العمل'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Client' : 'العميل'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Task Type' : 'نوع التاسك'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Team' : 'الفريق'}</th>
                    <th className="p-4 text-center">{language === 'en' ? 'Total Qty' : 'إجمالي الكمية'}</th>
                    <th className="p-4 text-center">{language === 'en' ? 'Qty Done' : 'الكمية المنجزة'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Account Manager' : 'مدير الحساب'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Request Date' : 'تاريخ الطلب'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Deadline' : 'الديدلاين'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Assigned To' : 'المكلفون'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Start Date' : 'تاريخ البدء'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Receive Date' : 'تاريخ الاستلام'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'End Task' : 'إنهاء التاسك'}</th>
                    <th className="p-4 text-center">{language === 'en' ? 'AM Review' : 'مراجعة مدير الحساب'}</th>
                    <th className="p-4 text-start">{language === 'en' ? 'Notes' : 'الملاحظات'}</th>
                    <th className="p-4 text-center">{language === 'en' ? 'Action' : 'الإجراء'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-app-border/40 text-app-text">
                  {analysisDisplayRows.map((row) => {
                    const clientName = CLIENTS.find(c => c.id === row.clientId)?.name || row.clientId;
                    const companyName = COMPANIES.find(c => c.id === row.companyId)?.name || row.companyId;
                    const teamName = TEAMS.find(t => t.id === row.teamId)?.name || row.teamId;
                    const amName = allMembers.find(m => m.id === row.accountManagerId)?.name || String(row.accountManagerId);
                    const assigneeName = row.memberId === null ? '—' : allMembers.find(member => member.id === row.memberId)?.name || row.progress?.memberName || String(row.memberId);
                    
                    const fmtDate = (dStr: string) => {
                      if (!dStr) return "—";
                      const date = new Date(dStr);
                      return date.toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
                    };

                    return (
                      <tr key={row.key} className="hover:bg-app-card/30 transition-all group">
                        <td className="p-4 whitespace-nowrap text-app-muted">{companyName}</td>
                        <td className="p-4 whitespace-nowrap font-mono text-purple-500">{row.requestNumber}</td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-black ${row.requestType === 'Rework' ? 'border-rose-500/20 bg-rose-500/10 text-rose-500' : 'border-blue-500/20 bg-blue-500/10 text-blue-500'}`}>
                            {language === 'en' ? row.requestType : row.requestType === 'Rework' ? 'إعادة عمل' : 'أصلي'}
                          </span>
                        </td>
                        <td className="p-4 whitespace-nowrap font-mono text-app-muted">{row.parentRequestNumber || '—'}</td>
                        <td className="p-4 text-center font-mono text-amber-500">{row.reworkRound}</td>
                        {/* Client */}
                        <td className="p-4 text-blue-500 whitespace-nowrap">{clientName}</td>
                        {/* Type Of Task */}
                        <td className="p-4 font-black max-w-[180px] truncate" title={row.title}>{row.title}</td>
                        {/* Team name */}
                        <td className="p-4 text-app-muted whitespace-nowrap">{teamName}</td>
                        <td className="p-4 text-center font-mono text-app-muted">{row.totalQty}</td>
                        <td className="p-4 text-center font-mono text-emerald-500">{row.completedQty}</td>
                        {/* Account Manager */}
                        <td className="p-4 text-app-muted whitespace-nowrap">{amName}</td>
                        {/* Request Date */}
                        <td className="p-4 whitespace-nowrap text-app-muted font-sans">{fmtDate(row.requestDate)}</td>
                        {/* Deadline */}
                        <td className="p-4 whitespace-nowrap text-rose-500 font-sans">{fmtDate(row.deadline)}</td>
                        {/* Assigned To */}
                        <td className="p-4 text-app-text whitespace-nowrap">{assigneeName}</td>
                        {/* Start task */}
                        <td className="p-4 whitespace-nowrap text-cyan-500 font-sans">{fmtDate(row.startDate)}</td>
                        {/* Receive Date */}
                        <td className="p-4 whitespace-nowrap text-emerald-500 font-sans">{fmtDate(row.receiveDate)}</td>
                        <td className="p-4 whitespace-nowrap text-violet-500 font-sans">{fmtDate(row.endTask)}</td>
                        {/* Account Manger Receive */}
                        <td className="p-4 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                            row.reviewStatus === 'Approved'
                              ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                              : row.reviewStatus === 'Edit' || row.reviewStatus === 'Needs Review'
                                ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                                : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                          }`}>
                            {row.reviewStatus}
                          </span>
                        </td>
                        {/* Notes */}
                        <td className="p-4 max-w-[150px] truncate text-app-muted font-sans" title={row.notes}>{row.notes || "—"}</td>
                        {/* Actions */}
                        <td className="p-4 text-center">
                          <div className="flex items-center gap-1.5 justify-center">
                             {row.record && canEditAnalysisRecords && <button
                              onClick={() => {
                                setPreviewingAnalysisRecord(row.record);
                                setIsAnalysisPreviewOpen(true);
                              }}
                              className="p-1.5 text-app-dim hover:text-indigo-400 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                              title={t("عرض التفاصيل")}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>}
                             {row.record && canEditAnalysisRecords && <button
                              onClick={() => openEditAnalysisRecord(row.record)}
                              className="p-1.5 text-app-dim hover:text-amber-400 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                              title={t("تعديل السجل")}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>}
                            {row.record && <button
                              onClick={() => handleDeleteAnalysisRecord(row.record.id)}
                              className="p-1.5 text-app-dim hover:text-rose-500 bg-app-surface border border-app-border rounded-xl transition-all cursor-pointer"
                              title={t("حذف السجل")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {analysisDisplayRows.length === 0 && (
                    <tr>
                      <td colSpan={20} className="p-12 text-center text-app-muted text-xs font-bold italic">
                        {t("لا توجد سجلات تاريخية مطابقة للتصفية")}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {/* MODAL F: Create New Client Task / Job Request */}
      {revisionSourceTask && (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md" dir={language === 'en' ? 'ltr' : 'rtl'}>
          <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[2rem] custom-scrollbar">
            <button type="button" onClick={() => setRevisionSourceTask(null)} className="absolute end-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-app-border bg-app-card text-app-text"><XCircle className="h-4 w-4" /></button>
            <TeamWorkRequests currentUser={currentUser} overrideClientId={revisionSourceTask.clientId} overrideCompanyId={revisionSourceTask.companyId} hideSelectors mode="form" editSourceTask={revisionSourceTask} onCreated={() => setRevisionSourceTask(null)} />
          </div>
        </div>
      )}

      <AnimatePresence>
        {isCreateTaskModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsCreateTaskModalOpen(false);
                setRevisionSourceTask(null);
              }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
               className={`relative w-full max-w-lg rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'} overflow-y-auto max-h-[90vh] custom-scrollbar`}
               dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h4 className="font-bold text-lg text-app-text border-b border-app-border/40 pb-3 flex items-center gap-2 mb-4">
                <span>{revisionSourceTask ? (language === 'en' ? '➕ Create a new job request' : '➕ إنشاء طلب عمل جديد') : editingTaskId ? t("⚠️ طلب تعديلات ومواصفات جديدة للمهمة") : t("➕ إنشاء طلب عمل جديد")}</span>
              </h4>

              {/* Normal / Custom Type Toggle */}
              <div className="flex p-1 bg-app-surface rounded-xl ring-1 ring-app-border mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setNewTaskJobType('normal');
                    const templates = TEAM_TASK_TEMPLATES[newTaskTeamId] || [];
                    setNewTaskTitle(templates.length > 0 ? templates[0][language] : "");
                  }}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    newTaskJobType === 'normal'
                      ? 'bg-app-text text-app-surface shadow-md'
                      : 'text-app-muted hover:text-app-text'
                  }`}
                >
                  🔄 {t("عادي (شغل أساسي")})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewTaskJobType('custom');
                    setNewTaskTitle("");
                  }}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    newTaskJobType === 'custom'
                      ? 'bg-app-text text-app-surface shadow-md'
                      : 'text-app-muted hover:text-app-text'
                  }`}
                >
                  ✏️ {t("مخصص (تاسك خاص")})
                </button>
              </div>

              {newTaskJobType === 'normal' && (
                <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/15 text-[10px] text-blue-400 font-bold leading-relaxed mb-4">
                  💡 {t("الطلب العادي هو من الشغل الأساسي لكل تيم. حدد نوع الطلب المطلوب من القائمة وسيم إرساله للقسم المعني")}.
                </div>
              )}

              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1 pl-1 custom-scrollbar">
                {/* Select Client */}
                <div>
                  <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("اختر العميل المستهدف")} *</label>
                  <select
                    value={newTaskClientId}
                    onChange={(e) => setNewTaskClientId(e.target.value)}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 cursor-pointer"
                  >
                    {activeCompanyClients.map(c => (
                      <option key={c.id} value={c.id} className="bg-app-card text-app-text">{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Normal Title Dropdown / Custom Title Input */}
                {newTaskJobType === 'normal' && (
                  <div>
                    <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("نوع الطلب الأساسي للقسم")} *</label>
                    <select
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 cursor-pointer"
                    >
                      {(TEAM_TASK_TEMPLATES[newTaskTeamId] || []).map((tmpl) => (
                        <option key={tmpl.en} value={tmpl[language]} className="bg-app-card text-app-text">
                          {tmpl[language]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {newTaskJobType === 'custom' && (
                  <div>
                    <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("عنوان الطلب المخصص")} *</label>
                    <input
                      type="text"
                      required={newTaskJobType === 'custom'}
                      placeholder={t("مثال: تصميم بوست عروض الصيف")}
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 transition-colors"
                    />
                  </div>
                )}

                {/* Target Team and Priority selection */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("الفريق المستهدف")}</label>
                    <select
                      value={newTaskTeamId}
                      onChange={(e) => {
                        const newTeam = e.target.value;
                        setNewTaskTeamId(newTeam);
                        setNewTaskAssigneeIds([]);
                        if (newTaskJobType === 'normal') {
                          const templates = TEAM_TASK_TEMPLATES[newTeam] || [];
                          setNewTaskTitle(templates.length > 0 ? templates[0][language] : "");
                        }
                      }}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 cursor-pointer"
                    >
                      <option value="studio" className="bg-app-card text-app-text">Studio ({t("التصاميم")})</option>
                      <option value="videos" className="bg-app-card text-app-text">Videos ({t("الفيديو والريلز")})</option>
                      <option value="content" className="bg-app-card text-app-text">Content ({t("المحتوى والكتابة")})</option>
                      <option value="media-buyers" className="bg-app-card text-app-text">Media Buyers ({t("الإعلانات")})</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("درجة الأهمية")} / الأولوية</label>
                    <select
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 cursor-pointer"
                    >
                      <option value="P1" className="bg-app-card text-app-text">P1</option>
                      <option value="P2" className="bg-app-card text-app-text">P2</option>
                      <option value="P3" className="bg-app-card text-app-text">P3</option>
                    </select>
                  </div>
                </div>

                {/* Deadline selection */}
                <div>
                  <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("موعد التسليم (الديدلاين")})</label>
                  <input
                    type="datetime-local"
                    required
                    value={newTaskDeadline}
                    onChange={(e) => setNewTaskDeadline(e.target.value)}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 cursor-pointer"
                  />
                </div>

                {/* Quantity Input */}
                <div>
                  <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("العدد المطلوب")} *</label>
                  <input
                    type="number"
                    min={1}
                    value={newTaskQuantity}
                    onChange={(e) => setNewTaskQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 cursor-pointer text-start font-sans"
                  />
                </div>

                {/* Details / Notes */}
                <div>
                  <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("تفاصيل وملاحظات الطلب (اختياري")})</label>
                  <textarea
                    rows={3}
                    placeholder={t("أضف أي تفاصيل أو ملاحظات لهذا الطلب...")}
                    value={newTaskDetails}
                    onChange={(e) => setNewTaskDetails(e.target.value)}
                    className="w-full rounded-xl bg-app-surface border border-app-border px-4 py-2.5 text-xs font-bold text-app-text outline-none focus:border-blue-500/30 resize-none transition-colors"
                  />
                </div>

                {/* Assign Members - hide if activeTeamId is account-manager */}
                {activeTeamId !== "account-manager" && (
                  <div>
                    <label className="text-[10px] font-bold text-app-dim px-1 block mb-1">{t("تكليف كوادر العمل من الفريق (اختياري")})</label>
                    <div className="space-y-2 max-h-36 overflow-y-auto pr-1 custom-scrollbar border border-app-border bg-app-surface/20 rounded-xl p-2">
                      {allMembers
                        .filter(m => m.teamId === newTaskTeamId)
                        .map(member => {
                          const isSelected = newTaskAssigneeIds.includes(member.id);
                          return (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => toggleCreateAssignee(member.id)}
                              className={`w-full flex items-center justify-between p-2.5 rounded-lg border transition-all cursor-pointer ${
                                isSelected ? "bg-blue-600/5 border-blue-500/30" : "bg-app-card hover:bg-app-bg border-app-border/60"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="h-7 w-7 rounded-lg overflow-hidden border border-app-border bg-app-card">
                                  <img src={getAvatarUrl(member.avatar)} className="w-full h-full object-cover" alt="" />
                                </div>
                                <span className="font-bold text-xs text-app-text">{member.name}</span>
                              </div>
                              <div className={`h-4 w-4 rounded-full flex items-center justify-center border ${
                                isSelected ? "bg-blue-600 border-blue-600 text-white" : "border-app-border bg-app-surface text-transparent"
                              }`}>
                                <Check className="h-2 w-2" />
                              </div>
                            </button>
                          );
                        })}
                      {allMembers.filter(m => m.teamId === newTaskTeamId).length === 0 && (
                        <p className="text-center py-4 text-xs text-app-muted italic">
                          {t("لا يوجد أعضاء في هذا القسم لتكليفهم")}.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 border-t border-app-border/40 pt-6 mt-6">
                <button
                  onClick={() => setIsCreateTaskModalOpen(false)}
                  className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleCreateClientTask}
                  className="flex-1 h-12 rounded-xl bg-blue-600 text-white font-black hover:bg-blue-700 shadow-lg shadow-blue-500/20 transition-all font-sans"
                >
                  {activeTeamId === "account-manager"
                    ? (newTaskJobType === 'normal' ? t('إرسال طلب عمل أساسي') : 'إرسال الطلب المخصص وإسناد المهمة')
                    : t('إنشاء وتكليف الآن')
                  }
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* MODAL H: Create New Shooting Day */}
      <AnimatePresence>
        {isShootingDayModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsShootingDayModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-lg rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'} overflow-y-auto max-h-[90vh] custom-scrollbar`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-2xl font-black text-app-text mb-2 flex items-center gap-2">
                <span className="p-1 bg-rose-500/10 text-rose-500 rounded-lg">🎬</span>
                {t("جدولة جلسة تصوير جديدة")}
              </h2>
              <p className="text-app-muted text-xs mb-6 font-bold font-sans">
                {t("قم بتعبئة مواعيد وتفاصيل يوم التصوير وإسناد طاقم العمل من فريق الفيديو")}.
              </p>

              <div className="space-y-5">
                {/* Select Company */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{t("الشركة المستهدفة")}</label>
                  <select
                    value={newShootCompanyId}
                    onChange={(e) => {
                      setNewShootCompanyId(e.target.value);
                      const compClients = CLIENTS.filter(c => c.companyId === e.target.value);
                      setNewShootClientId(compClients[0]?.id || "");
                    }}
                    className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-rose-500/50 text-start"
                  >
                    {COMPANIES.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Select Client */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{t("اختر العميل المستهدف")}</label>
                  <select
                    value={newShootClientId}
                    onChange={(e) => setNewShootClientId(e.target.value)}
                    className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-rose-500/50 text-start"
                  >
                    {CLIENTS.filter(c => c.companyId === newShootCompanyId).map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Interactive Multi-Date Calendar Picker */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{t("اختر أيام التصوير من التقويم (تحديد متعدد")})</label>
                  <div className="rounded-2xl border border-app-border bg-app-surface/40 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-black text-app-text">
                        {modalCalendarMonth.toLocaleString(language === 'en' ? 'en-GB' : 'ar-EG', { month: "long", year: "numeric" })}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setModalCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                          className="px-2.5 py-1 rounded bg-app-surface border border-app-border text-[9px] font-black text-app-text hover:bg-app-bg"
                        >
                          {t("السابق")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                          className="px-2.5 py-1 rounded bg-app-surface border border-app-border text-[9px] font-black text-app-text hover:bg-app-bg"
                        >
                          {t("التالي")}
                        </button>
                      </div>
                    </div>

                    {/* Days grid */}
                    <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-black text-app-dim mb-1">
                      {[t("ح"), "ن", "ث", "ر", "خ", "ج", "س"].map((dayName, idx) => (
                        <div key={idx} className="py-1">{dayName}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {getDaysInMonth(modalCalendarMonth).map((cell, idx) => {
                        const isSelected = newShootDates.includes(cell.dateString);
                        const cellDate = new Date(cell.date);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => toggleModalCalendarDate(cell.dateString)}
                            className={`py-1.5 rounded-lg border text-xs font-bold transition-all ${
                              isSelected
                                ? "bg-rose-600 border-rose-600 text-white font-black scale-105 shadow-md shadow-rose-500/20"
                                : cell.isCurrentMonth
                                  ? "bg-app-card hover:bg-app-card2 border-app-border text-app-text"
                                  : "bg-app-card/30 border-app-border/40 text-app-muted/30"
                            }`}
                          >
                            {cellDate.getDate()}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* List selected dates */}
                  {newShootDates.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {newShootDates.map(dateStr => (
                        <span
                          key={dateStr}
                          onClick={() => toggleModalCalendarDate(dateStr)}
                          className="inline-flex items-center gap-1 bg-rose-500/10 text-rose-500 border border-rose-500/25 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer hover:bg-rose-500/20 font-sans"
                        >
                          {dateStr} ✕
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Per-Day Location */}
                {newShootDates.length > 0 && (
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">📍 {t("مكان التصوير لكل يوم (اختياري - ممكن تضيفه بعدين")})</label>
                    <div className="space-y-2">
                      {[...newShootDates].sort().map(dateStr => (
                        <div key={dateStr} className="flex items-center gap-2">
                          <span className="text-[10px] font-black text-rose-500 bg-rose-500/10 border border-rose-500/20 px-2.5 py-2 rounded-lg whitespace-nowrap font-sans">{dateStr}</span>
                          <input
                            value={newShootLocations[dateStr] || ""}
                            onChange={(e) => setNewShootLocations(prev => ({ ...prev, [dateStr]: e.target.value }))}
                            placeholder={t("المكان (اختياري)")}
                            className="flex-1 h-10 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-rose-500/50"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{t("ملاحظات أو متطلبات الجلسة")}</label>
                  <textarea
                    value={newShootNotes}
                    onChange={(e) => setNewShootNotes(e.target.value)}
                    placeholder={t("أضف أي تفاصيل أخرى أو معدات مطلوبة للتصوير...")}
                    className="w-full h-24 bg-app-surface border border-app-border rounded-xl p-4 text-xs font-bold text-app-text outline-none focus:border-rose-500/50 resize-none shadow-inner"
                  />
                </div>

                </div>

              <div className="flex gap-3 border-t border-app-border/40 pt-6 mt-6">
                <button
                  onClick={() => setIsShootingDayModalOpen(false)}
                  className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleCreateShootingDay}
                  className="flex-1 h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black shadow-lg shadow-rose-500/20 transition-all font-sans"
                >
                  {t("جدولة وحفظ الآن")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL I: Edit Crew for Shoot */}
      <AnimatePresence>
        {isEditShootCrewModalOpen && editingShootId && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditShootCrewModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-md rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'}`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-2xl font-black text-app-text mb-2 flex items-center gap-2">
                <span className="p-1 bg-rose-500/10 text-rose-500 rounded-lg">🎬</span>
                {t("تعديل تفاصيل وأماكن جلسة التصوير")}
              </h2>
              <p className="text-app-muted text-xs mb-6 font-bold font-sans">
                {t("قم بتحديث الملاحظات وأماكن التصوير المحددة لهذه الجلسة")}.
              </p>

              <div className="space-y-4">

                {/* Per-Date Location Editing */}
                {(() => {
                  const editingShoot = shootingDays.find(sd => sd.id === editingShootId);
                  if (!editingShoot || !editingShoot.dates || editingShoot.dates.length === 0) return null;
                  return (
                    <div className="border-t border-app-border/40 pt-4 mt-2">
                      <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">📍 {t("مكان التصوير لكل يوم (اختياري")})</label>
                      <div className="space-y-2">
                        {editingShoot.dates.map(dateStr => (
                          <div key={dateStr} className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-blue-500 bg-blue-500/10 border border-blue-500/20 px-2.5 py-2 rounded-lg whitespace-nowrap font-sans">{dateStr}</span>
                            <input
                              value={newShootLocations[dateStr] || ""}
                              onChange={(e) => setNewShootLocations(prev => ({ ...prev, [dateStr]: e.target.value }))}
                              placeholder={t("المكان (اختياري)")}
                              className="flex-1 h-10 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/50"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Notes Editing */}
                <div className="mt-4 border-t border-app-border/40 pt-4">
                  <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{t("تعديل ملاحظات أو متطلبات الجلسة")}</label>
                  <textarea
                    value={newShootNotes}
                    onChange={(e) => setNewShootNotes(e.target.value)}
                    placeholder={t("أضف أي تفاصيل أخرى أو معدات مطلوبة للتصوير...")}
                    className="w-full h-24 bg-app-surface border border-app-border rounded-xl p-4 text-xs font-bold text-app-text outline-none focus:border-rose-500/50 resize-none shadow-inner"
                  />
                </div>
              </div>

              <div className="flex gap-3 border-t border-app-border/40 pt-6 mt-6">
                <button
                  onClick={() => setIsEditShootCrewModalOpen(false)}
                  className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleSaveShootCrew}
                  className="flex-1 h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black shadow-lg shadow-blue-500/20 transition-all font-sans"
                >
                  {t("حفظ التغييرات")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL A: Add Member Modal */}
      <AnimatePresence>
        {isAddMemberModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddMemberModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
               className={`relative w-full max-w-4xl rounded-[2rem] sm:rounded-[3rem] border border-app-border bg-app-card p-5 sm:p-8 md:p-10 shadow-2xl text-app-text overflow-y-auto max-h-[calc(100dvh-1.5rem)] ${language === 'en' ? 'text-left' : 'text-start'}`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-2xl sm:text-3xl font-black mb-6">{t("إنشاء حساب وإضافة عضو فريق جديد")}</h2>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                
                {/* Right side: Credentials Form (Takes 6 grid columns) */}
                <div className="lg:col-span-6 space-y-6">
                  {/* Name Input */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-widest text-app-dim mb-2.5 block">{t("الاسم الكامل")}</label>
                    <input
                      value={newMemberName}
                      onChange={(e) => { setNewMemberName(e.target.value); setNewMemberEmailPrefixOverride(""); }}
                      className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-5 font-bold text-app-text outline-none focus:border-blue-500/50"
                      placeholder={t("أدخل الاسم...")}
                    />
                  </div>

                  {/* Generated Email - Username Editable, Domain Fixed */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-widest text-app-dim mb-2.5 block flex items-center justify-between">
                      <span>{t("البريد الإلكتروني")}</span>
                      <span className="text-[10px] font-bold text-app-muted normal-case">{t("اسم المستخدم فقط قابل للتعديل")}</span>
                    </label>
                    <div className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 flex items-center font-mono text-sm focus-within:border-blue-500/50" dir="ltr">
                      <input
                        type="text"
                        dir="ltr"
                        value={newMemberEmailPrefixOverride !== "" ? newMemberEmailPrefixOverride : newMemberName.trim().toLowerCase().replace(/\s+/g, "")}
                        onChange={(e) => {
                          const val = e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "");
                          setNewMemberEmailPrefixOverride(val);
                        }}
                        className="bg-transparent font-bold text-app-text outline-none flex-1 min-w-0"
                        placeholder="username"
                      />
                      <span className="font-bold text-app-dim shrink-0 select-none pl-1">
                        @{((TEAMS.find(t => t.id === ((isSuperAdminOrGM || currentUser?.role === UserRole.ACCOUNT_MANAGER || currentUser?.teamId === "account-manager") ? newMemberTeamId : activeTeamId))?.name || 'studio')).toLowerCase().replace(/\s+/g, '')}.com
                      </span>
                    </div>
                  </div>

                  {/* Password Input */}
                  <div>
                    <label className="text-xs font-black uppercase tracking-widest text-app-dim mb-2.5 block">{t("كلمة المرور")}</label>
                    <div className="relative">
                      <input
                        type={showNewMemberPassword ? "text" : "password"}
                        value={newMemberPassword}
                        onChange={(e) => setNewMemberPassword(e.target.value)}
                        className="w-full h-12 rounded-xl bg-app-surface border border-app-border pl-12 pr-5 font-bold text-app-text outline-none focus:border-blue-500/50"
                        placeholder={t("أدخل كلمة مرور الحساب الجديد...")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewMemberPassword(!showNewMemberPassword)}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-app-dim hover:text-app-text transition-colors"
                      >
                        {showNewMemberPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Role Selector & Team Selector */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {!getRoleForTeam(newMemberTeamId) && <div>
                      <label className="text-xs font-black uppercase tracking-widest text-app-dim mb-2.5 block">{t("الدور المخصص")}</label>
                      <select
                        value={newMemberRole}
                        onChange={(e) => setNewMemberRole(e.target.value as UserRole)}
                        className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50 cursor-pointer"
                      >
                        <option value={UserRole.TEAM_MEMBER}>{t("عضو فريق")} (Member)</option>
                        <option value={UserRole.TEAM_LEADER}>{t("مسئول تيم")} (Leader)</option>
                      </select>
                    </div>}
                    <div>
                      <label className="text-xs font-black uppercase tracking-widest text-app-dim mb-2.5 block">{t("القسم")} / الفريق</label>
                      {(isSuperAdminOrGM || currentUser?.role === UserRole.ACCOUNT_MANAGER || currentUser?.teamId === "account-manager") ? (
                        <select
                          value={newMemberTeamId}
                          onChange={(e) => {
                            const teamId = e.target.value;
                            setNewMemberTeamId(teamId);
                            const teamRole = getRoleForTeam(teamId);
                            if (teamRole) setNewMemberRole(teamRole);
                            else if (newMemberRole === UserRole.ACCOUNT_MANAGER || newMemberRole === UserRole.CEO) setNewMemberRole(UserRole.TEAM_MEMBER);
                          }}
                          className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50 cursor-pointer"
                        >
                          {TEAMS.map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-5 flex items-center font-bold text-app-dim">
                          {activeTeam.name}
                        </div>
                      )}
                    </div>
                  </div>


                </div>

                {/* Left side: Premium Avatar Picker (Takes 6 grid columns) */}
                <div className="lg:col-span-6 space-y-6 flex flex-col h-[360px] sm:h-[420px] lg:h-[520px]">
                  <div className="flex items-center justify-between border-b border-app-border/40 pb-4">
                    <div>
                      <span className="text-xs font-black uppercase tracking-widest text-app-dim mb-1 block">{t("تخصيص الآفاتار")}</span>
                      <p className="text-[10px] text-app-muted">{t("انقر لاختيار الآفاتار المفضل لعضو التيم الجديد")}.</p>
                    </div>
                    {/* Live Avatar Preview */}
                    <div className="h-16 w-16 rounded-xl bg-app-surface p-0.5 border border-app-border shadow-inner">
                      <img
                        src={getAvatarUrl(selectedAvatarId)}
                        className="h-full w-full object-contain rounded-lg"
                        alt={language === 'en' ? 'Avatar preview' : 'معاينة الصورة الشخصية'}
                      />
                    </div>
                  </div>

                  {/* Avatar Picker Tab Header */}
                  <div className="flex gap-1 p-1 rounded-xl bg-app-surface border border-app-border overflow-x-auto scrollbar-none shrink-0">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveAvatarCategory(cat.id)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-black shrink-0 transition-all select-none ${
                          activeAvatarCategory === cat.id
                            ? 'bg-app-bg text-app-btn-bg shadow-sm'
                            : 'text-app-muted hover:text-app-text'
                        }`}
                      >
                        <span>{cat.icon}</span>
                        <span>{t(cat.label.split(' ')[0])}</span>
                      </button>
                    ))}
                  </div>

                  {/* Avatar Picker Scroll Grid */}
                  <div className="flex-1 rounded-2xl border border-app-border bg-app-surface/40 p-4 overflow-y-auto custom-scrollbar">
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {AVATAR_LIST.filter(a => a.style === activeAvatarCategory).map((avatar) => {
                        const isSelected = selectedAvatarId === avatar.id;
                        return (
                          <button
                            key={avatar.id}
                            type="button"
                            onClick={() => setSelectedAvatarId(avatar.id)}
                            className={`relative flex items-center justify-center h-11 w-11 rounded-xl bg-app-card border shrink-0 transition-all ${
                              isSelected
                                ? 'border-blue-600 ring-2 ring-blue-500/20 scale-105 shadow-md'
                                : 'border-app-border hover:border-app-muted hover:bg-app-card2'
                            } overflow-hidden p-1`}
                          >
                            <img
                              src={getAvatarUrl(avatar.id)}
                              className="h-full w-full object-contain rounded-lg"
                              loading="lazy"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

              </div>

              {/* Form Actions */}
              <div className="flex flex-col gap-3 border-t border-app-border/40 pt-6 mt-6">
                {/* Error Message */}
                {addMemberError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-bold text-rose-400">
                    <span className="shrink-0 mt-0.5">⚠️</span>
                    <span className="leading-relaxed">{addMemberError}</span>
                  </div>
                )}
                <div className="flex gap-4">
                  <button
                    onClick={() => { setIsAddMemberModalOpen(false); setAddMemberError(null); setNewMemberEmailPrefixOverride(""); }}
                    className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                  >
                    {t("إلغاء")}
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleAddMember(); }}
                    disabled={isSubmittingMember}
                    className={`flex-1 h-12 rounded-xl text-white font-black transition-all font-sans ${
                      isSubmittingMember
                        ? "bg-blue-600/50 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20"
                    }`}
                  >
                    {isSubmittingMember ? t("جاري الحفظ...") : "إنشاء الحساب والإضافة"}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL B: Assignment & Task details Modal */}
      <AnimatePresence>
        {isAssignModalOpen && selectedTaskId && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAssignModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-xl rounded-[3rem] bg-app-card border border-app-border p-8 md:p-10 shadow-2xl overflow-hidden ${language === 'en' ? 'text-left' : 'text-start'}`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <div
                className={`absolute top-0 right-0 h-1.5 w-full ${
                  activeCompanyTab === "adzonaa"
                    ? "bg-amber-500"
                    : activeCompanyTab === "brinkaa"
                      ? "bg-blue-600"
                      : "bg-gray-500"
                }`}
              />
              <h2 className="text-2xl font-black text-app-text mb-1">{t("توزيع المهمة على الكوادر")}</h2>
              <p className="text-app-muted text-xs mb-6 font-bold uppercase tracking-widest">
                {t("اختر الكوادر المكلفة بتنفيذ هذه المهمة من الفريق")}.
              </p>

              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-app-dim mb-2.5 block">{t("أعضاء الفريق")}</label>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                  {allMembers
                    .filter((m) => m.teamId === activeTeamId)
                    .map((member) => {
                      const isSelected = teamTasks
                        .find((t) => t.id === selectedTaskId)
                        ?.assigneeIds?.includes(member.id);
                      
                      return (
                        <button
                          key={member.id}
                          onClick={() => toggleAssignee(member.id)}
                          className={`w-full flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                            isSelected
                              ? activeCompanyTab === "adzonaa"
                                ? "bg-amber-500/5 border-amber-500/30"
                                : activeCompanyTab === "brinkaa"
                                  ? "bg-blue-600/5 border-blue-500/30"
                                  : "bg-gray-500/5 border-gray-500/30"
                              : "bg-app-surface hover:bg-app-bg border-app-border"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-app-surface p-0.5 border border-app-border overflow-hidden">
                              <img
                                src={getAvatarUrl(member.avatar)}
                                className="h-full w-full object-cover rounded-lg"
                                alt=""
                              />
                            </div>
                            <div className="text-start">
                              <p className="font-bold text-sm text-app-text">{member.name}</p>
                              <p className="text-[9px] text-app-muted truncate mt-0.5">{member.email}</p>
                            </div>
                          </div>

                          <div className={`h-6 w-6 rounded-full flex items-center justify-center border-2 transition-all ${
                            isSelected 
                              ? "bg-blue-600 border-blue-600 text-white scale-110" 
                              : "border-app-border bg-app-surface text-transparent"
                          }`}>
                            <Check className="h-3.5 w-3.5" />
                          </div>
                        </button>
                      );
                    })}

                  {allMembers.filter((m) => m.teamId === activeTeamId).length === 0 && (
                    <p className="text-center text-app-muted text-xs font-bold py-8 italic">
                      {t("لا يوجد أعضاء في هذا الفريق حالياً")}.
                    </p>
                  )}
                </div>
              </div>



              {/* Action buttons */}
              <div className="mt-8 flex gap-3 border-t border-app-border/30 pt-6">
                <button
                  onClick={() => setIsAssignModalOpen(false)}
                  className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إغلاق")}
                </button>
                <button
                  onClick={saveTaskDetails}
                  className={`flex-1 h-12 rounded-xl font-black text-xs transition-all shadow-md font-sans ${
                    activeCompanyTab === "adzonaa"
                      ? "bg-amber-500 text-black hover:bg-amber-600"
                      : activeCompanyTab === "brinkaa"
                        ? "bg-blue-600 text-white hover:bg-blue-700"
                        : "bg-gray-500 text-white hover:bg-gray-600"
                  }`}
                >
                  {t("حفظ التوزيع")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL E: Studio Checklist Modal */}
      <AnimatePresence>
        {isChecklistModalOpen && checklistTaskId && activeChecklistTask && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsChecklistModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className={`relative w-full max-w-4xl rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text overflow-y-auto max-h-[90vh] ${language === 'en' ? 'text-left' : 'text-start'} flex flex-col justify-between`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <div>
                {/* Brand glowing top strip */}
                <div className="absolute top-0 right-0 h-2 w-full bg-gradient-to-l from-emerald-500 via-blue-600 to-indigo-600" />
                
                {/* Header info */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-app-border/40 pb-6 mb-6">
                  <div>
                    <div className="flex items-center gap-2">
                      {activeTeamId === "studio" ? (
                        <Palette className="h-6 w-6 text-blue-500" />
                      ) : activeTeamId === "videos" ? (
                        <Video className="h-6 w-6 text-rose-500" />
                      ) : activeTeamId === "content" ? (
                        <FileText className="h-6 w-6 text-amber-500" />
                      ) : (
                        <BarChart className="h-6 w-6 text-indigo-500" />
                      )}
                      <h2 className="text-2xl font-black text-app-text">
                        {activeTeamId === "studio" 
                          ? t("لوحة خطوات استوديو التصاميم (Studio Checklist)") 
                          : activeTeamId === "videos"
                            ? t("لوحة خطوات إنتاج ومونتاج الفيديو (Videos Checklist)")
                            : activeTeamId === "content"
                              ? t("لوحة خطوات كتابة وتخطيط المحتوى (Content Checklist)")
                              : t("لوحة خطوات وإدارة الحملات (Media Buyers Checklist)")}
                      </h2>
                    </div>
                    <p className="text-xs text-app-muted mt-1 font-bold">
                      {t("تتبع تقدم العمل بمشروع العميل")}: <span className="text-blue-500">{(CLIENTS.find(cl => cl.id === activeChecklistTask.clientId)?.name || "Al Marai")}</span> (شركة: {activeCompany?.name})
                    </p>
                  </div>

                  {/* Optional Logo toggle for Team Leaders - Only for Studio */}
                  {activeTeamId === "studio" && (
                    isLeaderForActiveTeam ? (
                      <div className="flex items-center gap-3 bg-app-surface/60 border border-app-border rounded-xl px-4 py-2 self-start md:self-auto select-none">
                        <ToggleLeft 
                          className={`h-6 w-6 cursor-pointer transition-all ${
                            activeChecklistTask.checklist.find((step: any) => step.id === "step2")?.included !== false 
                              ? "text-emerald-500 rotate-180" 
                              : "text-app-muted"
                          }`} 
                          onClick={() => {
                            const currentVal = activeChecklistTask.checklist.find((step: any) => step.id === "step2")?.included !== false;
                            handleToggleLogoIncluded(!currentVal);
                          }}
                        />
                        <span className="text-xs font-black text-app-text">{t("تضمين خطوة الشعار")} (Logo)</span>
                      </div>
                    ) : (
                      <div className="bg-app-surface/40 border border-app-border rounded-xl px-4 py-2 text-xs font-bold text-app-dim">
                        حالة اللوجو: {activeChecklistTask.checklist.find((step: any) => step.id === "step2")?.included !== false ? t("مطلوب") : "غير مطلوب لمشروع هذا العميل"}
                      </div>
                    )
                  )}
                </div>

                {/* Progress bar */}
                <div className="bg-app-surface/50 border border-app-border/40 rounded-[2rem] p-6 mb-6 relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-3">
                    <div>
                      <span className="text-xs font-black uppercase text-app-dim tracking-widest block">{t("مؤشر الإنجاز الإجمالي")}:</span>
                      <strong className="text-2xl font-black text-app-text block mt-1">
                        {activeChecklistStats.completed} {t("من")} {activeChecklistStats.total} خطوة مكتملة ({activeChecklistStats.percentage}%)
                      </strong>
                    </div>

                    {activeChecklistStats.percentage === 100 && (
                      <div className="bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-xl px-4 py-2 font-black text-xs animate-bounce font-sans shrink-0 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4.5 w-4.5" />
                        🎉 {t("تم إنجاز المشروع بالكامل بنجاح")}!
                      </div>
                    )}
                  </div>
                  
                  {/* Visual Bar */}
                  <div className="h-3 w-full bg-app-surface rounded-full overflow-hidden border border-app-border/20">
                    <div 
                      className="h-full bg-gradient-to-l from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                      style={{ width: `${activeChecklistStats.percentage}%` }}
                    />
                  </div>
                </div>

                {isReviewOnlyRole && (
                  <div className="mb-6 rounded-2xl border border-amber-500/20 bg-amber-500/10 px-5 py-4 text-xs font-bold text-amber-500">
                    {language === "en"
                      ? "Review mode: you can monitor checklist progress here, then approve the task or request a new revision task when the work is ready."
                      : "وضع المراجعة: يمكنك متابعة تقدم الخطوات هنا فقط، ثم اعتماد المهمة أو طلب تاسك تعديل جديدة عند انتهاء العمل."}
                  </div>
                )}

                {/* Checklist Main List */}
                <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-1 custom-scrollbar">
                  {activeChecklistTask.checklist.map((step: ChecklistItem) => {
                    const isLogoStep = step.id === "step2";
                    const isStepExcluded = isLogoStep && step.included === false;
                    const hasSubItems = step.subItems && step.subItems.length > 0;
                    const isExpanded = expandedStepId === step.id;

                    return (
                      <div 
                        key={step.id}
                        className={`rounded-3xl border transition-all ${
                          isStepExcluded
                            ? "border-app-border bg-app-surface/20 opacity-40 select-none"
                            : step.completed
                              ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                              : "border-app-border bg-app-surface/30 hover:border-app-muted/30"
                        }`}
                      >
                        {/* Step Card Header */}
                        <div 
                          onClick={() => {
                            if (isStepExcluded) return;
                            setExpandedStepId(isExpanded ? null : step.id);
                          }}
                          className={`p-5 flex items-center justify-between gap-4 ${isStepExcluded ? "cursor-not-allowed" : "cursor-pointer"}`}
                        >
                          <div className="flex items-center gap-3">
                            {/* Visual indicator checkbox/circle */}
                            <div 
                              onClick={(e) => {
                                if (isStepExcluded) return;
                                e.stopPropagation();
                                if (!canUseChecklistControls) return;
                                handleStepCheckboxClick(step.id, null);
                              }}
                              className={`h-6 w-6 rounded-full flex items-center justify-center border transition-all ${
                                isStepExcluded
                                  ? "border-app-border text-transparent"
                                  : step.completed
                                    ? `bg-emerald-500 border-emerald-500 text-white ${canUseChecklistControls ? "cursor-pointer" : "cursor-default"}`
                                    : hasSubItems
                                      ? `border-blue-500/30 bg-blue-500/5 text-transparent ${canUseChecklistControls ? "cursor-pointer" : "cursor-default"}`
                                      : `border-app-border bg-app-surface text-transparent ${canUseChecklistControls ? "hover:border-blue-500 cursor-pointer" : "cursor-default"}`
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </div>

                            <div>
                              <h3 className="font-bold text-sm text-app-text flex items-center gap-2">
                                {getChecklistDisplayText(step.name, language)}
                                {isStepExcluded && (
                                  <span className="text-[9px] font-black bg-app-surface border border-app-border text-app-dim px-2 py-0.5 rounded-lg font-sans">
                                    {t("غير مطلوب")}
                                  </span>
                                )}
                              </h3>
                              <span className="text-[10px] text-app-dim font-bold font-mono">{t("مدة العمل")}: {step.duration}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            {step.completed && step.completedBy && (
                              <div className="hidden sm:flex items-center gap-2 bg-emerald-500/5 border border-emerald-500/20 px-3 py-1 rounded-xl text-[9px] font-black text-emerald-500 shrink-0 font-sans">
                                <img
                                  src={getAvatarUrl(step.completedBy.avatar)}
                                  className="h-4.5 w-4.5 rounded-full object-cover border border-emerald-500/20"
                                  alt=""
                                />
                                <span>{t("أنجزها")} {step.completedBy.name}</span>
                              </div>
                            )}
                            
                            {hasSubItems && (
                              <ChevronDown className={`h-4.5 w-4.5 text-app-muted transition-transform duration-200 ${isExpanded ? "rotate-180 text-blue-500" : ""}`} />
                            )}
                          </div>
                        </div>

                        {/* Collapsible Sub-Checklists */}
                        {hasSubItems && isExpanded && !isStepExcluded && (
                          <div className="border-t border-app-border/30 bg-app-surface/20 p-5 space-y-3.5 rounded-b-3xl">
                            <span className="text-[9px] font-black uppercase text-app-dim tracking-wider block mb-2 font-mono">{t("الخطوات التفصيلية للتنفيذ")}:</span>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {step.subItems?.map((sub) => (
                                <div 
                                  key={sub.id}
                                  onClick={() => {
                                    if (!canUseChecklistControls) return;
                                    handleStepCheckboxClick(step.id, sub.id);
                                  }}
                                  className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-4 select-none ${
                                    sub.completed
                                      ? "bg-emerald-500/[0.04] border-emerald-500/30"
                                      : `bg-app-card border-app-border ${canUseChecklistControls ? "hover:bg-app-card2" : ""}`
                                  } ${canUseChecklistControls ? "cursor-pointer" : "cursor-default"}`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={`h-5 w-5 rounded-full flex items-center justify-center border transition-all ${
                                      sub.completed 
                                        ? "bg-emerald-500 border-emerald-500 text-white" 
                                        : `border-app-border bg-app-surface text-transparent ${canUseChecklistControls ? "hover:border-emerald-500" : ""}`
                                    }`}>
                                      <Check className="h-3 w-3" />
                                    </div>
                                    <div>
                                      <p className="font-bold text-xs text-app-text">{getChecklistDisplayText(sub.name, language)}</p>
                                      <span className="text-[9px] text-app-dim font-bold font-mono">{t("المدة")}: {sub.duration}</span>
                                    </div>
                                  </div>

                                  {sub.completed && sub.completedBy && (
                                    <div className="flex flex-col items-end text-left shrink-0">
                                      <div className="flex items-center gap-1">
                                        <img
                                          src={getAvatarUrl(sub.completedBy.avatar)}
                                          className="h-4.5 w-4.5 rounded-full object-cover border border-emerald-500/20 bg-app-surface"
                                          alt=""
                                        />
                                        <span className="text-[9px] font-black text-app-text">{sub.completedBy.name}</span>
                                      </div>
                                      <span className="text-[8px] text-app-dim mt-0.5 font-mono">{sub.completedAt}</span>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-8 flex gap-3 border-t border-app-border/40 pt-6">
                <button
                  onClick={() => setIsChecklistModalOpen(false)}
                  className="w-full h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إغلاق لوحة التدقيق والمتابعة")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL G: Step Completer Member Picker (Dropdown inline simulation) */}
      <AnimatePresence>
        {isCompleterPickerOpen && activeChecklistTask && pickerStepId && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCompleterPickerOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className={`relative w-full max-w-md rounded-[2.5rem] border border-app-border bg-app-card p-8 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'}`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h3 className="text-xl font-black text-app-text mb-2 flex items-center gap-2">
                <UserCheck className="h-5.5 w-5.5 text-blue-500 animate-bounce" />
                {t("من قام بإنجاز هذه الخطوة؟")}
              </h3>
              <p className="text-xs text-app-muted mb-6 font-bold">
                {t("يرجى اختيار العضو الفعلي الذي أتم العمل لإسناد الجهد والتوقيت له")}.
              </p>

              <div className="space-y-4">
                {/* Section 1: Assigned members for this task */}
                <div>
                  <span className="text-[10px] font-black uppercase text-app-dim tracking-wider block mb-2 font-mono">{t("الكوادر المكلفة بالمشروع")}:</span>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                    {allMembers
                      .filter(m => (activeChecklistTask.assigneeIds || []).includes(m.id))
                      .map(member => (
                        <button
                          key={member.id}
                          onClick={() => {
                            performItemToggle(pickerStepId, pickerSubId, member);
                            setIsCompleterPickerOpen(false);
                          }}
                          className="w-full flex items-center gap-3 p-3 rounded-xl border border-app-border bg-app-surface hover:bg-app-bg transition-all text-start group"
                        >
                          <div className="h-8 w-8 rounded-lg overflow-hidden border border-app-border bg-app-card">
                            <img src={getAvatarUrl(member.avatar)} className="w-full h-full object-cover" alt="" />
                          </div>
                          <span className="font-bold text-xs text-app-text group-hover:text-blue-500 transition-colors">{member.name}</span>
                        </button>
                      ))}

                    {allMembers.filter(m => (activeChecklistTask.assigneeIds || []).includes(m.id)).length === 0 && (
                      <p className="text-[10px] text-app-muted italic">{t("لا يوجد مكلفين مسندين للمشروع حالياً")}.</p>
                    )}
                  </div>
                </div>

                {/* Section 2: Option to choose other team members */}
                <div className="border-t border-app-border/40 pt-4">
                  {!showAllTeamInPicker ? (
                    <button
                      onClick={() => setShowAllTeamInPicker(true)}
                      className="w-full h-10 rounded-xl bg-app-surface hover:bg-app-bg border border-dashed border-app-border text-[10px] font-black text-blue-500 uppercase transition-all"
                    >
                      + {t("اختيار كادر آخر من الفريق")}
                    </button>
                  ) : (
                    <div>
                      <span className="text-[10px] font-black uppercase text-app-dim tracking-wider block mb-2 font-mono">{t("أعضاء الفريق الآخرين")}:</span>
                      <div className="space-y-2 max-h-36 overflow-y-auto pr-1 custom-scrollbar">
                        {allMembers
                          .filter(m => m.teamId === activeTeamId && !(activeChecklistTask.assigneeIds || []).includes(m.id))
                          .map(member => (
                            <button
                              key={member.id}
                              onClick={() => {
                                performItemToggle(pickerStepId, pickerSubId, member);
                                setIsCompleterPickerOpen(false);
                              }}
                              className="w-full flex items-center gap-3 p-3 rounded-xl border border-app-border bg-app-surface hover:bg-app-bg transition-all text-start group"
                            >
                              <div className="h-8 w-8 rounded-lg overflow-hidden border border-app-border bg-app-card">
                                <img src={getAvatarUrl(member.avatar)} className="w-full h-full object-cover" alt="" />
                              </div>
                              <span className="font-bold text-xs text-app-text group-hover:text-blue-500 transition-colors">{member.name}</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Form Cancel Actions */}
              <div className="flex gap-3 border-t border-app-border/40 pt-6 mt-6">
                <button
                  onClick={() => setIsCompleterPickerOpen(false)}
                  className="w-full h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إلغاء")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL C: Profile Preview Modal */}
      <AnimatePresence>
        {isProfileModalOpen && selectedMember && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsProfileModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg rounded-[3rem] border border-app-border bg-app-card p-10 shadow-2xl text-app-text overflow-y-auto max-h-[90vh] text-center"
            >
              <div className="flex flex-col items-center gap-6">
                <div className="h-28 w-28 rounded-[2rem] bg-gradient-to-br from-blue-500 to-indigo-600 p-0.5 shadow-xl">
                  <div className="h-full w-full rounded-[1.85rem] bg-app-surface p-1">
                    <img
                      src={getAvatarUrl(selectedMember.avatar)}
                      className="h-full w-full rounded-[1.6rem] object-cover"
                      alt=""
                    />
                  </div>
                </div>
                <div>
                  <h2 className="text-2xl font-black text-app-text">{selectedMember.name}</h2>
                  <p className="text-blue-500 font-bold text-xs uppercase tracking-widest mt-1">
                    {selectedMember.role === UserRole.CEO ? t("CEO / كل الأقسام") :
                     selectedMember.role === UserRole.ACCOUNT_MANAGER ? t("مدير حسابات / كل الأقسام") :
                     `${selectedMember.teamName} - ${selectedMember.role === UserRole.TEAM_LEADER ? t("مسئول الفريق") : "عضو بالفريق"}`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 w-full mt-6">
                  <div className="bg-app-surface/60 p-4 rounded-2xl border border-app-border text-start">
                    <p className="text-[10px] font-black text-app-dim uppercase tracking-widest mb-1 font-mono">{t("البريد الإلكتروني")}</p>
                    <p className="font-bold text-xs truncate text-app-text">{selectedMember.email}</p>
                  </div>
                  <div className="bg-app-surface/60 p-4 rounded-2xl border border-app-border text-start">
                    <p className="text-[10px] font-black text-app-dim uppercase tracking-widest mb-1 font-mono">{t("الدور في الفريق")}</p>
                    <p className="font-bold text-xs text-app-text">
                      {getRoleLabel(selectedMember.role)}
                    </p>
                  </div>
                </div>



                {/* Member Management */}
                {canManageTeamStructure && (
                  <div className="w-full border-t border-app-border/40 pt-6 mt-4 space-y-5 text-start">
                    <span className="text-[10px] font-black uppercase text-app-dim tracking-wider block">{t("إدارة حساب الكادر")}:</span>
                    {(selectedMember.role === UserRole.TEAM_MEMBER || selectedMember.role === UserRole.TEAM_LEADER) && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-app-muted block">{t("تعديل دور العضو")}</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateSelectedMemberRole(UserRole.TEAM_MEMBER)}
                            className={`h-10 rounded-xl border text-xs font-black transition-all ${
                              selectedMember.role === UserRole.TEAM_MEMBER
                                ? "bg-app-btn-bg text-app-btn-text border-app-btn-bg"
                                : "bg-app-surface text-app-text border-app-border hover:bg-app-bg"
                            }`}
                          >
                            {t("عضو فريق")}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateSelectedMemberRole(UserRole.TEAM_LEADER)}
                            className={`h-10 rounded-xl border text-xs font-black transition-all ${
                              selectedMember.role === UserRole.TEAM_LEADER
                                ? "bg-app-btn-bg text-app-btn-text border-app-btn-bg"
                                : "bg-app-surface text-app-text border-app-border hover:bg-app-bg"
                            }`}
                          >
                            {t("مسئول تيم")}
                          </button>
                        </div>
                      </div>
                    )}
                    
                    {/* Reset Password */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-app-muted block">{t("تغيير كلمة المرور")}</label>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          placeholder={t("كلمة المرور الجديدة...")}
                          value={resetPasswordVal}
                          onChange={(e) => setResetPasswordVal(e.target.value)}
                          className="flex-1 h-10 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/50 transition-all"
                        />
                        <button
                          onClick={handleResetPassword}
                          className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all cursor-pointer"
                        >
                          {t("تحديث")}
                        </button>
                      </div>
                    </div>

                    {/* Archive & Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-4 bg-app-surface/40 p-4 rounded-2xl border border-app-border">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-app-text">{t("حالة الأرشفة")}:</span>
                        <button
                          onClick={handleToggleArchiveMember}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all border cursor-pointer ${
                            selectedMember.isArchived
                              ? "bg-amber-500/10 text-amber-500 border-amber-500/30"
                              : "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                          }`}
                        >
                          {selectedMember.isArchived ? t("📁 مؤرشف (تنشيط)") : "🟢 نشط (أرشفة)"}
                        </button>
                      </div>

                      <button
                        onClick={handleDeleteMember}
                        className="h-9 px-4 rounded-lg bg-rose-600/10 hover:bg-rose-600 text-rose-500 hover:text-white border border-rose-500/20 text-[10px] font-black transition-all cursor-pointer flex items-center gap-1"
                      >
                        🗑️ {t("حذف العضو نهائياً")}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setIsProfileModalOpen(false)}
                  className="mt-4 w-full h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إغلاق نافذة التفاصيل")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL D: Send Message Modal */}
      <AnimatePresence>
        {showLegacyMessageModal && isMessageModalOpen && selectedMember && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMessageModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-lg rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'}`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <div className="flex items-center gap-4 mb-6 border-b border-app-border/40 pb-4">
                <div className="h-14 w-14 rounded-xl bg-app-surface border border-app-border overflow-hidden">
                  <img
                    src={getAvatarUrl(selectedMember.avatar)}
                    className="w-full h-full object-cover"
                    alt=""
                  />
                </div>
                <div>
                  <h3 className="font-black text-xl text-app-text">
                    {t("مراسلة الكادر")} {selectedMember.name}
                  </h3>
                  <p className="text-[10px] text-app-muted uppercase tracking-widest font-mono">
                    {t("تواصل آمن ومباشر داخلي")}
                  </p>
                </div>
              </div>
              <textarea
                placeholder={t("اكتب رسالتك وتفاصيل التكليف الفورية هنا...")}
                className="w-full h-32 bg-app-surface border border-app-border rounded-2xl p-4 text-xs font-bold text-app-text outline-none focus:border-blue-500/50 resize-none mb-6 shadow-inner"
              />
              <div className="flex gap-4">
                <button
                  onClick={() => setIsMessageModalOpen(false)}
                  className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={() => {
                    showAlert(t("تم إرسال الرسالة بنجاح للمستخدم."));
                    setIsMessageModalOpen(false);
                  }}
                  className="flex-1 h-12 rounded-xl bg-blue-600 text-white font-black hover:bg-blue-700 shadow-md shadow-blue-600/20 transition-all font-sans"
                >
                  {t("إرسال الرسالة الآن")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: Weekly Auto Generate Choice */}
      <AnimatePresence>
        {amAutoGenChoiceMode && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setAmAutoGenChoiceMode(null);
                setAmAutoGenEnableAction(null);
              }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              className="relative w-full max-w-3xl rounded-[2rem] border border-app-border bg-app-card p-7 shadow-2xl text-app-text"
              dir="ltr"
            >
              <h3 className="text-lg font-black text-app-text">
                {amAutoGenChoiceMode === 'disable' ? 'Stop automatic weekly report?' : 'Start automatic weekly report?'}
              </h3>
              <p className="mt-2 text-xs font-bold leading-relaxed text-app-muted">
                {amAutoGenChoiceMode === 'disable'
                  ? 'Choose whether to keep the generated rows and continue manually, or clear everything and start manual from empty.'
                  : 'Choose whether to replace the current manual rows with a live automatic report, or keep current rows and import automatic rows for the selected period. Leave the end date empty to continue to the latest daily reports.'}
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {amAutoGenChoiceMode === 'disable' ? (
                  <>
                    <button
                      type="button"
                      onClick={handleConfirmAMAutoGenToggleKeep}
                      className="min-h-12 rounded-xl bg-app-btn-bg px-4 py-3 text-xs font-black text-app-btn-text transition-all hover:bg-app-btn-hover"
                    >
                      Keep rows and edit manual
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmAMAutoGenToggleClear}
                      className="min-h-12 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-black text-rose-500 transition-all hover:bg-rose-500/15"
                    >
                      Clear rows and edit manual
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleConfirmAMAutoGenEnableReplace}
                      className="min-h-16 rounded-xl border border-app-border bg-app-surface px-4 py-3 text-start text-xs font-black text-app-text transition-all hover:bg-app-bg"
                    >
                      Delete all + live auto
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmAutoGenEnableAction('replace-period')}
                      className={`min-h-16 rounded-xl border px-4 py-3 text-start text-xs font-black transition-all ${
                        amAutoGenEnableAction === 'replace-period'
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400'
                          : 'border-app-border bg-app-surface text-app-text hover:bg-app-bg'
                      }`}
                    >
                      Delete all + import period
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmAutoGenEnableAction('keep-period')}
                      className={`min-h-16 rounded-xl border px-4 py-3 text-start text-xs font-black transition-all ${
                        amAutoGenEnableAction === 'keep-period'
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-400'
                          : 'border-app-border bg-app-surface text-app-text hover:bg-app-bg'
                      }`}
                    >
                      Keep current + import period
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmAMAutoGenEnableKeepLive}
                      className="min-h-16 rounded-xl border border-app-border bg-app-surface px-4 py-3 text-start text-xs font-black text-app-text transition-all hover:bg-app-bg"
                    >
                      Keep current + continue latest
                    </button>
                  </>
                )}
              </div>

              {amAutoGenChoiceMode === 'enable' && (amAutoGenEnableAction === 'replace-period' || amAutoGenEnableAction === 'keep-period') && (
                <div className="mt-5 rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-app-dim">
                        Period from
                      </label>
                      <input
                        type="date"
                        value={amWeeklyFrom}
                        onChange={(event) => setAmWeeklyFrom(event.target.value)}
                        className="h-11 w-full rounded-xl border border-app-border bg-app-card px-3 text-xs font-bold text-app-text outline-none focus:border-indigo-500/50"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-app-dim">
                        Period to
                      </label>
                      <input
                        type="date"
                        value={amWeeklyTo}
                        onChange={(event) => setAmWeeklyTo(event.target.value)}
                        className="h-11 w-full rounded-xl border border-app-border bg-app-card px-3 text-xs font-bold text-app-text outline-none focus:border-indigo-500/50"
                      />
                    </div>
                  </div>
                  <p className="mt-3 text-[10px] font-bold leading-relaxed text-app-muted">
                    Start only imports from that date to latest. End only imports from first report to that date, then continues latest. Start and end imports that range, then continues latest.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleConfirmAMAutoGenEnableWithPeriod(amAutoGenEnableAction)}
                    className="mt-4 h-11 w-full rounded-xl bg-app-btn-bg text-xs font-black text-app-btn-text transition-all hover:bg-app-btn-hover"
                  >
                    Apply selected period
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setAmAutoGenChoiceMode(null);
                  setAmAutoGenEnableAction(null);
                }}
                className="mt-3 h-11 w-full rounded-xl border border-app-border bg-app-surface text-xs font-black text-app-text transition-all hover:bg-app-bg"
              >
                Cancel
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL G: Add Media Buyer Report */}
      <AnimatePresence>
        {isAddReportModalOpen && (() => {
          const reportCompanyClients = CLIENTS.filter((c) => c.companyId === reportCompanyTab);
          const targetClientId = reportClientId === "all" ? reportCompanyClients[0]?.id : reportClientId;
          const budgetKey = targetClientId ? `${reportCompanyTab}_${targetClientId}` : "";
          const clientBudgetVal = budgetKey ? clientBudgets[budgetKey] : null;
          const targetCurrency = clientBudgetVal ? clientBudgetVal.currency : "USD";

          return (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsAddReportModalOpen(false)}
                className="absolute inset-0 bg-black/80 backdrop-blur-md"
              />
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                className="relative w-full max-w-xl rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text text-left overflow-y-auto max-h-[90vh]"
                dir="ltr"
              >
                <h2 className="text-2xl font-black text-app-text mb-2 flex items-center gap-2 justify-start">
                  <span className="p-2 bg-indigo-500/10 rounded-xl text-indigo-500">📈</span>
                  Add Campaign Report
                </h2>
                <p className="text-app-muted text-xs mb-6 font-bold font-sans">
                  Enter details of campaign results, cost and spent amount to track client budgets.
                </p>

                <div className="space-y-5">
                  {/* Day/Date and Ad Name */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="col-span-1">
                      <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{language === 'en' ? 'Day' : 'اليوم'}</label>
                      <input
                        type="date"
                        value={newReportDay}
                        onChange={(e) => setNewReportDay(e.target.value)}
                        className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50 font-mono"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{language === 'en' ? 'Ad Name' : 'اسم الإعلان'}</label>
                      <input
                        type="text"
                        value={newReportAdName}
                        onChange={(e) => setNewReportAdName(e.target.value)}
                        placeholder="e.g. Sales Campaign..."
                        className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50"
                      />
                    </div>
                  </div>

                  {/* Action */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{language === 'en' ? 'Action' : 'الإجراء'}</label>
                    <select
                      value={newReportAction}
                      onChange={(e) => setNewReportAction(e.target.value)}
                      className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50"
                    >
                      <option value="">— Action —</option>
                      <option value="Closed">{language === 'en' ? 'Closed' : 'مغلق'}</option>
                      <option value="New Creative">{language === 'en' ? 'New Creative' : 'تصميم جديد'}</option>
                      <option value="New Copy Write">{language === 'en' ? 'New Copy' : 'نص إعلاني جديد'}</option>
                      <option value="Budget">{language === 'en' ? 'Budget' : 'الميزانية'}</option>
                    </select>
                  </div>

                  {/* Ad Type */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{language === 'en' ? 'Ad Type' : 'نوع الإعلان'}</label>
                    <div className="flex flex-wrap gap-2">
                      {['Page like', 'Visit profile', 'Engagement', 'Send messages', 'Whatsapp campaign', 'Lead generation'].map((type) => {
                        const selectedAdTypes = newReportAdType
                          ? newReportAdType.split(",").map((item) => item.trim()).filter(Boolean)
                          : [];
                        const isSelected = selectedAdTypes.includes(type);
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => {
                              const nextTypes = isSelected
                                ? selectedAdTypes.filter((item) => item !== type)
                                : [...selectedAdTypes, type];
                              setNewReportAdType(nextTypes.join(", "));
                            }}
                            className={`h-10 px-4 rounded-xl border text-xs font-black transition-all ${
                              isSelected
                                ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400'
                                : 'bg-app-surface border-app-border text-app-muted hover:text-app-text'
                            }`}
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Platforms Selector (Multi-select) */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{language === 'en' ? 'Platforms' : 'المنصات'}</label>
                    <div className="flex flex-wrap gap-2">
                      {['facebook', 'TikTok', 'insta', 'youtube', 'whats app'].map((platform) => {
                        const isSelected = newReportPlatforms.includes(platform);
                        return (
                          <button
                            key={platform}
                            type="button"
                            onClick={() => {
                              if (isSelected) {
                                setNewReportPlatforms(newReportPlatforms.filter(p => p !== platform));
                              } else {
                                setNewReportPlatforms([...newReportPlatforms, platform]);
                              }
                            }}
                            className={`h-10 px-4 rounded-xl border text-xs font-black transition-all ${
                              isSelected 
                                ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400' 
                                : 'bg-app-surface border-app-border text-app-muted hover:text-app-text'
                            }`}
                          >
                            {platform}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {/* Results */}
                    <div>
                      <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">{language === 'en' ? 'Results' : 'النتائج'}</label>
                      <input
                        type="number"
                        step="any"
                        value={newReportResults}
                        onChange={(e) => {
                          const value = e.target.value;
                          setNewReportResults(value);
                          if (!newReportAmountSpentManual) {
                            setNewReportAmountSpent(String(calculateAmountSpent(value, newReportCostPerResult)));
                          }
                        }}
                        placeholder="0"
                        className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50 font-mono text-left"
                        dir="ltr"
                      />
                    </div>

                    {/* Cost/Result */}
                    <div>
                      <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">Cost/Result ({targetCurrency === "USD" ? "$" : "EGP"})</label>
                      <input
                        type="number"
                        step="any"
                        value={newReportCostPerResult}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewReportCostPerResult(val);
                          if (!newReportAmountSpentManual) {
                            setNewReportAmountSpent(String(calculateAmountSpent(newReportResults, val)));
                          }
                        }}
                        placeholder="0.0"
                        className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50 font-mono text-left"
                        dir="ltr"
                      />
                    </div>

                    {/* Amount Spent */}
                    <div>
                      <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">Amount Spent ({targetCurrency === "USD" ? "$" : "EGP"})</label>
                      <input
                        type="number"
                        step="any"
                        value={newReportAmountSpent}
                        onChange={(e) => {
                          setNewReportAmountSpentManual(true);
                          setNewReportAmountSpent(e.target.value);
                        }}
                        placeholder="0.0"
                        className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50 font-mono text-left"
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 mt-8">
                  <button
                    onClick={() => setIsAddReportModalOpen(false)}
                    className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddMediaBuyerReport}
                    className="flex-1 h-12 rounded-xl bg-indigo-600 text-white font-black hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition-all font-sans"
                  >
                    Save Report
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* MODAL H: Set Client Budget */}
      <AnimatePresence>
        {isSetBudgetModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSetBudgetModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-md rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'}`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-2xl font-black text-app-text mb-2 flex items-center gap-2">
                ⚙️ {t("ضبط ميزانية العميل المعتمدة")}
              </h2>
              <p className="text-app-muted text-xs mb-6 font-bold font-sans">
                {t("قم بتحديد الميزانية الإجمالية المخصصة للعميل والعملة المعتمدة لمطابقة التقارير معها")}.
              </p>

              <div className="space-y-5">
                {/* Budget Amount */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">
                    {t("الميزانية المعتمدة")}
                  </label>
                  <input
                    type="number"
                    value={budgetInputAmount}
                    onChange={(e) => setBudgetInputAmount(e.target.value)}
                    placeholder="0.0"
                    className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50 font-mono text-left"
                    dir="ltr"
                  />
                </div>

                {/* Currency select */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-2.5 block">
                    {t("العملة المعتمدة")}
                  </label>
                  <select
                    value={budgetInputCurrency}
                    onChange={(e) => setBudgetInputCurrency(e.target.value as 'USD' | 'EGP')}
                    className="w-full h-12 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-blue-500/50"
                  >
                    <option value="USD">{t("دولار أمريكي")} (USD $)</option>
                    <option value="EGP">{t("جنيه مصري")} (EGP ج.م)</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={() => setIsSetBudgetModalOpen(false)}
                  className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleSaveClientBudget}
                  className="flex-1 h-12 rounded-xl bg-indigo-600 text-white font-black hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition-all font-sans"
                >
                  {t("حفظ الميزانية")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL J: Add/Edit Analysis Snapshot Record */}
      <AnimatePresence>
        {isAnalysisModalOpen && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAnalysisModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-2xl rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'} overflow-y-auto max-h-[90vh] custom-scrollbar`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <h2 className="text-2xl font-black text-app-text mb-2 flex items-center gap-2">
                📂 {editingAnalysisRecord ? t("تعديل سجل تحليل تاريخي") : t("إضافة سجل تحليل تاريخي يدوي")}
              </h2>
              <p className="text-app-muted text-xs mb-6 font-bold font-sans">
                {t("أدخل أو حدّث تفاصيل سجل التتبع التاريخي للمهمة")}.
              </p>

              <div className="space-y-4 text-xs font-bold text-app-text">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Task NO */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("رقم الطلب")} (NO)</label>
                    <input
                      type="text"
                      value={analysisFormTaskId}
                      onChange={(e) => setAnalysisFormTaskId(e.target.value)}
                      placeholder={t("t1 أو 1")}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-purple-500/50 font-mono"
                    />
                  </div>

                  {/* Task Title */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("عنوان المهمة")} (Type Of Task)</label>
                    <input
                      type="text"
                      value={analysisFormTitle}
                      onChange={(e) => setAnalysisFormTitle(e.target.value)}
                      placeholder={t("أدخل عنوان/نوع المهمة...")}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-purple-500/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {/* Company */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("الشركة")}</label>
                    <select
                      value={analysisFormCompanyId}
                      onChange={(e) => {
                        setAnalysisFormCompanyId(e.target.value);
                        // Auto reset client to first client of new company
                        const compClients = CLIENTS.filter(c => c.companyId === e.target.value);
                        if (compClients.length > 0) {
                          setAnalysisFormClientId(compClients[0].id);
                        }
                      }}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 font-bold text-app-text outline-none focus:border-purple-500/50 text-start"
                    >
                      {COMPANIES.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Client */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("العميل")}</label>
                    <select
                      value={analysisFormClientId}
                      onChange={(e) => setAnalysisFormClientId(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 font-bold text-app-text outline-none focus:border-purple-500/50 text-start"
                    >
                      {CLIENTS.filter(c => c.companyId === analysisFormCompanyId).map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Department */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("القسم")} (Department)</label>
                    <select
                      value={analysisFormTeamId}
                      onChange={(e) => {
                        setAnalysisFormTeamId(e.target.value);
                        // Reset assignees for department
                        setAnalysisFormAssignedToIds([]);
                      }}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 font-bold text-app-text outline-none focus:border-purple-500/50 text-start"
                    >
                      {TEAMS.filter(t => ["studio", "videos", "content", "media-buyers", "data-analysis"].includes(t.id)).map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Account Manager */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("الاكونت مانجر المسئول")}</label>
                    <select
                      value={analysisFormAMId}
                      onChange={(e) => setAnalysisFormAMId(Number(e.target.value))}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 font-bold text-app-text outline-none focus:border-purple-500/50 text-start"
                    >
                      {allMembers.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.role === UserRole.CEO ? 'CEO' :
                                    m.role === UserRole.ACCOUNT_MANAGER ? t('مدير حسابات') :
                                    m.teamName || getRoleLabel(m.role)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* AM Receive Status */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("حالة استلام الاكونت مانجر")} (AM Status)</label>
                    <select
                      value={analysisFormAmReceiveStatus}
                      onChange={(e) => setAnalysisFormAmReceiveStatus(e.target.value as any)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-3 font-bold text-app-text outline-none focus:border-purple-500/50 text-start"
                    >
                      <option value="Pending">Pending ({t("قيد الانتظار")})</option>
                      <option value="Approved">Approved ({t("مقبول ومعتمد")})</option>
                      <option value="Needs Review">Needs Review ({t("يحتاج مراجعة")})</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Request Date (CreatedAt) */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("وقت طلب المهمة")} (Request Date)</label>
                    <input
                      type="datetime-local"
                      value={analysisFormCreatedAt}
                      onChange={(e) => setAnalysisFormCreatedAt(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-purple-500/50 font-mono text-start"
                    />
                  </div>

                  {/* Deadline */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("الديدلاين")} (Deadline)</label>
                    <input
                      type="datetime-local"
                      value={analysisFormDeadline}
                      onChange={(e) => setAnalysisFormDeadline(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-purple-500/50 font-mono text-start"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Start Date */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("بدايه العمل")} (Start Task)</label>
                    <input
                      type="datetime-local"
                      value={analysisFormStartTaskDate}
                      onChange={(e) => setAnalysisFormStartTaskDate(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-purple-500/50 font-mono text-start"
                    />
                  </div>

                  {/* Receive Date */}
                  <div>
                    <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("وقت التسليم")} (Receive Date)</label>
                    <input
                      type="datetime-local"
                      value={analysisFormReceiveDate}
                      onChange={(e) => setAnalysisFormReceiveDate(e.target.value)}
                      className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 font-bold text-app-text outline-none focus:border-purple-500/50 font-mono text-start"
                    />
                  </div>
                </div>

                {/* Assigned To Crew */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("من اشتغل عليها (تحديد الكوادر من القسم المختار")})</label>
                  <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto border border-app-border bg-app-surface p-3 rounded-xl custom-scrollbar">
                    {allMembers
                      .filter(m => m.teamId === analysisFormTeamId)
                      .map(member => {
                        const isSelected = analysisFormAssignedToIds.includes(member.id);
                        return (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => {
                              if (isSelected) {
                                setAnalysisFormAssignedToIds(analysisFormAssignedToIds.filter(id => id !== member.id));
                              } else {
                                setAnalysisFormAssignedToIds([...analysisFormAssignedToIds, member.id]);
                              }
                            }}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-black transition-all ${
                              isSelected
                                ? "bg-purple-500/10 border-purple-500 text-purple-400"
                                : "bg-app-card border-app-border text-app-muted hover:text-app-text"
                            }`}
                          >
                            <img src={getAvatarUrl(member.avatar)} className="h-4 w-4 rounded-full object-cover" alt="" />
                            <span>{member.name}</span>
                          </button>
                        );
                      })}
                    {allMembers.filter(m => m.teamId === analysisFormTeamId).length === 0 && (
                      <p className="text-[10px] text-app-dim italic">{t("لا يوجد موظفين مسجلين بهذا القسم حالياً")}.</p>
                    )}
                  </div>
                </div>

                {/* Progress / History Notes */}
                <div>
                  <label className="text-[10px] font-black uppercase text-app-dim mb-1.5 block">{t("ملاحظات ونسخة العمل")} (Notes)</label>
                  <textarea
                    value={analysisFormNotes}
                    onChange={(e) => setAnalysisFormNotes(e.target.value)}
                    placeholder={t("مثال: تم إنجاز المهمة وتسليمها للاكونت مانجر للمراجعة...")}
                    className="w-full h-20 bg-app-surface border border-app-border rounded-xl p-3 text-xs font-bold text-app-text outline-none focus:border-purple-500/50 resize-none shadow-inner"
                  />
                </div>
              </div>

              <div className="flex gap-4 border-t border-app-border/40 pt-6 mt-6">
                <button
                  onClick={() => setIsAnalysisModalOpen(false)}
                  className="flex-1 h-12 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all"
                >
                  {t("إلغاء")}
                </button>
                <button
                  onClick={handleSaveAnalysisRecord}
                  className="flex-1 h-12 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black shadow-lg shadow-purple-500/20 transition-all font-sans"
                >
                  {editingAnalysisRecord ? t("حفظ التحديثات") : "إضافة السجل التاريخي"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL K: Details Preview of Analysis Snapshot */}
      <AnimatePresence>
        {isAnalysisPreviewOpen && previewingAnalysisRecord && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAnalysisPreviewOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className={`relative w-full max-w-xl rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text ${language === 'en' ? 'text-left' : 'text-start'} overflow-y-auto max-h-[90vh] custom-scrollbar`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-purple-500 via-purple-600 to-indigo-600" />
              
              <div className="flex items-center justify-between border-b border-app-border/40 pb-4 mb-6">
                <div>
                  <span className="text-[10px] font-black text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2.5 py-1 rounded-lg">
                    {t("نسخة")} (Version) {previewingAnalysisRecord.version}
                  </span>
                  <h3 className="font-black text-xl text-app-text mt-2">
                    {t("تفاصيل السجل التاريخي للمهمة")}
                  </h3>
                </div>
                <button
                  onClick={() => setIsAnalysisPreviewOpen(false)}
                  className="text-app-dim hover:text-app-text text-sm font-black"
                >
                  {t("إغلاق")} ✕
                </button>
              </div>

              <div className="space-y-4 text-xs font-bold text-app-text">
                {/* Header overview */}
                <div className="bg-app-surface/60 p-4 rounded-2xl border border-app-border space-y-2">
                  <div className="flex justify-between">
                    <span className="text-app-muted">{t("رقم المهمة")} (NO):</span>
                    <span className="text-app-text font-mono font-black">{previewingAnalysisRecord.taskId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-app-muted">{t("عنوان المهمة")}:</span>
                    <span className="text-app-text font-black text-left">{previewingAnalysisRecord.title}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-app-muted">{t("العميل والشركة")}:</span>
                    <span className="text-app-text">
                      {CLIENTS.find(c => c.id === previewingAnalysisRecord.clientId)?.name || previewingAnalysisRecord.clientId}
                      {" - "}
                      {COMPANIES.find(c => c.id === previewingAnalysisRecord.companyId)?.name || previewingAnalysisRecord.companyId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-app-muted">{t("القسم التابع للمهمة")}:</span>
                    <span className="text-app-text">
                      {TEAMS.find(t => t.id === previewingAnalysisRecord.teamId)?.name || previewingAnalysisRecord.teamId}
                    </span>
                  </div>
                </div>

                {/* Team members & AM */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="bg-app-surface/40 p-4 rounded-2xl border border-app-border space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-app-dim block">{t("الاكونت مانجر المسئول")}</span>
                    <p className="text-app-text text-sm">
                      {allMembers.find(m => m.id === previewingAnalysisRecord.accountManagerId)?.name || String(previewingAnalysisRecord.accountManagerId)}
                    </p>
                  </div>
                  <div className="bg-app-surface/40 p-4 rounded-2xl border border-app-border space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-app-dim block">{t("حالة استلام")} AM</span>
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-black tracking-wider ${
                      previewingAnalysisRecord.amReceiveStatus === "Approved"
                        ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                        : previewingAnalysisRecord.amReceiveStatus === "Needs Review"
                          ? "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                          : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                    }`}>
                      {previewingAnalysisRecord.amReceiveStatus}
                    </span>
                  </div>
                </div>

                <div className="bg-app-surface/40 p-4 rounded-2xl border border-app-border space-y-2">
                  <span className="text-[10px] font-black uppercase text-app-dim block">{t("طاقم العمل المسند")} (Crew)</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {previewingAnalysisRecord.assignedToIds.map(id => {
                      const member = allMembers.find(m => m.id === id);
                      return (
                        <div key={id} className="flex items-center gap-1 bg-app-card px-2.5 py-1 rounded-xl border border-app-border text-[11px]">
                          <img src={getAvatarUrl(member?.avatar || "")} className="h-4 w-4 rounded-full object-cover" alt="" />
                          <span>{member?.name || (language === 'en' ? `Staff ${id}` : `${t("كادر")} ${id}`)}</span>
                        </div>
                      );
                    })}
                    {previewingAnalysisRecord.assignedToIds.length === 0 && (
                      <p className="text-[10px] text-app-muted italic">{t("لم يتم إسناد أي كوادر عمل في هذه النسخة")}.</p>
                    )}
                  </div>
                </div>

                {/* Dates Tracking */}
                <div className="bg-app-surface/40 p-4 rounded-2xl border border-app-border space-y-2.5">
                  <span className="text-[10px] font-black uppercase text-app-dim block border-b border-app-border/20 pb-1.5 mb-1.5">{t("مخطط وجدول التواريخ الفعلي")}:</span>
                  
                  <div className="grid grid-cols-2 gap-y-2 text-[11px] font-sans">
                    <div className="flex justify-between pl-4">
                      <span className="text-app-muted">{t("تاريخ طلب المهمة")}:</span>
                      <span className="text-app-text font-mono font-black">
                        {previewingAnalysisRecord.createdAt ? new Date(previewingAnalysisRecord.createdAt).toLocaleString("en-GB") : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-app-muted">{t("الديدلاين المحدد")}:</span>
                      <span className="text-rose-500 font-mono font-black">
                        {previewingAnalysisRecord.deadline ? new Date(previewingAnalysisRecord.deadline).toLocaleString("en-GB") : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between pl-4">
                      <span className="text-app-muted">{t("بدايه العمل الفعلي")}:</span>
                      <span className="text-cyan-500 font-mono font-black">
                        {previewingAnalysisRecord.startTaskDate ? new Date(previewingAnalysisRecord.startTaskDate).toLocaleString("en-GB") : "—"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-app-muted">{t("تاريخ تسليم المهمة")}:</span>
                      <span className="text-emerald-500 font-mono font-black">
                        {previewingAnalysisRecord.receiveDate ? new Date(previewingAnalysisRecord.receiveDate).toLocaleString("en-GB") : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Notes and snapshot details */}
                <div className="bg-app-surface/40 p-4 rounded-2xl border border-app-border space-y-1.5">
                  <span className="text-[10px] font-black uppercase text-app-dim block">{t("ملاحظات ونسخة العمل")} (Notes)</span>
                  <p className="text-app-text leading-relaxed font-black text-start whitespace-pre-line">
                    {previewingAnalysisRecord.notes || t("لا توجد ملاحظات مسجلة.")}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <button
                  onClick={() => setIsAnalysisPreviewOpen(false)}
                  className="w-full h-11 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all text-xs"
                >
                  {t("إغلاق نافذة التفاصيل")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Answers Display Modal for Briefs */}
      <AnimatePresence>
        {selectedBriefSub && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl" dir={language === 'en' ? 'ltr' : 'rtl'}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedBriefSub(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.96, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 15 }}
              className="relative w-full max-w-2xl rounded-[3rem] border border-app-border bg-app-card p-8 md:p-10 shadow-2xl text-app-text text-start overflow-y-auto max-h-[85vh] z-[121]"
            >
              <div>
                <h3 className="text-2xl font-black text-app-text">{t("إجابات البريف")}: {selectedBriefSub.briefTitle}</h3>
                <p className="text-xs text-app-muted mt-1">{t("المقدم من العميل")}: {selectedBriefSub.clientName} في {new Date(selectedBriefSub.submittedAt).toLocaleString('ar-EG')}</p>

                <div className="mt-6 space-y-6 border-t border-app-border/40 pt-6">
                  {Object.entries(selectedBriefSub.answers).map(([key, val]: [string, any]) => {
                    let displayVal = "";
                    if (typeof val === 'object' && val !== null) {
                      displayVal = JSON.stringify(val, null, 2);
                    } else {
                      displayVal = String(val);
                    }

                    return (
                      <div key={key} className="space-y-1.5 p-4 rounded-xl bg-app-surface/45 border border-app-border/40 text-start">
                        <label className="text-[10px] font-black uppercase tracking-wider text-app-dim block">
                          {t("حقل إجابة")}: {key.replace(/_/g, " ").toUpperCase()}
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
                    onClick={() => setSelectedBriefSub(null)}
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

      {/* MODAL L: Postpone Deadline Modal */}
      <AnimatePresence>
        {isPostponeModalOpen && postponeTaskId && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsPostponeModalOpen(false); setPostponeTaskId(null); }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className={`relative w-full max-w-md bg-app-card border border-app-border rounded-[2.5rem] p-8 shadow-2xl space-y-6 ${language === 'en' ? 'text-left' : 'text-start'} font-sans`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <div>
                <h3 className="font-extrabold text-lg text-app-text flex items-center gap-2">
                  <span className="p-2 bg-amber-500/10 rounded-xl text-amber-500">⏰</span>
                  {t("تأجيل موعد تسليم المهمة")}
                </h3>
                <p className="text-xs text-app-muted mt-2 leading-relaxed">
                  {t("تحديد ديدلاين جديد للمهمة. سيقوم النظام بحساب الساعات الإضافية المؤجلة وتوثيق من قام بالإجراء")}.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-app-dim block">{t("الموعد النهائي الجديد")}:</label>
                <input
                  type="datetime-local"
                  value={postponeDeadline}
                  onChange={(e) => setPostponeDeadline(e.target.value)}
                  className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-amber-500/50 transition-all cursor-pointer"
                />
              </div>

              <div className="flex gap-3 pt-4 border-t border-app-border/30">
                <button
                  type="button"
                  onClick={() => { setIsPostponeModalOpen(false); setPostponeTaskId(null); }}
                  className="flex-1 h-11 rounded-xl bg-app-surface border border-app-border text-app-text font-black hover:bg-app-bg transition-all cursor-pointer text-xs"
                >
                  {t("إلغاء")}
                </button>
                <button
                  type="button"
                  onClick={confirmPostpone}
                  className="flex-1 h-11 rounded-xl bg-amber-500 text-black font-black hover:bg-amber-600 transition-all shadow-md cursor-pointer text-xs"
                >
                  {t("تأكيد التأجيل")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL M: Message Read Receipts Modal */}
      <AnimatePresence>
        {isMessageReceiptsModalOpen && selectedMessageForReceipts && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-black/60 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsMessageReceiptsModalOpen(false); setSelectedMessageForReceipts(null); }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className={`relative w-full max-w-lg bg-app-card border border-app-border rounded-[2.5rem] p-8 shadow-2xl space-y-6 ${language === 'en' ? 'text-left' : 'text-start'} font-sans`}
              dir={language === 'en' ? 'ltr' : 'rtl'}
            >
              <div className="flex justify-between items-start border-b border-app-border/40 pb-4">
                <div>
                  <h3 className="font-extrabold text-base text-app-text flex items-center gap-2">
                    <span className="text-blue-500">✓✓</span> {t("حالة وصول وقراءة الرسالة")}
                  </h3>
                  <p className="text-[10px] text-app-muted mt-1 leading-relaxed">
                    {t("متابعة من قرأ هذه الرسالة ومن وصلت إليه ولم يقرأها بعد في هذا القسم")}.
                  </p>
                </div>
                <button
                  onClick={() => { setIsMessageReceiptsModalOpen(false); setSelectedMessageForReceipts(null); }}
                  className="h-8 w-8 flex items-center justify-center rounded-lg bg-app-surface border border-app-border text-app-muted hover:text-app-text transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Message Snippet */}
              <div className="p-3 bg-app-surface/50 border border-app-border/40 rounded-xl text-xs text-app-muted italic max-h-20 overflow-y-auto leading-relaxed">
                "{selectedMessageForReceipts.content}"
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                {/* Seen column */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-emerald-400 flex items-center gap-1.5 border-b border-emerald-500/10 pb-1.5">
                    <span>🟢</span> {t("قرأها")} ({
                      (selectedMessageForReceipts.readBy || []).filter((r: any) => String(r.userId) !== String(selectedMessageForReceipts.senderId)).length
                    })
                  </h4>
                  <div className="space-y-2">
                    {(selectedMessageForReceipts.readBy || [])
                      .filter((r: any) => String(r.userId) !== String(selectedMessageForReceipts.senderId))
                      .map((reader: any, idx: number) => {
                        const m = allMembers.find(member => String(member.id) === String(reader.userId));
                        return (
                          <div key={idx} className="flex items-center justify-between bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-2.5 text-xs text-app-text">
                            <div className="flex items-center gap-2">
                              <img
                                src={getAvatarUrl(m?.avatar)}
                                className="h-6 w-6 rounded-full object-cover border border-app-border"
                                alt=""
                              />
                              <span className="font-bold">{reader.userName}</span>
                            </div>
                            <span className="text-[9px] text-app-muted font-mono">{reader.at}</span>
                          </div>
                        );
                      })}
                    {(selectedMessageForReceipts.readBy || []).filter((r: any) => String(r.userId) !== String(selectedMessageForReceipts.senderId)).length === 0 && (
                      <p className="text-[10px] text-app-dim italic py-4 text-center">{t("لم يقرأها أحد بعد")}.</p>
                    )}
                  </div>
                </div>

                {/* Delivered but not seen column */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black text-amber-500 flex items-center gap-1.5 border-b border-amber-500/10 pb-1.5">
                    <span>⏳</span> {t("لم يقرأها بعد")} ({
                      allMembers.filter(m =>
                        m.teamId === activeTeamId &&
                        String(m.id) !== String(selectedMessageForReceipts.senderId) &&
                        !(selectedMessageForReceipts.readBy || []).some((r: any) => String(r.userId) === String(m.id))
                      ).length
                    })
                  </h4>
                  <div className="space-y-2">
                    {allMembers.filter(m =>
                      m.teamId === activeTeamId &&
                      String(m.id) !== String(selectedMessageForReceipts.senderId) &&
                      !(selectedMessageForReceipts.readBy || []).some((r: any) => String(r.userId) === String(m.id))
                    ).map((m: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2 bg-amber-500/5 border border-amber-500/10 rounded-xl p-2.5 text-xs text-app-text">
                        <img
                          src={getAvatarUrl(m?.avatar)}
                          className="h-6 w-6 rounded-full object-cover border border-app-border"
                          alt=""
                        />
                        <span className="font-bold">{m.name}</span>
                      </div>
                    ))}
                    {allMembers.filter(m =>
                      m.teamId === activeTeamId &&
                      String(m.id) !== String(selectedMessageForReceipts.senderId) &&
                      !(selectedMessageForReceipts.readBy || []).some((r: any) => String(r.userId) === String(m.id))
                    ).length === 0 && (
                      <p className="text-[10px] text-emerald-400 font-black italic py-4 text-center">✅ {t("قرأها الجميع في القسم")}!</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* 6. CREATE GROUP CHAT MODAL */}
      <AnimatePresence>
        {isCreateGroupModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-app-card border border-app-border rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-5 text-app-text relative max-h-[90vh] overflow-y-auto custom-scrollbar text-start"
            >
              <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-emerald-500 to-teal-500 opacity-80" />
              
              <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2 flex items-center gap-2">
                <span>➕ {t("إنشاء جروب عمل جديد")}</span>
              </h4>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-app-dim px-1">{t("اسم الجروب")} *</label>
                  <input
                    type="text"
                    required
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder={t("مثال: جروب مشروع المراعي")}
                    className="w-full h-11 rounded-xl bg-app-surface border border-app-border px-4 text-xs font-bold text-app-text outline-none focus:border-emerald-500/40 transition-all text-start font-sans"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={groupMemberSearch}
                    onChange={(e) => setGroupMemberSearch(e.target.value)}
                    placeholder={language === 'en' ? "Search members..." : "ابحث عن عضو..."}
                    className="h-10 rounded-xl bg-app-surface border border-app-border px-3 text-[11px] font-bold text-app-text outline-none focus:border-emerald-500/40"
                  />
                  <select
                    value={groupTeamFilter}
                    onChange={(e) => setGroupTeamFilter(e.target.value)}
                    className="h-10 rounded-xl bg-app-surface border border-app-border px-3 text-[11px] font-bold text-app-text outline-none focus:border-emerald-500/40"
                  >
                    <option value="all">{language === 'en' ? "All teams" : "كل التيمات"}</option>
                    {TEAMS.map(team => (
                      <option key={team.id} value={team.id}>{team.name}</option>
                    ))}
                  </select>
                </div>

                {/* Member Checkboxes list */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-app-dim px-1">{t("اختر الأعضاء")} *</label>
                  <div className="bg-app-surface/50 border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[160px] overflow-y-auto custom-scrollbar">
                    {getFilteredGroupMembers(allMembers.filter(m => m.id !== currentUser?.id)).map((member) => {
                      const isChecked = newGroupSelectedMembers.includes(member.id);
                      const teamName = TEAMS.find(team => team.id === member.teamId)?.name || member.teamName || member.teamId;
                      return (
                        <label key={member.id} className="flex items-center gap-3 p-2 rounded-xl transition-all hover:bg-app-surface border border-transparent cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setNewGroupSelectedMembers(prev => prev.filter(id => id !== member.id));
                                setNewGroupSelectedAdmins(prev => prev.filter(id => id !== member.id));
                              } else {
                                setNewGroupSelectedMembers(prev => [...prev, member.id]);
                              }
                            }}
                            className="h-4 w-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                          />
                          <img src={getAvatarUrl(member.avatar)} className="h-6 w-6 rounded-full object-cover border shrink-0" alt="" />
                          <div className="flex-1 text-start">
                            <span className="text-xs font-extrabold text-app-text block">{member.name}</span>
                            <span className="text-[8px] text-app-dim font-mono">@{teamName} · {member.role.toLowerCase()}</span>
                          </div>
                        </label>
                      );
                    })}
                    {getFilteredGroupMembers(allMembers.filter(m => m.id !== currentUser?.id)).length === 0 && (
                      <p className="py-4 text-center text-[10px] font-bold text-app-muted">{language === 'en' ? "No matching members." : "لا يوجد أعضاء مطابقين."}</p>
                    )}
                  </div>
                </div>

                {/* Admin Checkboxes list */}
                {newGroupSelectedMembers.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-app-dim px-1">{t("اختر المشرفين للجروب (Admins)")}</label>
                    <div className="bg-app-surface/50 border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[120px] overflow-y-auto custom-scrollbar">
                      {allMembers.filter(m => newGroupSelectedMembers.includes(m.id)).map((member) => {
                        const isChecked = newGroupSelectedAdmins.includes(member.id);
                        return (
                          <label key={member.id} className="flex items-center gap-3 p-2 rounded-xl transition-all hover:bg-app-surface border border-transparent cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  setNewGroupSelectedAdmins(prev => prev.filter(id => id !== member.id));
                                } else {
                                  setNewGroupSelectedAdmins(prev => [...prev, member.id]);
                                }
                              }}
                              className="h-4 w-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                            />
                            <div className="flex-1 text-start">
                              <span className="text-xs font-extrabold text-app-text block">{member.name}</span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={handleCreateGroupChat}
                    className="flex-1 h-11 rounded-xl font-bold text-xs bg-app-btn-bg text-app-btn-text hover:bg-app-btn-hover shadow-lg transition-all cursor-pointer font-sans"
                  >
                    {t("إنشاء")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateGroupModalOpen(false);
                      setNewGroupName("");
                      setNewGroupSelectedMembers([]);
                      setNewGroupSelectedAdmins([]);
                      setGroupMemberSearch("");
                      setGroupTeamFilter("all");
                    }}
                    className="flex-1 h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all cursor-pointer text-xs font-sans"
                  >
                    {t("إلغاء")}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. EDIT GROUP CHAT MODAL (Manage members & admins) */}
      <AnimatePresence>
        {isEditGroupModalOpen && activeGroupId && (() => {
          const group = groupChats.find(g => g.id === activeGroupId);
          if (!group) return null;
          
          return (
            <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir={language === 'en' ? 'ltr' : 'rtl'}>
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-app-card border border-app-border rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-5 text-app-text relative max-h-[90vh] overflow-y-auto custom-scrollbar text-start"
              >
                <div className="absolute top-0 right-0 h-1.5 w-full bg-gradient-to-l from-emerald-500 to-teal-500 opacity-80" />
                
                <h4 className="font-bold text-sm text-app-text border-b border-app-border/40 pb-2 flex items-center gap-2">
                  <span>⚙️ {t("إدارة أعضاء الجروب")}</span>
                </h4>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={groupMemberSearch}
                      onChange={(e) => setGroupMemberSearch(e.target.value)}
                      placeholder={language === 'en' ? "Search members..." : "ابحث عن عضو..."}
                      className="h-10 rounded-xl bg-app-surface border border-app-border px-3 text-[11px] font-bold text-app-text outline-none focus:border-emerald-500/40"
                    />
                    <select
                      value={groupTeamFilter}
                      onChange={(e) => setGroupTeamFilter(e.target.value)}
                      className="h-10 rounded-xl bg-app-surface border border-app-border px-3 text-[11px] font-bold text-app-text outline-none focus:border-emerald-500/40"
                    >
                      <option value="all">{language === 'en' ? "All teams" : "كل التيمات"}</option>
                      {TEAMS.map(team => (
                        <option key={team.id} value={team.id}>{team.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Member selection */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-app-dim px-1">{t("تعديل الأعضاء")}</label>
                    <div className="bg-app-surface/50 border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[200px] overflow-y-auto custom-scrollbar">
                      {getFilteredGroupMembers(allMembers.filter(m => m.id !== currentUser?.id)).map((member) => {
                        const isChecked = group.memberIds.includes(member.id);
                        const teamName = TEAMS.find(team => team.id === member.teamId)?.name || member.teamName || member.teamId;
                        return (
                          <label key={member.id} className="flex items-center gap-3 p-2 rounded-xl transition-all hover:bg-app-surface border border-transparent cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                let updatedMembers = [...group.memberIds];
                                let updatedAdmins = [...group.adminIds];
                                if (isChecked) {
                                  updatedMembers = updatedMembers.filter(id => id !== member.id);
                                  updatedAdmins = updatedAdmins.filter(id => id !== member.id);
                                } else {
                                  updatedMembers.push(member.id);
                                }
                                handleUpdateGroupChat(group.id, { memberIds: updatedMembers, adminIds: updatedAdmins });
                              }}
                              className="h-4 w-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                            />
                            <img src={getAvatarUrl(member.avatar)} className="h-6 w-6 rounded-full object-cover border shrink-0" alt="" />
                            <div className="flex-1 text-start">
                              <span className="text-xs font-bold block">{member.name}</span>
                              <span className="text-[8px] text-app-dim font-mono">@{teamName}</span>
                            </div>
                          </label>
                        );
                      })}
                      {getFilteredGroupMembers(allMembers.filter(m => m.id !== currentUser?.id)).length === 0 && (
                        <p className="py-4 text-center text-[10px] font-bold text-app-muted">{language === 'en' ? "No matching members." : "لا يوجد أعضاء مطابقين."}</p>
                      )}
                    </div>
                  </div>

                  {/* Admin selection */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-app-dim px-1">{t("تعديل المشرفين (Admins)")}</label>
                    <div className="bg-app-surface/50 border border-app-border/50 rounded-2xl p-3 space-y-1 max-h-[160px] overflow-y-auto custom-scrollbar">
                      {getFilteredGroupMembers(allMembers.filter(m => group.memberIds.includes(m.id) && m.id !== currentUser?.id)).map((member) => {
                        const isChecked = group.adminIds.includes(member.id);
                        return (
                          <label key={member.id} className="flex items-center gap-3 p-2 rounded-xl transition-all hover:bg-app-surface border border-transparent cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                let updatedAdmins = [...group.adminIds];
                                if (isChecked) {
                                  updatedAdmins = updatedAdmins.filter(id => id !== member.id);
                                } else {
                                  updatedAdmins.push(member.id);
                                }
                                handleUpdateGroupChat(group.id, { adminIds: updatedAdmins });
                              }}
                              className="h-4 w-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                            />
                            <div className="flex-1 text-start">
                              <span className="text-xs font-bold block">{member.name}</span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditGroupModalOpen(false);
                        setGroupMemberSearch("");
                        setGroupTeamFilter("all");
                      }}
                      className="w-full h-11 rounded-xl bg-app-surface text-app-text border border-app-border font-bold hover:bg-app-bg transition-all cursor-pointer text-xs font-sans"
                    >
                      {t("إغلاق")}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
        </React.Fragment>
      )}
    </div>
  );
}
