import { GatewayError, PaymentRequiredError, RateLimitError, streamResponse, transcribeAudio } from "@lovable.dev/ai-gateway";
import type { CandidateLevel, CoachResult, Feedback, OutreachDraft, Resume, ResumeResult, Round, TailorResult } from "./coach";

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

interface Attachment {
  filename: string;
  dataUrl: string;
}

async function askJson(
  instructions: string,
  input: string,
  name: string,
  schema: JsonSchema,
  attachment?: Attachment,
): Promise<unknown> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions,
    input: attachment
      ? [
          {
            role: "user",
            content: [
              { type: "input_text", text: input },
              { type: "input_file", filename: attachment.filename, file_data: attachment.dataUrl },
            ],
          },
        ]
      : input,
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

const entry = {
  type: "object",
  properties: {
    title: { type: "string" },
    org: { type: "string" },
    period: { type: "string" },
    points: strings,
  },
  required: ["title", "org", "period", "points"],
  additionalProperties: false,
};

export async function buildResume(input: {
  details: string;
  targetRole: string;
  country: string;
  file: Blob | null;
  filename: string;
}): Promise<CoachResult<ResumeResult>> {
  try {
    let details = input.details;
    let attachment: Attachment | undefined;
    if (input.file) {
      if (input.file.type === "application/pdf") {
        const base64 = Buffer.from(await input.file.arrayBuffer()).toString("base64");
        attachment = { filename: input.filename || "resume.pdf", dataUrl: `data:application/pdf;base64,${base64}` };
      } else {
        details += `\n\nUploaded resume text:\n${(await input.file.text()).slice(0, 20000)}`;
      }
    }
    const raw = (await askJson(
      [
        "You are a resume writer and career adviser.",
        "Write a clean one-page resume from the candidate's own information (typed details and/or the attached old resume).",
        "Hard rule: never invent employers, degrees, dates, numbers, contact details or achievements. Use only what the candidate gave. Where something important is missing, leave it out of the resume and list it in `missing` as a short request. Use an empty string or empty list for anything not given.",
        "Rewrite the candidate's points as short action-led bullets in simple English. `contact` holds phone, email, city and links exactly as given. For experience and projects, `title` is the job or project title and `org` the employer or context; for education, `title` is the degree and `org` the institution.",
        "Then suggest 4 job roles that fit this person, most suitable first; if a target role is given, put it first when it fits. For each: `why` in one sentence tied to their background; `keywords` = 1 to 3 single lowercase words that appear in real job titles for that role, the most specific word first (for example 'accountant', not 'junior'); `typicalPay` = a rough typical pay range for that role at their level in their country, in local currency per year, starting with the word 'About'; `skillsToAdd` = 2 to 3 skills that would make them stronger for it.",
      ].join(" "),
      `Target role: ${input.targetRole || "not given"}\nCountry: ${input.country || "India"}\nCandidate details:\n${details || "(see attached resume)"}`,
      "resume_result",
      {
        type: "object",
        properties: {
          resume: {
            type: "object",
            properties: {
              name: { type: "string" },
              headline: { type: "string" },
              contact: strings,
              summary: { type: "string" },
              skills: strings,
              experience: { type: "array", items: entry },
              projects: { type: "array", items: entry },
              education: { type: "array", items: entry },
            },
            required: ["name", "headline", "contact", "summary", "skills", "experience", "projects", "education"],
            additionalProperties: false,
          },
          suggestions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                role: { type: "string" },
                why: { type: "string" },
                keywords: strings,
                typicalPay: { type: "string" },
                skillsToAdd: strings,
              },
              required: ["role", "why", "keywords", "typicalPay", "skillsToAdd"],
              additionalProperties: false,
            },
          },
          missing: strings,
        },
        required: ["resume", "suggestions", "missing"],
        additionalProperties: false,
      },
      attachment,
    )) as ResumeResult;
    return { ok: true, data: raw };
  } catch (error) {
    return failure(error);
  }
}

const resumeSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    headline: { type: "string" },
    contact: strings,
    summary: { type: "string" },
    skills: strings,
    experience: { type: "array", items: entry },
    projects: { type: "array", items: entry },
    education: { type: "array", items: entry },
  },
  required: ["name", "headline", "contact", "summary", "skills", "experience", "projects", "education"],
  additionalProperties: false,
};

export async function tailorResume(input: {
  resume: Resume;
  jobTitle: string;
  company: string;
}): Promise<CoachResult<TailorResult>> {
  try {
    const raw = (await askJson(
      "You tailor a candidate's resume to one specific job. Rewrite the headline and summary for this role, put the most relevant skills first, and reorder and reword existing bullets so the most relevant come first. Hard rule: never add employers, degrees, dates, numbers, skills or achievements the resume does not already contain, and keep name, contact, periods and organisations exactly as given. `changes` = 2 to 4 short notes on what you changed. `gaps` = 2 to 4 skills this job usually asks for that the resume does not show, each as a short phrase.",
      `Job: ${input.jobTitle}\nCompany: ${input.company}\nResume (JSON):\n${JSON.stringify(input.resume)}`,
      "tailored_resume",
      {
        type: "object",
        properties: { resume: resumeSchema, changes: strings, gaps: strings },
        required: ["resume", "changes", "gaps"],
        additionalProperties: false,
      },
    )) as TailorResult;
    return { ok: true, data: raw };
  } catch (error) {
    return failure(error);
  }
}
