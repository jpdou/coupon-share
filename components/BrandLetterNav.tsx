"use client";

import type { MouseEvent } from "react";

const LETTERS = [
  "#",
  ...Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index)),
];

export function BrandLetterNav({ activeLetters }: { activeLetters: string[] }) {
  function jump(event: MouseEvent<HTMLAnchorElement>, anchor: string) {
    const target = document.getElementById(anchor);
    if (!target) return;
    event.preventDefault();

    const header = document.querySelector("header");
    const offset = (header?.getBoundingClientRect().height ?? 0) + 16;
    const top = window.scrollY + target.getBoundingClientRect().top - offset;

    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    window.history.replaceState(null, "", `#${anchor}`);
  }

  return (
    <nav
      aria-label="Jump to a letter"
      className="mb-8 rounded-2xl border border-line bg-white p-3 sm:mb-10 sm:p-4"
    >
      <div className="mb-2 text-[11px] font-extrabold uppercase tracking-[1.2px] text-muted">
        Jump to letter
      </div>
      <div className="flex flex-wrap gap-1.5">
        {LETTERS.map((letter) => {
          const anchor = `brands-${letter === "#" ? "num" : letter.toLowerCase()}`;
          const enabled = activeLetters.includes(letter);

          return enabled ? (
            <a
              key={letter}
              href={`#${anchor}`}
              onClick={(event) => jump(event, anchor)}
              className="grid h-10 w-10 place-items-center rounded-lg border border-[#dfe5d8] text-[12px] font-bold text-[#47503f] transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand-dark sm:h-8 sm:w-8"
            >
              {letter}
            </a>
          ) : (
            <span
              key={letter}
              aria-disabled="true"
              className="grid h-10 w-10 place-items-center rounded-lg text-[12px] font-semibold text-[#c3cbbc] sm:h-8 sm:w-8"
            >
              {letter}
            </span>
          );
        })}
      </div>
    </nav>
  );
}
