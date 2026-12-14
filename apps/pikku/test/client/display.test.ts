import { describe, expect, it } from "bun:test";

import { MeshLambertMaterial, Texture } from "three";

import { createDisplay } from "../../src/client/scene/display.ts";
import { createGround } from "../../src/client/scene/ground.ts";
import type { Displayed } from "../../src/world/home.ts";
import { SPOTS } from "../../src/world/home.ts";

describe("what is standing in the Hollow and the Shed", () => {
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
