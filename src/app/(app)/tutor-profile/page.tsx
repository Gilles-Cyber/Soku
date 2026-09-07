import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TutorProfileForm } from "@/components/tutors/tutor-profile-form";
import { Reveal } from "@/components/motion/reveal";

export default async function TutorProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "TUTOR") redirect("/dashboard");

  const profile = await prisma.tutorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile) redirect("/dashboard");

  return (
    <div className="mx-auto max-w-2xl">
      <Reveal>
        <TutorProfileForm
          initial={{
            bio: profile.bio,
            subjects: profile.subjects,
            levels: profile.levels,
            hourlyRate: profile.hourlyRate,
            city: profile.city,
            remote: profile.remote,
          }}
        />
      </Reveal>
    </div>
  );
}
