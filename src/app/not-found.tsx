import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid h-dvh place-content-center gap-3 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link href="/" className="font-semibold text-emerald-400">
        Go to dashboard
      </Link>
    </main>
  );
}
