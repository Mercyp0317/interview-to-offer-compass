import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Star } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { feedbackSchema } from "@/lib/feedback";
import { sendFeedback } from "@/lib/feedback.functions";

const description =
  "Tell us how Career Spark worked for you: rate it and leave a comment so we can make it better.";

export const Route = createFileRoute("/feedback")({
  head: () => ({
    meta: [
      { title: "Give feedback — Career Spark" },
      { name: "description", content: description },
      { property: "og:title", content: "Give feedback — Career Spark" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FeedbackPage,
});

const STARS = [1, 2, 3, 4, 5] as const;

function FeedbackPage() {
  const send = useServerFn(sendFeedback);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = useMutation({
    mutationFn: send,
    onSuccess: (result) => {
      if (result.ok) setDone(true);
      else setProblem("Your feedback could not be saved. Please try again.");
    },
    onError: () => setProblem("Your feedback could not be saved. Please try again."),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submit.isPending) return;
    const parsed = feedbackSchema.safeParse({
      rating,
      comment,
      name,
      email,
      page: document.referrer ? new URL(document.referrer).pathname : "",
      trap,
    });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setProblem(null);
    submit.mutate({ data: parsed.data });
  }

  if (done) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight">Thank you for your feedback</h1>
        <p className="mt-3 text-muted-foreground">Your rating and comment have been saved.</p>
        <Button asChild className="mt-6">
          <Link to="/jobs">Back to live jobs</Link>
        </Button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Give feedback</h1>
      <p className="mt-3 text-muted-foreground">
        Rate Career Spark and tell us what worked and what did not.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6 rounded-2xl border border-border bg-card p-6">
        <fieldset>
          <legend className="text-sm font-medium">Your rating</legend>
          <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Your rating">
            {STARS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
                onClick={() => {
                  setRating(n);
                  setProblem(null);
                }}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <Star className={n <= rating ? "size-8 fill-primary text-primary" : "size-8"} />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="comment">Your comment</Label>
          <Textarea
            id="comment"
            rows={5}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Name (optional)</Label>
            <Input id="name" maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email (optional)</Label>
            <Input
              id="email"
              type="email"
              maxLength={255}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="hidden" aria-hidden="true">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
          </label>
        </div>

        {problem && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {problem}
          </p>
        )}

        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending ? "Sending…" : "Send feedback"}
        </Button>
      </form>
    </section>
  );
}
