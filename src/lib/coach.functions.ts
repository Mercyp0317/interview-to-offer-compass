import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { LEVELS, ROUNDS } from "./coach";
import { gradeAnswer, makeQuestions, transcribe, writeOutreach } from "./coach.server";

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
