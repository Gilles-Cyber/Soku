import { prisma } from "@/lib/prisma";

export type TutorSearchFilters = {
  subject?: string;
  level?: string;
  maxPrice?: number;
};

export async function searchTutors(filters: TutorSearchFilters) {
  return prisma.tutorProfile.findMany({
    where: {
      ...(filters.subject ? { subjects: { has: filters.subject } } : {}),
      ...(filters.level ? { levels: { has: filters.level } } : {}),
      ...(filters.maxPrice ? { hourlyRate: { lte: filters.maxPrice } } : {}),
    },
    include: { user: true },
    orderBy: [{ avgRating: "desc" }, { reviewCount: "desc" }],
  });
}

/** A parent can review a tutor once they've had at least one accepted contact. */
export async function canParentReviewTutor(parentUserId: string, tutorProfileId: string) {
  const accepted = await prisma.tutorContact.findFirst({
    where: { tutorId: tutorProfileId, parentId: parentUserId, status: "ACCEPTED" },
  });
  return Boolean(accepted);
}

export async function recomputeTutorRating(tutorProfileId: string) {
  const agg = await prisma.tutorReview.aggregate({
    where: { tutorId: tutorProfileId },
    _avg: { rating: true },
    _count: { rating: true },
  });
  await prisma.tutorProfile.update({
    where: { id: tutorProfileId },
    data: {
      avgRating: agg._avg.rating ?? 0,
      reviewCount: agg._count.rating,
    },
  });
}
