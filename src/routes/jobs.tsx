import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { ExternalLink, Banknote, MapPin, RefreshCw, Search, Send } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { INDIA_CITIES, SECTOR_NAMES, inCity, timeAgo, type Job } from "@/lib/jobs";
import { feedOptions } from "@/lib/jobs-query";

const REFRESH_MS = 120_000;
const PAGE = 40;


const searchSchema = z.object({
  q: z.string().optional(),
  place: z.string().optional(),
  level: z.string().optional(),
  sector: z.string().optional(),
  kind: z.string().optional(),
});

const description =
  "Live job openings from company career pages and job boards: all sectors, freshers and experienced, India, worldwide and remote.";

export const Route = createFileRoute("/jobs")({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(feedOptions),
  head: () => ({
    meta: [
      { title: "Live jobs — Career Spark" },
      { name: "description", content: description },
      { property: "og:title", content: "Live jobs from startups to global companies — Career Spark" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  pendingComponent: () => (
    <div className="mx-auto max-w-6xl px-4 py-16 text-muted-foreground">Fetching live jobs…</div>
  ),
  errorComponent: JobsError,
  notFoundComponent: () => <div className="mx-auto max-w-6xl px-4 py-16">Page not found.</div>,
  component: JobsPage,
});

function JobsError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-2xl font-bold">The live jobs could not be loaded</h1>
      <p className="mt-2 text-muted-foreground">The job sources did not answer. Please try again.</p>
      <Button
        className="mt-4"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

const PLACES: ReadonlyArray<readonly [string, string]> = [
  ["all", "Anywhere"],
  ["india", "India (all cities)"],
  ...INDIA_CITIES.map((city) => [city, city] as const),
  ["remote", "Remote"],
  ["abroad", "Outside India"],
];
const LEVELS = [
  ["all", "All experience"],
  ["fresher", "Freshers & entry level"],
  ["experienced", "Experienced"],
] as const;
const KINDS = [
  ["all", "All companies"],
  ["Startup & scale-up", "Startups & scale-ups"],
  ["Global company", "Global companies"],
  ["direct", "Direct from company pages"],
  ["salary", "Salary shown"],
] as const;

function matches(job: Job, f: { q: string; place: string; level: string; sector: string; kind: string }) {
  if (f.place === "india" && !job.india) return false;
  if (f.place === "remote" && !job.remote) return false;
  if (f.place === "abroad" && job.india) return false;
  if (INDIA_CITIES.includes(f.place) && !inCity(job.location, f.place)) return false;
  if (f.level !== "all" && job.level !== f.level) return false;
  if (f.sector !== "all" && job.sector !== f.sector) return false;
  if (f.kind === "direct" && !job.direct) return false;
  if (f.kind === "salary" && !job.salary) return false;
  if (f.kind !== "all" && f.kind !== "direct" && f.kind !== "salary" && job.kind !== f.kind) return false;
  if (f.q) {
    const hay = `${job.title} ${job.company} ${job.location}`.toLowerCase();
    return f.q
      .toLowerCase()
      .split(/\s+/)
      .every((word) => hay.includes(word));
  }
  return true;
}

function JobsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [live, setLive] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const [now, setNow] = useState<number | null>(null);
  const { data, isFetching, refetch } = useSuspenseQuery({
    ...feedOptions,
    refetchInterval: live ? REFRESH_MS : false,
  });

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const filters = {
    q: search.q ?? "",
    place: search.place ?? "all",
    level: search.level ?? "all",
    sector: search.sector ?? "all",
    kind: search.kind ?? "all",
  };
  const filtered = useMemo(
    () => data.jobs.filter((j) => matches(j, filters)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.jobs, filters.q, filters.place, filters.level, filters.sector, filters.kind],
  );

  const set = (key: keyof typeof filters, value: string) => {
    setShown(PAGE);
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev };
        if (!value || value === "all") delete next[key];
        else next[key] = value;
        return next;
      },
    });
  };

  const clock = now ?? data.fetchedAt;
  const working = data.sources.filter((s) => s.ok);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold sm:text-5xl">Live jobs</h1>
          <p className="mt-2 text-muted-foreground">
            <span className="font-semibold text-foreground">{data.jobs.length.toLocaleString("en-IN")}</span>{" "}
            openings right now from {working.map((s) => s.name).join(", ")}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-full border border-border bg-card px-4 py-2 text-sm">
          <span className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${live ? "animate-pulse bg-live" : "bg-muted-foreground"}`} />
            <span suppressHydrationWarning>Updated {timeAgo(data.fetchedAt, clock).toLowerCase()}</span>
          </span>
          <label className="flex items-center gap-2 font-medium">
            <Switch checked={live} onCheckedChange={setLive} aria-label="Auto refresh" />
            Auto refresh
          </label>
          <Button variant="ghost" size="sm" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} /> Refresh now
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 rounded-3xl border border-border bg-card p-4 md:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search jobs"
            placeholder="Job title, skill, company or city"
            className="pl-9"
            value={filters.q}
            onChange={(e) => set("q", e.target.value)}
          />
        </div>
        <Filter label="Location" value={filters.place} options={PLACES} onChange={(v) => set("place", v)} />
        <Filter label="Experience" value={filters.level} options={LEVELS} onChange={(v) => set("level", v)} />
        <Filter
          label="Sector"
          value={filters.sector}
          options={[["all", "All sectors"], ...SECTOR_NAMES.map((s) => [s, s] as const)]}
          onChange={(v) => set("sector", v)}
        />
        <Filter label="Company type" value={filters.kind} options={KINDS} onChange={(v) => set("kind", v)} />
      </div>

      <p className="mt-5 text-sm text-muted-foreground" data-testid="result-count" data-ready={now !== null}>
        {filtered.length.toLocaleString("en-IN")} matching {filtered.length === 1 ? "job" : "jobs"}
      </p>

      {filtered.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-border p-10 text-center">
          <p className="text-lg font-semibold">No live jobs match these filters right now</p>
          <p className="mt-1 text-muted-foreground">Try a wider search or clear a filter. New jobs arrive through the day.</p>
        </div>
      ) : (
        <ul className="mt-3 grid gap-3">
          {filtered.slice(0, shown).map((job) => (
            <JobCard key={job.id} job={job} now={clock} />
          ))}
        </ul>
      )}

      {filtered.length > shown && (
        <div className="mt-6 text-center">
          <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
            Show more jobs
          </Button>
        </div>
      )}
    </div>
  );
}

function Filter(props: {
  label: string;
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={props.value} onValueChange={props.onChange}>
      <SelectTrigger aria-label={props.label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {props.options.map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Tag({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "live" | "warm" }) {
  const tones = {
    plain: "bg-muted text-muted-foreground",
    live: "bg-live-soft text-foreground",
    warm: "bg-accent text-accent-foreground",
  };
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

function JobCard({ job, now }: { job: Job; now: number }) {
  return (
    <li className="grid gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/60 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <h2 className="text-lg leading-snug font-bold">{job.title}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{job.company}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" /> {job.location}
          </span>
          <span suppressHydrationWarning>{timeAgo(job.postedAt, now)}</span>
          {job.salary && (
            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
              <Banknote className="size-3.5" /> {job.salary}
            </span>
          )}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.level === "fresher" && <Tag tone="live">Fresher friendly</Tag>}
          {job.direct && <Tag tone="warm">Verified company page</Tag>}
          {job.kind && <Tag>{job.kind}</Tag>}
          <Tag>{job.sector}</Tag>
          {!job.direct && <Tag>via {job.source}</Tag>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:flex-col">
        <Button asChild>
          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              window.__lovableEvents?.track?.("project.apply_page_opened", {
                from: "jobs_list",
                company: job.company.slice(0, 80),
                job_title: job.title.slice(0, 120),
                sector: job.sector,
                level: job.level,
                india: job.india,
              });
            }}
          >
            Apply <ExternalLink className="size-4" />
          </a>
        </Button>
        <Button asChild variant="outline">
          <Link to="/outreach" search={{ company: job.company, role: job.title }}>
            <Send className="size-4" /> Reach recruiter
          </Link>
        </Button>
      </div>
    </li>
  );
}
