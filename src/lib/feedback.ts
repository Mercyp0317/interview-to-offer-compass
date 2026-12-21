import { z } from "zod";

/** What a visitor may send from the feedback form. `trap` is a hidden field people leave empty. */
export const feedbackSchema = z.object({
  rating: z.number().int().min(1, "Pick 1 to 5 stars").max(5, "Pick 1 to 5 stars"),
  comment: z
    .string()
    .trim()
    .min(1, "Please write a comment")
    .max(1000, "Keep the comment under 1000 characters"),
  name: z.string().trim().max(100, "Keep the name under 100 characters"),
  email: z.union([
    z.literal(""),
    z.string().trim().email("That email address does not look right").max(255),
  ]),
  page: z.string().trim().max(200),
  trap: z.string().max(200),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;
