import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/motion/reveal";
import { ROLE_LABEL } from "@/lib/nav";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "SCHOOL_ADMIN" || !session.user.schoolId) redirect("/dashboard");

  const users = await prisma.user.findMany({
    where: { schoolId: session.user.schoolId },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <h1 className="mb-6 font-display text-2xl font-bold text-foreground">
          Membres de l&apos;école ({users.length})
        </h1>
        <Card>
          <CardContent className="divide-y divide-border pt-6">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium text-foreground">{u.name}</p>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </div>
                <Badge variant="outline">{ROLE_LABEL[u.role]}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </Reveal>
    </div>
  );
}
