import type { Arrangement, Displayed, Piece } from "../../world/home.ts";
import { MADE_RECALLED } from "../../world/made.ts";
import type { Made } from "../jobs/maker.ts";
import type { Finished, MadeRow, Making } from "../makes.ts";
import type { Spend } from "../mind/mind.ts";
import { spendColumns } from "./store.ts";

/**
 * What Pikku has set out to make at the workbench, and what came of each
 * thing. One is queued with the action that asked for it, made by a session
 * that is looked in on until it is over, and then told to Pikku and to
 * anyone watching.
 */

/** Something Pikku stood at the workbench to make. */
export interface Wanted {
  /** The call that asked for it. One call is one thing made. */
  callId: string;
  day: number;
  at: number;
  realAt: number;
  what: string;
}

/**
 * Puts a thing in the queue. It is written with the action that asked for
 * it, so it is queued exactly once however the turn then goes.
 */
export const queueMake = (sql: SqlStorage, wanted: Wanted): void => {
  sql.exec(
    `INSERT OR IGNORE INTO makes (call_id, day, at, real_at, what, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`,
    wanted.callId,
    wanted.day,
    wanted.at,
    wanted.realAt,
    wanted.what
  );
};

/** The thing that is being made, or has waited longest to be, if any. */
export const nextMake = (sql: SqlStorage): Making | null => {
  const [row] = sql
    .exec<Making>(
      `SELECT id, what, status, session, begun_real_at FROM makes
       WHERE status IN ('pending', 'making') ORDER BY id LIMIT 1`
    )
    .toArray();

  return row ?? null;
};

/** Notes the session that has started on a thing, and when it did. */
export const beginMake = (
  sql: SqlStorage,
  id: number,
  session: string,
  realAt: number
): void => {
  sql.exec(
    `UPDATE makes SET status = 'making', session = ?, begun_real_at = ?
     WHERE id = ?`,
    session,
    realAt,
    id
  );
};

/** How making a thing ended. */
export interface MakeEnd {
  /** Why nothing came of it, if nothing did. */
  error: string | null;
  /** The words for what was made. Null if nothing was. */
  made: Made | null;
  /** Where its picture is kept, and how big that is. Null without one. */
  picture: { key: string; width: number; height: number } | null;
  /** How long it really took, in milliseconds. */
  ms: number;
  spend: Spend | null;
}

/** Writes down how a thing came out. It is made only if it has a picture. */
export const endMake = (sql: SqlStorage, id: number, end: MakeEnd): void => {
  const made = end.picture === null ? null : end.made;
  sql.exec(
    `UPDATE makes
     SET status = ?, ms = ?, error = ?, title = ?, shows = ?, picture = ?,
         width = ?, height = ?, model = ?, input_tokens = ?,
         cached_tokens = ?, output_tokens = ?, reasoning_tokens = ?,
         dollars = ?
     WHERE id = ?`,
    made === null ? "failed" : "done",
    end.ms,
    made === null ? (end.error ?? "Nothing came of it.") : null,
    made?.title ?? null,
    made?.shows ?? null,
    made === null ? null : (end.picture?.key ?? null),
    made === null ? null : (end.picture?.width ?? null),
    made === null ? null : (end.picture?.height ?? null),
    ...spendColumns(end.spend),
    id
  );
};

/** The things that are over and that Pikku has not been told about. */
export const untoldMakes = (sql: SqlStorage): Finished[] =>
  sql
    .exec<Finished>(
      `SELECT id, what, status, title, shows FROM makes
       WHERE told_at IS NULL AND status IN ('done', 'failed') ORDER BY id`
    )
    .toArray();

export const markMakeTold = (sql: SqlStorage, id: number, at: number): void => {
  sql.exec("UPDATE makes SET told_at = ? WHERE id = ?", at, id);
};

/** What Pikku has made and been told of, newest first. */
export const madeThings = (
  sql: SqlStorage,
  limit: number,
  display: readonly Displayed[]
): MadeRow[] =>
  sql
    .exec<MadeRow>(
      `SELECT id, what, title, shows, width, height, told_at, discarded_at FROM makes
       WHERE status = 'done' AND told_at IS NOT NULL AND
         (id IN (SELECT id FROM makes WHERE status = 'done' AND told_at IS NOT NULL
                 ORDER BY id DESC LIMIT ?)
          OR id IN (SELECT value FROM json_each(?)))
       ORDER BY id DESC`,
      limit,
      JSON.stringify(display.map(({ id }) => id))
    )
    .toArray();

/**
 * The world holds what is out. Everything else Pikku has made and heard of
 * is in the box unless it was given up for good. Bring the most recent to
 * the top, and turn up one older thing each day so nothing is buried forever.
 */
const inStorage = `FROM makes WHERE status = 'done' AND told_at IS NOT NULL
    AND picture IS NOT NULL AND discarded_at IS NULL
    AND id NOT IN (SELECT value FROM json_each(?))`;

const byRecency = "ORDER BY COALESCE(stored_at, told_at) DESC, id DESC";

export const chestLid = (sql: SqlStorage, display: readonly Displayed[]) =>
  sql
    .exec<Pick<Piece, "id" | "width" | "height">>(
      `SELECT id, width, height ${inStorage} ${byRecency} LIMIT 2`,
      JSON.stringify(display.map(({ id }) => id))
    )
    .toArray();

export const inBox = (
  sql: SqlStorage,
  display: readonly Displayed[],
  day: number,
  search: string | null = null
): Piece[] => {
  const out = JSON.stringify(display.map(({ id }) => id));

  if (search !== null) {
    return sql
      .exec<Pick<Piece, keyof Piece>>(
        `SELECT id, title, shows, width, height ${inStorage}
        AND (instr(lower(title), lower(?)) OR instr(lower(shows), lower(?)) OR CAST(id AS TEXT) = ?)
        ORDER BY CAST(id AS TEXT) = ? DESC, lower(title) = lower(?) DESC, id DESC LIMIT 4`,
        out,
        search,
        search,
        search,
        search,
        search
      )
      .toArray();
  }

  const pieces = `SELECT id, title, shows, width, height ${inStorage} ${byRecency}`;

  const top = sql
    .exec<Pick<Piece, keyof Piece>>(`${pieces} LIMIT ?`, out, MADE_RECALLED)
    .toArray();

  if (top.length === MADE_RECALLED) {
    const older =
      sql.exec<{ n: number }>(`SELECT COUNT(*) AS n ${inStorage}`, out).one()
        .n - MADE_RECALLED;

    if (older > 0) {
      top.push(
        sql
          .exec<Pick<Piece, keyof Piece>>(
            `${pieces} LIMIT 1 OFFSET ?`,
            out,
            MADE_RECALLED + ((day - 1) % older)
          )
          .one()
      );
    }
  }

  return top;
};

/** Called inside the same transaction as the action and the new world. */
export const putAway = (
  sql: SqlStorage,
  before: readonly Displayed[],
  action: Arrangement,
  at: number
): void => {
  if (action.to === "discard") {
    sql.exec("UPDATE makes SET discarded_at = ? WHERE id = ?", at, action.id);

    return;
  }

  const id =
    action.to === "store"
      ? action.id
      : before.find(({ spot }) => spot === action.to)?.id;

  if (id !== undefined && (action.to === "store" || id !== action.id)) {
    sql.exec("UPDATE makes SET stored_at = ? WHERE id = ?", at, id);
  }
};

/** How many things Pikku has made and been told of, in all. */
export const madeCount = (sql: SqlStorage): number =>
  sql
    .exec<{ total: number }>(
      `SELECT COUNT(*) AS total FROM makes
       WHERE status = 'done' AND told_at IS NOT NULL`
    )
    .one().total;

/**
 * What the thing Pikku made on a day is called, once Pikku has been told of
 * it. Null on a day with nothing made, and on one when what Pikku set out
 * to make would not come together.
 */
export const thingMadeOn = (sql: SqlStorage, day: number): string | null =>
  sql
    .exec<{ title: string }>(
      `SELECT title FROM makes
       WHERE day = ? AND status = 'done' AND told_at IS NOT NULL
       ORDER BY id DESC LIMIT 1`,
      day
    )
    .toArray()[0]?.title ?? null;

/** What the last few things Pikku made are called, newest first. */
export const madeTitles = (sql: SqlStorage, limit: number): string[] =>
  sql
    .exec<{ title: string }>(
      `SELECT title FROM makes WHERE status = 'done' AND told_at IS NOT NULL
     ORDER BY id DESC LIMIT ?`,
      limit
    )
    .toArray()
    .map(({ title }) => title);

/**
 * Where the picture of a made thing is kept, if it may be shown: only once
 * Pikku and anyone watching have been told of it.
 */
export const shownMade = (sql: SqlStorage, id: number): string | null =>
  sql
    .exec<{ picture: string }>(
      `SELECT picture FROM makes
       WHERE id = ? AND status = 'done' AND told_at IS NOT NULL
         AND picture IS NOT NULL`,
      id
    )
    .toArray()[0]?.picture ?? null;
