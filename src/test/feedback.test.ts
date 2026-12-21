import { describe, expect, it } from "vitest";
import { feedbackSchema } from "@/lib/feedback";

const base = { rating: 4, comment: "Helpful", name: "", email: "", page: "/jobs", trap: "" };

describe("feedbackSchema", () => {
  it("accepts a star rating with a comment, with name and email left empty", () => {
    expect(feedbackSchema.safeParse(base).success).toBe(true);
  });
  it("rejects ratings outside 1 to 5 stars", () => {
    expect(feedbackSchema.safeParse({ ...base, rating: 0 }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
  });
  it("rejects an empty comment, one over 1000 characters and a bad email", () => {
    expect(feedbackSchema.safeParse({ ...base, comment: "   " }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, comment: "a".repeat(1001) }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
  });
});
