"use client";

import { useSaved } from "./SavedProvider";
import { Icon } from "./Icons";

export function Newsletter() {
  const { notify } = useSaved();

  return (
    <section className="pb-[66px] pt-3">
      <div className="container-page">
        <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-8 overflow-hidden rounded-3xl bg-[linear-gradient(118deg,#163c14,#2f7227_68%,#3f8f2f)] px-[clamp(24px,4.5vw,58px)] py-[42px] text-white max-[640px]:grid-cols-1 max-[640px]:gap-[22px]">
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
            className="relative flex w-max max-w-full gap-1.5 rounded-full bg-white p-[5px]"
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
              className="w-[260px] max-w-[calc(100vw-140px)] bg-transparent px-4 py-[11px] text-[13.5px] text-ink outline-none placeholder:text-[#909a88]"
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
