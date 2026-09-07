"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function TutorFilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [subject, setSubject] = useState(searchParams.get("subject") ?? "");
  const [level, setLevel] = useState(searchParams.get("level") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (subject) params.set("subject", subject);
    if (level) params.set("level", level);
    if (maxPrice) params.set("maxPrice", maxPrice);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-3 rounded-xl border border-border bg-card p-4">
      <div className="min-w-40 flex-1">
        <Input
          placeholder="Matière (ex. Mathématiques)"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </div>
      <div className="min-w-40 flex-1">
        <Input
          placeholder="Niveau (ex. Lycée)"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        />
      </div>
      <div className="w-32">
        <Input
          type="number"
          placeholder="Prix max €/h"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
        />
      </div>
      <Button type="submit" variant="outline">
        <Search className="h-4 w-4" />
        Filtrer
      </Button>
    </form>
  );
}
