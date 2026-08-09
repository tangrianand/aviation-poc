"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AnswerPanel } from "@/components/search/answer-panel";
import { EXAMPLE_PROMPTS } from "@/lib/types";
import type { EntityCard, StructuredAnswer } from "@/lib/types";
import { streamAsk } from "@/lib/ask-stream";

export function SearchExperience() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initial = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [answer, setAnswer] = useState<StructuredAnswer | null>(null);
  const [cards, setCards] = useState<EntityCard[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  useEffect(() => {
    if (!initial) return;
    void runSearch(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runSearch(value: string) {
    const trimmed = value.trim();
    if (!trimmed || isStreaming) return;
    setError(null);
    setAnswer(null);
    setCards([]);
    setStatus("retrieving");
    setIsStreaming(true);
    router.replace(`/?q=${encodeURIComponent(trimmed)}`);

    let streamed = "";

    try {
      await streamAsk(trimmed, {
        persist: false,
        onStatus: (s) => setStatus(s),
        onRetrieval: ({ cards: nextCards, answer: skeleton }) => {
          setCards(nextCards);
          setAnswer(skeleton);
          setStatus("generating");
        },
        onToken: (token) => {
          streamed += token;
          setAnswer((prev) =>
            prev
              ? { ...prev, summary: streamed, reasoning: "" }
              : {
                  summary: streamed,
                  reasoning: "",
                  supportingEntities: [],
                  sources: [],
                  followUps: [],
                },
          );
        },
        onDone: ({ cards: nextCards, answer: finalAnswer }) => {
          setCards(nextCards);
          setAnswer(finalAnswer);
          setStatus(null);
        },
        onError: (message) => setError(message),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setIsStreaming(false);
      setStatus(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="space-y-6"
      >
        <div className="space-y-3">
          <p className="text-sm font-medium text-teal-300/90">Sales intelligence</p>
          <h2 className="max-w-3xl text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
            Ask anything about airlines, MROs or engine companies
          </h2>
          <p className="max-w-2xl text-base text-slate-400">
            Natural-language search over AM Craft aviation datasets. Relevant
            rows are retrieved with pgvector, then grounded with GPT.
          </p>
        </div>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query);
          }}
        >
          <div className="relative">
            <Textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything about airlines, MROs or engine companies..."
              className="min-h-[120px] border-slate-700/80 bg-slate-950/80 pr-28 text-base shadow-[0_0_0_1px_rgba(45,212,191,0.08)]"
            />
            <Button
              type="submit"
              size="lg"
              disabled={isStreaming || !query.trim()}
              className="absolute bottom-3 right-3"
            >
              {isStreaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Search
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => {
                setQuery(prompt);
                void runSearch(prompt);
              }}
              className="rounded-full border border-slate-800 bg-slate-900/60 px-4 py-2 text-left text-sm text-slate-300 transition hover:border-teal-500/40 hover:text-teal-200"
            >
              {prompt}
            </button>
          ))}
        </div>
      </motion.div>

      {error ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {status && !answer ? (
        <p className="text-sm text-slate-400">
          {status === "retrieving"
            ? "Retrieving relevant companies…"
            : "Generating answer…"}
        </p>
      ) : null}

      {answer ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <AnswerPanel
            answer={answer}
            cards={cards}
            isStreaming={isStreaming}
            onFollowUp={(q) => {
              setQuery(q);
              void runSearch(q);
            }}
          />
        </motion.div>
      ) : null}
    </div>
  );
}
