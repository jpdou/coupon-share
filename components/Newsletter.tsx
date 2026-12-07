"use client";

import { useSaved } from "./SavedProvider";
import { Icon } from "./Icons";

export function Newsletter() {
  const { notify } = useSaved();

  return (
    <section className="pb-10 pt-2 sm:pb-[66px] sm:pt-3">
      <div className="container-page">
        <div className="relative grid grid-cols-1 items-center gap-[22px] overflow-hidden rounded-3xl bg-[linear-gradient(118deg,#163c14,#2f7227_68%,#3f8f2f)] px-5 py-8 text-white sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-8 sm:px-[clamp(24px,4.5vw,58px)] sm:py-[42px]">
          <div className="pointer-events-none absolute -right-[120px] -top-[140px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.16),transparent_65%)]" />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.8px] text-[#c9e6ba]">
              <Icon name="mail" className="h-[15px] w-[15px]" />
              Weekly savings digest
            </span>
            <h2 className="mt-2 text-[clamp(24px,3vw,34px)] font-extrabold leading-[1.1] tracking-[-1px]">
              Never miss a code again.
            </h2>
            <p className="mt-2 max-w-[460px] text-[13.5px] text-[#cfe3c5]">
              Get the best new coupons in your inbox every Friday. Unsubscribe
              anytime.
            </p>
          </div>
          <form
            className="relative flex w-full max-w-full gap-1.5 rounded-full bg-white p-[5px] sm:w-max"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const input = form.querySelector<HTMLInputElement>(
                'input[name="email"]'
              );
              const email = input?.value.trim();
              if (!email) return;
              notify(`You're in! A welcome code is on its way to ${email}.`);
              form.reset();
            }}
          >
            <input
              type="email"
              name="email"
              required
              placeholder="Enter your email address"
              aria-label="Email address"
              className="min-w-0 flex-1 bg-transparent px-3 py-[11px] text-[16px] text-ink outline-none placeholder:text-[#909a88] sm:w-[260px] sm:flex-none sm:px-4 sm:text-[13.5px]"
            />
            <button type="submit" className="btn btn-primary shrink-0">
              Get deals
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
