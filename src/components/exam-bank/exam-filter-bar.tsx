"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function ExamFilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [subject, setSubject] = useState(searchParams.get("subject") ?? "");
  const [level, setLevel] = useState(searchParams.get("level") ?? "");
  const [year, setYear] = useState(searchParams.get("year") ?? "");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (subject) params.set("subject", subject);
    if (level) params.set("level", level);
    if (year) params.set("year", year);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-3 rounded-xl border border-border bg-card p-4">
      <div className="min-w-40 flex-1">
        <Input placeholder="Matière" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <div className="min-w-40 flex-1">
        <Input placeholder="Niveau" value={level} onChange={(e) => setLevel(e.target.value)} />
      </div>
      <div className="w-28">
        <Input placeholder="Année" value={year} onChange={(e) => setYear(e.target.value)} />
      </div>
      <Button type="submit" variant="outline">
        <Search className="h-4 w-4" />
        Filtrer
      </Button>
    </form>
  );
}
