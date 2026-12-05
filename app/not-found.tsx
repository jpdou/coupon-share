import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <section className="py-[58px]">
      <div className="container-page">
        <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[#d9e3d0] bg-[#fbfcf9] px-6 py-[58px] text-center">
          <span className="text-[74px] font-extrabold leading-none tracking-[-5px] text-brand">
            404
          </span>
          <h1 className="mt-2 text-xl font-bold tracking-[-0.4px] text-ink">
            This coupon page moved or never existed.
          </h1>
          <p className="mt-[7px] max-w-[420px] text-[13.5px] text-muted">
            Head back to the homepage or browse all stores to keep saving.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link href="/" className="btn btn-primary">
              Go to homepage
            </Link>
            <Link href="/coupons/" className="btn btn-outline">
              Browse stores
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
