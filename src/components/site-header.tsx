import { Link } from "@tanstack/react-router";

const links = [
  { to: "/jobs", label: "Live jobs" },
  { to: "/resume", label: "Resume & roles" },
  { to: "/interview", label: "Interview practice" },
  { to: "/outreach", label: "Reach recruiters" },
  { to: "/feedback", label: "Feedback" },
] as const;

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
      <svg viewBox="0 0 64 64" className="size-7 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" className="fill-primary" />
        <path d="M36 8 16 36h13l-3 20 22-30H34z" className="fill-primary-foreground" />
      </svg>
      Career Spark
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
        <Link to="/" aria-label="Career Spark home">
          <Logo />
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm font-medium">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="rounded-full px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              activeProps={{ className: "bg-secondary text-secondary-foreground hover:bg-secondary hover:text-secondary-foreground" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">
        <p>
          Jobs are pulled live from company career pages and from Himalayas, Jobicy and Remote OK.
          Every listing opens on its original site, where you apply. A real employer never asks
          you to pay for a job, an interview or an offer letter.
        </p>
      </div>
    </footer>
  );
}
