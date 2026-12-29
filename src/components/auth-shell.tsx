import { Logo } from "./logo";

const rows = ["Patient name", "Patient phone", "Service", "Area of concern"];

export function AuthShell({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col bg-white px-5 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-md py-10">
          <h1 className="text-3xl font-bold text-balance">{title}</h1>
          {intro && <p className="mt-2 text-lg text-muted">{intro}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </div>
      <div className="hidden place-items-center border-l border-line p-12 lg:grid" aria-hidden="true">
        <div className="w-full max-w-md">
          <div className="slip">
            <div className="slip-sheet">
              <div className="slip-tear" />
              <div className="px-8 pt-4 pb-10">
                <p className="text-xl font-bold">Referral form</p>
                {rows.map((r) => (
                  <div key={r} className="mt-8 border-b border-[#b9c1da] pb-1.5 text-muted">{r}</div>
                ))}
                <div className="mt-9 border-b border-[#b9c1da]" />
              </div>
            </div>
          </div>
          <p className="mt-10 text-lg text-muted">
            One form for International Eye Hospital, Hope IVF International and International Medical Center.
          </p>
        </div>
      </div>
    </main>
  );
}
