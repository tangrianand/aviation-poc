"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AnswerPanel } from "@/components/search/answer-panel";
import type { EntityCard, StructuredAnswer } from "@/lib/types";
import { EXAMPLE_PROMPTS } from "@/lib/types";
import { streamAsk } from "@/lib/ask-stream";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  answer?: StructuredAnswer;
  cards?: EntityCard[];
  isStreaming?: boolean;
};

export function ChatExperience() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  async function send(message: string) {
    const trimmed = message.trim();
    if (!trimmed || isStreaming) return;
    setError(null);
    setInput("");

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const assistantId = `a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        isStreaming: true,
      },
    ]);
    setIsStreaming(true);

    let streamed = "";

    try {
      await streamAsk(trimmed, {
        conversationId,
        persist: true,
        onRetrieval: ({ conversationId: id, cards, answer }) => {
          if (id) setConversationId(id);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: "",
                    answer,
                    cards,
                    isStreaming: true,
                  }
                : m,
            ),
          );
        },
        onToken: (token) => {
          streamed += token;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: streamed,
                    answer: m.answer
                      ? { ...m.answer, summary: streamed, reasoning: "" }
                      : {
                          summary: streamed,
                          reasoning: "",
                          supportingEntities: [],
                          sources: [],
                          followUps: [],
                        },
                    isStreaming: true,
                  }
                : m,
            ),
          );
        },
        onDone: ({ conversationId: id, cards, answer }) => {
          if (id) setConversationId(id);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: answer.summary,
                    answer,
                    cards,
                    isStreaming: false,
                  }
                : m,
            ),
          );
        },
        onError: (messageText) => setError(messageText),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat failed");
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-6">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-slate-50">Chat</h2>
        <p className="mt-2 text-sm text-slate-400">
          Multi-turn aviation sales intelligence. Answers stream live as they
          generate.
        </p>
      </div>

      <div className="flex min-h-[420px] flex-1 flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-950/40 p-4 md:p-6">
        <div className="flex-1 space-y-6 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void send(prompt)}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-left text-sm text-slate-300 hover:border-teal-500/40"
                >
                  {prompt}
                </button>
              ))}
            </div>
          ) : null}

          {messages.map((message) => (
            <div key={message.id} className="space-y-4">
              {message.role === "user" ? (
                <div className="ml-auto max-w-2xl rounded-2xl bg-teal-500/15 px-4 py-3 text-sm text-teal-50">
                  {message.content}
                </div>
              ) : message.answer ? (
                <AnswerPanel
                  answer={message.answer}
                  cards={message.cards ?? []}
                  isStreaming={Boolean(message.isStreaming)}
                  onFollowUp={(q) => void send(q)}
                />
              ) : (
                <div className="max-w-3xl rounded-2xl bg-slate-900 px-4 py-3 text-sm text-slate-400">
                  Retrieving relevant companies…
                  <span className="ml-1 inline-block h-4 w-1 animate-pulse bg-teal-300" />
                </div>
              )}
            </div>
          ))}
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
            void send(input);
          }}
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a follow-up about fleets, LEAP support, Europe, warm prospects…"
            className="min-h-[72px]"
          />
          <Button type="submit" size="lg" disabled={isStreaming || !input.trim()}>
            {isStreaming ? (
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
