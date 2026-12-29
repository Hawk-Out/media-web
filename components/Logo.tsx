/* eslint-disable @next/next/no-img-element */
import { brand } from "@/lib/brand";

/** The round #UMRT badge. Picks a file sized for where it is shown. */
export default function Logo({ className = "h-8 w-8", large = false }: { className?: string; large?: boolean }) {
  return (
    <img
      src={large ? "/brand/logo-512.png" : "/brand/logo-192.png"}
      alt={`${brand.team} logo`}
      width={large ? 512 : 192}
      height={large ? 512 : 192}
      className={`shrink-0 rounded-full ${className}`}
    />
  );
}
