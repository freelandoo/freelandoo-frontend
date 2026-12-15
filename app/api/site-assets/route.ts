import { getBackendApiUrl } from "@/lib/backend"
import { fetchWithTimeout, readBodyWithTimeout, isFetchTimeout } from "@/lib/server-fetch"

const BACKEND = getBackendApiUrl()

export async function GET() {
  try {
    const res = await fetchWithTimeout(
      `${BACKEND}/site-assets`,
      { method: "GET", cache: "no-store" },
      2500,
    )
    const text = await readBodyWithTimeout(res, 1500)
    // Cache de borda (G-12): o mapa é igual para todo visitante e o provedor global
    // pede a cada carga de página; com s-maxage a Vercel responde da borda sem
    // invocar a função. Só na resposta boa — o fallback vazio nunca vai para a borda.
    return Response.json(text ? JSON.parse(text) : { assets: {} }, {
      status: res.status,
      headers: res.ok && text ? { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } : undefined,
    })
  } catch (e) {
    if (isFetchTimeout(e)) return Response.json({ assets: {}, timeout: true }, { status: 200 })
    return Response.json({ assets: {} }, { status: 200 })
  }
}
