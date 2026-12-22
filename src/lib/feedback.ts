export interface FeedbackAnswers {
  name: string;
  role: string;
  department: string;
  relationship: string;
  frequency: string;
  devices: string[];
  tasks: string[];
  tasksOther: string;
  weeklyTasks: string;
  sources: string[];
  likes: string;
  story: string;
  workarounds: string;
  challenges: string[];
  oneChange: string;
  priorities: Record<string, number>;
  love: string;
  avoid: string;
  support: string[];
  concerns: string;
  channel: string;
  followUp: string;
  contact: string;
  anythingElse: string;
  consent: boolean;
}

export interface FeedbackDraft {
  answers: FeedbackAnswers;
  step: number;
  started: boolean;
  savedAt: string;
}

export const DRAFT_KEY = "sahad.feedback.draft.v1";

export const FEEDBACK_STEPS = [
  { title: "About you", short: "You" },
  { title: "Your work", short: "Work" },
  { title: "Your experience", short: "Experience" },
  { title: "Your wish list", short: "Wish list" },
  { title: "Rollout & final thoughts", short: "Rollout" },
] as const;

export const RELATIONSHIP_OPTIONS = [
  { value: "process", label: "I record or process transactions" },
  { value: "review", label: "I review or approve financial information" },
  { value: "reports", label: "I rely on reports to manage my team or the Hospital" },
  { value: "support", label: "I support the system or the finance team" },
  { value: "indirect", label: "I don’t use it directly yet" },
] as const;

export const FREQUENCY_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "occasionally", label: "Occasionally" },
  { value: "never", label: "Not at all" },
] as const;

export const DEVICE_OPTIONS = ["Phone", "Laptop or desktop", "Shared computer", "Tablet"] as const;

export const TASK_OPTIONS = [
  { value: "receipts", label: "Recording receipts or income" },
  { value: "expenses", label: "Recording expenses or bills" },
  { value: "journals", label: "Preparing or reviewing journals" },
  { value: "reconcile", label: "Bank reconciliation" },
  { value: "reports", label: "Checking reports (profit or loss, balance sheet, etc.)" },
  { value: "approvals", label: "Approving payments or budgets" },
  { value: "users", label: "Managing users or access" },
  { value: "collections", label: "Reviewing revenue or collections" },
  { value: "none", label: "I don’t use QBO directly" },
  { value: "other", label: "Something else" },
] as const;

export const SOURCE_OPTIONS = [
  "QBO reports",
  "Spreadsheets",
  "Hospital operational system",
  "WhatsApp messages",
  "Paper documents",
  "Colleagues",
  "Other",
] as const;

export const CHALLENGE_OPTIONS = [
  "Hard to see collections by revenue head",
  "Reports take too long to prepare or explain",
  "Too many clicks or steps for simple tasks",
  "User limits or restricted access",
  "Too much of QBO that we do not use",
  "Difficult to correct or reverse entries safely",
  "Missing hospital-specific information",
  "Month-end is slow or stressful",
  "Hard to get data out for analysis",
  "Nothing major",
  "Other",
] as const;

export const PRIORITY_ITEMS = [
  { key: "revenue-head", label: "Seeing money received by each revenue head" },
  { key: "reports", label: "Faster, clearer monthly reports" },
  { key: "audit-trail", label: "Easy corrections with a clear audit trail" },
  { key: "access", label: "Access for everyone who needs it, without user-limit stress" },
  { key: "payables", label: "Bills and supplier payments all in one place" },
  { key: "mobile", label: "Using it easily on my phone" },
  { key: "less-manual", label: "Less manual work in spreadsheets" },
] as const;

export const SUPPORT_OPTIONS = [
  "Short hands-on training",
  "Simple one-page guide",
  "Short video demo",
  "Guided practice with sample data",
  "A WhatsApp support group",
  "One-to-one support during month-end",
  "Nothing extra — I’ll explore it myself",
] as const;

export const CHANNEL_OPTIONS = ["WhatsApp", "Email", "In-person briefing", "Microsoft Teams / Zoom", "No preference"] as const;

export const PRIORITY_LABELS: Record<number, string> = {
  1: "Not important",
  2: "Slightly important",
  3: "Important",
  4: "Very important",
  5: "Essential",
};

export function emptyFeedbackAnswers(): FeedbackAnswers {
  return {
    name: "",
    role: "",
    department: "",
    relationship: "",
    frequency: "",
    devices: [],
    tasks: [],
    tasksOther: "",
    weeklyTasks: "",
    sources: [],
    likes: "",
    story: "",
    workarounds: "",
    challenges: [],
    oneChange: "",
    priorities: {},
    love: "",
    avoid: "",
    support: [],
    concerns: "",
    channel: "",
    followUp: "",
    contact: "",
    anythingElse: "",
    consent: false,
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function normalizeDraft(raw: unknown): FeedbackDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Partial<FeedbackDraft>;
  if (!candidate.answers || typeof candidate.answers !== "object") return null;
  const rawAnswers = candidate.answers as Partial<FeedbackAnswers>;
  const empty = emptyFeedbackAnswers();
  const priorities: Record<string, number> = {};
  if (rawAnswers.priorities && typeof rawAnswers.priorities === "object") {
    for (const [key, value] of Object.entries(rawAnswers.priorities)) {
      if (typeof value === "number" && Number.isFinite(value)) priorities[key] = value;
    }
  }
  const normalized: FeedbackAnswers = {
    ...empty,
    name: asString(rawAnswers.name),
    role: asString(rawAnswers.role),
    department: asString(rawAnswers.department),
    relationship: asString(rawAnswers.relationship),
    frequency: asString(rawAnswers.frequency),
    devices: asStringArray(rawAnswers.devices),
    tasks: asStringArray(rawAnswers.tasks),
    tasksOther: asString(rawAnswers.tasksOther),
    weeklyTasks: asString(rawAnswers.weeklyTasks),
    sources: asStringArray(rawAnswers.sources),
    likes: asString(rawAnswers.likes),
    story: asString(rawAnswers.story),
    workarounds: asString(rawAnswers.workarounds),
    challenges: asStringArray(rawAnswers.challenges),
    oneChange: asString(rawAnswers.oneChange),
    priorities,
    love: asString(rawAnswers.love),
    avoid: asString(rawAnswers.avoid),
    support: asStringArray(rawAnswers.support),
    concerns: asString(rawAnswers.concerns),
    channel: asString(rawAnswers.channel),
    followUp: asString(rawAnswers.followUp),
    contact: asString(rawAnswers.contact),
    anythingElse: asString(rawAnswers.anythingElse),
    consent: rawAnswers.consent === true,
  };
  const step = Math.min(6, Math.max(0, typeof candidate.step === "number" ? Math.round(candidate.step) : 0));
  return {
    answers: normalized,
    step,
    started: candidate.started === true,
    savedAt: asString(candidate.savedAt),
  };
}

export function loadFeedbackDraft(): FeedbackDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return normalizeDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveFeedbackDraft(draft: FeedbackDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // The form still works in memory when storage is unavailable.
  }
}

export function clearFeedbackDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function hasDraftContent(answers: FeedbackAnswers): boolean {
  return Boolean(
    answers.name.trim() ||
      answers.role.trim() ||
      answers.department.trim() ||
      answers.relationship ||
      answers.frequency ||
      answers.devices.length ||
      answers.tasks.length ||
      answers.weeklyTasks.trim() ||
      answers.sources.length ||
      answers.likes.trim() ||
      answers.story.trim() ||
      answers.workarounds.trim() ||
      answers.challenges.length ||
      answers.oneChange.trim() ||
      Object.keys(answers.priorities).length ||
      answers.love.trim() ||
      answers.avoid.trim() ||
      answers.support.length ||
      answers.concerns.trim() ||
      answers.channel ||
      answers.followUp ||
      answers.contact.trim() ||
      answers.anythingElse.trim() ||
      answers.consent,
  );
}

export function validateFeedbackStep(step: number, answers: FeedbackAnswers): string[] {
  const issues: string[] = [];
  if (step === 1) {
    if (!answers.role.trim()) issues.push("Add your role at Sahad Hospitals.");
    if (!answers.department.trim()) issues.push("Add your department or unit.");
    if (!answers.relationship) issues.push("Choose how you relate to the accounting process.");
    if (!answers.frequency) issues.push("Choose how often you use or rely on accounting information.");
    if (answers.devices.length === 0) issues.push("Choose at least one device you would use.");
  }
  if (step === 2) {
    if (answers.tasks.length === 0) issues.push("Choose at least one area of work.");
    if (answers.tasks.includes("other") && !answers.tasksOther.trim()) {
      issues.push("Tell us what the “Something else” task is.");
    }
    if (!answers.weeklyTasks.trim()) issues.push("Describe the finance tasks you do or depend on in a typical week.");
    if (answers.sources.length === 0) issues.push("Choose where your information usually comes from.");
  }
  if (step === 3) {
    if (!answers.story.trim()) issues.push("Share a short story about a time the current system got in your way.");
    if (answers.challenges.length === 0) issues.push("Choose at least one frustration, or “Nothing major”.");
  }
  if (step === 4) {
    if (!answers.oneChange.trim()) issues.push("Tell us the one change that would help you most.");
    const missingRatings = PRIORITY_ITEMS.filter((item) => !answers.priorities[item.key]);
    if (missingRatings.length > 0) {
      issues.push("Rate each of the seven priorities from 1 to 5.");
    }
  }
  if (step === 5) {
    if (answers.support.length === 0) issues.push("Choose at least one thing that would help you get started.");
    if (!answers.channel) issues.push("Choose how you would prefer to receive updates.");
    if (!answers.followUp) issues.push("Let us know whether we may contact you to follow up.");
    if (!answers.consent) issues.push("Tick the consent box so we know your answers may be used to improve the system.");
  }
  return issues;
}

function optionLabel(options: ReadonlyArray<{ value: string; label: string }>, value: string): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

function formatList(values: string[]): string {
  return values.length ? values.join("; ") : "Not answered";
}

function clean(value: string): string {
  return value.trim() || "Not answered";
}

export function formatFeedbackAnswers(answers: FeedbackAnswers, date = new Date()): string {
  const relationship = optionLabel(RELATIONSHIP_OPTIONS, answers.relationship);
  const frequency = optionLabel(FREQUENCY_OPTIONS, answers.frequency);
  const tasks = answers.tasks.map((value) => {
    if (value === "other" && answers.tasksOther.trim()) return `Something else: ${answers.tasksOther.trim()}`;
    return optionLabel(TASK_OPTIONS, value);
  });
  const priorities = PRIORITY_ITEMS.map((item) => {
    const rating = answers.priorities[item.key];
    return `${rating ? `${rating}/5 — ${PRIORITY_LABELS[rating]}` : "Not rated"} · ${item.label}`;
  });
  const stamp = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const lines = [
    "SAHAD HOSPITALS ACCOUNTING SYSTEM — STAKEHOLDER FEEDBACK",
    `Submitted: ${stamp}`,
    "",
    "ABOUT ME",
    `Name: ${answers.name.trim() || "Anonymous"}`,
    `Role: ${clean(answers.role)}`,
    `Department / unit: ${clean(answers.department)}`,
    `Relationship to accounting: ${relationship || "Not answered"}`,
    `Frequency of use: ${frequency || "Not answered"}`,
    `Devices: ${formatList(answers.devices)}`,
    "",
    "MY WORK",
    `What I do in or around QBO: ${formatList(tasks)}`,
    `A typical week: ${clean(answers.weeklyTasks)}`,
    `Where my information comes from: ${formatList(answers.sources)}`,
    "",
    "MY EXPERIENCE",
    `What works well: ${clean(answers.likes)}`,
    `A time the system got in my way: ${clean(answers.story)}`,
    `Workarounds I use: ${clean(answers.workarounds)}`,
    `Biggest frustrations: ${formatList(answers.challenges)}`,
    "",
    "MY WISH LIST",
    `The one change that would help me most: ${clean(answers.oneChange)}`,
    "How important each outcome is to me:",
    ...priorities.map((line) => `  • ${line}`),
    `What would make me love the new system: ${clean(answers.love)}`,
    `What we should avoid: ${clean(answers.avoid)}`,
    "",
    "ROLLOUT & FINAL THOUGHTS",
    `What would help me start confidently: ${formatList(answers.support)}`,
    `My concerns about moving away from QBO: ${clean(answers.concerns)}`,
    `Preferred update channel: ${clean(answers.channel)}`,
    `May we follow up: ${answers.followUp === "yes" ? "Yes" : answers.followUp === "no" ? "No" : "Not answered"}`,
    ...(answers.followUp === "yes" ? [`Contact details: ${clean(answers.contact)}`] : []),
    `Anything else: ${clean(answers.anythingElse)}`,
    `Consent to use feedback: ${answers.consent ? "Yes" : "No"}`,
    "",
    "Sent from the Sahad Hospitals stakeholder questionnaire.",
  ];
  return lines.join("\n");
}

export const FEEDBACK_WHATSAPP_NUMBER = (import.meta.env.VITE_FEEDBACK_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
export const FEEDBACK_EMAIL = (import.meta.env.VITE_FEEDBACK_EMAIL ?? "").trim();

export function whatsAppUrl(text: string, toCoordinator = true): string {
  const target = toCoordinator && FEEDBACK_WHATSAPP_NUMBER ? `https://wa.me/${FEEDBACK_WHATSAPP_NUMBER}` : "https://wa.me/";
  return `${target}?text=${encodeURIComponent(text)}`;
}

export function emailFeedbackUrl(subject: string, body: string): string {
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function feedbackFormUrl(): string {
  return `${window.location.origin}/feedback`;
}

export function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy copy
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}
