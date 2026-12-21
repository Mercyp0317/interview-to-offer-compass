import { notifyOwner } from "@lovable.dev/email-js";
import type { FeedbackInput } from "./feedback";

export async function saveFeedback(data: FeedbackInput): Promise<{ ok: boolean }> {
  const { rating, comment, name, email, page, trap } = data;
  const id = crypto.randomUUID();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("feedback_submissions").insert({
    id,
    rating,
    comment,
    name: name || null,
    email: email || null,
    page: page || null,
  });
  if (error) {
    console.error("feedback insert failed", error.message);
    return { ok: false };
  }
  if (trap) return { ok: true }; // a bot: stored, not emailed

  const text = [
    `Rating: ${rating} out of 5`,
    `Name: ${name || "not given"}`,
    `Email: ${email || "not given"}`,
    `Page: ${page || "not given"}`,
    "",
    comment,
  ].join("\n");
  const result = await notifyOwner(
    { subject: "New feedback on Career Spark", text, ...(email ? { replyTo: email } : {}) },
    { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `feedback-${id}` },
  );
  console.log("owner notification", JSON.stringify(result));
  return { ok: true };
}
