import { createServerFn } from "@tanstack/react-start";
import { loadJobsFeed } from "./jobs.server";

export const getJobsFeed = createServerFn({ method: "GET" }).handler(async () => loadJobsFeed());
