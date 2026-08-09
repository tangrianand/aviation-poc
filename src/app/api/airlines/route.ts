import { NextRequest } from "next/server";
import { listAirlineCardsPage } from "@/features/companies/queries";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page")) || 1);
  const result = await listAirlineCardsPage(page);

  return Response.json({
    ...result,
    hasMore: result.page < result.totalPages,
  });
}
