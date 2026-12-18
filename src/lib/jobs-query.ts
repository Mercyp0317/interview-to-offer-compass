import { queryOptions } from "@tanstack/react-query";
import { getJobsFeed } from "./jobs.functions";

export const feedOptions = queryOptions({
  queryKey: ["jobs-feed"],
  queryFn: () => getJobsFeed(),
  staleTime: 60_000,
});
