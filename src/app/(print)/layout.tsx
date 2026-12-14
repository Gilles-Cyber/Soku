import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { PrintButton } from "@/components/gestion/print-button";

export const metadata = { robots: { index: false, follow: false } };

/** Mise en page des documents imprimables (bulletins, reçus, cartes) : sans menu, fond blanc. */
export default async function PrintLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return (
    <div className="min-h-full bg-muted/40 print:bg-white">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-2 print:hidden">
        <Link href="/dashboard" className="text-sm text-primary underline">
          ← Retour à SOKU
        </Link>
        <PrintButton />
      </div>
      <div className="p-4 print:p-0">{children}</div>
    </div>
  );
}
