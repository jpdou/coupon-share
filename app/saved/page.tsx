import type { Metadata } from "next";
import { SavedList } from "@/components/SavedList";

export const metadata: Metadata = {
  title: "Saved Coupons",
  description:
    "Your personal collection of saved coupon codes and deals on CouponShare.",
  alternates: { canonical: "/saved/" },
  robots: { index: false, follow: true },
};

export default function SavedPage() {
  return <SavedList />;
}
