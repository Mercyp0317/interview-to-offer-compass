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

export type CoachResult<T> = { ok: true; data: T } | { ok: false; error: string };
