import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  answerSkeletonFromHits,
  retrieveRelevantEntities,
  streamAnswerWithContext,
} from "@/features/search/rag";

export const runtime = "nodejs";

type SsePayload = Record<string, unknown>;

function encodeSse(payload: SsePayload): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      conversationId?: string;
      persist?: boolean;
    };

    const message = body.message?.trim();
    const persist = body.persist !== false;
    if (!message) {
      return Response.json({ error: "message is required" }, { status: 400 });
    }
    if (!process.env.OPENAI_API_KEY) {
      return Response.json({ error: "OPENAI_API_KEY missing" }, { status: 500 });
    }

    const stream = new ReadableStream({
      async start(controller) {
        const send = (payload: SsePayload) => {
          controller.enqueue(encodeSse(payload));
        };

        try {
          send({ type: "status", status: "retrieving" });

          const retrievePromise = retrieveRelevantEntities(message, 8);

          let conversationId = body.conversationId;
          let history: Array<{ role: "user" | "assistant"; content: string }> =
            [];

          if (persist) {
            if (!conversationId) {
              const conversation = await prisma.conversation.create({
                data: { title: message.slice(0, 80) },
              });
              conversationId = conversation.id;
            }

            const [, prior, hits] = await Promise.all([
              prisma.message.create({
                data: {
                  conversationId,
                  role: "USER",
                  content: message,
                },
              }),
              prisma.message.findMany({
                where: { conversationId },
                orderBy: { createdAt: "asc" },
                take: 10,
              }),
              retrievePromise,
            ]);

            history = prior
              .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
              .map((m) => ({
                role: (m.role === "USER" ? "user" : "assistant") as
                  | "user"
                  | "assistant",
                content: m.content,
              }))
              .slice(0, -1);

            // Companies/sources available immediately — before any GPT tokens
            const skeleton = answerSkeletonFromHits(hits);
            send({
              type: "retrieval",
              conversationId,
              cards: hits.map((h) => h.card),
              answer: skeleton,
            });

            send({ type: "status", status: "generating" });

            const answer = await streamAnswerWithContext(
              message,
              hits,
              history,
              (token) => send({ type: "token", token }),
            );

            await Promise.all([
              prisma.message.create({
                data: {
                  conversationId,
                  role: "ASSISTANT",
                  content: answer.summary,
                  structured: answer,
                },
              }),
              prisma.conversation.update({
                where: { id: conversationId },
                data: {
                  title: message.slice(0, 80),
                  updatedAt: new Date(),
                },
              }),
            ]);

            send({ type: "done", conversationId, answer, cards: hits.map((h) => h.card) });
          } else {
            const hits = await retrievePromise;
            const skeleton = answerSkeletonFromHits(hits);
            send({
              type: "retrieval",
              cards: hits.map((h) => h.card),
              answer: skeleton,
            });
            send({ type: "status", status: "generating" });

            const answer = await streamAnswerWithContext(
              message,
              hits,
              [],
              (token) => send({ type: "token", token }),
            );

            send({
              type: "done",
              answer,
              cards: hits.map((h) => h.card),
            });
          }
        } catch (error) {
          send({
            type: "error",
            message: error instanceof Error ? error.message : "Stream failed",
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unexpected error" },
      { status: 500 },
    );
  }
}
