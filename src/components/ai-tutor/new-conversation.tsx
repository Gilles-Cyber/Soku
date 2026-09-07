"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { SUBJECTS } from "@/lib/ai/prompts";
import { cn } from "@/lib/utils";
import { ChatStream } from "@/components/ai-tutor/chat-stream";

export function NewConversation() {
  const [subject, setSubject] = useState<string | null>(null);

  if (!subject) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="mb-4 font-display text-lg font-semibold text-foreground">
          Choisis une matière
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {SUBJECTS.map((s) => (
            <motion.button
              key={s}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setSubject(s)}
              className={cn(
                "rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-accent hover:bg-accent/10"
              )}
            >
              {s}
            </motion.button>
          ))}
        </div>
      </div>
    );
  }

  return <ChatStream subject={subject} />;
}
