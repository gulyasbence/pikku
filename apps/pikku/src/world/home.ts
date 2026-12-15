import type { PlaceId } from "./map.ts";

/** Names survive a change of scenery. Only the viewer knows the coordinates. */
export const SPOTS = ["bedside", "mat", "bench", "door"] as const;

export type Room = "hollow" | "shed";

export type Spot = (typeof SPOTS)[number];

export const AT_SPOT = {
  bedside: { place: "hollow", words: "beside the bed in the Hollow" },
  mat: { place: "hollow", words: "by the striped mat in the Hollow" },
  bench: { place: "shed", words: "beside the workbench in the Shed" },
  door: { place: "shed", words: "by the entrance to the Shed" },
} as const satisfies Record<Spot, { place: PlaceId; words: string }>;

export const DESTINATIONS = [...SPOTS, "store", "discard"] as const;

export type Destination = (typeof DESTINATIONS)[number];

export const isDestination = (name: string): name is Destination =>
  DESTINATIONS.some((to) => name === to);

export const spotsAt = (place: PlaceId): Spot[] =>
  SPOTS.filter((spot) => AT_SPOT[spot].place === place);

/** Only a finished thing Pikku has heard about can be put out. */
export interface Piece {
  id: number;
  title: string;
  shows: string;
  width: number;
  height: number;
}

export const MOUNTS = ["easel", "string", "pin", "prop"] as const;

export type Mount = (typeof MOUNTS)[number];

export const MOUNTED: Record<Mount, string> = {
  easel: "on an easel",
  string: "hanging from a string",
  pin: "pinned to timber",
  prop: "propped against a crate",
};

export const FABRICS = ["bed", "mat", "curtains"] as const;
export const DYES = ["blue", "olive", "terracotta", "gold"] as const;
export const WEAVES = ["plain", "stripes", "checks"] as const;

export interface Cloth {
  colour: (typeof DYES)[number];
  pattern: (typeof WEAVES)[number];
}

export type Fabric = (typeof FABRICS)[number];

export interface Home extends Record<Fabric, Cloth> {
  rests: number;
}

export const FIRST_HOME: Home = {
  bed: { colour: "blue", pattern: "plain" },
  mat: { colour: "terracotta", pattern: "stripes" },
  curtains: { colour: "olive", pattern: "plain" },
  rests: 0,
};

export const WORN_AFTER = 120;

export const wear = (home: Home): number =>
  Math.min(1, home.rests / WORN_AFTER);

export const clothName = ({ colour, pattern }: Cloth): string =>
  pattern === "plain" ? `plain ${colour}` : `${colour} and cream ${pattern}`;

export const describeHomeCloth = (home: Home): string =>
  FABRICS.map((part) => `${part}: ${clothName(home[part])}`).join(", ");

export interface Decoration extends Cloth {
  type: "decorate";
  part: Fabric;
}

export interface Rummage {
  type: "rummage";
  query: string;
}

export interface Displayed extends Piece {
  /** Days of Pikku's life. Old displays have no known starting day. */
  since?: number;
  mount?: Mount;
  spot: Spot;
}

export interface Arrangement {
  type: "arrange";
  mount?: Mount;
  id: number;
  to: Destination;
}

type Change =
  | { ok: true; display: Displayed[]; text: string }
  | { ok: false; reason: string };

const currentMount = (piece?: Displayed): Mount => piece?.mount ?? "easel";

/** Only the things here and what is put away are within reach. */
export const arrange = (
  display: readonly Displayed[],
  stored: readonly Piece[],
  place: PlaceId,
  { id, to, mount }: Arrangement,
  day?: number
): Change => {
  const here = spotsAt(place);

  if (here.length === 0) {
    return {
      ok: false,
      reason: "You can put things out in the Hollow or the Shed.",
    };
  }

  const before = display.find((piece) => piece.id === id);
  const piece = before ?? stored.find((item) => item.id === id);

  if (!piece || (before && !here.includes(before.spot))) {
    return {
      ok: false,
      reason: "Choose something here or among the things put away.",
    };
  }

  const name = `“${piece.title}”`;
  const rest = display.filter((item) => item.id !== id);

  if (to === "discard") {
    return {
      ok: true,
      display: rest,
      text: `Pikku let go of ${name} for good.`,
    };
  }

  if (to === "store") {
    return before
      ? { ok: true, display: rest, text: `Pikku put ${name} away.` }
      : { ok: false, reason: "That is already put away." };
  }

  if (!here.includes(to)) {
    return {
      ok: false,
      reason: "Put it away first and walk over there to set it out.",
    };
  }

  const style = mount ?? currentMount(before);
  const sameSpot = before?.spot === to;

  if (sameSpot && currentMount(before) === style) {
    return { ok: false, reason: "That is already there." };
  }

  const other = rest.find((item) => item.spot === to);
  const moved = before && !sameSpot ? "moved" : "set";
  const how = style === "easel" ? "" : ` ${MOUNTED[style]}`;
  const away = other ? ` and put “${other.title}” away` : "";

  return {
    ok: true,
    display: [
      ...rest.filter((item) => item.spot !== to),
      {
        ...piece,
        spot: to,
        mount: style,
        since: sameSpot ? before.since : day,
      },
    ],
    text: `Pikku ${moved} ${name}${how} ${AT_SPOT[to].words}${away}.`,
  };
};
