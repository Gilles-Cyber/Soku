import Link from "next/link";
import { cn } from "@/lib/utils";

/** Composants de mise en page partagés par les écrans de gestion (serveur). */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "primary",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "primary" | "accent" | "secondary" | "destructive";
}) {
  const color = {
    primary: "text-primary",
    accent: "text-accent",
    secondary: "text-secondary",
    destructive: "text-destructive",
  }[tone];
  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold", color)}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/50 px-6 py-10 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

/** Tableau responsive : défilement horizontal sur mobile. */
export function TableWrap({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border border-border bg-card shadow-sm", className)}>
      <table className="w-full min-w-max border-collapse text-sm">{children}</table>
    </div>
  );
}

export const th = "border-b border-border bg-muted/60 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground";
export const td = "border-b border-border px-3 py-2 align-middle";

export function LinkButton({
  href,
  children,
  variant = "outline",
  className,
}: {
  href: string;
  children: React.ReactNode;
  variant?: "default" | "outline" | "accent";
  className?: string;
}) {
  const styles = {
    default: "bg-primary text-primary-foreground hover:bg-brown-700 shadow-sm",
    accent: "bg-accent text-accent-foreground hover:bg-petrol-600 shadow-sm",
    outline: "border border-border bg-card text-foreground hover:bg-muted",
  }[variant];
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        styles,
        className
      )}
    >
      {children}
    </Link>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 mt-8 font-display text-lg font-bold text-foreground">{children}</h2>;
}

export function Field({
  label,
  htmlFor,
  children,
  hint,
  className,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function NoActiveYear({ canCreate }: { canCreate: boolean }) {
  return (
    <EmptyState>
      Aucune année scolaire active.{" "}
      {canCreate ? (
        <Link href="/gestion/structure" className="font-medium text-primary underline">
          Créer l&apos;année scolaire
        </Link>
      ) : (
        "Demandez à la direction de créer l'année scolaire."
      )}
    </EmptyState>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "success" | "warning"; children: React.ReactNode }) {
  const styles = {
    info: "border-accent/30 bg-accent/5",
    success: "border-secondary/40 bg-secondary/10",
    warning: "border-gold-500/40 bg-gold-400/10",
  }[tone];
  return <div className={cn("mb-4 rounded-lg border px-4 py-3 text-sm text-foreground", styles)}>{children}</div>;
}
