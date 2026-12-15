import {
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import type { Material, Texture, Raycaster } from "three";

import type { Displayed, Spot, Home } from "../../world/home.ts";
import type { ViewerState } from "../../world/viewer.ts";
import { CHEST } from "./camp.ts";
import { homeForm } from "./furnishings.ts";
import type { Ground } from "./ground.ts";
import { toGround } from "./island.ts";
import { beam, box, createForm, toGeometry } from "./kit.ts";
import { SHED, TARP, fromBuilding } from "./layout.ts";
import {
  PAPER,
  TERRACOTTA,
  STRAW,
  TIMBER,
  TIMBER_DARK,
  TIMBER_PALE,
} from "./palette.ts";
import { turnOf } from "./site.ts";

/** Distances from the middle of each roof in map units. Turn just a
 * little towards the bed or the bench, as a picture on a stand would. */
const STANDS = {
  bedside: { roof: TARP, forward: -0.7, across: 5.25, turn: 0.24, lift: 0 },
  mat: { roof: TARP, forward: 4.8, across: -8, turn: -0.34, lift: 0 },
  bench: { roof: SHED, forward: -0.3, across: 12, turn: 0.42, lift: 0.03 },
  door: { roof: SHED, forward: 9.8, across: -5.7, turn: -0.16, lift: 0.03 },
};

/** The wooden supports are separate from the paper so a print can lean. */
const support = (mount: Displayed["mount"], wide: number, high: number) => {
  const form = createForm();

  if (mount === "string") {
    const top = 1.38;

    for (const side of [-1, 1]) {
      const x = side * (wide / 2 + 0.07);
      beam(form, [x, -0.03, 0], [x, top + 0.045, 0], 0.044, TIMBER);
      beam(form, [x, top, 0], [0, top - 0.1, 0], 0.012, STRAW);
      box(
        form,
        [side * wide * 0.3, top - 0.14, 0.022],
        [0.044, 0.12, 0.048],
        TIMBER_PALE
      );
    }

    return { form, base: top - 0.09 - high, lean: 0 };
  }

  if (mount === "pin") {
    box(form, [0, -0.03, -0.08], [0.105, 1.24, 0.12], TIMBER);

    for (const offset of [-1, 0, 1]) {
      box(
        form,
        [0, 0.48 + ((offset + 1) * high) / 3, -0.034],
        [wide + 0.12, high / 3 - 0.008, 0.059],
        TIMBER_PALE
      );
    }

    return { form, base: 0.48, lean: 0 };
  }

  if (mount === "prop") {
    box(form, [0, 0, -0.19], [wide + 0.1, high * 0.71, 0.37], TIMBER);

    for (const y of [0, high * 0.71 - 0.055]) {
      box(form, [0, y, -0.19], [wide + 0.14, 0.055, 0.41], TIMBER_PALE);
    }

    return { form, base: 0.015, lean: -0.3 };
  }

  const base = 0.42;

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

  return { form, base, lean: 0 };
};

const printOf = (picture: Texture, width: number, height: number) => {
  picture.colorSpace = SRGBColorSpace;

  const print = new Mesh(
    new PlaneGeometry(width, height),
    new MeshLambertMaterial({ map: picture, alphaTest: 0.5 })
  );

  print.receiveShadow = true;

  return print;
};

/** Keep the picture's own proportions. */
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
  const { form, base, lean } = support(piece.mount, wide, high);
  const standMesh = new Mesh(toGeometry(form), matte);
  standMesh.castShadow = true;
  standMesh.receiveShadow = true;
  const board = createForm();
  box(
    board,
    [0, 0, 0],
    [wide, high, 0.035],
    piece.mount === "string" ? PAPER : TIMBER_DARK
  );
  box(board, [0, 0.026, 0.018], [wide - 0.052, high - 0.052, 0.01], PAPER);

  if (piece.mount === "pin") {
    box(board, [0, high - 0.052, 0.037], [0.048, 0.048, 0.03], TERRACOTTA);
  }

  const frame = new Mesh(toGeometry(board), matte);
  frame.rotation.x = lean;
  frame.position.set(0, base, -Math.sin(lean) * high * 0.74);
  frame.castShadow = true;
  frame.receiveShadow = true;
  const print = printOf(picture, width, height);
  print.position.set(0, high / 2, 0.025);
  frame.add(print);
  group.add(standMesh, frame);

  return {
    group,
    id: piece.id,
    mount: piece.mount,
    dispose: () => {
      group.removeFromParent();
      standMesh.geometry.dispose();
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
        !pieces.some(
          (piece) =>
            piece.spot === spot &&
            piece.id === current.id &&
            piece.mount === current.mount
        )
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

  const hit = (ray: Raycaster) => {
    const [first] = ray.intersectObject(group);

    const picked =
      first &&
      [...stands.values()].find(({ group: standGroup }) =>
        standGroup.getObjectById(first.object.id)
      );

    return picked && first ? { id: picked.id, distance: first.distance } : null;
  };

  return { group, show, hit };
};

/** Keep the fabric and the two pictures at the top of the box across snapshots. */
export const createHollow = (
  ground: Ground,
  matte: Material,
  load: (id: number) => Texture
) => {
  const group = new Group();
  const chest = new Group();
  const at = toGround(TARP.at);
  chest.position.set(at.x, ground.heightAt(at.x, at.z), at.z);
  chest.rotation.y = turnOf(TARP);
  group.add(chest);
  let last = "";
  let cloth: Mesh | null = null;
  let ids = "";
  const prints: ReturnType<typeof printOf>[] = [];

  const clear = () => {
    for (const print of prints) {
      print.removeFromParent();
      print.geometry.dispose();
      print.material.map?.dispose();
      print.material.dispose();
    }

    prints.length = 0;
  };

  const show = (home: Home, pieces: ViewerState["chest"] = []) => {
    const next = JSON.stringify(home);

    if (next !== last) {
      last = next;
      cloth?.removeFromParent();
      cloth?.geometry.dispose();
      cloth = new Mesh(toGeometry(homeForm(ground, home)), matte);
      cloth.receiveShadow = true;
      cloth.castShadow = true;
      group.add(cloth);
    }

    const top = pieces.map(({ id }) => id).join(",");

    if (ids === top) {
      return;
    }

    ids = top;
    clear();

    for (const [index, piece] of pieces.entries()) {
      const scale = 0.41 / Math.max(piece.width, piece.height);

      const print = printOf(
        load(piece.id),
        piece.width * scale,
        piece.height * scale
      );

      print.rotation.set(-0.39, Math.PI, index === 0 ? 0.12 : -0.15);
      print.position.set(CHEST[0] - 0.2 + index * 0.4, 0.48, CHEST[2] + 0.045);
      prints.push(print);
      chest.add(print);
    }
  };

  return {
    group,
    show,
    dispose: () => {
      clear();
      cloth?.geometry.dispose();
      group.removeFromParent();
    },
  };
};
