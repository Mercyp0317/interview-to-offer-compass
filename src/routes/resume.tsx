import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Banknote, ExternalLink, FileUp, Printer, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Resume, ResumeEntry, ResumeResult, RoleSuggestion, TailorResult } from "@/lib/coach";
import { createResume, tailorForJob } from "@/lib/coach.functions";
import type { Job } from "@/lib/jobs";
import { feedOptions } from "@/lib/jobs-query";

const description =
  "Upload your old resume or type your details: get a clean resume to download, the roles that fit you, typical pay, and companies hiring for them right now.";

export const Route = createFileRoute("/resume")({
  head: () => ({
    meta: [
      { title: "Resume builder and role suggestions — Career Spark" },
      { name: "description", content: description },
      { property: "og:title", content: "Build your resume and see which roles fit you — Career Spark" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResumePage,
});

/** Live jobs whose title contains every keyword; falls back to the first (most specific) keyword. */
function matchJobs(jobs: Job[], keywords: string[]): Job[] {
  const words = keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
  const first = words[0];
  if (!first) return [];
  const all = jobs.filter((j) => words.every((w) => j.title.toLowerCase().includes(w)));
  return all.length > 0 ? all : jobs.filter((j) => j.title.toLowerCase().includes(first));
}

function ResumePage() {
  const [details, setDetails] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [country, setCountry] = useState("India");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ResumeResult | null>(null);

  const run = useServerFn(createResume);
  const build = useMutation({
    mutationFn: run,
    onSuccess: (r) => {
      if (r.ok) {
        setResult(r.data);
        setTailored(null);
      } else toast.error(r.error);
    },
    onError: () => toast.error("Could not build the resume. Please check the file and try again."),
  });

  const [tailored, setTailored] = useState<{ job: Job; data: TailorResult } | null>(null);
  const tailorFn = useServerFn(tailorForJob);
  const tailor = useMutation({
    mutationFn: tailorFn,
    onError: () => toast.error("Could not tailor the resume. Please try again."),
  });
  const [busyTitle, setBusyTitle] = useState<string | null>(null);
  const tailorFor = (job: Job) => {
    if (!result) return;
    setBusyTitle(job.title);
    tailor.mutate(
      { data: { resume: result.resume, jobTitle: job.title, company: job.company } },
      {
        onSuccess: (r) => {
          if (!r.ok) return void toast.error(r.error);
          setTailored({ job, data: r.data });
          window.__lovableEvents?.track?.("project.resume_tailored", {
            company: job.company.slice(0, 80),
            job_title: job.title.slice(0, 120),
            sector: job.sector,
            level: job.level,
            india: job.india,
            skill_gaps: r.data.gaps.length,
          });
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
      },
    );
  };

  const ready = file !== null || details.trim().length >= 30;

  const submit = () => {
    if (file && file.size > 4 * 1024 * 1024) return void toast.error("The file is larger than 4 MB.");
    const form = new FormData();
    form.append("details", details);
    form.append("targetRole", targetRole);
    form.append("country", country);
    if (file) form.append("file", file);
    build.mutate({ data: form });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Resume and role suggestions</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Upload your old resume or type your details. You get a clean resume to download, the roles
        that fit you with typical pay, and companies hiring for them right now.
      </p>

      <form
        className="mt-8 grid gap-5 rounded-3xl border border-border bg-card p-6 lg:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) submit();
        }}
      >
        <div className="grid content-start gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="file">Upload your resume (PDF or text file, up to 4 MB)</Label>
            <label
              htmlFor="file"
              className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-input bg-muted p-4 text-sm transition-colors hover:border-primary"
            >
              <FileUp className="size-5 shrink-0 text-primary" />
              <span className="min-w-0 truncate">{file ? file.name : "Choose a file"}</span>
            </label>
            <input
              id="file"
              type="file"
              accept="application/pdf,text/plain,.pdf,.txt"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="targetRole">Role you want (optional)</Label>
              <Input id="targetRole" value={targetRole} maxLength={80} onChange={(e) => setTargetRole(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="country">Country</Label>
              <Input id="country" value={country} maxLength={60} onChange={(e) => setCountry(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="details">Or type your details</Label>
          <Textarea
            id="details"
            rows={8}
            maxLength={6000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Name, phone, email, city. Education with year and marks. Internships or jobs and what you did. Projects. Skills. Languages."
          />
        </div>
        <div className="lg:col-span-2">
          <Button type="submit" size="lg" disabled={!ready || build.isPending}>
            <Sparkles className="size-4" />
            {build.isPending ? "Building your resume… about half a minute" : "Build my resume and suggest roles"}
          </Button>
        </div>
      </form>

      {result && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Your resume</h2>
              <Button
                variant="secondary"
                onClick={() => {
                  window.__lovableEvents?.track?.("project.resume_downloaded", { tailored: tailored !== null });
                  window.print();
                }}
              >
                <Printer className="size-4" /> Download as PDF
              </Button>
            </div>
            {result.missing.length > 0 && (
              <div className="mb-3 rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
                <p className="font-semibold">Add these to make it stronger, then build again:</p>
                <ul className="mt-1 list-disc pl-5">
                  {result.missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            {tailored && (
              <div className="mb-3 rounded-2xl bg-secondary p-4 text-sm text-secondary-foreground" data-testid="tailored">
                <p className="font-display text-lg font-bold">
                  Tailored for {tailored.job.title} at {tailored.job.company}
                </p>
                <ul className="mt-1 list-disc pl-5 opacity-80">
                  {tailored.data.changes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                {tailored.data.gaps.length > 0 && (
                  <p className="mt-2">
                    <span className="font-semibold">Skills this job may ask for that your resume does not show: </span>
                    <span className="opacity-80">{tailored.data.gaps.join(", ")}</span>
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    onClick={() => {
                      window.__lovableEvents?.track?.("project.resume_downloaded", {
                        tailored: true,
                        company: tailored.job.company.slice(0, 80),
                        job_title: tailored.job.title.slice(0, 120),
                      });
                      window.print();
                    }}
                  >
                    <Printer className="size-4" /> 1. Download this resume
                  </Button>
                  <Button asChild variant="outline" className="bg-transparent">
                    <a
                      href={tailored.job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        window.__lovableEvents?.track?.("project.apply_page_opened", {
                          from: "tailored_resume",
                          company: tailored.job.company.slice(0, 80),
                          job_title: tailored.job.title.slice(0, 120),
                          sector: tailored.job.sector,
                          level: tailored.job.level,
                          india: tailored.job.india,
                        });
                      }}
                    >
                      2. Apply on the company page <ExternalLink className="size-4" />
                    </a>
                  </Button>
                  <Button variant="ghost" onClick={() => setTailored(null)}>
                    Back to my general resume
                  </Button>
                </div>
              </div>
            )}
            <ResumeSheet resume={tailored ? tailored.data.resume : result.resume} />
          </div>
          <Suggestions
            suggestions={result.suggestions}
            onTailor={tailorFor}
            busyId={tailor.isPending ? busyTitle : null}
          />
        </div>
      )}
    </div>
  );
}

function ResumeSheet({ resume }: { resume: Resume }) {
  return (
    <article
      data-testid="resume-sheet"
      className="print-area rounded-2xl border border-border bg-white p-8 text-sm leading-relaxed text-black shadow-sm"
    >
      <header className="border-b border-black/20 pb-3">
        <p className="font-display text-3xl font-extrabold">{resume.name || "Your name"}</p>
        {resume.headline && <p className="mt-0.5 font-medium">{resume.headline}</p>}
        {resume.contact.length > 0 && <p className="mt-1 text-xs text-black/70">{resume.contact.join("  ·  ")}</p>}
      </header>
      {resume.summary && (
        <SheetSection title="Summary">
          <p>{resume.summary}</p>
        </SheetSection>
      )}
      {resume.skills.length > 0 && (
        <SheetSection title="Skills">
          <p>{resume.skills.join(" · ")}</p>
        </SheetSection>
      )}
      <Entries title="Experience" items={resume.experience} />
      <Entries title="Projects" items={resume.projects} />
      <Entries title="Education" items={resume.education} />
    </article>
  );
}

function SheetSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <p className="mb-1 text-xs font-bold tracking-widest uppercase">{title}</p>
      {children}
    </section>
  );
}

function Entries({ title, items }: { title: string; items: ResumeEntry[] }) {
  if (items.length === 0) return null;
  return (
    <SheetSection title={title}>
      <div className="grid gap-3">
        {items.map((item) => (
          <div key={`${item.title}-${item.org}-${item.period}`}>
            <div className="flex flex-wrap justify-between gap-x-4">
              <p className="font-semibold">
                {item.title}
                {item.org && <span className="font-normal"> — {item.org}</span>}
              </p>
              {item.period && <p className="text-black/70">{item.period}</p>}
            </div>
            {item.points.length > 0 && (
              <ul className="mt-0.5 list-disc pl-5">
                {item.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </SheetSection>
  );
}

function Suggestions({
  suggestions,
  onTailor,
  busyId,
}: {
  suggestions: RoleSuggestion[];
  onTailor: (job: Job) => void;
  busyId: string | null;
}) {
  const feed = useQuery(feedOptions);
  return (
    <div>
      <h2 className="mb-3 text-2xl font-bold">Roles that fit you</h2>
      <div className="grid gap-4">
        {suggestions.map((s) => {
          const matches = feed.data ? matchJobs(feed.data.jobs, s.keywords) : [];
          const keyword = s.keywords[0] ?? s.role;
          return (
            <div key={s.role} className="rounded-3xl border border-border bg-card p-5" data-testid="role-suggestion">
              <h3 className="text-xl font-bold">{s.role}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.why}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Banknote className="size-4 text-primary" />
                <span className="font-semibold">{s.typicalPay}</span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  AI estimate, not an offer
                </span>
              </p>
              {s.skillsToAdd.length > 0 && (
                <p className="mt-2 text-sm">
                  <span className="font-semibold">Learn next: </span>
                  <span className="text-muted-foreground">{s.skillsToAdd.join(", ")}</span>
                </p>
              )}
              <div className="mt-4 border-t border-border pt-3">
                <p className="text-sm font-semibold">
                  {feed.isPending
                    ? "Checking live jobs…"
                    : feed.isError
                      ? "Live jobs could not be checked right now"
                      : matches.length > 0
                        ? `${matches.length} live ${matches.length === 1 ? "opening" : "openings"} right now`
                        : "No live openings with this title right now"}
                </p>
                <ul className="mt-2 grid gap-2">
                  {matches.slice(0, 3).map((job) => (
                    <li key={job.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{job.title}</span>
                        <span className="block truncate text-muted-foreground">
                          {job.company} · {job.location}
                          {job.salary ? ` · ${job.salary}` : ""}
                        </span>
                      </span>
                      <Button size="sm" disabled={busyId !== null} onClick={() => onTailor(job)}>
                        <Wand2 className="size-3.5" />
                        {busyId === job.title ? "Tailoring…" : "Tailor & apply"}
                      </Button>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-primary">
                  <Link to="/jobs" search={{ q: keyword }} className="inline-flex items-center gap-1">
                    See all {keyword} jobs <ArrowRight className="size-3.5" />
                  </Link>
                  <Link to="/interview" className="inline-flex items-center gap-1">
                    Practise this interview <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
