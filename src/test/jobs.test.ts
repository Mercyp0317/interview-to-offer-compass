import { describe, expect, it } from "vitest";
import { classifyLevel, formatSalary, guessSector, inCity, isIndia, minYearsAsked, type Job } from "@/lib/jobs";
import { trim } from "@/lib/jobs.server";

describe("classifyLevel", () => {
  it("marks intern, graduate and junior titles as fresher", () => {
    expect(classifyLevel("Software Engineer Intern")).toBe("fresher");
    expect(classifyLevel("Graduate Trainee - Finance")).toBe("fresher");
    expect(classifyLevel("Junior Data Analyst")).toBe("fresher");
  });
  it("marks senior titles as experienced even with a fresher word", () => {
    expect(classifyLevel("Senior Associate, Sales")).toBe("experienced");
    expect(classifyLevel("Engineering Manager")).toBe("experienced");
  });
  it("uses the source's own entry-level label when the title is silent", () => {
    expect(classifyLevel("Customer Support Agent", ["Entry-level"])).toBe("fresher");
    expect(classifyLevel("Customer Support Agent")).toBe("experienced");
  });
});

describe("isIndia", () => {
  it("recognises Indian cities and the country name", () => {
    expect(isIndia("Bengaluru, Karnataka")).toBe(true);
    expect(isIndia("Remote - India")).toBe(true);
    expect(isIndia("Indianapolis, USA")).toBe(false);
  });
});

describe("inCity", () => {
  it("matches a city under any of its spellings, and nearby towns counted with it", () => {
    expect(inCity("Bangalore, Karnataka", "Bengaluru")).toBe(true);
    expect(inCity("Gurugram, HR, India", "Delhi NCR")).toBe(true);
    expect(inCity("Chennai, India", "Bengaluru")).toBe(false);
  });
  it("counts a job in a listed city as an India job even when the country is not named", () => {
    expect(isIndia("Surat")).toBe(true);
  });
});

describe("minYearsAsked", () => {
  it("reads the lowest number of years a job asks for", () => {
    expect(minYearsAsked("3+ years of development experience; 2+ years of design")).toBe(2);
    expect(minYearsAsked("0-2 years of experience")).toBe(0);
    expect(minYearsAsked("Bachelor's degree in computer science")).toBeNull();
  });
});

describe("guessSector", () => {
  it("sorts titles into sectors", () => {
    expect(guessSector("Backend Developer")).toBe("Engineering & IT");
    expect(guessSector("Digital Marketing Executive")).toBe("Marketing");
    expect(guessSector("Chef")).toBe("Other");
  });
});

describe("formatSalary", () => {
  it("shows the published range with currency and period", () => {
    expect(formatSalary(157000, 184000, "USD", "yearly")).toBe("USD 157,000 – 184,000 / year");
    expect(formatSalary(25, 31, "USD", "hourly")).toBe("USD 25 – 31 / hour");
  });
  it("returns null when the source published no pay", () => {
    expect(formatSalary(null, null, "USD", "annual")).toBeNull();
    expect(formatSalary(0, 0, null, null)).toBeNull();
  });
});

describe("trim", () => {
  const job = (id: string, over: Partial<Job>): Job => ({
    id,
    title: id,
    company: "Co",
    location: "",
    url: "https://example.com",
    postedAt: 1,
    source: "s",
    direct: true,
    remote: false,
    india: false,
    level: "experienced",
    sector: "Other",
    kind: null,
    salary: null,
    ...over,
  });
  it("keeps India and fresher jobs ahead of newer jobs when over the limit", () => {
    const kept = trim(
      [
        job("new-abroad", { postedAt: 900 }),
        job("old-india", { india: true, postedAt: 10 }),
        job("old-fresher", { level: "fresher", postedAt: 5 }),
      ],
      2,
    ).map((j) => j.id);
    expect(kept.sort()).toEqual(["old-fresher", "old-india"]);
  });
});
