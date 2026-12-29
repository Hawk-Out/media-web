import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-md space-y-3 text-center">
      <p className="gradient-text font-display text-7xl font-bold">404</p>
      <h1 className="h1">Not found</h1>
      <p className="muted">That page or item doesn&apos;t exist.</p>
      <Link href="/" className="btn">Back to dashboard</Link>
    </div>
  );
}
