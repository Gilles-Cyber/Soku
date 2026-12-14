import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { LogoBadge } from "@/components/brand/logo-mark";
import { ROLE_LABEL } from "@/lib/nav";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { mustChangePassword: true },
  });

  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card/50 md:flex md:flex-col print:!hidden">
        <div className="flex h-16 items-center gap-2 border-b border-border px-4 font-display text-lg font-bold text-primary">
          <LogoBadge className="h-8 w-8 shrink-0" />
          SOKU
        </div>
        <div className="flex-1 overflow-y-auto">
          <Sidebar role={session.user.role} />
        </div>
        <div className="border-t border-border p-3">
          <div className="mb-1 px-3 text-sm font-semibold text-foreground">
            {session.user.name}
          </div>
          <div className="mb-2 px-3 text-xs text-muted-foreground">
            {ROLE_LABEL[session.user.role]} ·{" "}
            <Link href="/mon-compte" className="underline-offset-2 hover:underline focus-visible:underline">
              Mon compte
            </Link>
          </div>
          <SignOutButton />
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border px-6 md:hidden print:hidden">
          <span className="flex items-center gap-2 font-display text-lg font-bold text-primary">
            <LogoBadge className="h-7 w-7 shrink-0" />
            SOKU
          </span>
          <span className="flex items-center gap-3">
            <Link href="/mon-compte" className="text-sm text-muted-foreground underline-offset-2 hover:underline">
              Mon compte
            </Link>
            <SignOutButton />
          </span>
        </header>
        <main className="flex-1 bg-background p-4 pb-24 sm:p-6 md:pb-6">
          {account?.mustChangePassword && (
            <div role="alert" className="mb-4 rounded-lg border border-gold-500/40 bg-gold-400/10 px-4 py-3 text-sm text-foreground">
              Vous utilisez un mot de passe temporaire.{" "}
              <Link href="/mon-compte" className="font-semibold underline">
                Choisissez votre mot de passe
              </Link>
              .
            </div>
          )}
          {children}
        </main>
      </div>
      <MobileNav role={session.user.role} />
    </div>
  );
}
