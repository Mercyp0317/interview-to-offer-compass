import { createServerFn } from "@tanstack/react-start";
import { feedbackSchema } from "./feedback";
import { saveFeedback } from "./feedback.server";

export const sendFeedback = createServerFn({ method: "POST" })
  .inputValidator((d) => feedbackSchema.parse(d))
  .handler(async ({ data }) => saveFeedback(data));
