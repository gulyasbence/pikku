import { useEffect, useId, useRef } from "react";
import type { ReactNode, SyntheticEvent } from "react";

import { Cross } from "./cross.tsx";
import { PAPER } from "./surface.ts";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * A sheet of paper laid over everything else, an open page of the almanac
 * included, for something that is done and then put away. The island dims
 * behind it, and nothing there can be reached until the sheet is shut: by
 * its cross, by Escape, or by a press on what is beside it.
 *
 * It is a dialog of the browser's own, opened as one that the rest of the
 * page waits behind, so whoever is at the keyboard stays inside it.
 */
export const Modal = ({ title, onClose, children }: ModalProps) => {
  const modal = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const name = useId();

  // Whoever opened it is taken to the sheet, and put back when it is taken
  // off the page. Where the browser would take them itself depends on the
  // browser, and it puts nobody back when a sheet is taken away still open.
  useEffect(() => {
    const dialog = modal.current;
    const before = document.activeElement;
    dialog?.showModal();
    sheet.current?.focus({ preventScroll: true });

    return () => {
      dialog?.close();

      if (before instanceof HTMLElement && before.isConnected) {
        before.focus({ preventScroll: true });
      }
    };
  }, []);

  // An open page of the almanac shuts at Escape, wherever on the page it is
  // pressed. While the sheet is open Escape is for the sheet, so it is heard
  // here first and goes no further. The browser still acts on it, and asks
  // for the sheet to be shut.
  useEffect(() => {
    const keep = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
      }
    };

    document.addEventListener("keydown", keep, true);

    return () => {
      document.removeEventListener("keydown", keep, true);
    };
  }, []);

  /**
   * The browser asks for the sheet to be shut at Escape, and at a phone's
   * way of going back. Whoever opened the sheet shuts it, as with the cross,
   * so the browser is kept from doing so itself.
   *
   * A visitor who shuts the box they were picking a file from has cancelled
   * that, and word of it comes up through the sheet. It is no wish to shut
   * the sheet.
   */
  const cancel = (event: SyntheticEvent<HTMLDialogElement>): void => {
    if (event.target !== event.currentTarget) {
      return;
    }

    event.preventDefault();
    onClose();
  };

  return (
    <dialog
      aria-labelledby={name}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none grid-cols-1 grid-rows-1 place-items-center overflow-hidden bg-transparent pt-(--edge-top) pr-(--edge-right) pb-(--edge-bottom) pl-(--edge-left) outline-none backdrop:bg-transparent open:grid"
      onCancel={cancel}
      ref={modal}
    >
      <div
        className={`paper-slip flex max-h-full w-full max-w-md flex-col transition-[opacity,translate] duration-200 ease-out outline-none [--paper-colour:var(--color-page)] starting:translate-y-3 starting:opacity-0 motion-reduce:starting:translate-y-0 ${PAPER}`}
        ref={sheet}
        tabIndex={-1}
      >
        <h2
          className="font-hand text-forest shrink-0 pt-5 pr-14 pb-1 pl-6 text-2xl/8 font-bold text-balance"
          id={name}
        >
          {title}
        </h2>
        <div className="min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:#b2a27c_transparent] overflow-y-auto overscroll-contain px-6 pt-3 pb-6">
          {children}
        </div>
        <Cross onClose={onClose} />
      </div>
      {/*
        What is beside the sheet, dimmed. A press that begins and ends on it
        shuts the sheet. It is under the sheet, though it comes after it.
      */}
      <button
        aria-hidden="true"
        className="bg-ink/45 fixed inset-0 -z-10 transition-opacity duration-200 ease-out starting:opacity-0"
        onClick={onClose}
        tabIndex={-1}
        type="button"
      />
    </dialog>
  );
};
