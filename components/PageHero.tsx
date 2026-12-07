import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs";

export function PageHero({
  title,
  description,
  crumbs,
  extra,
}: {
  title: string;
  description: string;
  crumbs: Crumb[];
  extra?: ReactNode;
}) {
  return (
    <section className="border-b border-[#e9eee3] bg-bg-alt pb-6 pt-1.5 sm:pb-[34px]">
      <div className="container-page flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div>
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-1 text-[clamp(28px,7vw,42px)] font-extrabold leading-[1.1] tracking-[-1.2px] text-ink sm:tracking-[-1.6px]">
            {title}
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted sm:text-sm">{description}</p>
        </div>
        {extra}
      </div>
    </section>
  );
}

export function EmptyState({
  title,
  text,
  action,
  icon,
}: {
  title: string;
  text: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[#d9e3d0] bg-[#fbfcf9] px-5 py-12 text-center sm:px-6 sm:py-[58px]">
      {icon ? (
        <span className="mb-4 grid h-[58px] w-[58px] place-items-center rounded-2xl bg-brand-soft text-brand-dark">
          {icon}
        </span>
      ) : null}
      <h3 className="text-lg font-bold tracking-[-0.4px] text-ink sm:text-xl">{title}</h3>
      <p className="mt-[7px] max-w-[420px] text-[13px] leading-relaxed text-muted sm:text-[13.5px]">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
