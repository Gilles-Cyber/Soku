import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLE_LABEL } from "@/lib/nav";
import { changePasswordAction } from "@/lib/school/actions/staff";
import { ActionForm } from "@/components/gestion/action-form";
import { Field, PageHeader } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";

export const metadata = { title: "Mon compte" };

export default async function MyAccountPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { name: true, email: true, role: true, mustChangePassword: true, school: { select: { name: true } } },
  });
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Mon compte" description={`${user.name} Â· ${user.email} Â· ${ROLE_LABEL[user.role]}${user.school ? ` Â· ${user.school.name}` : ""}`} />
      <div className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-3 font-semibold">{user.mustChangePassword ? "Choisissez votre mot de passe" : "Changer de mot de passe"}</h2>
        <ActionForm action={changePasswordAction} submitLabel="Enregistrer le mot de passe" resetOnSuccess>
          <Field label="Mot de passe actuel (ou temporaire)" htmlFor="current">
            <Input id="current" name="current" type="password" autoComplete="current-password" required />
          </Field>
          <Field label="Nouveau mot de passe (8 caractÃ¨res minimum)" htmlFor="next">
            <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <Field label="Confirmer le nouveau mot de passe" htmlFor="confirm">
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
        </ActionForm>
      </div>
    </div>
  );
}
