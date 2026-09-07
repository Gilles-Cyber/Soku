"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "En attente",
  ACCEPTED: "Acceptée",
  DECLINED: "Déclinée",
};

export function ContactRequestRow({
  contactId,
  parentName,
  message,
  status,
  createdAt,
}: {
  contactId: string;
  parentName: string;
  message: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED";
  createdAt: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"ACCEPTED" | "DECLINED" | null>(null);

  async function respond(next: "ACCEPTED" | "DECLINED") {
    setLoading(next);
    try {
      await fetch(`/api/tutor-contacts/${contactId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{parentName}</p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{createdAt}</span>
          <Badge
            variant={
              status === "ACCEPTED" ? "secondary" : status === "DECLINED" ? "destructive" : "warning"
            }
          >
            {STATUS_LABEL[status]}
          </Badge>
        </div>
      </div>
      <p className="mb-3 whitespace-pre-wrap text-sm text-muted-foreground">{message}</p>
      {status === "PENDING" && (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => respond("ACCEPTED")} disabled={loading !== null}>
            <Check className="h-3.5 w-3.5" />
            {loading === "ACCEPTED" ? "…" : "Accepter"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => respond("DECLINED")}
            disabled={loading !== null}
          >
            <X className="h-3.5 w-3.5" />
            {loading === "DECLINED" ? "…" : "Décliner"}
          </Button>
        </div>
      )}
    </div>
  );
}
