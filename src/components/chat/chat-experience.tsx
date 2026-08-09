"use client";

import { useState, useTransition } from "react";
import { Loader2, Send } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AnswerPanel } from "@/components/search/answer-panel";
import type { EntityCard, StructuredAnswer } from "@/lib/types";
import { EXAMPLE_PROMPTS } from "@/lib/types";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  answer?: StructuredAnswer;
  cards?: EntityCard[];
};

export function ChatExperience() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [streaming, setStreaming] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function send(message: string) {
    const trimmed = message.trim();
    if (!trimmed || isPending) return;
    setError(null);
    setInput("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setStreaming("");

    startTransition(async () => {
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmed, conversationId }),
        });
        if (!res.ok || !res.body) {
          throw new Error((await res.json()).error || "Chat request failed");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let metaAnswer: StructuredAnswer | undefined;
        let metaCards: EntityCard[] = [];
        let full = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";
          for (const part of parts) {
            const line = part.replace(/^data:\s*/, "").trim();
            if (!line) continue;
            const payload = JSON.parse(line) as {
              type: string;
              token?: string;
              conversationId?: string;
              answer?: StructuredAnswer;
              cards?: EntityCard[];
              message?: string;
            };
            if (payload.type === "meta") {
              if (payload.conversationId) setConversationId(payload.conversationId);
              metaAnswer = payload.answer;
              metaCards = payload.cards ?? [];
            } else if (payload.type === "token" && payload.token) {
              full += payload.token;
              setStreaming(full);
            } else if (payload.type === "error") {
              throw new Error(payload.message || "Stream error");
            }
          }
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: full || metaAnswer?.summary || "",
            answer: metaAnswer,
            cards: metaCards,
          },
        ]);
        setStreaming("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Chat failed");
        setStreaming("");
      }
    });
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-6">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-50">Chat</h2>
        <p className="mt-2 text-sm text-slate-400">
          Multi-turn aviation sales intelligence. Each reply includes summary,
          companies, sources, and follow-ups.
        </p>
      </div>

      <div className="flex min-h-[420px] flex-1 flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-950/40 p-4 md:p-6">
        <div className="flex-1 space-y-6 overflow-y-auto">
          {messages.length === 0 && !streaming ? (
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => send(prompt)}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-left text-sm text-slate-300 hover:border-teal-500/40"
                >
                  {prompt}
                </button>
              ))}
            </div>
          ) : null}

          {messages.map((message) => (
            <div key={message.id} className="space-y-4">
              <div
                className={
                  message.role === "user"
                    ? "ml-auto max-w-2xl rounded-2xl bg-teal-500/15 px-4 py-3 text-sm text-teal-50"
                    : "max-w-3xl rounded-2xl bg-slate-900 px-4 py-3 text-sm text-slate-200"
                }
              >
                {message.content}
              </div>
              {message.role === "assistant" && message.answer ? (
                <AnswerPanel
                  answer={message.answer}
                  cards={message.cards ?? []}
                  onFollowUp={send}
                />
              ) : null}
            </div>
          ))}

          {streaming ? (
            <div className="max-w-3xl rounded-2xl bg-slate-900 px-4 py-3 text-sm text-slate-200">
              {streaming}
              <span className="ml-1 inline-block h-4 w-1 animate-pulse bg-teal-300" />
            </div>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        <form
          className="flex items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a follow-up about fleets, LEAP support, Europe, warm prospects…"
            className="min-h-[72px]"
          />
          <Button type="submit" size="lg" disabled={isPending || !input.trim()}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
