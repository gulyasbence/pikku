import { describe, expect, it } from "bun:test";

import { act, labelAction } from "../../src/world/actions.ts";
import { MINUTE } from "../../src/world/clock.ts";
import { describeSeen } from "../../src/world/describe.ts";
import type { Arrangement, Destination, Piece } from "../../src/world/home.ts";
import { arrange } from "../../src/world/home.ts";
import { createWorld, advanceWorld } from "../../src/world/world.ts";

const AT = 1_800_000_000_000;

const KITE: Piece = {
  id: 1,
  title: "Leaf Kite",
  shows: "Green leaves on a string.",
  width: 800,
  height: 600,
};

const WALL = { ...KITE, id: 2, title: "Little Wall" };
const BOX = [KITE, WALL];

const move = (id: number, to: Destination): Arrangement => ({
  id,
  to,
  type: "arrange",
});

describe("putting things out", () => {
  it("leaves a single copy where Pikku put it and keeps a record of what it replaced", () => {
    const start = createWorld(7, AT);
    const first = act(start, move(1, "bedside"), AT, BOX);
    const second = act(first.world, move(1, "mat"), AT + MINUTE);
    const third = act(second.world, move(2, "mat"), AT + 2 * MINUTE, [WALL]);

    expect(labelAction(move(1, "mat"))).toBe("arrange 1 mat");
    expect(start.display).toStrictEqual([]);
    expect(first.world.display).toStrictEqual([
      { ...KITE, spot: "bedside", mount: "easel", since: 1 },
    ]);
    expect(second.world.display).toStrictEqual([
      { ...KITE, spot: "mat", mount: "easel", since: 1 },
    ]);
    expect(third.world.display).toStrictEqual([
      { ...WALL, spot: "mat", mount: "easel", since: 1 },
    ]);
    expect(third.events).toStrictEqual([
      {
        kind: "arranged",
        at: AT + 2 * MINUTE,
        link: "/gallery",
        text: "Pikku set “Little Wall” by the striped mat in the Hollow and put “Leaf Kite” away.",
      },
    ]);
    expect(
      act(third.world, move(2, "store"), AT + 3 * MINUTE).result.ok
    ).toBeFalsy();
  });

  it("dates a stay by island day, keeping it through a change of mount", () => {
    const start = createWorld(1, AT);
    const set = act(start, move(1, "mat"), AT, BOX);

    const pin = act(
      set.world,
      { ...move(1, "mat"), mount: "pin" },
      AT + 1440 * MINUTE
    );

    expect(pin.world.display[0]).toStrictEqual({
      ...KITE,
      spot: "mat",
      since: 1,
      mount: "pin",
    });
    expect(pin.events[0]?.text).toContain("pinned to timber");
    const moved = act(pin.world, move(1, "bedside"), AT + 1441 * MINUTE);
    expect(moved.world.display[0]).toStrictEqual({
      ...KITE,
      spot: "bedside",
      since: 2,
      mount: "pin",
    });
  });

  it("lets Pikku change one cloth at home and counts only completed rests", () => {
    const start = createWorld(1, AT);

    const change = {
      type: "decorate",
      part: "bed",
      colour: "olive",
      pattern: "checks",
    } as const;

    const search = { type: "rummage", query: "leaf" } as const;
    expect(labelAction(change)).toBe("decorate bed olive and cream checks");
    expect(labelAction(search)).toBe("rummage");
    const set = act(start, change, AT);
    expect(set.world.home.bed).toStrictEqual({
      colour: "olive",
      pattern: "checks",
    });
    expect(act(set.world, change, AT).result.ok).toBeFalse();
    const nap = act(set.world, { type: "use_place" }, AT);
    expect(nap.world.home.rests).toBe(0);
    const woke = advanceWorld(nap.world, AT + 31 * MINUTE);
    expect(woke.world.home.rests).toBe(1);
    expect(advanceWorld(woke.world, AT + 32 * MINUTE).world.home.rests).toBe(1);

    const look = act(set.world, { type: "inspect" }, AT).world.creature
      .activity;

    expect(
      describeSeen(look, 1, [], { ...set.world.home, rests: 120 })
    ).toContain("the mat is fading");
    const away = createWorld(1, AT);
    away.creature.activity.placeId = "cafe";
    expect(act(away, change, AT).result.ok).toBeFalse();
    expect(act(away, search, AT).result.ok).toBeFalse();
    const found = act(set.world, search, AT);
    expect(found.world.search).toBe("leaf");
    expect(found.events[0]?.text).not.toContain("leaf");
    expect(act(found.world, move(1, "mat"), AT, BOX).world.search).toBeNull();
  });

  it("lets a piece travel in the box, or go for good", () => {
    const here = act(createWorld(7, AT), move(1, "mat"), AT, BOX).world;
    const away = act(here, move(1, "store"), AT + MINUTE);
    const there = arrange([], [KITE], "shed", move(1, "door"));
    const gone = act(here, move(1, "discard"), AT + MINUTE);

    expect(away.world.display).toStrictEqual([]);
    expect(away.events[0]?.text).toBe("Pikku put “Leaf Kite” away.");
    expect(there).toMatchObject({
      ok: true,
      display: [{ ...KITE, spot: "door" }],
    });
    expect(gone.world.display).toStrictEqual([]);
    expect(gone.events[0]?.text).toContain("for good");
  });

  it("will not conjure things, reach across the island, or change an occupied spot on a refusal", () => {
    const here = act(createWorld(7, AT), move(1, "mat"), AT, BOX).world;

    const out = {
      ...here,
      creature: {
        ...here.creature,
        activity: { ...here.creature.activity, landmark: "wall" as const },
      },
    };

    const busy = act(here, { type: "inspect" }, AT).world;

    for (const refusal of [
      act(here, move(99, "mat"), AT, [WALL]),
      act(here, move(2, "bench"), AT, [WALL]),
      act(here, move(1, "mat"), AT),
      act(here, move(2, "store"), AT, [WALL]),
      act(out, move(1, "store"), AT),
      act(busy, move(1, "store"), AT),
    ]) {
      expect(refusal.result.ok).toBeFalsy();
      expect(refusal.world.display).toStrictEqual(here.display);
      expect(refusal.events[0]?.kind).toBe("refused");
    }

    expect(
      arrange(here.display, [], "shed", move(1, "discard")).ok
    ).toBeFalsy();
    expect(arrange([], BOX, "cove", move(2, "discard")).ok).toBeFalsy();
  });

  it("sees the work in its place when looking around, never from a landmark", () => {
    const { world } = act(createWorld(7, AT), move(1, "mat"), AT, BOX);

    const inspecting = act(world, { type: "inspect" }, AT).world.creature
      .activity;

    expect(describeSeen(inspecting, 7, world.display)).toContain(
      "“Leaf Kite” is by the striped mat in the Hollow. Green leaves on a string."
    );
    expect(
      describeSeen({ ...inspecting, landmark: "wall" }, 7, world.display)
    ).not.toContain(KITE.title);
  });
});
