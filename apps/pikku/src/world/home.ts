import type { PlaceId } from "./map.ts";

/** Names survive a change of scenery. Only the viewer knows the coordinates. */
export const SPOTS = ["bedside", "mat", "bench", "door"] as const;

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

export interface Displayed extends Piece {
  spot: Spot;
}

export interface Arrangement {
  type: "arrange";
  id: number;
  to: Destination;
}

type Change =
  | { ok: true; display: Displayed[]; text: string }
  | { ok: false; reason: string };

/** Only the things here and what is put away are within reach. */
export const arrange = (
  display: readonly Displayed[],
  stored: readonly Piece[],
  place: PlaceId,
  { id, to }: Arrangement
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

  if (before?.spot === to) {
    return { ok: false, reason: "That is already there." };
  }

  const other = rest.find((item) => item.spot === to);
  const moved = before ? "moved" : "set";
  const away = other ? ` and put “${other.title}” away` : "";

  return {
    ok: true,
    display: [
      ...rest.filter((item) => item.spot !== to),
      { ...piece, spot: to },
    ],
    text: `Pikku ${moved} ${name} ${AT_SPOT[to].words}${away}.`,
  };
};
