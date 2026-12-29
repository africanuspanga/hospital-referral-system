import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-5">
      <Logo />
      <h1 className="mt-4 text-2xl font-bold">This page isn’t here</h1>
      <p className="text-muted">The link may have expired, or the address may be wrong.</p>
      <Link href="/" className="btn btn-primary">Go to the home page</Link>
    </main>
  );
}
