import { describe, expect, it } from "bun:test";

import { describeObservation } from "../../src/server/mind/brief.ts";
import { observe } from "../../src/server/mind/observation.ts";
import type { Action } from "../../src/world/actions.ts";
import { act } from "../../src/world/actions.ts";
import { DAY_MS, MINUTE, dayIndex, dayStartAt } from "../../src/world/clock.ts";
import { familiarWith } from "../../src/world/familiarity.ts";
import { LANDMARK_IDS } from "../../src/world/landmarks.ts";
import { PLACE_IDS, PLACES } from "../../src/world/map.ts";
import { standingAt, takenIn } from "../../src/world/surroundings.ts";
import type { World } from "../../src/world/world.ts";
import { advanceWorld, createWorld } from "../../src/world/world.ts";

const START = dayStartAt(200 * DAY_MS);
const SEED = 11;

const message = (world: World): string =>
  describeObservation(observe(world, world.creature.at, 1, []));

const finish = (world: World, action: Action) => {
  const started = act(world, action, world.creature.at);
  const end = started.world.creature.activity.endsAt;

  if (!started.result.ok || end === null) {
    throw new Error("The activity did not start.");
  }

  return advanceWorld(started.world, end);
};

describe("what is new to Pikku", () => {
  it("knows home and distinguishes every unvisited destination from the map", () => {
    const world = createWorld(SEED, START);

    expect(observe(world, START, 1, []).unfamiliar).toStrictEqual({
      changed: [],
      offTrack: [],
      unvisited: PLACE_IDS.filter((id) => id !== "hollow"),
    });

    for (const place of PLACE_IDS) {
      world.familiar = familiarWith(PLACE_IDS.filter((id) => id !== place));

      expect(message(world)).toContain(
        `You haven't been to ${PLACES[place].name} yet.`
      );
    }
  });

  it("counts the destination once, never an intermediate stop or an unfinished walk", () => {
    const start = createWorld(SEED, START);
    const walk = act(start, { type: "go_to", place: "soak" }, START).world;
    const midway = advanceWorld(walk, START + MINUTE);
    const reached = advanceWorld(midway.world, START + 3 * MINUTE);

    expect(walk.creature.activity.route).toStrictEqual([
      "hollow",
      "patch",
      "soak",
    ]);
    expect(midway.world.familiar).toBe(start.familiar);
    expect(reached.world.familiar.patch).toBeUndefined();
    expect(reached.world.familiar.soak).toBeDefined();
    expect(reached.events[0]).toMatchObject({
      text: "Pikku reached the Soak.",
      aside: "This was your first visit to the Soak.",
    });

    const home = finish(reached.world, { type: "go_to", place: "hollow" });
    const again = finish(home.world, { type: "go_to", place: "soak" });

    expect(again.events[0]?.aside).toBeUndefined();
  });

  it("gives a hint from afar but names a new sight only when Pikku sees it", () => {
    const world = createWorld(SEED, START);
    world.familiar = familiarWith(PLACE_IDS);
    world.familiar.cafe = world.familiar.cafe?.filter(
      (key) => key !== "chalkboard"
    );
    const hint = "There's something new you haven't seen up close at the Cafe.";

    expect(message(world)).toContain(hint);
    expect(message(world)).not.toContain("chalkboard");

    const cafe = finish(world, { type: "go_to", place: "cafe" });
    const reading = finish(cafe.world, { type: "think" });
    expect(message(reading.world)).toContain(hint);

    const look = finish(reading.world, { type: "inspect" });
    expect(look.events[0]?.aside).toContain(
      "New at the Cafe: a chalkboard on the wall behind the table."
    );
    expect(look.events[0]?.text).toBe("Pikku had a good look around the Cafe.");
    expect(message(look.world)).not.toContain(hint);
    expect(look.world.familiar.cafe).toContain("chalkboard");

    const later = advanceWorld(look.world, START + DAY_MS);
    expect(
      finish(later.world, { type: "inspect" }).events[0]?.aside
    ).not.toContain("New at");
  });

  it("keeps the rest unfamiliar after a wander sees only three things", () => {
    const world = createWorld(SEED, START);
    world.creature.activity.placeId = "cafe";
    const things = Object.keys(standingAt("cafe"));
    world.familiar = familiarWith(PLACE_IDS);
    world.familiar.cafe = world.familiar.cafe?.filter(
      (key) => !things.includes(key)
    );
    const wander = finish(world, { type: "wander" });
    const seen = takenIn("cafe", START, SEED);

    expect(seen).toHaveLength(3);

    for (const [key, words] of seen) {
      expect(wander.world.familiar.cafe).toContain(key);
      expect(wander.events[0]?.aside).toContain(words);
    }

    expect(
      wander.world.familiar.cafe?.filter((key) => things.includes(key))
    ).toHaveLength(3);
    expect(message(wander.world)).toContain("up close at the Cafe");

    const look = finish(wander.world, { type: "inspect" });
    expect(message(look.world)).not.toContain("up close");
  });

  it("hints at a new landmark only when it can be found, keeping its name back", () => {
    const world = createWorld(SEED, START);
    const hint = "Something has changed off the track from the Hollow.";
    expect(message(world)).not.toContain(hint);
    world.familiar.hollow = world.familiar.hollow?.filter(
      (key) => key !== "off:wall"
    );
    expect(message(world)).toContain(hint);
    expect(message(world)).not.toContain("old wall");
    expect(message({ ...world, foundOn: dayIndex(START) })).not.toContain(hint);

    const walk = finish(world, { type: "wander" });
    const tomorrow = advanceWorld(walk.world, START + DAY_MS);
    expect(message(tomorrow.world)).not.toContain(hint);
    expect(walk.events[0]?.text).toContain("the old wall");
  });

  it("keeps landmarks hidden until found and treats changes there separately", () => {
    const world = createWorld(SEED, START);
    world.familiar = familiarWith([...PLACE_IDS, ...LANDMARK_IDS]);
    world.familiar.wall = ["track", "trees"];
    expect(message(world)).not.toContain("old wall");

    world.found = ["wall"];
    expect(message(world)).toContain("up close at the old wall");

    const walk = finish(world, { type: "wander" });
    const think = finish(walk.world, { type: "think" });
    expect(message(think.world)).toContain("up close at the old wall");

    const look = finish(think.world, { type: "inspect" });
    expect(look.events[0]?.aside).toContain(
      "New at the old wall: a run of old stone wall"
    );
    expect(message(look.world)).not.toContain("up close");
  });

  it("can meet new neighbours or try a new use without looking around", () => {
    const world = createWorld(SEED, START);
    world.familiar.hollow = world.familiar.hollow?.filter(
      (key) =>
        !key.startsWith("animals:") &&
        !key.startsWith("use:") &&
        !key.startsWith("spot:")
    );

    const watch = finish(world, { type: "watch" });
    expect(watch.events[0]?.aside).toContain("New at the Hollow: frogs.");
    expect(message(watch.world)).toContain("up close at the Hollow");

    const nap = finish(watch.world, { type: "use_place" });
    expect(nap.events[0]?.aside).toContain("a use for this place (nap)");

    const look = finish(nap.world, { type: "inspect" });
    expect(look.events[0]?.aside).toContain(
      "a spot for your things beside the bed"
    );
    expect(message(look.world)).not.toContain("up close");
  });
});
