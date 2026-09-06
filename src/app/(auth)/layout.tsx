import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-full flex-1 items-center justify-center overflow-hidden px-4 py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-gradient-soku opacity-15 blur-3xl"
      />
      <div className="relative w-full max-w-md">
        <Link
          href="/"
          className="mb-8 flex items-center justify-center gap-2 font-display text-xl font-bold text-primary"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-soku text-sm font-bold text-white">
            S
          </span>
          SOKU
        </Link>
        {children}
      </div>
    </div>
  );
}
