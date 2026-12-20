import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Building2, FileText, Mic, RadioTower, Send } from "lucide-react";

const description =
  "Career Spark pulls live openings straight from company career pages and job boards, lets you practise interviews out loud with instant feedback, and helps you reach recruiters.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Career Spark — live jobs, spoken interview practice, recruiter outreach" },
      { name: "description", content: description },
      { property: "og:title", content: "Career Spark — get hired with live jobs and real practice" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  {
    to: "/jobs",
    icon: RadioTower,
    title: "Live jobs, refreshed every 2 minutes",
    text: "Openings from every sector, for freshers and experienced people, in India, abroad and remote. Each one opens on the employer's own page.",
    cta: "See live jobs",
  },
  {
    to: "/resume",
    icon: FileText,
    title: "Resume built for you, roles suggested",
    text: "Upload your old resume or type your details. Get a clean resume to download, the roles that fit you, typical pay and who is hiring.",
    cta: "Build my resume",
  },
  {
    to: "/interview",
    icon: Mic,
    title: "Practise interviews out loud",
    text: "The interviewer asks by voice, you answer by voice. You get a score, what was good, what to fix and a better answer to learn from.",
    cta: "Start practising",
  },
  {
    to: "/outreach",
    icon: Send,
    title: "Reach the recruiter",
    text: "Find the people hiring at a company and get a short message, an email and a follow-up written for you to send.",
    cta: "Write my message",
  },
] as const;

const upgrades = [
  ["Jobs you only saw on big portals", "Jobs pulled directly from company career pages, where many roles are posted before any portal"],
  ["A list that goes stale", "A feed that refreshes on its own and shows when each job was posted"],
  ["Only IT fresher roles", "All sectors, freshers and experienced, India, worldwide and remote"],
  ["Reading interview questions", "Speaking your answers and getting scored feedback on each one"],
  ["Writing a resume from a blank page", "A resume built from your details or old resume, with roles, pay and live openings that fit you"],
  ["Applying and waiting", "Finding the recruiter and sending a ready message the same minute"],
] as const;

function Index() {
  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-12 sm:pt-20">
        <p className="inline-flex items-center gap-2 rounded-full bg-live-soft px-3 py-1 text-sm font-semibold text-foreground">
          <span className="size-2 rounded-full bg-live" /> Live from 20+ company career pages and 3 job boards
        </p>
        <h1 className="mt-5 max-w-4xl text-5xl leading-[1.02] font-extrabold sm:text-7xl">
          Real jobs, right now. <span className="text-primary">Real practice</span> before the call.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          From startups to global companies, for freshers and experienced people in every sector.
          Find the opening, practise the interview by voice, and reach the recruiter.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5"
          >
            Browse live jobs <ArrowRight className="size-4" />
          </Link>
          <Link
            to="/interview"
            className="inline-flex items-center gap-2 rounded-full bg-secondary px-6 py-3 font-semibold text-secondary-foreground transition-transform hover:-translate-y-0.5"
          >
            <Mic className="size-4" /> Practise an interview
          </Link>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Jobs in India:</span>
          <Link
            to="/jobs"
            search={{ place: "india", level: "fresher" }}
            className="rounded-full border border-border bg-card px-4 py-1.5 font-semibold transition-colors hover:border-primary"
          >
            For freshers
          </Link>
          <Link
            to="/jobs"
            search={{ place: "india", level: "experienced" }}
            className="rounded-full border border-border bg-card px-4 py-1.5 font-semibold transition-colors hover:border-primary"
          >
            For experienced
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <Link
            key={f.to}
            to={f.to}
            className="group flex flex-col rounded-3xl border border-border bg-card p-6 transition-colors hover:border-primary"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <f.icon className="size-5" />
            </span>
            <h2 className="mt-5 text-2xl font-bold">{f.title}</h2>
            <p className="mt-2 flex-1 text-muted-foreground">{f.text}</p>
            <span className="mt-5 inline-flex items-center gap-1.5 font-semibold text-primary">
              {f.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="rounded-3xl bg-secondary p-6 text-secondary-foreground sm:p-10">
          <div className="flex items-center gap-3">
            <Building2 className="size-6 text-primary" />
            <h2 className="text-3xl font-bold sm:text-4xl">What is upgraded</h2>
          </div>
          <div className="mt-8 divide-y divide-secondary-foreground/15">
            <div className="hidden grid-cols-2 gap-6 pb-3 text-sm font-semibold tracking-wide uppercase opacity-60 sm:grid">
              <span>Before</span>
              <span>Now</span>
            </div>
            {upgrades.map(([before, now]) => (
              <div key={before} className="grid gap-1 py-4 sm:grid-cols-2 sm:gap-6">
                <span className="opacity-60 line-through decoration-primary/70">{before}</span>
                <span className="font-medium">{now}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
