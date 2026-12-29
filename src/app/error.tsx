"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-start justify-center gap-4 px-5">
      <h1 className="text-2xl font-bold">This page didn’t load</h1>
      <p className="text-muted">Check your internet connection, then try again.</p>
      <button onClick={() => reset()} className="btn btn-primary">Try again</button>
    </main>
  );
}
