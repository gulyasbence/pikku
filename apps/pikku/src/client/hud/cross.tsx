import { X } from "lucide-react";

import { FOCUS, ICON } from "./surface.ts";

interface CrossProps {
  onClose: () => void;
}

/**
 * The cross in the top corner of something that can be shut: a tab of
 * paper, with more room round it for a finger than it shows.
 */
export const Cross = ({ onClose }: CrossProps) => (
  <button
    aria-label="Close"
    className={`hover:bg-paper-bright absolute top-4 right-4 grid size-8 place-items-center bg-[#f5e3ba] shadow-[0_2px_0_#cbb48d] active:translate-y-px ${FOCUS}`}
    onClick={onClose}
    type="button"
  >
    <span
      aria-hidden="true"
      className="absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden"
    />
    <X aria-hidden="true" className={`size-4.5 ${ICON}`} />
  </button>
);
