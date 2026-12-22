import { z } from "zod";
import {
  classifyLevel,
  formatSalary,
  guessSector,
  isIndia,
  isRemote,
  minYearsAsked,
  type CompanyKind,
  type Job,
  type JobsFeed,
  type SourceStatus,
} from "./jobs";

const TTL_MS = 90_000;
const PER_BOARD = 70;
const MAX_JOBS = 2400;
let cache: JobsFeed | null = null;

interface Board {
  token: string;
  name: string;
  kind: CompanyKind;
}

const GREENHOUSE: Board[] = [
  { token: "razorpaysoftwareprivatelimited", name: "Razorpay", kind: "Startup & scale-up" },
  { token: "groww", name: "Groww", kind: "Startup & scale-up" },
  { token: "druva", name: "Druva", kind: "Startup & scale-up" },
  { token: "hackerrank", name: "HackerRank", kind: "Startup & scale-up" },
  { token: "inmobi", name: "InMobi", kind: "Global company" },
  { token: "yugabyte", name: "Yugabyte", kind: "Startup & scale-up" },
  { token: "figma", name: "Figma", kind: "Startup & scale-up" },
  { token: "flexport", name: "Flexport", kind: "Startup & scale-up" },
  { token: "samsara", name: "Samsara", kind: "Startup & scale-up" },
  { token: "stripe", name: "Stripe", kind: "Global company" },
  { token: "databricks", name: "Databricks", kind: "Global company" },
  { token: "coinbase", name: "Coinbase", kind: "Global company" },
  { token: "airbnb", name: "Airbnb", kind: "Global company" },
  { token: "rubrik", name: "Rubrik", kind: "Global company" },
  { token: "mongodb", name: "MongoDB", kind: "Global company" },
  { token: "okta", name: "Okta", kind: "Global company" },
  { token: "twilio", name: "Twilio", kind: "Global company" },
  { token: "zscaler", name: "Zscaler", kind: "Global company" },
  { token: "gitlab", name: "GitLab", kind: "Global company" },
];

const LEVER: Board[] = [
  { token: "cred", name: "CRED", kind: "Startup & scale-up" },
  { token: "meesho", name: "Meesho", kind: "Startup & scale-up" },
  { token: "zeta", name: "Zeta", kind: "Startup & scale-up" },
  { token: "mindtickle", name: "Mindtickle", kind: "Startup & scale-up" },
  { token: "hevodata", name: "Hevo Data", kind: "Startup & scale-up" },
  { token: "fampay", name: "FamPay", kind: "Startup & scale-up" },
  { token: "nium", name: "Nium", kind: "Startup & scale-up" },
  { token: "pocketfm", name: "Pocket FM", kind: "Startup & scale-up" },
  { token: "paytm", name: "Paytm", kind: "Global company" },
  { token: "palantir", name: "Palantir", kind: "Global company" },
];

const ASHBY: Board[] = [
  { token: "sarvam", name: "Sarvam AI", kind: "Startup & scale-up" },
  { token: "atlan", name: "Atlan", kind: "Startup & scale-up" },
  { token: "openai", name: "OpenAI", kind: "Global company" },
];

/** Large employers whose India openings are read from their own SmartRecruiters career pages. */
const SMART: Array<Board & { offset?: number }> = [
  { token: "BoschGroup", name: "Bosch", kind: "Global company" },
  { token: "BoschGroup", name: "Bosch", kind: "Global company", offset: 100 },
  { token: "AccorHotel", name: "Accor", kind: "Global company" },
  { token: "Eurofins", name: "Eurofins", kind: "Global company" },
  { token: "NielsenIQ", name: "NielsenIQ", kind: "Global company" },
  { token: "Sutherland", name: "Sutherland", kind: "Global company" },
  { token: "Experian", name: "Experian", kind: "Global company" },
];

/** Amazon's own careers search, India only: the newest roles, the next page, and its data and AI roles. */
const AMAZON_QUERIES = [
  "sort=recent",
  "sort=recent&offset=100",
  "sort=recent&category%5B%5D=data-science&category%5B%5D=machine-learning-science&category%5B%5D=business-intelligence",
];

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { "User-Agent": "CareerSpark/1.0 (job feed)", Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

function toMs(value: string | number | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "number") return value < 1e12 ? value * 1000 : value;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : t;
}

function titleCase(text: string): string {
  return text === text.toLowerCase() ? text.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : text;
}

function build(
  input: Pick<Job, "id" | "title" | "company" | "location" | "url" | "postedAt" | "source" | "direct" | "kind"> & {
    remote?: boolean;
    hints?: string[];
    salary?: string | null;
  },
): Job {
  return {
    id: input.id,
    title: input.title.trim(),
    company: input.company.trim(),
    location: input.location.trim() || "Not stated",
    url: input.url,
    postedAt: input.postedAt,
    source: input.source,
    direct: input.direct,
    kind: input.kind,
    salary: input.salary ?? null,
    remote: input.remote ?? isRemote(`${input.location} ${input.title}`),
    india: isIndia(input.location),
    level: classifyLevel(input.title, input.hints ?? []),
    sector: guessSector(input.title),
  };
}

/** When a list is over its limit, fresher and India roles are kept first, then the newest. */
export function trim(jobs: Job[], limit: number): Job[] {
  const score = (j: Job) => (j.level === "fresher" ? 2 : 0) + (j.india ? 1 : 0);
  return [...jobs]
    .sort((a, b) => score(b) - score(a) || (b.postedAt ?? 0) - (a.postedAt ?? 0))
    .slice(0, limit);
}

const ghSchema = z.object({
  jobs: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      absolute_url: z.string(),
      updated_at: z.string().nullish(),
      first_published: z.string().nullish(),
      location: z.object({ name: z.string().nullish() }).nullish(),
    }),
  ),
});

async function greenhouse(board: Board): Promise<Job[]> {
  const data = ghSchema.parse(
    await getJson(`https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs`),
  );
  return trim(
    data.jobs.map((j) =>
      build({
        id: `gh-${board.token}-${j.id}`,
        title: j.title,
        company: board.name,
        location: j.location?.name ?? "",
        url: j.absolute_url,
        postedAt: toMs(j.first_published ?? j.updated_at),
        source: `${board.name} careers`,
        direct: true,
        kind: board.kind,
      }),
    ),
    PER_BOARD,
  );
}

const ashbySchema = z.object({
  jobs: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      jobUrl: z.string(),
      location: z.string().nullish(),
      publishedAt: z.string().nullish(),
      isRemote: z.boolean().nullish(),
      isListed: z.boolean().nullish(),
      address: z
        .object({ postalAddress: z.object({ addressCountry: z.string().nullish() }).nullish() })
        .nullish(),
    }),
  ),
});

async function ashby(board: Board): Promise<Job[]> {
  const data = ashbySchema.parse(
    await getJson(`https://api.ashbyhq.com/posting-api/job-board/${board.token}`),
  );
  return trim(
    data.jobs
      .filter((j) => j.isListed !== false)
      .map((j) => {
        const place = j.location ?? "";
        const country = j.address?.postalAddress?.addressCountry ?? "";
        const location = country && !place.includes(country) ? `${place}, ${country}` : place;
        return build({
          id: `ab-${board.token}-${j.id}`,
          title: j.title,
          company: board.name,
          location,
          url: j.jobUrl,
          postedAt: toMs(j.publishedAt),
          source: `${board.name} careers`,
          direct: true,
          kind: board.kind,
          ...(j.isRemote ? { remote: true } : {}),
        });
      }),
    PER_BOARD,
  );
}

const leverSchema = z.array(
  z.object({
    id: z.string(),
    text: z.string(),
    hostedUrl: z.string(),
    createdAt: z.number().nullish(),
    workplaceType: z.string().nullish(),
    categories: z
      .object({ location: z.string().nullish(), commitment: z.string().nullish() })
      .nullish(),
  }),
);

async function lever(board: Board): Promise<Job[]> {
  const data = leverSchema.parse(
    await getJson(`https://api.lever.co/v0/postings/${board.token}?mode=json`),
  );
  return trim(
    data.map((j) => {
      const location = titleCase(j.categories?.location ?? "");
      return build({
        id: `lv-${board.token}-${j.id}`,
        title: titleCase(j.text),
        company: board.name,
        location,
        url: j.hostedUrl,
        postedAt: toMs(j.createdAt),
        source: `${board.name} careers`,
        direct: true,
        kind: board.kind,
        remote: j.workplaceType === "remote" || isRemote(location),
        hints: j.categories?.commitment ? [j.categories.commitment] : [],
      });
    }),
    PER_BOARD,
  );
}

const smartSchema = z.object({
  content: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      releasedDate: z.string().nullish(),
      location: z
        .object({
          city: z.string().nullish(),
          fullLocation: z.string().nullish(),
          remote: z.boolean().nullish(),
        })
        .nullish(),
      experienceLevel: z.object({ id: z.string().nullish() }).nullish(),
    }),
  ),
});

async function smartRecruiters(board: Board & { offset?: number }): Promise<Job[]> {
  const data = smartSchema.parse(
    await getJson(
      `https://api.smartrecruiters.com/v1/companies/${board.token}/postings?country=in&limit=100&offset=${board.offset ?? 0}`,
    ),
  );
  return data.content.map((j) => {
    const level = j.experienceLevel?.id ?? "";
    return build({
      id: `sr-${board.token}-${j.id}`,
      title: j.name,
      company: board.name,
      location: j.location?.fullLocation ?? (j.location?.city ? `${j.location.city}, India` : "India"),
      url: `https://jobs.smartrecruiters.com/${board.token}/${j.id}`,
      postedAt: toMs(j.releasedDate),
      source: `${board.name} careers`,
      direct: true,
      kind: board.kind,
      ...(j.location?.remote ? { remote: true } : {}),
      hints: level === "entry_level" || level === "internship" ? ["entry"] : [],
    });
  });
}

const amazonSchema = z.object({
  jobs: z.array(
    z.object({
      id_icims: z.string(),
      title: z.string(),
      job_path: z.string(),
      city: z.string().nullish(),
      posted_date: z.string().nullish(),
      basic_qualifications: z.string().nullish(),
      is_intern: z.boolean().nullish(),
      university_job: z.boolean().nullish(),
    }),
  ),
});

async function amazonIndia(query: string): Promise<Job[]> {
  const data = amazonSchema.parse(
    await getJson(
      `https://www.amazon.jobs/en/search.json?normalized_country_code%5B%5D=IND&result_limit=100&${query}`,
    ),
  );
  return data.jobs.map((j) => {
    // Entry level only when Amazon marks it so, or its own requirements ask for under a year of experience.
    const asked = j.basic_qualifications ? minYearsAsked(j.basic_qualifications) : null;
    const entry = j.is_intern || j.university_job || (j.basic_qualifications != null && (asked ?? 0) < 1);
    return build({
      id: `az-${j.id_icims}`,
      title: j.title,
      company: "Amazon",
      location: j.city ? `${j.city}, India` : "India",
      url: `https://www.amazon.jobs${j.job_path}`,
      postedAt: toMs(j.posted_date),
      source: "Amazon careers",
      direct: true,
      kind: "Global company",
      hints: entry ? ["entry"] : [],
    });
  });
}

const himalayasSchema = z.object({
  jobs: z.array(
    z.object({
      title: z.string(),
      companyName: z.string(),
      guid: z.string().nullish(),
      applicationLink: z.string().nullish(),
      pubDate: z.number().nullish(),
      seniority: z.array(z.string()).nullish(),
      locationRestrictions: z.array(z.string()).nullish(),
      minSalary: z.number().nullish(),
      maxSalary: z.number().nullish(),
      currency: z.string().nullish(),
      salaryPeriod: z.string().nullish(),
    }),
  ),
});

async function himalayas(query: string): Promise<Job[]> {
  const data = himalayasSchema.parse(
    await getJson(`https://himalayas.app/jobs/api/search?${query}`),
  );
  const out: Job[] = [];
  for (const j of data.jobs) {
    const url = j.applicationLink ?? j.guid;
    if (!url) continue;
    const places = j.locationRestrictions ?? [];
    const job = build({
      id: `hm-${url}`,
      title: j.title,
      company: j.companyName,
      location: places.length ? `Remote · ${places.slice(0, 3).join(", ")}` : "Remote · Worldwide",
      url,
      postedAt: toMs(j.pubDate),
      source: "Himalayas",
      direct: false,
      kind: null,
      remote: true,
      hints: j.seniority ?? [],
      salary: formatSalary(j.minSalary, j.maxSalary, j.currency, j.salaryPeriod),
    });
    out.push({ ...job, india: job.india || places.includes("India") });
  }
  return out;
}

const jobicySchema = z.object({
  jobs: z.array(
    z.object({
      id: z.number(),
      url: z.string(),
      jobTitle: z.string(),
      companyName: z.string(),
      jobGeo: z.string().nullish(),
      jobLevel: z.string().nullish(),
      pubDate: z.string().nullish(),
      salaryMin: z.number().nullish(),
      salaryMax: z.number().nullish(),
      salaryCurrency: z.string().nullish(),
      salaryPeriod: z.string().nullish(),
    }),
  ),
});

async function jobicy(query: string): Promise<Job[]> {
  const data = jobicySchema.parse(await getJson(`https://jobicy.com/api/v2/remote-jobs?${query}`));
  return data.jobs.map((j) =>
    build({
      id: `jc-${j.id}`,
      title: j.jobTitle,
      company: j.companyName,
      location: `Remote · ${j.jobGeo ?? "Worldwide"}`,
      url: j.url,
      postedAt: toMs(j.pubDate),
      source: "Jobicy",
      direct: false,
      kind: null,
      remote: true,
      hints: j.jobLevel ? [j.jobLevel] : [],
      salary: formatSalary(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod),
    }),
  );
}

const remoteOkSchema = z.array(
  z.object({
    id: z.union([z.string(), z.number()]).nullish(),
    position: z.string().nullish(),
    company: z.string().nullish(),
    location: z.string().nullish(),
    url: z.string().nullish(),
    date: z.string().nullish(),
  }),
);

async function remoteOk(): Promise<Job[]> {
  const data = remoteOkSchema.parse(await getJson("https://remoteok.com/api"));
  const out: Job[] = [];
  for (const j of data) {
    if (!j.position || !j.company || !j.url) continue;
    out.push(
      build({
        id: `ro-${j.id ?? j.url}`,
        title: j.position,
        company: j.company,
        location: `Remote · ${j.location || "Worldwide"}`,
        url: j.url,
        postedAt: toMs(j.date),
        source: "Remote OK",
        direct: false,
        kind: null,
        remote: true,
      }),
    );
  }
  return out;
}

export async function loadJobsFeed(): Promise<JobsFeed> {
  const now = Date.now();
  if (cache && now - cache.fetchedAt < TTL_MS) return cache;

  const tasks: Array<{ name: string; run: () => Promise<Job[]> }> = [
    ...GREENHOUSE.map((b) => ({ name: "Company career pages", run: () => greenhouse(b) })),
    ...LEVER.map((b) => ({ name: "Company career pages", run: () => lever(b) })),
    ...ASHBY.map((b) => ({ name: "Company career pages", run: () => ashby(b) })),
    ...SMART.map((b) => ({ name: "Company career pages", run: () => smartRecruiters(b) })),
    ...AMAZON_QUERIES.map((q) => ({ name: "Company career pages", run: () => amazonIndia(q) })),
    { name: "Himalayas", run: () => himalayas("seniority=entry-level") },
    { name: "Himalayas", run: () => himalayas("country=India") },
    { name: "Himalayas", run: () => himalayas("sort=recent") },
    { name: "Jobicy", run: () => jobicy("count=50") },
    { name: "Jobicy", run: () => jobicy("count=50&geo=india") },
    { name: "Remote OK", run: () => remoteOk() },
  ];

  const settled = await Promise.allSettled(tasks.map((t) => t.run()));
  const byId = new Map<string, Job>();
  const status = new Map<string, SourceStatus>();
  settled.forEach((result, index) => {
    const name = tasks[index]?.name ?? "Other";
    const entry = status.get(name) ?? { name, count: 0, ok: false };
    if (result.status === "fulfilled") {
      entry.ok = true;
      for (const job of result.value) {
        // Only secure links are shown, so every listing opens on an encrypted page.
        if (job.url.startsWith("https://") && !byId.has(job.id)) {
          byId.set(job.id, job);
          entry.count += 1;
        }
      }
    } else {
      console.error("Job source failed:", name, String(result.reason));
    }
    status.set(name, entry);
  });

  const jobs = trim([...byId.values()], MAX_JOBS).sort(
    (a, b) => (b.postedAt ?? 0) - (a.postedAt ?? 0),
  );
  const feed: JobsFeed = { jobs, sources: [...status.values()], fetchedAt: now };
  if (jobs.length > 0) cache = feed;
  return feed;
}
