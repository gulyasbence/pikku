import { Eye } from "lucide-react";
import { useEffect, useRef } from "react";

import type { Room } from "../../world/home.ts";
import type { GalleryPage, MadeThing } from "../../world/pages.ts";
import {
  countMade,
  describeMade,
  describeSpot,
  describeStay,
} from "../gallery/words.ts";
import { usePage } from "../live/use-page.ts";
import { Note } from "../shell.tsx";
import { Intro, LINE, SMALL, Stamp } from "./page.tsx";
import workbench from "./stamps/workbench.webp?url";

const REFRESH_MS = 60_000;

/** The four photo corners that hold a picture to the page. */
const Corners = () => (
  <>
    <i aria-hidden="true" className="photo-corner top-0 left-0" />
    <i aria-hidden="true" className="photo-corner top-0 right-0 rotate-90" />
    <i aria-hidden="true" className="photo-corner bottom-0 left-0 -rotate-90" />
    <i
      aria-hidden="true"
      className="photo-corner right-0 bottom-0 rotate-180"
    />
  </>
);

interface ThingProps {
  thing: MadeThing;
  selected: boolean;
}

const Thing = ({ thing, selected }: ThingProps) => {
  const entry = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (selected) {
      entry.current?.scrollIntoView({ block: "start" });
      entry.current?.focus({ preventScroll: true });
    }
  }, [selected]);

  return (
    <li
      className="focus-visible:outline-forest flex scroll-mt-4 flex-col gap-3 rounded-lg"
      ref={entry}
      tabIndex={-1}
      aria-current={selected || undefined}
    >
      <div className="relative p-1.5">
        <img
          alt=""
          className="bg-ink/8 h-auto w-full"
          height={thing.height}
          loading={selected ? "eager" : "lazy"}
          src={`/api/gallery/${thing.id}.png`}
          width={thing.width}
        />
        <Corners />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="font-hand text-forest text-lg/[1.2] font-bold text-balance">
          {thing.title}
        </h3>
        <span className={`${SMALL} text-ink/70 tabular-nums`}>
          {describeStay(thing)}
        </span>
        <p className={`${SMALL} text-forest font-semibold`}>
          {describeSpot(thing)}
        </p>
        <p className={`${LINE} text-ink`}>{thing.shows}</p>
        <p className={`${SMALL} text-ink/70 tabular-nums`}>
          {describeMade(thing)}
        </p>
      </div>
    </li>
  );
};

interface MadeProps {
  page: GalleryPage;
  selected: number | null;
}

const Made = ({ page, selected }: MadeProps) =>
  page.things.length === 0 ? (
    <div className="flex flex-col gap-4 pt-1.5">
      <div className="relative mx-0.75 grid min-h-65 place-items-center px-4 pt-7.5 pb-4.5">
        <Stamp className="h-41 w-43.5" src={workbench} />
        <Corners />
      </div>
      <output className={`${LINE} text-ink/85 block text-center font-semibold`}>
        Pikku has not made anything yet.
      </output>
    </div>
  ) : (
    <div className="flex flex-col gap-5">
      <p className={`${SMALL} text-forest font-semibold tabular-nums`}>
        {countMade(page.total, page.things.length)}
      </p>
      <ul className="grid gap-y-10">
        {page.things.map((thing) => (
          <Thing
            key={thing.id}
            thing={thing}
            selected={thing.id === selected}
          />
        ))}
      </ul>
    </div>
  );

/** Everything Pikku has made at the workbench, newest first. */
interface GalleryProps {
  selected?: number | null;
  onVisit?: (room: Room) => void;
}

export const Gallery = ({ selected = null, onVisit }: GalleryProps) => {
  const loaded = usePage<GalleryPage>("/api/gallery", REFRESH_MS);

  return (
    <>
      <Intro stamp={null}>
        Now and then Pikku makes something at the workbench in the Shed, out of
        whatever is lying about. Pikku decides what to make, and a model draws a
        picture of it from Pikku&rsquo;s words. Some things find a place in the
        Hollow or the Shed.
      </Intro>
      {onVisit ? (
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          {(["hollow", "shed"] as const).map((room) => (
            <button
              key={room}
              type="button"
              onClick={() => onVisit(room)}
              className="text-forest border-forest/25 hover:bg-forest/10 focus-visible:outline-forest flex min-h-11 items-center justify-center gap-2 rounded-full border px-4 text-sm font-bold"
            >
              <Eye aria-hidden="true" size={16} />
              View the {room === "hollow" ? "Hollow" : "Shed"}
            </button>
          ))}
        </div>
      ) : null}
      {loaded.status === "loading" ? <Note>Looking&hellip;</Note> : null}
      {loaded.status === "failed" || loaded.status === "missing" ? (
        <Note>The island could not be reached. Try again in a moment.</Note>
      ) : null}
      {loaded.status === "ready" ? (
        <Made page={loaded.data} selected={selected} />
      ) : null}
    </>
  );
};
