import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  answerWithContext,
  retrieveRelevantEntities,
} from "@/features/search/rag";
import { CHAT_MODEL, getOpenAI } from "@/lib/openai";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      conversationId?: string;
    };

    const message = body.message?.trim();
    if (!message) {
      return Response.json({ error: "message is required" }, { status: 400 });
    }
    if (!process.env.OPENAI_API_KEY) {
      return Response.json({ error: "OPENAI_API_KEY missing" }, { status: 500 });
    }

    let conversationId = body.conversationId;
    if (!conversationId) {
      const conversation = await prisma.conversation.create({
        data: { title: message.slice(0, 80) },
      });
      conversationId = conversation.id;
    }

    await prisma.message.create({
      data: {
        conversationId,
        role: "USER",
        content: message,
      },
    });

    const prior = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
      take: 12,
    });

    const history = prior
      .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
      .slice(0, -1)
      .map((m) => ({
        role: (m.role === "USER" ? "user" : "assistant") as "user" | "assistant",
        content: m.content,
      }));

    const hits = await retrieveRelevantEntities(message);
    const answer = await answerWithContext(message, hits, history);

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (payload: unknown) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        send({
          type: "meta",
          conversationId,
          cards: hits.map((h) => h.card),
          answer,
        });

        try {
          const completion = await getOpenAI().chat.completions.create({
            model: CHAT_MODEL,
            stream: true,
            temperature: 0.3,
            messages: [
              {
                role: "system",
                content:
                  "You are AM Craft's aviation sales intelligence assistant. Stream a clear, concise answer using only the provided summary and reasoning. Do not invent companies.",
              },
              {
                role: "user",
                content: `Question: ${message}\n\nSummary: ${answer.summary}\n\nReasoning: ${answer.reasoning}`,
              },
            ],
          });

          let full = "";
          for await (const chunk of completion) {
            const delta = chunk.choices[0]?.delta?.content ?? "";
            if (!delta) continue;
            full += delta;
            send({ type: "token", token: delta });
          }

          await prisma.message.create({
            data: {
              conversationId: conversationId!,
              role: "ASSISTANT",
              content: full || answer.summary,
              structured: answer,
            },
          });
          await prisma.conversation.update({
            where: { id: conversationId },
            data: {
              title: message.slice(0, 80),
              updatedAt: new Date(),
            },
          });

          send({ type: "done" });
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
