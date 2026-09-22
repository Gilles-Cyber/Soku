import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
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

  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card/50 md:flex md:flex-col">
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
            {ROLE_LABEL[session.user.role]}
          </div>
          <SignOutButton />
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border px-6 md:hidden">
          <span className="flex items-center gap-2 font-display text-lg font-bold text-primary">
            <LogoBadge className="h-7 w-7 shrink-0" />
            SOKU
          </span>
          <SignOutButton />
        </header>
        <main className="flex-1 bg-background p-6 pb-24 md:pb-6">{children}</main>
      </div>
      <MobileNav role={session.user.role} />
    </div>
  );
}
