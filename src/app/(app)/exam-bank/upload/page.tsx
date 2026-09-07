import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { UploadExamForm } from "@/components/exam-bank/upload-exam-form";
import { Reveal } from "@/components/motion/reveal";

export default async function UploadExamPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "TEACHER" && session.user.role !== "SCHOOL_ADMIN") {
    redirect("/exam-bank");
  }

  return (
    <div className="mx-auto max-w-xl">
      <Reveal>
        <UploadExamForm />
      </Reveal>
    </div>
  );
}
