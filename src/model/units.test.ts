import { describe, expect, it } from "vitest";
import { formatArea, formatLength, parseLength } from "./units";

describe("formatLength", () => {
  it("formats m with 2 decimals", () => {
    expect(formatLength(250, "m")).toBe("2.50 m");
  });
  it("formats cm trimming trailing zeros", () => {
    expect(formatLength(250, "cm")).toBe("250 cm");
    expect(formatLength(250.04, "cm")).toBe("250 cm");
    expect(formatLength(12.34, "cm")).toBe("12.3 cm");
  });
  it("formats ft-in", () => {
    expect(formatLength(248.92, "ft-in")).toBe(`8'2"`);
    expect(formatLength(30.48, "ft-in")).toBe(`1'0"`);
  });
  it("carries 12 inches into a foot", () => {
    expect(formatLength(30.4, "ft-in")).toBe(`1'0"`);
  });
});

describe("parseLength", () => {
  it("treats plain numbers in the display unit", () => {
    expect(parseLength("2.5", "m")).toBe(250);
    expect(parseLength("250", "cm")).toBe(250);
    expect(parseLength("98", "ft-in")).toBeCloseTo(248.92);
  });
  it("accepts unit suffixes", () => {
    expect(parseLength("2.5 m", "cm")).toBe(250);
    expect(parseLength("30cm", "m")).toBe(30);
  });
  it("returns null for garbage", () => {
    expect(parseLength("abc", "cm")).toBeNull();
    expect(parseLength("", "m")).toBeNull();
    expect(parseLength(`8'x"`, "ft-in")).toBeNull();
  });
  it("rejects negative input in every unit", () => {
    expect(parseLength("-2.5", "m")).toBeNull();
    expect(parseLength("-5", "cm")).toBeNull();
    expect(parseLength("-8'", "ft-in")).toBeNull();
    expect(parseLength("-5 cm", "ft-in")).toBeNull();
  });
  it("round-trips ft-in", () => {
    const cm = parseLength(`8'2"`, "ft-in");
    expect(cm).not.toBeNull();
    expect(formatLength(cm as number, "ft-in")).toBe(`8'2"`);
    expect(parseLength(`8'`, "ft-in")).toBeCloseTo(243.84);
    expect(parseLength(`8' 2"`, "ft-in")).toBeCloseTo(248.92);
  });
});

describe("formatArea", () => {
  it("uses m² for cm and m", () => {
    expect(formatArea(120000, "m")).toBe("12.00 m²");
    expect(formatArea(120000, "cm")).toBe("12.00 m²");
  });
  it("uses ft² for ft-in", () => {
    expect(formatArea(929.0304, "ft-in")).toBe("1.00 ft²");
  });
});
