import OpenAI from "openai";

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini";
export const EMBEDDING_DIMENSIONS = 1536;

let client: OpenAI | null = null;

export function getOpenAI(): OpenAI {
  if (!client) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return client;
}

/** @deprecated use getOpenAI() — kept for gradual migration */
export const openai = {
  get embeddings() {
    return getOpenAI().embeddings;
  },
  get chat() {
    return getOpenAI().chat;
  },
};

export async function createEmbedding(text: string): Promise<number[]> {
  const input = text.replace(/\s+/g, " ").trim().slice(0, 8000);
  const response = await getOpenAI().embeddings.create({
    model: EMBEDDING_MODEL,
    input,
  });
  return response.data[0]?.embedding ?? [];
}

export function embeddingToSql(vector: number[]): string {
  return `[${vector.join(",")}]`;
}
