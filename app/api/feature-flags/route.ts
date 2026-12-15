import { getBackendApiUrl } from "@/lib/backend"

const BACKEND = getBackendApiUrl()

// Público: mapa { flag_key: is_enabled } consumido pelo FeatureFlagsProvider.
export async function GET() {
  try {
    const res = await fetch(`${BACKEND}/feature-flags`, { cache: "no-store" })
    const text = await res.text()
    // Cache de borda (G-12): o mapa é igual para todo visitante e o provedor global
    // pede a cada carga de página; com s-maxage a Vercel responde da borda sem
    // invocar a função. Só na resposta boa — o fallback vazio nunca vai para a borda.
    return new Response(text || "{}", {
      status: res.status,
      headers: {
        "Content-Type": "application/json",
        ...(res.ok && text ? { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } : {}),
      },
    })
  } catch {
    // Fail-open: sem backend, devolve mapa vazio (o hook trata tudo como ligado).
    return Response.json({ flags: {} })
  }
}
