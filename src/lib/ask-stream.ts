import type { EntityCard, StructuredAnswer } from "@/lib/types";

export type AskStreamHandlers = {
  onStatus?: (status: string) => void;
  onRetrieval?: (data: {
    conversationId?: string;
    cards: EntityCard[];
    answer: StructuredAnswer;
  }) => void;
  onToken?: (token: string) => void;
  onDone?: (data: {
    conversationId?: string;
    cards: EntityCard[];
    answer: StructuredAnswer;
  }) => void;
  onError?: (message: string) => void;
};

export async function streamAsk(
  message: string,
  options: {
    conversationId?: string;
    persist?: boolean;
  } & AskStreamHandlers,
): Promise<void> {
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      conversationId: options.conversationId,
      persist: options.persist ?? false,
    }),
  });

  if (!res.ok || !res.body) {
    let msg = "Request failed";
    try {
      msg = ((await res.json()) as { error?: string }).error || msg;
    } catch {
      // ignore
    }
    options.onError?.(msg);
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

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
        status?: string;
        token?: string;
        conversationId?: string;
        cards?: EntityCard[];
        answer?: StructuredAnswer;
        message?: string;
      };

      if (payload.type === "status" && payload.status) {
        options.onStatus?.(payload.status);
      } else if (payload.type === "retrieval" && payload.answer) {
        options.onRetrieval?.({
          conversationId: payload.conversationId,
          cards: payload.cards ?? [],
          answer: payload.answer,
        });
      } else if (payload.type === "token" && payload.token) {
        options.onToken?.(payload.token);
      } else if (payload.type === "done" && payload.answer) {
        options.onDone?.({
          conversationId: payload.conversationId,
          cards: payload.cards ?? [],
          answer: payload.answer,
        });
      } else if (payload.type === "error") {
        options.onError?.(payload.message || "Stream error");
        throw new Error(payload.message || "Stream error");
      }
    }
  }
}
