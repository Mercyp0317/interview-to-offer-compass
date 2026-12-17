import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse, transcribeAudio } from "@lovable.dev/ai-gateway";
import type { CandidateLevel, CoachResult, Feedback, OutreachDraft, Round } from "./coach";

type JsonSchema = Record<string, unknown>;

function failure(error: unknown): { ok: false; error: string } {
  console.error("Coach request failed:", error);
  if (error instanceof PaymentRequiredError)
    return { ok: false, error: "The AI coach is out of credits right now. Please try again later." };
  if (error instanceof RateLimitError)
    return { ok: false, error: "The AI coach is busy. Please wait a moment and try again." };
  if (error instanceof GatewayError)
    return { ok: false, error: "The AI coach could not answer. Please try again." };
  return { ok: false, error: "Something went wrong. Please try again." };
}

async function askJson(instructions: string, input: string, name: string, schema: JsonSchema): Promise<unknown> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions,
    input,
    text: { format: { type: "json_schema", name, schema, strict: true } },
  });
  let text = "";
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
  }
  return JSON.parse(text);
}

const strings = { type: "array", items: { type: "string" } };

export async function makeQuestions(input: {
  role: string;
  level: CandidateLevel;
  round: Round;
}): Promise<CoachResult<string[]>> {
  try {
    const roundText =
      input.round === "hr"
        ? "HR and behavioural questions only"
        : input.round === "technical"
          ? "role-specific technical or domain questions only"
          : "a mix: start with an introduction question, then HR and role-specific questions";
    const raw = (await askJson(
      "You are an interviewer at a real company. Write the questions exactly as an interviewer would say them aloud: short, clear, one question each, no numbering. Use questions that are really asked in such interviews.",
      `Role: ${input.role}\nCandidate: ${input.level === "fresher" ? "a fresher with no full-time experience" : "an experienced professional"}\nRound: ${roundText}\nWrite 5 questions, easiest first.`,
      "interview_questions",
      {
        type: "object",
        properties: { questions: { ...strings, minItems: 5, maxItems: 5 } },
        required: ["questions"],
        additionalProperties: false,
      },
    )) as { questions: string[] };
    return { ok: true, data: raw.questions.slice(0, 5) };
  } catch (error) {
    return failure(error);
  }
}

export async function gradeAnswer(input: {
  role: string;
  level: CandidateLevel;
  question: string;
  answer: string;
}): Promise<CoachResult<Feedback>> {
  try {
    const raw = (await askJson(
      "You are a kind but honest interview coach. The answer was spoken aloud and transcribed, so ignore small transcription slips. Judge content, structure, clarity and confidence. Use simple English. The better answer must be something the candidate could really say in under a minute and must not invent facts about them: use [brackets] where they should add their own detail.",
      `Role: ${input.role}\nCandidate level: ${input.level}\nQuestion: ${input.question}\nCandidate's spoken answer: ${input.answer}`,
      "answer_feedback",
      {
        type: "object",
        properties: {
          score: { type: "integer", description: "0 to 10" },
          verdict: { type: "string", description: "One sentence overall" },
          strengths: { ...strings, description: "1 to 3 short points" },
          improvements: { ...strings, description: "2 to 3 short, specific points" },
          betterAnswer: { type: "string" },
        },
        required: ["score", "verdict", "strengths", "improvements", "betterAnswer"],
        additionalProperties: false,
      },
    )) as Feedback;
    return { ok: true, data: { ...raw, score: Math.min(10, Math.max(0, Math.round(raw.score))) } };
  } catch (error) {
    return failure(error);
  }
}

export async function writeOutreach(input: {
  company: string;
  role: string;
  name: string;
  background: string;
}): Promise<CoachResult<OutreachDraft>> {
  try {
    const raw = (await askJson(
      "You write short, polite, specific messages from a job seeker to a recruiter. Never invent facts, achievements, recruiter names or contact details: use only what the candidate gives, and write [Recruiter name] where the name goes. Simple English, no flattery, no buzzwords. The LinkedIn note must be under 280 characters.",
      `Candidate name: ${input.name || "[Your name]"}\nCandidate background: ${input.background || "not given; keep it general and use [brackets] for details to fill in"}\nCompany: ${input.company}\nRole wanted: ${input.role}`,
      "outreach_draft",
      {
        type: "object",
        properties: {
          linkedinNote: { type: "string" },
          emailSubject: { type: "string" },
          emailBody: { type: "string" },
          followUp: { type: "string", description: "A short follow-up to send after 5 days of no reply" },
        },
        required: ["linkedinNote", "emailSubject", "emailBody", "followUp"],
        additionalProperties: false,
      },
    )) as OutreachDraft;
    return { ok: true, data: raw };
  } catch (error) {
    return failure(error);
  }
}

export async function transcribe(file: Blob): Promise<CoachResult<string>> {
  try {
    const result = await transcribeAudio({ model: "openai/gpt-transcribe", file, language: "en" });
    const text = typeof result === "string" ? result : result.text;
    return { ok: true, data: text.trim() };
  } catch (error) {
    return failure(error);
  }
}
