import { describe, expect, it } from "bun:test";

import {
  countMade,
  describeMade,
  describeSpot,
  describeStay,
} from "../../src/client/gallery/words.ts";
import type { MadeThing } from "../../src/world/pages.ts";

const KITE: MadeThing = {
  at: 0,
  day: 3,
  height: 600,
  id: 1,
  spot: "stored",
  shows: "A kite of green leaves on a string.",
  title: "Leaf Kite",
  what: "a kite out of leaves",
  width: 800,
};

describe("the words beside something Pikku made", () => {
  it("say what Pikku set out to make, and not which day it was", () => {
    expect(describeMade(KITE)).toBe(
      "Pikku set out to make “a kite out of leaves”."
    );
  });

  it("names the place and distinguishes the box from letting go", () => {
    expect(describeSpot({ ...KITE, spot: "bedside" })).toContain(
      "bed in the Hollow"
    );
    expect(describeSpot(KITE)).toBe("Put away for now.");
    expect(describeSpot({ ...KITE, spot: "discarded" })).toBe(
      "Pikku let this one go."
    );
  });

  it("shows a stay only when its start is known", () => {
    expect(describeStay(KITE)).toBe("Made on day 3");
    expect(describeStay({ ...KITE, since: 4, daysHere: 0 })).toContain(
      "Here since today"
    );
    expect(describeStay({ ...KITE, since: 4, daysHere: 1 })).toContain(
      "Here since day 4 (1 day)"
    );
  });

  it("count the things in plain words", () => {
    expect(countMade(1)).toBe("One thing so far.");
    expect(countMade(12)).toBe("12 things so far.");
    expect(countMade(61, 60)).toBe("61 things so far. 60 are shown here.");
  });
});
