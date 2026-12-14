import { AT_SPOT } from "../../world/home.ts";
import type { MadeThing } from "../../world/pages.ts";

/** A line on the page beside the picture, wherever the thing itself is. */
export const describeSpot = ({ spot }: MadeThing): string => {
  if (spot === "discarded") {
    return "Pikku let this one go.";
  }

  return spot === "stored"
    ? "Put away for now."
    : `On display ${AT_SPOT[spot].words}.`;
};

/** What Pikku set out to make, in a line. */
export const describeMade = (thing: MadeThing): string =>
  `Pikku set out to make “${thing.what}”.`;

/**
 * How many things there are, in a line. Where there are more than the page
 * was sent, it says how many of them are shown.
 */
export const countMade = (count: number, shown: number = count): string => {
  if (count === 1) {
    return "One thing so far.";
  }

  return shown < count
    ? `${count} things so far. ${shown} are shown here.`
    : `${count} things so far.`;
};
