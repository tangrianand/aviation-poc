"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { runSalesQuery } from "@/features/search/rag";
import type { StructuredAnswer } from "@/lib/types";
import type { EntityCard } from "@/lib/types";

export async function searchIntelligenceAction(query: string): Promise<{
  answer: StructuredAnswer;
  cards: EntityCard[];
}> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error("Query is required");
  }
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const { answer, cards } = await runSalesQuery(trimmed);
  return { answer, cards };
}

export async function createConversationAction(title?: string) {
  const conversation = await prisma.conversation.create({
    data: { title: title?.slice(0, 120) || "New conversation" },
  });
  revalidatePath("/chat");
  return conversation;
}

export async function listConversationsAction() {
  return prisma.conversation.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });
}
