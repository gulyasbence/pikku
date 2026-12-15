import { Vector3 } from "three";

import type { Cloth, Home } from "../../world/home.ts";
import { wear } from "../../world/home.ts";
import { hashUnit } from "../../world/random.ts";
import type { Ground } from "./ground.ts";
import { hung } from "./growth.ts";
import { METRES_PER_UNIT, toGround } from "./island.ts";
import { add, beam, blob, box, createForm, placedAt, triangle } from "./kit.ts";
import type { Form, Vec } from "./kit.ts";
import { TARP } from "./layout.ts";
import { mix } from "./maths.ts";
import {
  BOAT_BLUE,
  OLIVE,
  TRACK,
  CUSHION,
  blend,
  CABBAGE,
  CANVAS,
  GOURD,
  GOURD_PALE,
  LEAF,
  STRAW,
  TERRACOTTA,
  TERRACOTTA_DARK,
  TIMBER,
  TIMBER_DARK,
  TIMBER_PALE,
  shade,
  vary,
} from "./palette.ts";
import type { Rgb } from "./palette.ts";
import { lantern, leafy, pot } from "./props.ts";
import { createPiece, onGround, setDown, turnOf } from "./site.ts";
import type { Piece, Site } from "./site.ts";

/**
 * Pikku's camp in the Hollow: a tarp pitched over the bed, high at the front
 * and low at the back, and what Pikku keeps under it. It is built about the
 * tarp's own middle, with its high front towards -z, so the bed is a little
 * behind the middle and off to one side, and the mat is in front of the bed.
 */

const HALF_WIDTH = (TARP.width * METRES_PER_UNIT) / 2;
const HALF_DEPTH = (TARP.depth * METRES_PER_UNIT) / 2;

/** How high the tarp is held at its front and at its back, in metres. */
const FRONT_HIGH = 2;
const BACK_HIGH = 1.2;

/** How many panels the tarp is cut into each way, and how far it sags. */
const PANELS = 3;
const SAG = 0.16;

/** How far the loosest of the cloth moves in a full breeze, in metres. */
const LOOSE = 0.09;

/** How far in from the tarp's corners its poles stand. */
const INSET = 0.05;

/** How far a point of the tarp is from its corners, from 0 to 1. */
const slack = (across: number, back: number): number =>
  (Math.sin(across * Math.PI) + Math.sin(back * Math.PI)) / 2;

/**
 * A point of the tarp. `across` and `back` each run from 0 to 1 over it:
 * across from one side to the other, and back from its front edge.
 */
const clothAt = (across: number, back: number): Vec => [
  mix(-HALF_WIDTH, HALF_WIDTH, across),
  mix(FRONT_HIGH, BACK_HIGH, back) - SAG * slack(across, back),
  mix(-HALF_DEPTH, HALF_DEPTH, back),
];

/** How much darker cloth is seen from underneath. */
const UNDERSIDE = 0.76;

/** A four-cornered piece of cloth, given the way round that faces up. */
const panel = (
  cloth: Form,
  [a, b, c, d]: readonly [Vec, Vec, Vec, Vec],
  colour: Rgb
): void => {
  triangle(cloth, a, b, c, colour);
  triangle(cloth, a, c, d, colour);
  triangle(cloth, a, c, b, shade(colour, UNDERSIDE));
  triangle(cloth, a, d, c, shade(colour, UNDERSIDE));
};

/** The tarp itself, as cloth. */
const tarpCloth = (): Form => {
  const cloth = createForm();

  for (let column = 0; column < PANELS; column += 1) {
    for (let row = 0; row < PANELS; row += 1) {
      const left = column / PANELS;
      const right = (column + 1) / PANELS;
      const front = row / PANELS;
      const back = (row + 1) / PANELS;

      panel(
        cloth,
        [
          clothAt(left, front),
          clothAt(left, back),
          clothAt(right, back),
          clothAt(right, front),
        ],
        vary(STRAW, hashUnit(column + 60, row), 0.035)
      );
    }
  }

  return cloth;
};

/** The colours of the pennants along the tarp's front edge, in turn. */
const PENNANTS: readonly Rgb[] = [
  TERRACOTTA,
  CANVAS,
  BOAT_BLUE,
  GOURD_PALE,
  CANVAS,
  TERRACOTTA,
  BOAT_BLUE,
];

/** How wide a pennant is, and how far it hangs. */
const PENNANT_WIDE = 0.2;
const PENNANT_LONG = 0.24;

/** A row of pennants, hung along the tarp's front edge. */
const pennants = (): Form => {
  const cloth = createForm();

  for (const [index, colour] of PENNANTS.entries()) {
    const across = (index + 1) / (PENNANTS.length + 1);
    const [x, y, z] = clothAt(across, 0);
    const half = PENNANT_WIDE / 2;
    const left: Vec = [x - half, y, z - 0.01];
    const right: Vec = [x + half, y, z - 0.01];
    const tip: Vec = [x, y - PENNANT_LONG, z - 0.01];

    // Seen from out in front, and from under the tarp.
    triangle(cloth, right, left, tip, colour);
    triangle(cloth, left, right, tip, shade(colour, UNDERSIDE));
  }

  return cloth;
};

/** What the guy ropes are twisted from. */
const ROPE = shade(STRAW, 0.86);

/** How far out from its pole a guy rope is pegged, along and across. */
const ROPE_ALONG = 1.05;
const ROPE_ACROSS = 0.22;

/** The poles at the tarp's corners, each with a rope to a peg. */
const poles = (piece: Piece): void => {
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = side * (HALF_WIDTH - INSET);
      const z = end * (HALF_DEPTH - INSET);
      const high = end < 0 ? FRONT_HIGH : BACK_HIGH;
      const top: Vec = [x, high + 0.02, z];
      beam(piece.solid, [x, -0.3, z], top, [0.075, 0.055], TIMBER_PALE);
      box(piece.solid, [x, high, z], [0.07, 0.09, 0.07], TIMBER_DARK);

      const peg: Vec = [x + side * ROPE_ACROSS, 0, z + end * ROPE_ALONG];
      beam(piece.solid, top, [peg[0], 0.06, peg[2]], 0.011, ROPE, 3);
      beam(
        piece.solid,
        [peg[0] - side * 0.02, -0.12, peg[2] - end * 0.05],
        [peg[0] + side * 0.02, 0.16, peg[2] + end * 0.06],
        [0.05, 0.035],
        TIMBER_DARK
      );
    }
  }
};

/** Where the mat lies, in front of the bed, and how big it is. */
const MAT: Vec = [-0.3, 0, -1.25];
const MAT_STRIPES = 7;
const MAT_STRIPE = 0.25;
const MAT_DEPTH = 0.95;

const DYE: Record<Cloth["colour"], Rgb> = {
  blue: CUSHION,
  gold: GOURD_PALE,
  olive: OLIVE,
  terracotta: TERRACOTTA,
};

export const woven = (cloth: Cloth, column: number, row: number): Rgb => {
  const band = cloth.pattern === "checks" ? column + row : column;

  return cloth.pattern !== "plain" && band % 2 !== 0
    ? CANVAS
    : DYE[cloth.colour];
};

/** The weave changes within the two darker borders. */
const mat = (form: Form, home: Home): void => {
  const rows = 5;

  for (let stripe = 0; stripe < MAT_STRIPES; stripe += 1) {
    const middle = (MAT_STRIPES - 1) / 2;
    const edge = stripe === 0 || stripe === MAT_STRIPES - 1;

    for (let row = 0; row < rows; row += 1) {
      const colour = edge
        ? shade(DYE[home.mat.colour], 0.78)
        : woven(home.mat, stripe, row);

      const traffic = 1 - Math.abs(stripe - middle) / 4;
      box(
        form,
        [
          MAT[0] + (stripe - middle) * MAT_STRIPE,
          0,
          MAT[2] + ((row - 2) * MAT_DEPTH) / rows,
        ],
        [MAT_STRIPE, 0.025, MAT_DEPTH / rows],
        blend(colour, CANVAS, 0.52 * wear(home) * traffic)
      );
    }
  }
};

/** Pleats at the front poles, drawn in at the ties. */
const curtain = (form: Form, side: number, cloth: Cloth): void => {
  const pleat = (column: number, row: number): Vec => {
    const down = row / 8;
    const gather = Math.abs(down - 0.625);
    const width = 0.14 + 0.59 * gather;

    return [
      side * (HALF_WIDTH - 0.06 - (column * width) / 6),
      FRONT_HIGH - 0.08 - down * 1.48 - 0.035 * (column % 2),
      -HALF_DEPTH + 0.11 + (column % 2) * 0.075 + gather * 0.06,
    ];
  };

  for (let col = 0; col < 6; col += 1) {
    for (let row = 0; row < 8; row += 1) {
      panel(
        form,
        [
          pleat(col, row),
          pleat(col + 1, row),
          pleat(col + 1, row + 1),
          pleat(col, row + 1),
        ],
        woven(cloth, Math.floor(col / 2), row)
      );
    }
  }

  box(
    form,
    [side * (HALF_WIDTH - 0.13), 0.94, -HALF_DEPTH + 0.14],
    [0.21, 0.066, 0.14],
    STRAW
  );
};

export const campCloth = (ground: Ground, home: Home): Form => {
  const form = createForm();
  mat(form, home);

  for (const side of [-1, 1]) {
    curtain(form, side, home.curtains);
  }

  const { x, z } = toGround(TARP.at);
  const placed = createForm();
  add(placed, form, placedAt(x, ground.heightAt(x, z), z, turnOf(TARP)));

  // A worn strip of earth at the foot of the mat, following the actual slope.
  const worn = wear(home);

  if (worn > 0) {
    const track = createForm();

    const verge = (i: number, side: number): Vec => {
      const px =
        x + 0.3 + side * worn * (0.33 + 0.11 * hashUnit(i, side)) - 0.08 * i;

      const pz = z + 1.73 + i * 0.29;

      return [px, ground.heightAt(px, pz) + 0.018, pz];
    };

    for (let i = 0; i < 8; i += 1) {
      const a = verge(i, -1);
      const b = verge(i + 1, -1);
      const c = verge(i + 1, 1);
      const d = verge(i, 1);
      const dust = vary(shade(TRACK, 0.69), hashUnit(12, i), 0.045);
      triangle(track, a, b, c, dust);
      triangle(track, a, c, d, dust);
    }

    add(placed, track);
  }

  return placed;
};

/** A crate beside the bed, with a mug and two books on it. */
const bedside = (piece: Piece): void => {
  const top = 0.36;
  box(
    piece.solid,
    [1.22, 0, 0.72],
    [0.52, top, 0.5],
    { side: shade(TIMBER_PALE, 0.9), top: TIMBER_PALE },
    0.14
  );
  pot(piece.solid, [1.09, top, 0.62], 0.07, CANVAS);
  box(piece.solid, [1.31, top, 0.8], [0.2, 0.045, 0.28], TERRACOTTA_DARK, 0.5);
  box(piece.solid, [1.3, top + 0.045, 0.8], [0.18, 0.04, 0.25], BOAT_BLUE, 0.2);
};

/** The lid is raised against the back of the box. */
export const CHEST: Vec = [1.6, 0, -1.33];

const trunk = (piece: Piece): void => {
  const [x, , z] = CHEST;
  const form = piece.solid;
  box(form, [x, 0, z], [1.05, 0.3, 0.52], TIMBER);
  box(form, [x, 0.3, z], [1.04, 0.025, 0.51], TIMBER_DARK);
  box(form, [x, 0.31, z + 0.24], [1.06, 0.46, 0.065], TIMBER);

  for (const side of [-1, 1]) {
    box(form, [x + side * 0.49, 0.3, z], [0.08, 0.1, 0.52], TIMBER_PALE);
    box(
      form,
      [x + side * 0.36, 0, z - 0.26],
      [0.065, 0.37, 0.018],
      TIMBER_DARK
    );
    box(
      form,
      [x + side * 0.36, 0.31, z + 0.2],
      [0.065, 0.46, 0.018],
      TIMBER_DARK
    );
  }

  box(form, [x, 0.29, z - 0.23], [1.04, 0.08, 0.07], TIMBER_PALE);
  box(form, [x, 0.23, z - 0.28], [0.12, 0.12, 0.03], GOURD_PALE);
  box(form, [x, 0.75, z + 0.24], [1.07, 0.045, 0.08], TIMBER_PALE);
};

/** What a basket is turned from: [height, radius] up from its foot. */
const BASKET: readonly (readonly [number, number])[] = [
  [0, 0.72],
  [0.5, 1],
  [0.92, 1.04],
  [1, 0.94],
];

/** A basket of things to eat, and a jar of water. */
const larder = (piece: Piece): void => {
  const at: Vec = [-1.72, 0, 1.6];
  const size = 0.27;
  pot(piece.solid, at, size, STRAW, BASKET);

  const heap: readonly (readonly [number, number, Rgb])[] = [
    [-0.08, -0.04, GOURD],
    [0.09, 0.03, CABBAGE],
    [-0.01, 0.1, GOURD_PALE],
  ];

  for (const [index, [x, z, colour]] of heap.entries()) {
    blob(piece.solid, [at[0] + x, size * 0.98, at[2] + z], {
      colour: () => colour,
      radius: [0.11, 0.09, 0.11],
      seed: index + 310,
    });
  }

  pot(piece.solid, [1.78, 0, -0.05], 0.2, TERRACOTTA);
};

/** A stump behind the bedside crate, with a plant in a pot on it. */
const STUMP: readonly (readonly [number, number])[] = [
  [0, 1.08],
  [0.2, 1],
  [1, 0.96],
];

const stump = (piece: Piece): void => {
  const at: Vec = [1.3, 0, 1.57];
  pot(piece.solid, at, 0.24, TIMBER, STUMP);
  pot(piece.solid, [at[0], 0.24, at[2]], 0.11, TERRACOTTA);
  leafy(piece.solid, [at[0], 0.24 + 0.11, at[2]], 0.34, 77, LEAF);
};

/** The lantern, on an arm from the pole at the front that the bed is by. */
const light = (piece: Piece): void => {
  const x = HALF_WIDTH - INSET;
  const z = -HALF_DEPTH + INSET;
  const high = FRONT_HIGH - 0.24;
  beam(piece.solid, [x, high, z], [x - 0.46, high, z], 0.05, TIMBER_DARK);
  lantern(piece, [x - 0.4, high - 0.02, z]);
};

/** Pitches the camp. */
export const pitchCamp = (site: Site): void => {
  const piece = createPiece();
  poles(piece);
  bedside(piece);
  trunk(piece);
  larder(piece);
  stump(piece);
  light(piece);

  const [x, y, z] = onGround(site, TARP.at);
  const turn = turnOf(TARP);
  setDown(site, piece, [x, y, z], turn);

  // The cloth moves in the wind, and is held fast where it is tied.
  const placed = placedAt(x, y, z, turn);
  const local = placed.clone().invert();
  const corner = new Vector3();

  const tarp = createForm();
  add(tarp, tarpCloth(), placed);
  hung(site.growing, tarp, (px, py, pz) => {
    corner.set(px, py, pz).applyMatrix4(local);

    return (
      LOOSE *
      slack(
        (corner.x + HALF_WIDTH) / (HALF_WIDTH * 2),
        (corner.z + HALF_DEPTH) / (HALF_DEPTH * 2)
      )
    );
  });

  const flags = createForm();
  add(flags, pennants(), placed);
  hung(site.growing, flags, (px, py, pz) => {
    corner.set(px, py, pz).applyMatrix4(local);
    const [, hem] = clothAt((corner.x + HALF_WIDTH) / (HALF_WIDTH * 2), 0);

    return Math.max(0, hem - corner.y) * 0.5;
  });
};
