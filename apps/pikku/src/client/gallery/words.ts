import { AT_SPOT, MOUNTED } from "../../world/home.ts";
import type { MadeThing } from "../../world/pages.ts";

/** A line on the page beside the picture, wherever the thing itself is. */
export const describeSpot = ({ spot, mount }: MadeThing): string => {
  if (spot === "discarded") {
    return "Pikku let this one go.";
  }

  return spot === "stored"
    ? "Put away for now."
    : `On display ${AT_SPOT[spot].words}, ${MOUNTED[mount ?? "easel"]}.`;
};

export const describeStay = ({ day, since, daysHere }: MadeThing): string => {
  const made = `Made on day ${day}`;

  if (since === undefined || daysHere === undefined) {
    return made;
  }

  if (daysHere === 0) {
    return `${made} · Here since today`;
  }

  return `${made} · Here since day ${since} (${daysHere} ${daysHere === 1 ? "day" : "days"})`;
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
