import Link from "next/link";

export const Logo = ({ light }: { light?: boolean }) => (
  <Link href="/" className={`font-display text-2xl tracking-tight ${light ? "text-white" : "text-ink"}`}>
    Salon<span className={light ? "text-petal" : "text-rose"}>Connect</span>
  </Link>
);
