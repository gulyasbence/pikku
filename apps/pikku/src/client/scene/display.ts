import {
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import type { Material, Texture } from "three";

import type { Displayed, Spot } from "../../world/home.ts";
import type { Ground } from "./ground.ts";
import { toGround } from "./island.ts";
import { beam, box, createForm, toGeometry } from "./kit.ts";
import { SHED, TARP, fromBuilding } from "./layout.ts";
import { PAPER, TIMBER, TIMBER_DARK, TIMBER_PALE } from "./palette.ts";

/** Distances from the middle of each roof in map units. Turn just a
 * little towards the bed or the bench, as a picture on a stand would. */
const STANDS = {
  bedside: { roof: TARP, forward: -0.7, across: 5.9, turn: 0.24, lift: 0 },
  mat: { roof: TARP, forward: 4.8, across: -8, turn: -0.34, lift: 0 },
  bench: { roof: SHED, forward: -0.3, across: 12, turn: 0.42, lift: 0.03 },
  door: { roof: SHED, forward: 9.8, across: -5.7, turn: -0.16, lift: 0.03 },
};

/** A little easel with a paper mount. Keep the picture's own proportions. */
const stand = (
  piece: Displayed,
  ground: Ground,
  matte: Material,
  picture: Texture
) => {
  const { roof, forward, across, turn, lift } = STANDS[piece.spot];
  const at = toGround(fromBuilding(roof, forward, across));
  const floor = toGround(roof.at);
  const group = new Group();
  group.position.set(at.x, ground.heightAt(floor.x, floor.z) + lift, at.z);
  group.rotation.y = Math.atan2(roof.front.x, roof.front.y) + turn;

  const scale = 0.64 / Math.max(piece.width, piece.height);
  const width = piece.width * scale;
  const height = piece.height * scale;
  const wide = Math.max(width, 0.34) + 0.15;
  const high = Math.max(height, 0.28) + 0.15;
  const base = 0.29;
  const form = createForm();

  for (const side of [-1, 1]) {
    beam(
      form,
      [side * 0.22, -0.02, 0],
      [side * 0.08, base + high, -0.08],
      0.065,
      TIMBER
    );
  }

  beam(
    form,
    [0, -0.02, -0.32],
    [0, base + high - 0.08, -0.08],
    0.065,
    TIMBER_DARK
  );
  box(form, [0, base - 0.05, 0.01], [wide + 0.08, 0.055, 0.16], TIMBER_PALE);
  box(form, [0, base, 0], [wide, high, 0.065], TIMBER_DARK);
  box(form, [0, base + 0.035, 0.034], [wide - 0.07, high - 0.07, 0.012], PAPER);
  const frame = new Mesh(toGeometry(form), matte);
  frame.castShadow = true;
  frame.receiveShadow = true;

  picture.colorSpace = SRGBColorSpace;

  const print = new Mesh(
    new PlaneGeometry(width, height),
    new MeshLambertMaterial({ map: picture, alphaTest: 0.5 })
  );

  print.position.set(0, base + high / 2, 0.043);
  print.receiveShadow = true;
  group.add(frame, print);

  return {
    group,
    id: piece.id,
    dispose: () => {
      group.removeFromParent();
      frame.geometry.dispose();
      print.geometry.dispose();
      print.material.dispose();
      picture.dispose();
    },
  };
};

/** Keep a stand through all the frames and snapshots in which it stays
 * where it is. Only a change of occupant needs another picture. */
export const createDisplay = (
  ground: Ground,
  matte: Material,
  load: (id: number) => Texture
) => {
  const group = new Group();
  const stands = new Map<Spot, ReturnType<typeof stand>>();

  const show = (pieces: readonly Displayed[]): void => {
    for (const [spot, current] of stands) {
      if (
        !pieces.some((piece) => piece.spot === spot && piece.id === current.id)
      ) {
        current.dispose();
        stands.delete(spot);
      }
    }

    for (const piece of pieces) {
      if (!stands.has(piece.spot)) {
        const added = stand(piece, ground, matte, load(piece.id));
        stands.set(piece.spot, added);
        group.add(added.group);
      }
    }
  };

  return { group, show };
};
