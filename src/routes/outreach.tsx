import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Copy, ExternalLink, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { OutreachDraft } from "@/lib/coach";
import { draftOutreach } from "@/lib/coach.functions";

const description =
  "Find the recruiters hiring at a company and get a LinkedIn note, an email and a follow-up written for you.";

export const Route = createFileRoute("/outreach")({
  validateSearch: z.object({ company: z.string().optional(), role: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Reach recruiters — Career Spark" },
      { name: "description", content: description },
      { property: "og:title", content: "Reach the recruiter, not just the portal — Career Spark" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OutreachPage,
});

function finderLinks(company: string, role: string) {
  const c = company.trim();
  const li = (kind: string, keywords: string) =>
    `https://www.linkedin.com/search/results/${kind}/?keywords=${encodeURIComponent(keywords)}`;
  return [
    {
      label: `Recruiters at ${c} on LinkedIn`,
      hint: "People with recruiter or talent acquisition in their title",
      href: li("people", `${c} recruiter OR "talent acquisition"`),
    },
    {
      label: `Hiring posts from ${c}`,
      hint: "Recruiters often post the role with their own contact",
      href: li("content", `${c} hiring ${role}`.trim()),
    },
    {
      label: `${c} careers page and HR contact`,
      hint: "Official careers page and any published HR email",
      href: `https://www.google.com/search?q=${encodeURIComponent(`"${c}" careers recruiter OR HR email`)}`,
    },
  ];
}

function OutreachPage() {
  const search = Route.useSearch();
  const [company, setCompany] = useState(search.company ?? "");
  const [role, setRole] = useState(search.role ?? "");
  const [name, setName] = useState("");
  const [background, setBackground] = useState("");
  const [draft, setDraft] = useState<OutreachDraft | null>(null);

  const run = useServerFn(draftOutreach);
  const write = useMutation({
    mutationFn: run,
    onSuccess: (result) => {
      if (result.ok) setDraft(result.data);
      else toast.error(result.error);
    },
    onError: () => toast.error("Could not write the message. Please try again."),
  });

  const ready = company.trim().length >= 2 && role.trim().length >= 2;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Reach the recruiter</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        A direct message to the right person gets seen faster than an application alone. Find who is
        hiring, then send a short message written for that company and role.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <form
          className="grid gap-4 rounded-3xl border border-border bg-card p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) write.mutate({ data: { company, role, name, background } });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="company">Company</Label>
              <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company name" maxLength={80} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="role">Role you want</Label>
              <Input id="role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Job title" maxLength={80} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="name">Your name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="background">About you</Label>
            <Textarea
              id="background"
              rows={4}
              maxLength={800}
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              placeholder="Degree, skills, projects or experience, in a line or two"
            />
          </div>
          <Button type="submit" disabled={!ready || write.isPending}>
            <Sparkles className="size-4" /> {write.isPending ? "Writing…" : "Write my messages"}
          </Button>
        </form>

        <div className="rounded-3xl bg-secondary p-6 text-secondary-foreground">
          <h2 className="text-2xl font-bold">Find who to contact</h2>
          {ready ? (
            <ul className="mt-4 grid gap-3">
              {finderLinks(company, role).map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-ink-soft p-4 transition-colors hover:bg-primary"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold">{l.label}</span>
                      <span className="block text-sm opacity-70">{l.hint}</span>
                    </span>
                    <ExternalLink className="size-4 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 opacity-70">Enter a company and role to get the search links.</p>
          )}
          <ol className="mt-6 grid gap-2 text-sm opacity-80">
            <li>1. Apply on the company page first, so you can say you applied.</li>
            <li>2. Send a connection request with the short note to one or two recruiters.</li>
            <li>3. If there is no reply in 5 days, send the follow-up once.</li>
          </ol>
        </div>
      </div>

      {draft && (
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <DraftCard title="LinkedIn note" text={draft.linkedinNote} />
          <DraftCard title="Email" text={`Subject: ${draft.emailSubject}\n\n${draft.emailBody}`} />
          <DraftCard title="Follow-up" text={draft.followUp} />
        </div>
      )}
    </div>
  );
}

function DraftCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col rounded-3xl border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(text).then(() => toast.success(`${title} copied`));
          }}
        >
          <Copy className="size-4" /> Copy
        </Button>
      </div>
      <p className="mt-3 text-sm whitespace-pre-wrap text-muted-foreground">{text}</p>
    </div>
  );
}
