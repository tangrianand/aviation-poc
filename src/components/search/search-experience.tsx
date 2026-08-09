"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { AnswerPanel } from "@/components/search/answer-panel";
import { EXAMPLE_PROMPTS } from "@/lib/types";
import type { EntityCard, StructuredAnswer } from "@/lib/types";
import { searchIntelligenceAction } from "@/actions/search";
import { Skeleton } from "@/components/ui/skeleton";

export function SearchExperience() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initial = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [answer, setAnswer] = useState<StructuredAnswer | null>(null);
  const [cards, setCards] = useState<EntityCard[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!initial) return;
    runSearch(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function runSearch(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setError(null);
    setAnswer(null);
    setCards([]);
    router.replace(`/?q=${encodeURIComponent(trimmed)}`);
    startTransition(async () => {
      try {
        const result = await searchIntelligenceAction(trimmed);
        setAnswer(result.answer);
        setCards(result.cards);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Search failed");
      }
    });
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
            runSearch(query);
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
              disabled={isPending || !query.trim()}
              className="absolute bottom-3 right-3"
            >
              {isPending ? (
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
                runSearch(prompt);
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

      {isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      ) : null}

      {answer ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <AnswerPanel
            answer={answer}
            cards={cards}
            onFollowUp={(q) => {
              setQuery(q);
              runSearch(q);
            }}
          />
        </motion.div>
      ) : null}
    </div>
  );
}
