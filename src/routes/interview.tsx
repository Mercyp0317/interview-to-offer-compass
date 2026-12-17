import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CandidateLevel, Feedback, Round } from "@/lib/coach";
import { reviewAnswer, startInterview, transcribeAnswer } from "@/lib/coach.functions";

const description =
  "Practise interviews out loud: the interviewer asks by voice, you answer by voice, and you get a score and a better answer for each question.";

export const Route = createFileRoute("/interview")({
  head: () => ({
    meta: [
      { title: "Spoken interview practice — Career Spark" },
      { name: "description", content: description },
      { property: "og:title", content: "Practise your interview out loud — Career Spark" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InterviewPage,
});

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-IN";
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

interface Turn {
  answer: string;
  feedback: Feedback | null;
}

function InterviewPage() {
  const [role, setRole] = useState("");
  const [level, setLevel] = useState<CandidateLevel>("fresher");
  const [round, setRound] = useState<Round>("mixed");
  const [questions, setQuestions] = useState<string[]>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [index, setIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const startFn = useServerFn(startInterview);
  const transcribeFn = useServerFn(transcribeAnswer);
  const reviewFn = useServerFn(reviewAnswer);

  const start = useMutation({
    mutationFn: startFn,
    onSuccess: (result) => {
      if (!result.ok) return void toast.error(result.error);
      setQuestions(result.data);
      setTurns(result.data.map(() => ({ answer: "", feedback: null })));
      setIndex(0);
      const first = result.data[0];
      if (first) speak(first);
    },
    onError: () => toast.error("Could not start the interview. Please try again."),
  });

  const patch = (i: number, change: Partial<Turn>) =>
    setTurns((prev) => prev.map((t, n) => (n === i ? { ...t, ...change } : t)));

  const transcribe = useMutation({
    mutationFn: transcribeFn,
    onSuccess: (result) => {
      if (!result.ok) return void toast.error(result.error);
      if (!result.data) return void toast.error("No speech was heard. Please record again.");
      setTurns((prev) =>
        prev.map((t, n) => (n === index ? { ...t, answer: `${t.answer} ${result.data}`.trim() } : t)),
      );
    },
    onError: () => toast.error("Could not turn your recording into text. Please record again."),
  });

  const review = useMutation({
    mutationFn: reviewFn,
    onSuccess: (result) => {
      if (!result.ok) return void toast.error(result.error);
      patch(index, { feedback: result.data });
    },
    onError: () => toast.error("Could not review the answer. Please try again."),
  });

  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [],
  );

  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      window.speechSynthesis?.cancel();
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 1024) return void toast.error("That was too short. Please record again.");
        const form = new FormData();
        form.append("audio", blob, blob.type.includes("mp4") ? "answer.mp4" : "answer.webm");
        transcribe.mutate({ data: form });
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
    } catch {
      toast.error("Microphone access is needed to answer by voice. You can also type your answer.");
    }
  };

  const stop = () => {
    recorder.current?.stop();
    setRecording(false);
  };

  const goTo = (next: number) => {
    setIndex(next);
    const q = questions[next];
    if (q) speak(q);
  };

  const reset = () => {
    setQuestions([]);
    setTurns([]);
    setIndex(0);
  };

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-4xl font-extrabold sm:text-5xl">Practise your interview out loud</h1>
        <p className="mt-2 text-muted-foreground">
          You get 5 questions spoken by the interviewer. Answer each one by voice and get a score,
          what was good, what to fix and a better answer.
        </p>
        <form
          className="mt-8 grid gap-5 rounded-3xl border border-border bg-card p-6"
          onSubmit={(e) => {
            e.preventDefault();
            start.mutate({ data: { role, level, round } });
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="role">Role you are interviewing for</Label>
            <Input id="role" required minLength={2} maxLength={80} value={role} onChange={(e) => setRole(e.target.value)} placeholder="Any role, in any sector" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Your experience</Label>
              <Select value={level} onValueChange={(v) => setLevel(v === "experienced" ? "experienced" : "fresher")}>
                <SelectTrigger aria-label="Your experience" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fresher">Fresher</SelectItem>
                  <SelectItem value="experienced">Experienced</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Interview round</Label>
              <Select value={round} onValueChange={(v) => setRound(v === "hr" || v === "technical" ? v : "mixed")}>
                <SelectTrigger aria-label="Interview round" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mixed">Full interview (mixed)</SelectItem>
                  <SelectItem value="hr">HR round</SelectItem>
                  <SelectItem value="technical">Technical / role round</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button type="submit" size="lg" disabled={start.isPending}>
            <Mic className="size-4" /> {start.isPending ? "Preparing your questions…" : "Start interview"}
          </Button>
        </form>
      </div>
    );
  }

  const question = questions[index] ?? "";
  const turn = turns[index] ?? { answer: "", feedback: null };
  const scored = turns.filter((t) => t.feedback);
  const average = scored.length
    ? Math.round((scored.reduce((sum, t) => sum + (t.feedback?.score ?? 0), 0) / scored.length) * 10) / 10
    : null;
  const last = index === questions.length - 1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="font-semibold text-muted-foreground">
          {role} · Question {index + 1} of {questions.length}
        </p>
        <div className="flex items-center gap-3">
          {average !== null && <span className="rounded-full bg-live-soft px-3 py-1 font-semibold">Average {average}/10</span>}
          <Button variant="ghost" size="sm" onClick={reset}><RotateCcw className="size-4" /> New interview</Button>
        </div>
      </div>
      <div className="mt-3 flex gap-1.5">
        {questions.map((q, i) => (
          <button
            key={q}
            type="button"
            aria-label={`Go to question ${i + 1}`}
            onClick={() => goTo(i)}
            className={`h-1.5 flex-1 rounded-full ${i === index ? "bg-primary" : turns[i]?.feedback ? "bg-live" : "bg-border"}`}
          />
        ))}
      </div>

      <div className="mt-6 rounded-3xl bg-secondary p-6 text-secondary-foreground sm:p-8">
        <p className="text-sm font-semibold tracking-wide uppercase opacity-60">Interviewer</p>
        <h1 className="mt-2 text-2xl leading-snug font-bold sm:text-3xl">{question}</h1>
        <Button variant="outline" size="sm" className="mt-4 bg-transparent" onClick={() => speak(question)}>
          <Volume2 className="size-4" /> Hear the question
        </Button>
      </div>

      <div className="mt-4 rounded-3xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center gap-3">
          {recording ? (
            <Button variant="destructive" size="lg" onClick={stop}>
              <Square className="size-4" /> Stop recording
            </Button>
          ) : (
            <Button size="lg" onClick={() => void record()} disabled={transcribe.isPending}>
              <Mic className="size-4" /> {turn.answer ? "Record more" : "Answer by voice"}
            </Button>
          )}
          <span className="text-sm text-muted-foreground" role="status">
            {recording ? "Listening… speak your answer, then stop." : transcribe.isPending ? "Writing down what you said…" : "Or type your answer below."}
          </span>
        </div>
        <Label htmlFor="answer" className="mt-5 block">Your answer</Label>
        <Textarea
          id="answer"
          rows={5}
          maxLength={4000}
          className="mt-1.5"
          value={turn.answer}
          onChange={(e) => patch(index, { answer: e.target.value })}
        />
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={!turn.answer.trim() || review.isPending || recording}
            onClick={() => review.mutate({ data: { role, level, question, answer: turn.answer } })}
          >
            {review.isPending ? "Reviewing…" : turn.feedback ? "Review again" : "Get feedback"}
          </Button>
          {!last && (
            <Button variant="outline" onClick={() => goTo(index + 1)}>
              Next question <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
      </div>

      {turn.feedback && (
        <div className="mt-4 rounded-3xl border border-border bg-card p-6" data-testid="feedback">
          <div className="flex items-center gap-4">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary font-display text-2xl font-extrabold text-primary-foreground">
              {turn.feedback.score}/10
            </span>
            <p className="font-medium">{turn.feedback.verdict}</p>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Points title="What was good" items={turn.feedback.strengths} />
            <Points title="What to fix" items={turn.feedback.improvements} />
          </div>
          <div className="mt-5 rounded-2xl bg-accent p-4 text-accent-foreground">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">A better answer</h2>
              <Button variant="ghost" size="sm" onClick={() => speak(turn.feedback?.betterAnswer ?? "")}>
                <Volume2 className="size-4" /> Listen
              </Button>
            </div>
            <p className="mt-2 text-sm whitespace-pre-wrap">{turn.feedback.betterAnswer}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h2 className="font-display text-lg font-bold">{title}</h2>
      <ul className="mt-2 grid gap-1.5 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
