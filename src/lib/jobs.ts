export type Level = "fresher" | "experienced";
export type CompanyKind = "Startup & scale-up" | "Global company";

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  postedAt: number | null;
  source: string;
  direct: boolean;
  remote: boolean;
  india: boolean;
  level: Level;
  sector: string;
  kind: CompanyKind | null;
  /** Pay exactly as the source published it, or null when it gave none. */
  salary: string | null;
}

export interface SourceStatus {
  name: string;
  count: number;
  ok: boolean;
}

export interface JobsFeed {
  jobs: Job[];
  sources: SourceStatus[];
  fetchedAt: number;
}

const SENIOR =
  /\b(senior|sr|staff|principal|lead|manager|director|head|vp|vice president|architect|chief|expert|specialist ii|ii|iii|iv)\b/i;
const FRESHER =
  /\b(intern|interns|internship|trainee|fresher|freshers|graduate|new grad|entry[- ]level|junior|jr|apprentice|early career|campus|associate)\b/i;
const ENTRY_HINT = /\b(entry|junior|intern|graduate|fresher)/i;

/** A job counts as fresher-friendly when its title (or the source's own level label) says so and no senior word is in the title. */
export function classifyLevel(title: string, hints: readonly string[] = []): Level {
  if (SENIOR.test(title)) return "experienced";
  if (FRESHER.test(title)) return "fresher";
  if (hints.some((h) => ENTRY_HINT.test(h))) return "fresher";
  return "experienced";
}

const INDIA =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|gurgaon|gurugram|noida|delhi|kolkata|ahmedabad|kochi|jaipur|coimbatore|tamil nadu|karnataka|maharashtra|telangana|kerala)\b/i;

export function isIndia(location: string): boolean {
  return INDIA.test(location);
}

export function isRemote(text: string): boolean {
  return /\b(remote|work from home|wfh|anywhere|worldwide)\b/i.test(text);
}

const SECTORS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Product", /\bproduct (manager|owner|analyst|lead)\b/i],
  ["Data & AI", /\b(data|machine learning|ml|ai|analytics|analyst|scientist|bi)\b/i],
  ["Design", /\b(design|designer|ux|ui|creative|illustrator)\b/i],
  ["Marketing", /\b(marketing|seo|content|brand|growth|social media|copywriter|communications)\b/i],
  ["Sales", /\b(sales|account executive|business development|bdr|sdr|partnerships|account manager)\b/i],
  ["Finance", /\b(finance|financial|accountant|accounting|audit|tax|treasury|payroll|credit|risk|collections)\b/i],
  ["HR & Recruiting", /\b(hr|human resources|recruiter|recruiting|talent|people)\b/i],
  ["Customer support", /\b(support|customer|success|service desk|helpdesk|chat)\b/i],
  ["Operations", /\b(operations|ops|supply chain|logistics|procurement|program|project|admin|assistant)\b/i],
  ["Legal", /\b(legal|counsel|compliance|paralegal)\b/i],
  ["Engineering & IT", /\b(engineer|engineering|developer|software|devops|sre|qa|test|security|cloud|backend|frontend|full[- ]?stack|it|technical|programmer|sdet|android|ios)\b/i],
];

export const SECTOR_NAMES = [...SECTORS.map(([name]) => name), "Other"];

export function guessSector(title: string): string {
  for (const [name, pattern] of SECTORS) if (pattern.test(title)) return name;
  return "Other";
}

export function timeAgo(ms: number | null, now: number): string {
  if (!ms) return "Date not given";
  const mins = Math.max(0, Math.round((now - ms) / 60000));
  if (mins < 60) return mins <= 1 ? "Just now" : `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 31) return `${days} d ago`;
  return `${Math.round(days / 30)} mo ago`;
}

/** Formats the pay a source published; returns null when the source gave no usable figure. */
export function formatSalary(
  min: number | null | undefined,
  max: number | null | undefined,
  currency: string | null | undefined,
  period: string | null | undefined,
): string | null {
  const low = min && min > 0 ? min : null;
  const high = max && max > 0 ? max : null;
  if (!low && !high) return null;
  const n = (v: number) => v.toLocaleString("en-US");
  const range = low && high && low !== high ? `${n(low)} – ${n(high)}` : n((low ?? high) as number);
  const per = /hour/i.test(period ?? "")
    ? "hour"
    : /month/i.test(period ?? "")
      ? "month"
      : /week/i.test(period ?? "")
        ? "week"
        : "year";
  return `${currency ? `${currency} ` : ""}${range} / ${per}`;
}
