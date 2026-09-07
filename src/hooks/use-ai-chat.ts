"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export function useAiChat({
  conversationId,
  subject,
}: {
  conversationId?: string;
  subject?: string;
  initialMessages?: ChatMessage[];
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || streaming) return;
      setError(null);
      setMessages((prev) => [...prev, { role: "user", content: text }, { role: "assistant", content: "" }]);
      setStreaming(true);

      try {
        const res = await fetch("/api/ai/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId, subject, message: text }),
        });

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? "Une erreur est survenue.");
          setMessages((prev) => prev.slice(0, -1));
          return;
        }

        const newConversationId = res.headers.get("X-Conversation-Id");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let assistantText = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          assistantText += decoder.decode(value, { stream: true });
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = { role: "assistant", content: assistantText };
            return copy;
          });
        }

        if (newConversationId && !conversationId) {
          router.replace(`/tutor-ai/${newConversationId}`);
        }
      } catch {
        setError("Impossible de contacter le serveur.");
        setMessages((prev) => prev.slice(0, -1));
      } finally {
        setStreaming(false);
      }
    },
    [conversationId, subject, streaming, router]
  );

  return { messages, setMessages, sendMessage, streaming, error };
}
