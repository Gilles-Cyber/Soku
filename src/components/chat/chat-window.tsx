"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Send, MoreVertical, Flag, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useChatRoom, type ChatRoomMessage } from "@/hooks/use-chat-room";

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso)
  );
}

export function ChatWindow({
  roomId,
  currentUserId,
  initialMessages,
  allowDm = false,
}: {
  roomId: string;
  currentUserId: string;
  initialMessages: ChatRoomMessage[];
  allowDm?: boolean;
}) {
  const router = useRouter();
  const { messages, sendMessage, sending } = useChatRoom(roomId, initialMessages);
  const [input, setInput] = useState("");
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  function startDm(userId: string) {
    router.push(`/chat/dm/${userId}`);
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input;
    setInput("");
    sendMessage(text);
  }

  async function reportMessage(message: ChatRoomMessage) {
    setMenuOpenFor(null);
    await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUserId: message.senderId,
        targetMessageId: message.id,
        reason: "Signalé depuis le chat",
      }),
    });
  }

  async function blockUser(userId: string) {
    setMenuOpenFor(null);
    await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockedId: userId }),
    });
  }

  return (
    <div className="flex h-[70vh] flex-col rounded-2xl border border-border bg-card">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="pt-10 text-center text-sm text-muted-foreground">
            Aucun message pour le moment. Lancez la discussion !
          </p>
        )}
        {messages.map((m) => {
          const isMine = m.senderId === currentUserId;
          return (
            <div key={m.id} className={cn("group flex", isMine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[75%]", isMine ? "items-end" : "items-start", "flex flex-col")}>
                {!isMine &&
                  (allowDm ? (
                    <button
                      type="button"
                      onClick={() => startDm(m.senderId)}
                      className="mb-0.5 px-1 text-left text-xs font-medium text-muted-foreground hover:text-accent hover:underline"
                    >
                      {m.sender.name}
                    </button>
                  ) : (
                    <span className="mb-0.5 px-1 text-xs font-medium text-muted-foreground">
                      {m.sender.name}
                    </span>
                  ))}
                <div className="flex items-center gap-1">
                  {isMine && <div className="w-5" />}
                  <div
                    className={cn(
                      "whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm",
                      isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                    )}
                  >
                    {m.body}
                  </div>
                  {!isMine && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMenuOpenFor(menuOpenFor === m.id ? null : m.id)}
                        className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
                        aria-label="Options"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {menuOpenFor === m.id && (
                        <div className="absolute right-0 top-7 z-10 w-40 rounded-lg border border-border bg-popover p-1 shadow-lg">
                          <button
                            type="button"
                            onClick={() => reportMessage(m)}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-foreground hover:bg-muted"
                          >
                            <Flag className="h-3.5 w-3.5" />
                            Signaler
                          </button>
                          <button
                            type="button"
                            onClick={() => blockUser(m.senderId)}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-destructive hover:bg-muted"
                          >
                            <ShieldOff className="h-3.5 w-3.5" />
                            Bloquer
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <span className="mt-0.5 px-1 text-[10px] text-muted-foreground">
                  {formatTime(m.createdAt)}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-border p-3">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmit(e);
            }
          }}
          placeholder="Écrire un message…"
          className="min-h-10 flex-1 resize-none"
          rows={1}
        />
        <Button type="submit" size="icon" disabled={sending || !input.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
