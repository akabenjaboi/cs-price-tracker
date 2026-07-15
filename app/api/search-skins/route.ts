import { searchCatalog } from "@/lib/catalog";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";

  try {
    const results = await searchCatalog(query);
    return Response.json({ results, error: false });
  } catch {
    return Response.json({ results: [], error: true });
  }
}
