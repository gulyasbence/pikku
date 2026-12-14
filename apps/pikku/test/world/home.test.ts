import { describe, expect, it } from "bun:test";

import { act, labelAction } from "../../src/world/actions.ts";
import { MINUTE } from "../../src/world/clock.ts";
import { describeSeen } from "../../src/world/describe.ts";
import type { Arrangement, Destination, Piece } from "../../src/world/home.ts";
import { arrange } from "../../src/world/home.ts";
import { createWorld } from "../../src/world/world.ts";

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
    expect(first.world.display).toStrictEqual([{ ...KITE, spot: "bedside" }]);
    expect(second.world.display).toStrictEqual([{ ...KITE, spot: "mat" }]);
    expect(third.world.display).toStrictEqual([{ ...WALL, spot: "mat" }]);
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
