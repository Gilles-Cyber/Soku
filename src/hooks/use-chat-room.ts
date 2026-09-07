"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ChatRoomMessage = {
  id: string;
  body: string;
  senderId: string;
  createdAt: string;
  sender: { id: string; name: string };
};

const POLL_INTERVAL_MS = 3000;

export function useChatRoom(roomId: string, initialMessages: ChatRoomMessage[]) {
  const [messages, setMessages] = useState<ChatRoomMessage[]>(initialMessages);
  const lastIdRef = useRef<string | null>(initialMessages.at(-1)?.id ?? null);
  const [sending, setSending] = useState(false);

  const poll = useCallback(async () => {
    const url = `/api/chat/${roomId}/messages${lastIdRef.current ? `?after=${lastIdRef.current}` : ""}`;
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const data: { messages: ChatRoomMessage[] } = await res.json();
      if (data.messages.length > 0) {
        setMessages((prev) => {
          const knownIds = new Set(prev.map((m) => m.id));
          const fresh = data.messages.filter((m) => !knownIds.has(m.id));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
        lastIdRef.current = data.messages[data.messages.length - 1].id;
      }
    } catch {
      // silent — next poll will retry
    }
  }, [roomId]);

  useEffect(() => {
    const interval = setInterval(poll, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [poll]);

  const sendMessage = useCallback(
    async (body: string) => {
      if (!body.trim()) return;
      setSending(true);
      try {
        const res = await fetch(`/api/chat/${roomId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        });
        if (!res.ok) return;
        const message: ChatRoomMessage = await res.json();
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
        lastIdRef.current = message.id;
      } finally {
        setSending(false);
      }
    },
    [roomId]
  );

  return { messages, sendMessage, sending };
}
