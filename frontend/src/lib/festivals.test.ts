import { describe, expect, it } from "vitest";
import { activeFestival, isOff, toggleOff } from "./festivals";

const on = (y: number, m: number, d: number) => activeFestival(new Date(y, m - 1, d));

describe("activeFestival", () => {
  it("shows Christmas in the week around it, then New Year across the year change", () => {
    expect(on(2026, 12, 17)).toBeNull();
    expect(on(2026, 12, 21)).toMatchObject({ festival: { id: "christmas", effect: "snow" }, key: "christmas-2026" });
    expect(on(2026, 12, 26)?.festival.id).toBe("christmas");
    expect(on(2026, 12, 28)).toBeNull();
    expect(on(2026, 12, 31)?.key).toBe("newyear-2026");
    // Jan 1 belongs to the same celebration, so turning it off on Dec 31 keeps it off.
    expect(on(2027, 1, 1)?.key).toBe("newyear-2026");
    expect(on(2027, 1, 3)).toBeNull();
  });

  it("finds festivals whose dates move each year", () => {
    expect(on(2027, 10, 29)).toMatchObject({ festival: { id: "diwali", effect: "embers" }, key: "diwali-2027" });
    expect(on(2027, 3, 22)?.festival.id).toBe("holi");
    expect(on(2027, 3, 10)?.festival.id).toBe("eid");
    expect(on(2027, 8, 15)?.festival.id).toBe("india");
    expect(on(2027, 6, 10)).toBeNull();
  });
});

describe("turning festive themes off", () => {
  it("can switch off one festival or all of them", () => {
    const off = toggleOff([], "christmas-2026");
    expect(isOff(off, "christmas-2026")).toBe(true);
    expect(isOff(off, "diwali-2027")).toBe(false);
    expect(toggleOff(off, "christmas-2026")).toEqual([]);
    expect(isOff(["all"], "holi-2027")).toBe(true);
  });
});
