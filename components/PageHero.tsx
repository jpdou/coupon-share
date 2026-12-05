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
    <section className="border-b border-[#e9eee3] bg-bg-alt pb-[34px] pt-1.5">
      <div className="container-page flex items-end justify-between gap-6 max-[640px]:flex-col max-[640px]:items-start">
        <div>
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-1 text-[clamp(30px,3.6vw,42px)] font-extrabold leading-[1.1] tracking-[-1.6px] text-ink">
            {title}
          </h1>
          <p className="mt-2 text-sm text-muted">{description}</p>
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
    <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[#d9e3d0] bg-[#fbfcf9] px-6 py-[58px] text-center">
      {icon ? (
        <span className="mb-4 grid h-[58px] w-[58px] place-items-center rounded-2xl bg-brand-soft text-brand-dark">
          {icon}
        </span>
      ) : null}
      <h3 className="text-xl font-bold tracking-[-0.4px] text-ink">{title}</h3>
      <p className="mt-[7px] max-w-[420px] text-[13.5px] text-muted">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
