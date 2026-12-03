"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Camera, GripVertical, ImagePlus, Link2, Loader2, Package, Save, Trash2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTranslations, useLocale } from "@/components/i18n/I18nProvider"
import { useTaxonomy } from "@/lib/i18n/taxonomy"

const INTL_TAG: Record<string, string> = { "pt-BR": "pt-BR", en: "en-US", es: "es-ES" }
type Translator = (key: string, fallback: string) => string

// Caixas padrão Correios/Melhor Envio — escolher uma preenche as dimensões.
// Valores em cm. O peso fica separado porque varia por produto mesmo dentro
// da mesma caixa. "Personalizada" deixa os 3 campos livres.
type BoxPreset = { id: string; label: string; labelKey: string; h: number; w: number; l: number; hint?: string; hintKey?: string }
const BOX_PRESETS: BoxPreset[] = [
  { id: "mini",   labelKey: "boxMini", label: "Mini Envios (16 × 11 × 2 cm)",      h: 2,  w: 11, l: 16, hintKey: "boxMiniHint", hint: "envelope, acessórios pequenos" },
  { id: "pp",     labelKey: "boxPP", label: "Caixa PP (18 × 14 × 8 cm)",         h: 8,  w: 14, l: 18, hintKey: "boxPPHint", hint: "joias, eletrônicos pequenos" },
  { id: "p",      labelKey: "boxP", label: "Caixa P (27 × 18 × 9 cm)",          h: 9,  w: 18, l: 27, hintKey: "boxPHint", hint: "livros, camisetas dobradas" },
  { id: "m",      labelKey: "boxM", label: "Caixa M (31 × 24 × 11 cm)",         h: 11, w: 24, l: 31, hintKey: "boxMHint", hint: "roupas, calçados" },
  { id: "g",      labelKey: "boxG", label: "Caixa G (41 × 27 × 11 cm)",         h: 11, w: 27, l: 41, hintKey: "boxGHint", hint: "kits, produtos maiores" },
  { id: "gg",     labelKey: "boxGG", label: "Caixa GG (33 × 24 × 24 cm)",        h: 24, w: 24, l: 33, hintKey: "boxGGHint", hint: "volumosos" },
]

function detectPreset(h: string, w: string, l: string): string {
  const parse = (s: string) => {
    const n = parseFloat(String(s).replace(",", "."))
    return Number.isFinite(n) ? n : 0
  }
  const hN = parse(h), wN = parse(w), lN = parse(l)
  const match = BOX_PRESETS.find(p => p.h === hN && p.w === wN && p.l === lN)
  return match?.id || "custom"
}
import {
  swatchesFor,
  getAttributeSchema,
  rangeValues,
  type AttrField,
  type ProductAttributes,
} from "@/lib/product-attributes"
import { compressImageToMaxSize } from "@/lib/media/image-processing"
import {
  POST_IMAGE_MAX_SIZE_BYTES,
  POST_IMAGE_OUTPUT,
  validateImageFile,
  validateVideoFile,
} from "@/lib/media/media-validation"

// SÓ RETIRADA (mig 264): a Loja voltou sem frete. O caminho de envio fica
// escrito (volta trocando esta constante, junto do PICKUP_ONLY do backend).
const SHIPPING_ENABLED = false

export interface ProfileProduct {
  id_profile_product: number
  id_profile: string
  name: string
  description: string | null
  price_amount: number
  stock_quantity: number
  weight_grams: number
  height_cm: number | string
  width_cm: number | string
  length_cm: number | string
  origin_zipcode_override: string | null
  is_active: boolean
  id_product_category: number | null
  affiliates_allowed?: boolean
  affiliate_percent?: number | null
  delivery_mode?: "shipping" | "local_pickup"
  attributes?: ProductAttributes | null
  /** Coleção da vitrine (mig 271). */
  id_collection?: number | null
  /** Destaque da vitrine: o que o site põe na frente (mig 271). */
  is_featured?: boolean
  /**
   * Jeito de anunciar (mig 479): `own` = o vendedor tem o produto e negocia
   * pelas mensagens; `link` = produto de outra loja, comprado pelo link dele;
   * `sale` = o checkout antigo (nenhum produto novo nasce assim).
   */
  listing_kind?: ListingKind
  external_url?: string | null
  external_store?: string | null
  price_seen_at?: string | null
  created_at?: string
  updated_at?: string
  media?: ProfileProductMedia[]
}

export type ListingKind = "own" | "link" | "sale"

export interface ProductCategoryOption {
  id_product_category: number
  name: string
  slug: string
}

export interface ProfileProductMedia {
  id_product_media: number
  url?: string
  media_url?: string
  thumbnail_url?: string | null
  media_type?: "image" | "video"
  mime_type?: string
  sort_order: number
}

const MAX_PRODUCT_MEDIA = 8
const ALLOWED_MIME_TYPES = [
  "image/jpeg", "image/png", "image/webp",
  "video/mp4", "video/webm", "video/quicktime",
]

function getToken() {
  if (typeof window === "undefined") return null
  return localStorage.getItem("token")
}

function headers(): HeadersInit {
  const token = getToken()
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function parsePriceReais(input: string): number {
  const cleaned = input.replace(/\./g, "").replace(",", ".").trim()
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n < 0) return -1
  return Math.round(n * 100)
}

function formatPriceParts(cents: number, intlTag: string) {
  const safe = Math.max(0, Math.round(Number.isFinite(cents) ? cents : 0))
  const intPart = Math.floor(safe / 100)
  const frac = safe % 100
  return {
    integer: intPart.toLocaleString(intlTag),
    cents: frac.toString().padStart(2, "0"),
  }
}

/**
 * Espelha o card público de `profile-public-products-section.tsx`.
 * Se mudar o visual da vitrine, atualizar aqui também.
 */
function ProductCardPreview({
  name,
  description,
  priceCents,
  stockQty,
  coverUrl,
  storeLabel,
}: {
  name: string
  description: string
  priceCents: number
  stockQty: number
  coverUrl: string | null
  /** Produto por link: a loja de onde ele vem (e não há estoque a mostrar). */
  storeLabel?: string | null
}) {
  const t = useTranslations("Account")
  const locale = useLocale()
  const intlTag = INTL_TAG[locale] || "pt-BR"
  const { integer, cents } = formatPriceParts(priceCents, intlTag)
  const desc = description.trim()
  const outOfStock = !storeLabel && stockQty <= 0
  const displayName = name.trim() || t("productNameFallback", "Nome do produto")

  return (
    <div className="group relative flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-xl border-2 border-[#0B0B0D] bg-[#F1EDE2] text-left">
      <div className="relative aspect-[4/5] w-full shrink-0 border-b-2 border-[#0B0B0D] bg-[#1d1810]">
        {outOfStock && (
          <span className="absolute left-2 top-2 z-10 rounded-full border border-[#0B0B0D] bg-[#0B0B0D]/85 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#F1EDE2]">
            {t("soldOut", "Esgotado")}
          </span>
        )}
        {storeLabel && (
          <span className="absolute right-2 top-2 z-10 max-w-[70%] truncate rounded-full border border-[#0B0B0D] bg-[#F1EDE2] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#0B0B0D]">
            {storeLabel}
          </span>
        )}
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={displayName}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2a2212] to-[#141009]">
            <Package className="h-11 w-11 text-[#F2B705]/40" aria-hidden />
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col p-2">
        <h3 className="truncate text-xs font-bold leading-snug text-[#0B0B0D]">{displayName}</h3>
        <div className="mt-1.5 min-h-0 flex-1">
          {desc ? (
            <p className="line-clamp-2 text-[10px] font-normal leading-relaxed text-[#5b554b]">
              {desc}
            </p>
          ) : null}
        </div>
        <div className="mt-auto shrink-0">
          <div className="mt-2 flex items-center justify-between gap-1.5">
            <p className="min-w-0 shrink text-sm font-bold leading-none tracking-tight text-[#0B0B0D] tabular-nums">
              R$ {integer}
              <span className="align-top text-[10px] font-semibold text-[#0B0B0D]/75">,{cents}</span>
            </p>
            <span className="shrink-0 rounded-full border-2 border-[#0B0B0D] bg-[#F2B705] px-2.5 py-1.5 text-center text-[9px] font-bold uppercase tracking-wider text-[#1A1505]">
              {t("viewWord", "Ver")}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function parseDecimal(input: string): number {
  const cleaned = input.replace(/\./g, "").replace(",", ".").trim()
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n < 0) return -1
  return Math.round(n * 100) / 100
}

function parseInteger(input: string): number {
  const n = Number(input.replace(/\D/g, ""))
  if (!Number.isFinite(n) || n < 0) return -1
  return Math.floor(n)
}

function formatZip(input: string): string {
  const digits = input.replace(/\D/g, "").slice(0, 8)
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits
}

interface ProfileProductEditModalProps {
  open: boolean
  onClose: () => void
  profileId: string
  product: ProfileProduct | null
  onSaved: (product: ProfileProduct) => void
  onMediaChanged?: (productId: number, media: ProfileProductMedia[]) => void
  onError?: (message: string) => void
  /**
   * As coleções da Loja (mig 271). Sem a prop, o formulário não mostra o
   * campo e NÃO manda coleção nem destaque — quem não conhece coleção não
   * pode soltar o produto da dela sem querer.
   */
  collections?: { id_collection: number; name: string }[]
  /** Coleção já escolhida ao CRIAR (o filtro aberto na grade). */
  defaultCollectionId?: number | null
}

export function ProfileProductEditModal({
  open,
  onClose,
  profileId,
  product,
  onSaved,
  onMediaChanged,
  onError,
  collections,
  defaultCollectionId = null,
}: ProfileProductEditModalProps) {
  const t = useTranslations("Account")
  const tx = useTaxonomy()
  const locale = useLocale()
  const intlTag = INTL_TAG[locale] || "pt-BR"
  const [form, setForm] = useState({
    name: "",
    description: "",
    price_reais: "0,00",
    stock_quantity: "0",
    weight_grams: "0",
    height_cm: "0",
    width_cm: "0",
    length_cm: "0",
    origin_zipcode_override: "",
    is_active: true,
    id_product_category: "" as string,
    affiliates_allowed: false,
    affiliate_percent: null as number | null,
    delivery_mode: "local_pickup" as "shipping" | "local_pickup",
    id_collection: "" as string,
    is_featured: false,
    listing_kind: "" as "" | ListingKind,
    external_url: "",
  })
  const [attrs, setAttrs] = useState<ProductAttributes>({})
  const [saving, setSaving] = useState(false)
  // Produto por link (mig 479): leitura do link e a foto que ele trouxe — que
  // só vira mídia nossa (R2) depois de salvar, pelo servidor.
  const [linkLoading, setLinkLoading] = useState(false)
  const [linkStore, setLinkStore] = useState<string | null>(null)
  const [linkNote, setLinkNote] = useState<string | null>(null)
  const [remoteImageUrl, setRemoteImageUrl] = useState<string | null>(null)
  const [categories, setCategories] = useState<ProductCategoryOption[]>([])
  const [mediaList, setMediaList] = useState<ProfileProductMedia[]>([])
  const [mediaLoading, setMediaLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deletingMedia, setDeletingMedia] = useState<number | null>(null)
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Foto escolhida ANTES de salvar (modo criação): fica pendente local e sobe
  // logo após o POST criar o produto.
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null)
  // Caixa de envio: força "Personalizada" mesmo se as dimensões baterem com um preset.
  const [forceCustomBox, setForceCustomBox] = useState(false)
  // Aviso: por enquanto NÃO geramos etiqueta (Melhor Envio) — o cálculo de
  // frete serve só como base da formação do preço. Mostra 1x por sessão do
  // modal, ao escolher "Enviar com frete".
  const [freightNoticeOpen, setFreightNoticeOpen] = useState(false)
  const freightNoticeSeen = useRef(false)

  const previewCoverUrl = useMemo(() => {
    if (pendingPreviewUrl) return pendingPreviewUrl
    if (remoteImageUrl) return remoteImageUrl
    const cover =
      mediaList.find((m) => m.media_type === "image" || m.mime_type?.startsWith("image/")) ||
      mediaList[0]
    return cover?.url || cover?.media_url || cover?.thumbnail_url || null
  }, [mediaList, pendingPreviewUrl, remoteImageUrl])
  const previewPriceCents = useMemo(() => {
    const cents = parsePriceReais(form.price_reais)
    return cents < 0 ? 0 : cents
  }, [form.price_reais])
  const previewStock = useMemo(() => {
    const n = Number(form.stock_quantity.replace(/\D/g, ""))
    return Number.isFinite(n) ? n : 0
  }, [form.stock_quantity])

  useEffect(() => {
    if (!open || product !== null) return
    setForm({
      name: "",
      description: "",
      price_reais: "0,00",
      stock_quantity: "0",
      weight_grams: "0",
      height_cm: "0",
      width_cm: "0",
      length_cm: "0",
      origin_zipcode_override: "",
      is_active: true,
      id_product_category: "",
      affiliates_allowed: false,
      affiliate_percent: null,
      delivery_mode: "local_pickup",
      id_collection: defaultCollectionId != null ? String(defaultCollectionId) : "",
      is_featured: false,
      listing_kind: "",
      external_url: "",
    })
    setLinkStore(null)
    setLinkNote(null)
    setRemoteImageUrl(null)
    setAttrs({})
    setForceCustomBox(false)
    setPendingFile(null)
    setPendingPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    // A coleção padrão é lida na ABERTURA; mudar o filtro com o modal aberto
    // não deve trocar o que a dona já escolheu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product])

  useEffect(() => {
    if (!open || !product) return
    setForm({
      name: product.name,
      description: product.description || "",
      price_reais: (product.price_amount / 100).toFixed(2).replace(".", ","),
      stock_quantity: String(product.stock_quantity ?? 0),
      weight_grams: String(product.weight_grams ?? 0),
      height_cm: String(product.height_cm ?? 0).replace(".", ","),
      width_cm: String(product.width_cm ?? 0).replace(".", ","),
      length_cm: String(product.length_cm ?? 0).replace(".", ","),
      origin_zipcode_override: product.origin_zipcode_override
        ? `${product.origin_zipcode_override.slice(0, 5)}-${product.origin_zipcode_override.slice(5, 8)}`
        : "",
      is_active: product.is_active !== false,
      id_product_category: product.id_product_category != null ? String(product.id_product_category) : "",
      affiliates_allowed: product.affiliates_allowed ?? false,
      affiliate_percent: product.affiliate_percent ?? null,
      // SÓ RETIRADA (mig 264): o backend grava local_pickup de qualquer jeito.
      delivery_mode: SHIPPING_ENABLED && product.delivery_mode === "shipping" ? "shipping" : "local_pickup",
      id_collection: product.id_collection != null ? String(product.id_collection) : "",
      is_featured: product.is_featured === true,
      listing_kind: product.listing_kind === "link" ? "link" : "own",
      external_url: product.external_url || "",
    })
    setLinkStore(product.listing_kind === "link" ? product.external_store || null : null)
    setLinkNote(null)
    setRemoteImageUrl(null)
    setAttrs(product.attributes && typeof product.attributes === "object" ? product.attributes : {})
    setForceCustomBox(
      product.delivery_mode !== "local_pickup" &&
      detectPreset(
        String(product.height_cm ?? 0).replace(".", ","),
        String(product.width_cm ?? 0).replace(".", ","),
        String(product.length_cm ?? 0).replace(".", ","),
      ) === "custom"
    )
    setPendingFile(null)
    setPendingPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
  }, [open, product])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    fetch("/api/product-categories")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        const list: ProductCategoryOption[] = Array.isArray(data?.categories) ? data.categories : []
        setCategories(list)
      })
      .catch(() => { /* silencioso */ })
    return () => { cancelled = true }
  }, [open])

  const isEdit = product !== null
  const mediaUrl = (pid: number) =>
    `/api/profile/${profileId}/products/${pid}/media`

  // Fluxo em etapas: jeito de anunciar, depois categoria; o resto só aparece
  // depois dela.
  const isLink = form.listing_kind === "link"
  const showCategory = form.listing_kind !== ""
  const showRest = showCategory && form.id_product_category !== ""

  async function pullFromLink() {
    const url = form.external_url.trim()
    if (!url) { onError?.(t("pasteProductLink", "Cole o link do produto")); return }
    setLinkLoading(true)
    setLinkNote(null)
    try {
      const res = await fetch(`/api/profile/${profileId}/products/link-preview`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ url }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d.preview) {
        onError?.(d.error || t("linkReadError", "Não deu para ler esse link"))
        return
      }
      const pv = d.preview as {
        url: string; store: string | null; name: string | null; description: string | null
        image_url: string | null; price_cents: number | null; found: boolean
      }
      setLinkStore(pv.store)
      setForm((f) => ({
        ...f,
        external_url: pv.url || f.external_url,
        name: pv.name || f.name,
        description: pv.description || f.description,
        price_reais: pv.price_cents != null ? (pv.price_cents / 100).toFixed(2).replace(".", ",") : f.price_reais,
      }))
      if (pv.image_url) setRemoteImageUrl(pv.image_url)
      const missing = [
        !pv.name && t("fieldName", "nome"),
        pv.price_cents == null && t("fieldPrice", "preço"),
        !pv.image_url && t("fieldPhoto", "foto"),
      ].filter(Boolean)
      setLinkNote(
        !pv.found
          ? t("linkNothingFound", "Essa loja não deixou a gente ler a página. Preencha nome, preço e foto à mão — o link continua valendo.")
          : missing.length > 0
            ? t("linkMissingFields", "Puxamos o que a loja publica. Falta: {fields}. Confira tudo antes de salvar.").replace("{fields}", missing.join(", "))
            : t("linkAllFound", "Pronto! Confira nome, preço e foto antes de salvar — a loja pode mudar o preço."),
      )
    } catch {
      onError?.(t("connectionErrorShort", "Erro de conexão"))
    } finally {
      setLinkLoading(false)
    }
  }
  const activeSchema = getAttributeSchema(
    categories.find((c) => String(c.id_product_category) === form.id_product_category)?.slug
  )
  const boxPresetId = forceCustomBox
    ? "custom"
    : detectPreset(form.height_cm, form.width_cm, form.length_cm)

  const fetchMedia = useCallback(async () => {
    if (!product) return []
    setMediaLoading(true)
    try {
      const res = await fetch(mediaUrl(product.id_profile_product), { headers: headers() })
      if (res.ok) {
        const data = await res.json()
        const items: ProfileProductMedia[] = Array.isArray(data) ? data : data.media ?? []
        const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order)
        setMediaList(sorted)
        return sorted
      }
    } catch { /* silencioso */ }
    finally {
      setMediaLoading(false)
    }
    return []
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id_profile_product, profileId])

  useEffect(() => {
    if (open && product) fetchMedia()
    if (!open) setMediaList([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product?.id_profile_product])

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (e.target) e.target.value = ""
    if (!file) return

    const isImage = file.type.startsWith("image/")
    const isVideo = file.type.startsWith("video/")

    // Modo criação: produto ainda não existe — guarda a foto pendente e mostra
    // no preview; o upload real acontece logo depois do salvar.
    if (!product) {
      if (!isImage) {
        onError?.(t("onlyPhotoBeforeSave", "Antes de salvar, só dá pra escolher uma foto. Vídeos podem ser adicionados depois, editando o produto."))
        return
      }
      const validation = validateImageFile(file, POST_IMAGE_MAX_SIZE_BYTES)
      if (!validation.ok) { onError?.(validation.error); return }
      setUploading(true)
      try {
        const processed = await compressImageToMaxSize(file, {
          outputWidth: POST_IMAGE_OUTPUT.width,
          outputHeight: POST_IMAGE_OUTPUT.height,
          maxSizeBytes: POST_IMAGE_MAX_SIZE_BYTES,
          mimeType: "image/webp",
          errorMessage: t("photoProductMax3mb", "A foto do produto precisa ter no máximo 3MB após otimização."),
        })
        setPendingFile(processed.file)
        setPendingPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return processed.previewUrl
        })
      } catch (err) {
        onError?.(err instanceof Error ? err.message : t("photoProcessError", "Erro ao processar a foto"))
      } finally {
        setUploading(false)
      }
      return
    }

    const validation = isImage
      ? validateImageFile(file, POST_IMAGE_MAX_SIZE_BYTES)
      : isVideo
        ? validateVideoFile(file)
        : { ok: false as const, error: t("unsupportedFormat", "Formato não suportado. Envie JPG, PNG, WebP, MP4, WebM ou MOV.") }

    if (!validation.ok) {
      onError?.(validation.error)
      return
    }
    if (mediaList.length >= MAX_PRODUCT_MEDIA) {
      onError?.(`${t("maxFilesPre", "Máximo de")} ${MAX_PRODUCT_MEDIA} ${t("maxFilesPostProduct", "arquivos por produto.")}`)
      return
    }

    setUploading(true)
    let previewUrlToRevoke: string | null = null
    try {
      let uploadFile = file
      if (isImage) {
        const processed = await compressImageToMaxSize(file, {
          outputWidth: POST_IMAGE_OUTPUT.width,
          outputHeight: POST_IMAGE_OUTPUT.height,
          maxSizeBytes: POST_IMAGE_MAX_SIZE_BYTES,
          mimeType: "image/webp",
          errorMessage: t("photoProductMax3mb", "A foto do produto precisa ter no máximo 3MB após otimização."),
        })
        uploadFile = processed.file
        previewUrlToRevoke = processed.previewUrl
      }

      const fd = new FormData()
      fd.append("file", uploadFile)
      const res = await fetch(mediaUrl(product.id_profile_product), {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      })
      if (res.ok) {
        const nextMedia = await fetchMedia()
        onMediaChanged?.(product.id_profile_product, nextMedia)
      } else {
        const d = await res.json().catch(() => ({}))
        onError?.(d.error || t("uploadFileError", "Erro ao enviar arquivo"))
      }
    } catch (err) {
      onError?.(err instanceof Error ? err.message : t("uploadFileConnError", "Erro de conexão ao enviar arquivo"))
    } finally {
      if (previewUrlToRevoke) URL.revokeObjectURL(previewUrlToRevoke)
      setUploading(false)
    }
  }

  async function handleDeleteMedia(mediaId: number) {
    if (!product) return
    setDeletingMedia(mediaId)
    try {
      const res = await fetch(
        `${mediaUrl(product.id_profile_product)}/${mediaId}`,
        { method: "DELETE", headers: headers() },
      )
      if (res.ok) {
        setMediaList((prev) => {
          const next = prev.filter((m) => m.id_product_media !== mediaId)
          onMediaChanged?.(product.id_profile_product, next)
          return next
        })
      } else {
        const d = await res.json().catch(() => ({}))
        onError?.(d.error || t("removeFileError", "Erro ao remover arquivo"))
      }
    } catch {
      onError?.(t("removeFileConnError", "Erro de conexão ao remover arquivo"))
    }
    setDeletingMedia(null)
  }

  async function handleReorder(fromIndex: number, toIndex: number) {
    if (!product || fromIndex === toIndex) return
    const reordered = [...mediaList]
    const [moved] = reordered.splice(fromIndex, 1)
    reordered.splice(toIndex, 0, moved)
    setMediaList(reordered)
    onMediaChanged?.(product.id_profile_product, reordered)

    try {
      await fetch(`${mediaUrl(product.id_profile_product)}/reorder`, {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({ ordered_ids: reordered.map((m) => m.id_product_media) }),
      })
    } catch { /* revert na próxima recarga */ }
  }

  function handleDragStart(idx: number) { setDragIdx(idx) }
  function handleDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault()
    setDragOverIdx(idx)
  }
  function handleDrop(idx: number) {
    if (dragIdx !== null && dragIdx !== idx) handleReorder(dragIdx, idx)
    setDragIdx(null); setDragOverIdx(null)
  }
  function handleDragEnd() { setDragIdx(null); setDragOverIdx(null) }

  function renderMediaThumb(media: ProfileProductMedia) {
    const url = media.url || media.media_url || media.thumbnail_url || ""
    const mimeType = media.mime_type || (media.media_type === "video" ? "video/mp4" : "image/webp")
    if (mimeType.startsWith("video/")) {
      return <video src={url} className="h-full w-full object-cover" muted preload="metadata" />
    }
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="h-full w-full object-cover" />
  }

  async function saveProduct() {
    const name = form.name.trim()
    if (!name) { onError?.(t("enterProductName", "Informe o nome do produto")); return }
    if (name.length > 160) { onError?.(t("nameMax160", "Nome deve ter no máximo 160 caracteres")); return }

    const price_amount = parsePriceReais(form.price_reais)
    if (price_amount < 0) { onError?.(t("invalidPrice", "Preço inválido")); return }

    if (form.listing_kind === "") { onError?.(t("chooseListingKind", "Escolha como vai anunciar")); return }
    const external_url = form.external_url.trim()
    if (isLink && !external_url) { onError?.(t("pasteProductLink", "Cole o link do produto")); return }

    // Produto por link não tem estoque: quem vende é a outra loja.
    const stock_quantity = isLink ? 1 : parseInteger(form.stock_quantity)
    if (stock_quantity < 0) { onError?.(t("invalidStock", "Estoque inválido")); return }

    const weight_grams = parseInteger(form.weight_grams)
    if (weight_grams < 0) { onError?.(t("invalidWeight", "Peso inválido (gramas)")); return }

    const height_cm = parseDecimal(form.height_cm)
    const width_cm = parseDecimal(form.width_cm)
    const length_cm = parseDecimal(form.length_cm)
    if (height_cm < 0 || width_cm < 0 || length_cm < 0) {
      onError?.(t("invalidDimensions", "Dimensões inválidas")); return
    }

    const zipDigits = form.origin_zipcode_override.replace(/\D/g, "")
    if (zipDigits && zipDigits.length !== 8) {
      onError?.(t("invalidOriginZip", "CEP de origem do produto inválido (8 dígitos)")); return
    }

    const categoryId = form.id_product_category ? Number(form.id_product_category) : 0
    if (!categoryId) { onError?.(t("selectCategory", "Selecione uma categoria para o produto")); return }

    setSaving(true)
    const body: Record<string, unknown> = {
      name,
      description: form.description.trim() || null,
      price_amount,
      stock_quantity,
      weight_grams,
      height_cm,
      width_cm,
      length_cm,
      origin_zipcode_override: zipDigits || null,
      is_active: form.is_active,
      id_product_category: categoryId,
      delivery_mode: form.delivery_mode,
      attributes: attrs,
      listing_kind: form.listing_kind,
      external_url: isLink ? external_url : null,
      ...(collections
        ? {
            id_collection: form.id_collection ? Number(form.id_collection) : null,
            is_featured: form.is_featured,
          }
        : {}),
    }
    try {
      const url = product
        ? `/api/profile/${profileId}/products/${product.id_profile_product}`
        : `/api/profile/${profileId}/products`
      const res = await fetch(url, {
        method: product ? "PATCH" : "POST",
        headers: headers(),
        body: JSON.stringify(body),
      })
      const d = await res.json()
      if (res.ok && d.product) {
        const saved = d.product as ProfileProduct
        // A foto que o link trouxe (e a pessoa não trocou por uma dela): o
        // servidor baixa e guarda no R2 — o navegador não consegue (CORS).
        if (remoteImageUrl && !pendingFile) {
          try {
            const up = await fetch(`${mediaUrl(saved.id_profile_product)}/from-url`, {
              method: "POST",
              headers: headers(),
              body: JSON.stringify({ url: remoteImageUrl }),
            })
            if (!up.ok) {
              onError?.(t("productSavedLinkPhotoFailed", "Produto salvo, mas não deu para trazer a foto da loja. Edite o produto e envie uma foto."))
            }
          } catch {
            onError?.(t("productSavedLinkPhotoFailed", "Produto salvo, mas não deu para trazer a foto da loja. Edite o produto e envie uma foto."))
          }
        }
        // Foto escolhida antes de salvar (modo criação): sobe agora.
        if (!product && pendingFile) {
          try {
            const fd = new FormData()
            fd.append("file", pendingFile)
            const up = await fetch(mediaUrl(saved.id_profile_product), {
              method: "POST",
              headers: { Authorization: `Bearer ${getToken()}` },
              body: fd,
            })
            if (!up.ok) {
              onError?.(t("productSavedPhotoFailed", "Produto salvo, mas a foto falhou. Edite o produto pra enviar de novo."))
            }
          } catch {
            onError?.("Produto salvo, mas a foto falhou. Edite o produto pra enviar de novo.")
          }
        }
        onSaved(saved)
        onClose()
      } else {
        onError?.(d.error || t("saveError", "Erro ao salvar"))
      }
    } catch {
      onError?.(t("connectionErrorShort", "Erro de conexão"))
    }
    setSaving(false)
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-[#0B0B0D] bg-[#F1EDE2] text-[#0B0B0D] shadow-[8px_8px_0_0_#0B0B0D]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-product-edit-title"
      >
        <div className="flex items-center justify-between border-b-2 border-[#0B0B0D]/15 p-6">
          <h2 id="profile-product-edit-title" className="fl-display text-2xl text-[#0B0B0D]">
            {isEdit ? t("editProduct", "Editar produto") : t("newProduct", "Novo produto")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#0B0B0D]/60 transition hover:bg-[#0B0B0D]/10 hover:text-[#0B0B0D]"
            aria-label={t("close", "Fechar")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b-2 border-[#0B0B0D]/15 bg-[#0B0B0D]/[0.03] px-6 py-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#5b554b]">
            {previewCoverUrl
              ? t("storePreviewHintChange", "Pré-visualização na vitrine — toque no cartão pra trocar a foto")
              : t("storePreviewHintChoose", "Pré-visualização na vitrine — toque no cartão pra escolher a foto")}
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-label={previewCoverUrl ? t("changeProductPhoto", "Trocar a foto do produto") : t("chooseProductPhoto", "Escolher a foto do produto")}
            className="group/preview mx-auto block w-[180px] overflow-hidden rounded-xl text-left transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            <div className="relative">
              <ProductCardPreview
                name={form.name}
                description={form.description}
                priceCents={previewPriceCents}
                stockQty={previewStock}
                coverUrl={previewCoverUrl}
                storeLabel={isLink ? linkStore || t("otherStore", "Outra loja") : null}
              />
              <span className="pointer-events-none absolute left-1/2 top-[28%] z-10 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border-2 border-[#0B0B0D] bg-[#F1EDE2]/95 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-[#0B0B0D] shadow-[2px_2px_0_0_#0B0B0D] transition group-hover/preview:bg-[#F2B705]">
                {uploading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Camera className="h-3 w-3" />
                )}
                {previewCoverUrl ? t("changePhoto", "Trocar foto") : t("choosePhoto", "Escolher foto")}
              </span>
            </div>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={isEdit ? ALLOWED_MIME_TYPES.join(",") : "image/jpeg,image/png,image/webp"}
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>

        <div className="space-y-5 p-6">
          {/* ── 1 · Como anunciar (mig 479) ──────────────────────────────── */}
          <section className="space-y-3">
            <StepTitle n={1} title={t("listingKindStep", "Como você vai anunciar?")} />
            <div className="grid grid-cols-2 gap-1.5">
              <KindCard
                active={form.listing_kind === "own"}
                title={t("kindOwnTitle", "📦 Tenho o produto comigo")}
                hint={t("kindOwnHint", "novo ou usado — quem se interessar fala com você")}
                onClick={() => {
                  setForm((f) => ({ ...f, listing_kind: "own" }))
                  setRemoteImageUrl(null)
                  setLinkNote(null)
                }}
              />
              <KindCard
                active={isLink}
                title={t("kindLinkTitle", "🔗 Link do produto")}
                hint={t("kindLinkHint", "de outra loja, com o seu link de afiliado")}
                onClick={() => setForm((f) => ({ ...f, listing_kind: "link" }))}
              />
            </div>
            {isLink && (
              <div className="space-y-2">
                <label className="fl-label">{t("productLinkLabel", "Link do produto")}</label>
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    inputMode="url"
                    value={form.external_url}
                    onChange={(e) => setForm((f) => ({ ...f, external_url: e.target.value }))}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void pullFromLink() } }}
                    placeholder="https://"
                    maxLength={2000}
                    className="fl-input min-w-0 flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => void pullFromLink()}
                    disabled={linkLoading || !form.external_url.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 border-2 border-[#0B0B0D] bg-[#F2B705] px-3 text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#0B0B0D] shadow-[2px_2px_0_0_#0B0B0D] transition-transform hover:-translate-y-0.5 disabled:opacity-50"
                  >
                    {linkLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                    {t("pullFromLink", "Puxar dados")}
                  </button>
                </div>
                {linkNote ? (
                  <p className="border-2 border-[#0B0B0D]/15 bg-[#0B0B0D]/[0.03] p-2 text-[11px] text-[#5b554b]">{linkNote}</p>
                ) : (
                  <p className="text-[10px] text-[#8a8275]">
                    {t("linkHint", "A gente tenta trazer nome, preço, foto e descrição da página. Quem compra, compra na loja pelo seu link — a Freelandoo não cobra nada.")}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* ── 2 · Categoria — botões, como no filtro do enxame ───────────── */}
          {showCategory && (
          <section>
            <StepTitle n={2} title={t("categoryStep", "Categoria")} />
            <div className="flex flex-wrap gap-1.5">
              {categories.length === 0 && (
                <span className="text-xs text-[#8a8275]">{t("loadingCategories", "Carregando categorias…")}</span>
              )}
              {categories.map((c) => (
                <OptionChip
                  key={c.id_product_category}
                  label={tx.productCategory(c.slug, c.name)}
                  active={String(c.id_product_category) === form.id_product_category}
                  onClick={() => {
                    const next = String(c.id_product_category)
                    setForm((f) => ({ ...f, id_product_category: next }))
                    // Poda atributos que não existem no schema da nova categoria.
                    const validKeys = new Set(getAttributeSchema(c.slug).map((fld) => fld.key))
                    setAttrs((prev) => {
                      const out: ProductAttributes = {}
                      for (const [k, v] of Object.entries(prev)) if (validKeys.has(k)) out[k] = v
                      return out
                    })
                  }}
                />
              ))}
            </div>
          </section>
          )}

          {showRest && (
            <>
              {/* ── 3 · Modelo — atributos da categoria (viram filtro na busca) ── */}
              <section>
                <StepTitle n={3} title={t("modelStep", "Modelo")} hint={t("modelStepHint", "o comprador filtra por isso na busca")} />
                {activeSchema.length > 0 ? (
                  <AttributeFieldsEditor schema={activeSchema} value={attrs} onChange={setAttrs} />
                ) : (
                  <p className="text-xs text-[#8a8275]">{t("noExtraDetails", "Essa categoria não tem detalhes extras.")}</p>
                )}
              </section>

              {/* ── 4 · Valor e descrição ───────────────────────────────────── */}
              <section className="space-y-3">
                <StepTitle n={4} title={t("priceDescStep", "Valor e descrição")} />
                <div>
                  <label className="fl-label">{t("nameLabel", "Nome")}</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    maxLength={160}
                    placeholder={t("productNamePlaceholder", "Ex: Camiseta oversized")}
                    className="fl-input"
                  />
                </div>
                <div className={cn("grid gap-3", isLink ? "grid-cols-1" : "grid-cols-2")}>
                  <div>
                    <label className="fl-label">
                      {isLink ? t("priceAtStoreLabel", "Preço na loja (R$)") : t("priceLabelPlain", "Preço (R$)")}
                    </label>
                    <input
                      type="text"
                      value={form.price_reais}
                      onChange={(e) => setForm((f) => ({ ...f, price_reais: e.target.value }))}
                      placeholder="0,00"
                      className="fl-input font-mono"
                    />
                  </div>
                  {!isLink && (
                  <div>
                    <label className="fl-label">{t("stockUnitsLabel", "Estoque (unidades)")}</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.stock_quantity}
                      onChange={(e) => setForm((f) => ({ ...f, stock_quantity: e.target.value.replace(/\D/g, "") }))}
                      placeholder="0"
                      className="fl-input font-mono"
                    />
                  </div>
                  )}
                </div>
                <div>
                  <label className="fl-label">{t("descriptionOptional", "Descrição (opcional)")}</label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    rows={3}
                    className="fl-input resize-none"
                  />
                </div>
              </section>
            </>
          )}

          {/* ── 5 · Foto ─────────────────────────────────────────────────── */}
          {showRest && (
            <section>
              <StepTitle
                n={5}
                title={isEdit ? t("photosVideosStep", "Fotos e vídeos") : t("photoStep", "Foto")}
                hint={isEdit ? t("dragReorderHint2", "arraste pra reordenar") : t("orTapPreview", "ou toque no cartão de pré-visualização lá em cima")}
              />
              {!isEdit ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className={cn(
                    "flex w-full items-center gap-3 border-2 px-3 py-2.5 text-left transition-transform hover:-translate-y-0.5 disabled:opacity-60",
                    pendingFile || remoteImageUrl
                      ? "border-[#0B0B0D] bg-[#F2B705]/15 shadow-[2px_2px_0_0_#0B0B0D]"
                      : "border-dashed border-[#0B0B0D]/30 bg-white/50 hover:border-[#0B0B0D]",
                  )}
                >
                  {pendingPreviewUrl || remoteImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={pendingPreviewUrl || remoteImageUrl || ""} alt="" className="h-12 w-12 shrink-0 rounded-lg border-2 border-[#0B0B0D] object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-[#0B0B0D]/30 text-[#5b554b]">
                      {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-[#0B0B0D]">
                      {pendingFile
                        ? t("photoChosenTapChange", "Foto escolhida — toque pra trocar")
                        : remoteImageUrl
                          ? t("storePhotoTapChange", "Foto da loja — toque pra usar uma sua")
                          : t("chooseProductPhoto", "Escolher a foto do produto")}
                    </span>
                    <span className="block text-[10px] text-[#8a8275]">
                      {t("uploadsOnSave", "Sobe junto quando você salvar. Mais fotos e vídeos: edite o produto depois.")}
                    </span>
                  </span>
                </button>
              ) : mediaLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-[#0B0B0D]/40" />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {mediaList.map((media, idx) => (
                      <div
                        key={media.id_product_media}
                        draggable
                        onDragStart={() => handleDragStart(idx)}
                        onDragOver={(e) => handleDragOver(e, idx)}
                        onDrop={() => handleDrop(idx)}
                        onDragEnd={handleDragEnd}
                        className={`group relative aspect-square overflow-hidden rounded-lg border-2 transition-all ${
                          dragOverIdx === idx
                            ? "border-[#E0A500] ring-2 ring-[#E0A500]/30"
                            : "border-[#0B0B0D]/20"
                        } ${dragIdx === idx ? "opacity-40" : ""}`}
                      >
                        {renderMediaThumb(media)}
                        <div className="absolute inset-0 flex items-start justify-between bg-gradient-to-b from-black/50 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            className="m-1 cursor-grab rounded p-0.5 text-white/70 hover:text-white active:cursor-grabbing"
                            aria-label={t("dragToReorder", "Arrastar para reordenar")}
                          >
                            <GripVertical className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMedia(media.id_product_media)}
                            disabled={deletingMedia === media.id_product_media}
                            className="m-1 rounded bg-red-600/80 p-1 text-white hover:bg-red-600 disabled:opacity-50"
                            aria-label={t("removeFile", "Remover arquivo")}
                          >
                            {deletingMedia === media.id_product_media ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}

                    {mediaList.length < MAX_PRODUCT_MEDIA && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-[#0B0B0D]/30 text-[#5b554b] transition-colors hover:border-[#E0A500] hover:text-[#E0A500] disabled:opacity-50"
                      >
                        {uploading ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <>
                            <ImagePlus className="h-5 w-5" />
                            <span className="text-[10px]">{t("add", "Adicionar")}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-[10px] text-[#8a8275]">
                    {t("productMediaHintPre", "JPG, PNG, WebP, MP4, WebM ou MOV · Até")} {MAX_PRODUCT_MEDIA} {t("filesWord", "arquivos.")}
                    {mediaList.length > 1 && ` ${t("dragToReorderHint", "Arraste para reordenar.")}`}
                  </p>
                </>
              )}
            </section>
          )}

          {/* ── 6 · Como a venda acontece (mig 479: a Loja não cobra) ───── */}
          {showRest && (
            <section>
              <StepTitle n={6} title={t("howItSellsStep", "Como a venda acontece")} />
              <div className="border-2 border-[#0B0B0D]/15 bg-[#0B0B0D]/[0.03] p-3 text-xs text-[#5b554b]">
                {isLink
                  ? t("howItSellsLink", "Quem gostar toca em \"Ver na loja\" e compra lá, pelo seu link. A Freelandoo não participa da venda e não fica com nada.")
                  : t("howItSellsOwn", "Quem se interessar toca em \"Tenho interesse\" e abre uma conversa com você aqui na Freelandoo. Pagamento, entrega ou retirada vocês combinam direto — a Freelandoo não cobra nada.")}
              </div>
            </section>
          )}

          {collections ? (
            <section className="grid gap-3 border-2 border-[#0B0B0D]/15 p-3">
              <label className="grid gap-1">
                <span className="text-xs font-bold text-[#0B0B0D]">{t("productCollection", "Coleção")}</span>
                <select
                  className="fl-input"
                  value={form.id_collection}
                  onChange={(e) => setForm((f) => ({ ...f, id_collection: e.target.value }))}
                >
                  <option value="">{t("collectionNone", "Sem coleção")}</option>
                  {collections.map((c) => (
                    <option key={c.id_collection} value={String(c.id_collection)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))}
                  className="h-4 w-4 border-[#0B0B0D]/40 accent-[#E0A500]"
                />
                <span className="text-sm font-medium text-[#0B0B0D]">
                  {t("productFeatured", "Destaque (aparece primeiro no site)")}
                </span>
              </label>
            </section>
          ) : null}

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              className="h-4 w-4 rounded border-[#0B0B0D]/40 text-[#E0A500] accent-[#E0A500]"
            />
            <span className="text-sm font-medium text-[#0B0B0D]">{t("activeVisibleInStore", "Ativo (visível na loja)")}</span>
          </label>

        </div>
        <div className="flex justify-end gap-2 border-t-2 border-[#0B0B0D]/15 p-6">
          <button
            type="button"
            onClick={onClose}
            className="fl-btn-card rounded-full px-4 py-2 text-sm font-bold"
          >
            {t("cancel", "Cancelar")}
          </button>
          <button
            type="button"
            onClick={saveProduct}
            disabled={saving}
            className="fl-btn-gold inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? t("saving", "Salvando...") : t("save", "Salvar")}
          </button>
        </div>
      </div>

      {/* Aviso: sem etiqueta Melhor Envio por enquanto — o cálculo do frete
          serve só como base da formação do preço. UI nova nasce reta. */}
      {freightNoticeOpen && (
        <div
          className="fl-sharp fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="freight-notice-title"
          onClick={() => setFreightNoticeOpen(false)}
        >
          <div
            className="w-full max-w-sm border-2 border-[#0B0B0D] bg-[#F1EDE2] p-5 text-[#0B0B0D] shadow-[6px_6px_0_0_#0B0B0D]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="freight-notice-title" className="fl-display text-xl leading-tight">
              📦 {t("freightNoticeTitle", "Frete sem etiqueta (por enquanto)")}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#0B0B0D]/80">
              {t(
                "freightNoticeBody",
                "Por enquanto NÃO geramos a etiqueta do Melhor Envio. O cálculo do frete serve apenas como base para a formação do preço que o comprador paga — o envio e a postagem ficam por sua conta."
              )}
            </p>
            <button
              type="button"
              onClick={() => setFreightNoticeOpen(false)}
              className="mt-5 w-full border-2 border-[#0B0B0D] bg-[#F2B705] px-4 py-2.5 text-sm font-extrabold uppercase tracking-[0.12em] text-[#0B0B0D] shadow-[3px_3px_0_0_#0B0B0D] transition hover:-translate-y-0.5"
            >
              {t("freightNoticeOk", "Entendi")}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================================================
// Campos dinâmicos de atributos por categoria (lib/product-attributes.ts).
// chips/range → multi-select; colors → swatches; brand → texto com sugestões.
// Esses valores viram os subfiltros da aba Produtos no /search.
// =============================================================================
function AttributeFieldsEditor({
  schema,
  value,
  onChange,
}: {
  schema: AttrField[]
  value: ProductAttributes
  onChange: (next: ProductAttributes) => void
}) {
  const t = useTranslations("Account")
  const tx = useTaxonomy()
  if (schema.length === 0) return null

  const toggleMulti = (key: string, option: string) => {
    const current = Array.isArray(value[key]) ? (value[key] as string[]) : []
    const next = current.includes(option)
      ? current.filter((v) => v !== option)
      : [...current, option]
    const out = { ...value }
    if (next.length === 0) delete out[key]
    else out[key] = next
    onChange(out)
  }

  const setText = (key: string, text: string) => {
    const out = { ...value }
    if (!text.trim()) delete out[key]
    else out[key] = text
    onChange(out)
  }

  return (
    <div className="space-y-3 rounded-xl border-2 border-[#0B0B0D]/15 bg-[#0B0B0D]/[0.03] p-4">
      {schema.map((field) => {
        if (field.type === "brand") {
          const listId = `attr-brand-${field.key}`
          return (
            <div key={field.key}>
              <label className="fl-label">{tx.attrLabel(field.label)}</label>
              <input
                type="text"
                list={field.suggestions?.length ? listId : undefined}
                value={typeof value[field.key] === "string" ? (value[field.key] as string) : ""}
                onChange={(e) => setText(field.key, e.target.value)}
                maxLength={80}
                placeholder={t("brandPlaceholder", "Ex.: marca do produto")}
                className="fl-input"
              />
              {field.suggestions?.length ? (
                <datalist id={listId}>
                  {field.suggestions.map((s) => <option key={s} value={s} />)}
                </datalist>
              ) : null}
            </div>
          )
        }

        if (field.type === "colors") {
          const selected = Array.isArray(value[field.key]) ? (value[field.key] as string[]) : []
          return (
            <div key={field.key}>
              <label className="fl-label">{tx.attrLabel(field.label)}</label>
              <div className="flex flex-wrap gap-1.5">
                {swatchesFor(field).map((c) => {
                  const active = selected.includes(c.name)
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => toggleMulti(field.key, c.name)}
                      aria-pressed={active}
                      title={tx.colorName(c.name)}
                      className={
                        "h-7 w-7 rounded-full border-2 transition-transform hover:-translate-y-0.5 " +
                        (active ? "border-[#0B0B0D] ring-2 ring-[#E0A500]" : "border-[#0B0B0D]/25")
                      }
                      style={
                        c.hex
                          ? { background: c.hex }
                          : { background: "conic-gradient(#E0312D,#F2B705,#2E9E44,#2E62D9,#7B3FE4,#E0312D)" }
                      }
                    />
                  )
                })}
              </div>
            </div>
          )
        }

        // chips e range (vendedor marca os valores disponíveis; a régua é só no filtro do comprador)
        const options = field.type === "range" ? rangeValues(field) : field.options ?? []
        const selected = Array.isArray(value[field.key]) ? (value[field.key] as string[]) : []
        return (
          <div key={field.key}>
            <label className="fl-label">{tx.attrLabel(field.label)}</label>
            <div className="flex flex-wrap gap-1.5">
              {options.map((opt) => {
                const active = selected.includes(opt)
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleMulti(field.key, opt)}
                    aria-pressed={active}
                    className={
                      "border-2 px-2.5 py-1 text-[11px] font-bold transition-transform hover:-translate-y-0.5 " +
                      (active
                        ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D] shadow-[2px_2px_0_0_#0B0B0D]"
                        : "border-[#0B0B0D]/25 bg-white/50 text-[#3a352c] hover:border-[#0B0B0D]")
                    }
                  >
                    {tx.attrOption(opt)}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── Helpers do fluxo em etapas ──────────────────────────────────────────────
function StepTitle({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center border-2 border-[#0B0B0D] bg-[#F2B705] text-[11px] font-extrabold text-[#0B0B0D] shadow-[1px_1px_0_0_#0B0B0D]">
        {n}
      </span>
      <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#0B0B0D]">{title}</span>
      {hint && <span className="text-[10px] text-[#8a8275]">{hint}</span>}
    </div>
  )
}

function KindCard({ active, title, hint, onClick }: { active: boolean; title: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "border-2 px-2.5 py-2 text-left transition-transform hover:-translate-y-0.5",
        active
          ? "border-[#0B0B0D] bg-[#F2B705] shadow-[2px_2px_0_0_#0B0B0D]"
          : "border-[#0B0B0D]/25 bg-white/50 hover:border-[#0B0B0D]",
      )}
    >
      <span className="block text-[11px] font-extrabold text-[#0B0B0D]">{title}</span>
      <span className={cn("block text-[10px]", active ? "text-[#0B0B0D]/75" : "text-[#8a8275]")}>{hint}</span>
    </button>
  )
}

function OptionChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "border-2 px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.04em] transition-transform hover:-translate-y-0.5",
        active
          ? "border-[#0B0B0D] bg-[#F2B705] text-[#0B0B0D] shadow-[2px_2px_0_0_#0B0B0D]"
          : "border-[#0B0B0D]/25 bg-white/50 text-[#3a352c] hover:border-[#0B0B0D]",
      )}
    >
      {label}
    </button>
  )
}
