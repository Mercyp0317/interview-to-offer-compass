export const ROUNDS = ["hr", "technical", "mixed"] as const;
export type Round = (typeof ROUNDS)[number];
export const LEVELS = ["fresher", "experienced"] as const;
export type CandidateLevel = (typeof LEVELS)[number];

export interface Feedback {
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  betterAnswer: string;
}

export interface OutreachDraft {
  linkedinNote: string;
  emailSubject: string;
  emailBody: string;
  followUp: string;
}

export interface ResumeEntry {
  title: string;
  org: string;
  period: string;
  points: string[];
}

export interface Resume {
  name: string;
  headline: string;
  contact: string[];
  summary: string;
  skills: string[];
  experience: ResumeEntry[];
  projects: ResumeEntry[];
  education: ResumeEntry[];
}

export interface RoleSuggestion {
  role: string;
  why: string;
  /** Single words that appear in real job titles for this role, used to match live jobs. */
  keywords: string[];
  typicalPay: string;
  skillsToAdd: string[];
}

export interface ResumeResult {
  resume: Resume;
  suggestions: RoleSuggestion[];
  missing: string[];
}

export interface TailorResult {
  resume: Resume;
  changes: string[];
  gaps: string[];
}

export type CoachResult<T> = { ok: true; data: T } | { ok: false; error: string };
