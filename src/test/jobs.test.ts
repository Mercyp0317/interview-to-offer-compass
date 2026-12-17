import { describe, expect, it } from "vitest";
import { classifyLevel, guessSector, isIndia } from "@/lib/jobs";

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

describe("guessSector", () => {
  it("sorts titles into sectors", () => {
    expect(guessSector("Backend Developer")).toBe("Engineering & IT");
    expect(guessSector("Digital Marketing Executive")).toBe("Marketing");
    expect(guessSector("Chef")).toBe("Other");
  });
});
