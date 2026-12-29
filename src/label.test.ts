import { describe, expect, it } from "vitest";
import { labelFromValue, labelIn, setLabel } from "./label";

describe("labelIn", () => {
  it("reads labels from frontmatter", () => {
    expect(labelIn({ ai: 0 })).toBe("0");
    expect(labelIn({ ai: "0" })).toBe("0");
    expect(labelIn({ title: "Plums", ai: "r" })).toBe("r");
    expect(labelIn({ ai: " W " })).toBe("w");
    expect(labelIn({ AI: "x" })).toBe("x");
  });

  it("is unknown without a known value", () => {
    expect(labelIn(undefined)).toBeNull();
    expect(labelIn({})).toBeNull();
    expect(labelIn({ title: "Plums" })).toBeNull();
    expect(labelIn({ ai: "maybe" })).toBeNull();
    expect(labelIn({ ai: null })).toBeNull();
    expect(labelIn({ ai: ["r", "w"] })).toBeNull();
    expect(labelIn({ ai: "rw" })).toBeNull();
    expect(labelIn({ ai: 1 })).toBeNull();
    expect(labelIn({ aim: "r" })).toBeNull();
    expect(labelFromValue(true)).toBeNull();
  });
});

describe("setLabel", () => {
  it("changes only the label's property", () => {
    const note: Record<string, unknown> = { title: "Plums", ai: "r", tags: ["food"] };
    setLabel(note, "x");
    expect(note).toEqual({ title: "Plums", ai: "x", tags: ["food"] });
    expect(Object.keys(note)).toEqual(["title", "ai", "tags"]);
  });

  it("adds the property when the note has none", () => {
    const note: Record<string, unknown> = { title: "Plums" };
    setLabel(note, "w");
    expect(note).toEqual({ title: "Plums", ai: "w" });
  });

  it("writes hand made as a number, so the note reads ai: 0", () => {
    const note: Record<string, unknown> = {};
    setLabel(note, "0");
    expect(note.ai).toBe(0);
  });

  it("replaces a property written in another case with ai", () => {
    const note: Record<string, unknown> = { AI: "r", day: 1 };
    setLabel(note, "x");
    expect(note).toEqual({ day: 1, ai: "x" });
  });

  it("removes the property in every case for no label", () => {
    const note: Record<string, unknown> = { title: "Plums", ai: "x", Ai: "r" };
    setLabel(note, null);
    expect(note).toEqual({ title: "Plums" });
  });

  it("leaves an unlabeled note as it was for no label", () => {
    const note: Record<string, unknown> = { title: "Plums" };
    setLabel(note, null);
    expect(note).toEqual({ title: "Plums" });
  });
});
