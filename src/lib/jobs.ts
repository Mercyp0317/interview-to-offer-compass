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

/** Indian cities people search by, each with the spellings sources use for it. */
const CITIES: ReadonlyArray<readonly [string, RegExp]> = [
  ["Bengaluru", /\b(bengaluru|bangalore)\b/i],
  ["Hyderabad", /\b(hyderabad|secunderabad)\b/i],
  ["Pune", /\b(pune|pimpri|chinchwad|chakan)\b/i],
  ["Mumbai", /\b(mumbai|thane|bombay)\b/i],
  ["Chennai", /\b(chennai|madras)\b/i],
  ["Delhi NCR", /\b(delhi|gurgaon|gurugram|noida|faridabad|ghaziabad)\b/i],
  ["Kolkata", /\b(kolkata|calcutta)\b/i],
  ["Ahmedabad", /\b(ahmedabad|gandhinagar)\b/i],
  ["Coimbatore", /\bcoimbatore\b/i],
  ["Kochi", /\b(kochi|cochin|ernakulam)\b/i],
  ["Thiruvananthapuram", /\b(thiruvananthapuram|trivandrum)\b/i],
  ["Jaipur", /\bjaipur\b/i],
  ["Chandigarh", /\b(chandigarh|mohali|panchkula)\b/i],
  ["Indore", /\bindore\b/i],
  ["Lucknow", /\blucknow\b/i],
  ["Nagpur", /\bnagpur\b/i],
  ["Vadodara", /\b(vadodara|baroda)\b/i],
  ["Surat", /\bsurat\b/i],
  ["Bhubaneswar", /\bbhubaneswar\b/i],
  ["Visakhapatnam", /\b(visakhapatnam|vizag)\b/i],
  ["Mysuru", /\b(mysuru|mysore)\b/i],
  ["Goa", /\b(goa|panaji)\b/i],
];

export const INDIA_CITIES = CITIES.map(([name]) => name);

/** True when the job's published location names the given Indian city (any of its spellings). */
export function inCity(location: string, city: string): boolean {
  const entry = CITIES.find(([name]) => name === city);
  return entry ? entry[1].test(location) : false;
}

const INDIA_OTHER =
  /\b(india|tamil nadu|karnataka|maharashtra|telangana|kerala|gujarat|rajasthan|uttar pradesh|west bengal|haryana|punjab|odisha|andhra pradesh|madhya pradesh)\b/i;

export function isIndia(location: string): boolean {
  return INDIA_OTHER.test(location) || CITIES.some(([, pattern]) => pattern.test(location));
}

/** The lowest number of years of experience a job's published requirements ask for, or null when they name none. */
export function minYearsAsked(requirements: string): number | null {
  const years = [...requirements.matchAll(/(\d{1,2})\s*(?:\+|-\s*\d{1,2}|to\s*\d{1,2})?\s*(?:years|yrs)/gi)].map((m) =>
    Number(m[1]),
  );
  return years.length ? Math.min(...years) : null;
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
