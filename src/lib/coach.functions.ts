import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { LEVELS, ROUNDS } from "./coach";
import { buildResume, gradeAnswer, makeQuestions, tailorResume, transcribe, writeOutreach } from "./coach.server";

const role = z.string().trim().min(2).max(80);
const level = z.enum(LEVELS);

export const startInterview = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ role, level, round: z.enum(ROUNDS) }).parse(d))
  .handler(async ({ data }) => makeQuestions(data));

export const reviewAnswer = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        role,
        level,
        question: z.string().trim().min(5).max(500),
        answer: z.string().trim().min(1).max(4000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => gradeAnswer(data));

export const draftOutreach = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        company: z.string().trim().min(2).max(80),
        role,
        name: z.string().trim().max(80),
        background: z.string().trim().max(800),
      })
      .parse(d),
  )
  .handler(async ({ data }) => writeOutreach(data));

export const transcribeAnswer = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Expected a recording");
    const audio = d.get("audio");
    if (!(audio instanceof Blob)) throw new Error("Expected a recording");
    if (audio.size < 1024) throw new Error("Recording is too short");
    if (audio.size > 12 * 1024 * 1024) throw new Error("Recording is too long");
    return { audio };
  })
  .handler(async ({ data }) => transcribe(data.audio));

const resumeFields = z.object({
  details: z.string().trim().max(6000),
  targetRole: z.string().trim().max(80),
  country: z.string().trim().max(60),
});

export const createResume = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Expected a form");
    const fields = resumeFields.parse({
      details: d.get("details") ?? "",
      targetRole: d.get("targetRole") ?? "",
      country: d.get("country") ?? "",
    });
    const upload = d.get("file");
    const file = upload instanceof File && upload.size > 0 ? upload : null;
    if (file) {
      const okType = file.type === "application/pdf" || file.type === "text/plain";
      if (!okType) throw new Error("Upload a PDF or a text file");
      if (file.size > 4 * 1024 * 1024) throw new Error("The file is larger than 4 MB");
    }
    if (!file && fields.details.length < 30) throw new Error("Add your details or upload a resume");
    return { ...fields, file, filename: file?.name ?? "" };
  })
  .handler(async ({ data }) => buildResume(data));

const line = z.string().max(600);
const lines = z.array(line).max(40);
const entrySchema = z.object({ title: line, org: line, period: line, points: lines });
const entries = z.array(entrySchema).max(20);

export const tailorForJob = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        jobTitle: z.string().trim().min(2).max(200),
        company: z.string().trim().min(1).max(120),
        resume: z.object({
          name: line,
          headline: line,
          contact: lines,
          summary: z.string().max(2000),
          skills: lines,
          experience: entries,
          projects: entries,
          education: entries,
        }),
      })
      .parse(d),
  )
  .handler(async ({ data }) => tailorResume(data));
