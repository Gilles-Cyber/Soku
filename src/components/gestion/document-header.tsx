import type { School } from "@prisma/client";
import { formatCameroonPhone } from "@/lib/school/phone";

/** En-tête officiel des documents imprimés : mentions à gauche, établissement à droite. */
export function DocumentHeader({ school }: { school: School }) {
  const left = school.headerLeft.split("\n").filter(Boolean);
  const right = (school.headerRight ?? "").split("\n").filter(Boolean);
  return (
    <header className="flex items-start justify-between gap-4 border-b-2 border-black pb-2">
      <div className="text-center text-[10px] font-semibold uppercase leading-snug">
        {left.map((l, i) => (
          <p key={i} className={i === 1 ? "normal-case italic" : undefined}>
            {l}
          </p>
        ))}
        {right.length > 0 && <p className="mt-1 normal-case font-normal">{right.join(" · ")}</p>}
      </div>
      <div className="flex items-start gap-2 text-right">
        <div className="text-[10px] leading-snug">
          <p className="text-xs font-bold uppercase">{school.name}</p>
          {school.address && <p>{school.address}</p>}
          {(school.phone || school.email) && (
            <p>
              {school.phone ? `Tél. ${formatCameroonPhone(school.phone)}` : ""}
              {school.phone && school.email ? " · " : ""}
              {school.email ?? ""}
            </p>
          )}
        </div>
        {school.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={school.logoUrl} alt="" className="h-14 w-14 object-contain" />
        )}
      </div>
    </header>
  );
}
