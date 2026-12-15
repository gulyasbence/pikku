import { describe, expect, it } from "bun:test";

import { MeshLambertMaterial, Texture, Raycaster, Vector3 } from "three";

import { createDisplay, createHollow } from "../../src/client/scene/display.ts";
import { createGround } from "../../src/client/scene/ground.ts";
import type { Displayed } from "../../src/world/home.ts";
import { SPOTS, MOUNTS, FIRST_HOME } from "../../src/world/home.ts";

describe("what is standing in the Hollow and the Shed", () => {
  it("picks the mounted print, including after changing the support in place", () => {
    const matte = new MeshLambertMaterial();
    const display = createDisplay(createGround(), matte, () => new Texture());
    expect(display.hit(new Raycaster())).toBeNull();

    for (const mount of MOUNTS) {
      display.show([
        {
          id: 42,
          mount,
          spot: "bedside",
          title: "Kite",
          shows: "A kite.",
          width: 500,
          height: 500,
        },
      ]);
      display.group.updateMatrixWorld(true);
      const [stand] = display.group.children;

      if (stand) {
        const origin = stand.localToWorld(new Vector3(0, 0.61, 2));

        const direction = stand
          .localToWorld(new Vector3(0, 0.61, 0))
          .sub(origin)
          .normalize();

        expect(display.hit(new Raycaster(origin, direction))?.id).toBe(42);
      }
    }

    display.show([]);
    matte.dispose();
  });

  it("changes the cloth and wears the mat without fetching the same chest pictures twice", () => {
    const matte = new MeshLambertMaterial();
    const loaded: number[] = [];
    const freed: number[] = [];

    const hollow = createHollow(createGround(), matte, (id) => {
      const texture = new Texture();
      loaded.push(id);
      texture.addEventListener("dispose", () => {
        freed.push(id);
      });

      return texture;
    });

    const pieces = [
      { id: 3, width: 200, height: 120 },
      { id: 2, width: 300, height: 500 },
    ];

    hollow.show(FIRST_HOME, pieces);
    const initial = hollow.group.children.at(-1);
    hollow.show({ ...FIRST_HOME }, pieces);
    expect(hollow.group.children.at(-1)).toBe(initial);
    hollow.show(
      {
        ...FIRST_HOME,
        curtains: { colour: "olive", pattern: "checks" },
        rests: 140,
      },
      pieces
    );
    expect(hollow.group.children.at(-1)).not.toBe(initial);
    expect(loaded).toStrictEqual([3, 2]);
    hollow.show(FIRST_HOME, []);
    expect(freed).toStrictEqual([3, 2]);
    hollow.dispose();
    matte.dispose();
  });

  it("keeps the same stands across snapshots and releases the pictures that came down", () => {
    const loaded: number[] = [];
    const freed: number[] = [];
    const matte = new MeshLambertMaterial();

    const display = createDisplay(createGround(), matte, (id) => {
      loaded.push(id);
      const picture = new Texture();
      picture.addEventListener("dispose", () => {
        freed.push(id);
      });

      return picture;
    });

    const things = SPOTS.map((spot, id): Displayed => ({
      id,
      spot,
      title: "A print",
      shows: "A print.",
      width: 600,
      height: 800,
    }));

    display.show(things);
    display.show(things.toReversed());
    expect(loaded).toStrictEqual([0, 1, 2, 3]);
    expect(display.group.children).toHaveLength(4);

    const places = display.group.children.map(({ position }) =>
      position.toArray().join(",")
    );

    expect(new Set(places).size).toBe(4);

    display.show([
      {
        id: 4,
        title: "A new one",
        shows: "A square.",
        width: 300,
        height: 300,
        spot: "door",
      },
    ]);
    expect(freed).toStrictEqual([0, 1, 2, 3]);
    expect(display.group.children).toHaveLength(1);
    display.show([]);
    expect(freed).toStrictEqual([0, 1, 2, 3, 4]);
    expect(display.group.children).toHaveLength(0);
    matte.dispose();
  });
});
