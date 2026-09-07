import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SchoolForm } from "@/components/admin/school-form";
import { Reveal } from "@/components/motion/reveal";

export default async function AdminSchoolPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "SCHOOL_ADMIN" || !session.user.schoolId) redirect("/dashboard");

  const school = await prisma.school.findUnique({ where: { id: session.user.schoolId } });
  if (!school) redirect("/dashboard");

  return (
    <div className="mx-auto max-w-xl">
      <Reveal>
        <SchoolForm initial={{ name: school.name, address: school.address }} />
      </Reveal>
    </div>
  );
}
