export type FeedMediaType = "image" | "video"

/** Alcance regional (A1): até onde o post chegou. Só vem no post do DONO. */
export interface FeedReach {
  level: 0 | 1 | 2 | 3 | 4
  key: "city" | "area" | "region" | "state" | "country"
  /** Nome do lugar congelado no post (cidade, área, região ou UF). */
  place: string | null
}

export interface FeedMedia {
  url: string
  type: FeedMediaType
  thumbnail_url: string | null
  /** Dimensões reais do arquivo processado. É delas que sai a orientação do
   *  card (4:5, 1:1 ou 16:9). Podem vir null em mídia antiga — nesse caso o
   *  card cai no 4:5, que era a única orientação que existia até então. */
  width?: number | null
  height?: number | null
}

/** Música anexada a um post/bee/story (metadado — tocada pelo player, não queimada). */
export interface FeedAudio {
  id_audio_track: string
  start_ms: number
  /** Duração do trecho (mig 481). null = faixa inteira a partir do início. */
  clip_ms?: number | null
  title: string | null
  artist: string | null
  audio_url: string | null
  cover_url: string | null
  duration_ms: number
}

export interface FeedSocialLink {
  social_id: string
  type: string
  url: string
}

export interface FeedMachine {
  id: number
  slug: string | null
  name: string | null
  color_from: string | null
  color_to: string | null
  color_glow: string | null
  color_ring: string | null
  color_accent: string | null
  color_text: string | null
}

export interface FeedProfession {
  id: number
  name: string | null
  slug: string | null
}

export interface FeedPost {
  post_id: string
  profile_id: string
  profile_name: string | null
  avatar_url: string | null
  username: string | null
  /** Selo verificado do dono (mig 268): pagou ou é admin. */
  is_verified?: boolean
  is_clan: boolean
  sub_profile_slug: string | null
  machine: FeedMachine | null
  profession: FeedProfession | null
  city: string | null
  state: string | null
  title: string | null
  caption: string | null
  project_url: string | null
  source_type: "portfolio" | "course"
  source_course_id: string | null
  media: FeedMedia[]
  audio?: FeedAudio | null
  likes_count: number
  shares_count: number
  impressions_count: number
  profile_clicks_count: number
  whatsapp_clicks_count: number
  social_clicks_count: number
  comments_count?: number
  engagement_score: number
  /** Posição no engajamento do dia (views+likes+comentários+salvos em 24h):
   *  "leader" = maior do dia (anel laranja/dourado); "rising" = até 10% abaixo
   *  dele (anel laranja/vermelho). Null = não acende. */
  hot_tier?: "leader" | "rising" | null
  /** Atalho de `hot_tier != null`. */
  is_hot?: boolean
  published_at: string | null
  feed_kind: "feed" | "bees" | "recado"
  viewer_has_liked: boolean
  viewer_has_bookmarked?: boolean
  /** "Não gostei" do leitor (o número não é público). */
  viewer_has_disliked?: boolean
  my_reach?: FeedReach | null
  /** Patamar do alcance para todos (0 cidade … 4 Brasil) = a cor do anel. */
  reach_tier?: number
  public_profile_url: string | null
  whatsapp_url: string | null
  social_links: FeedSocialLink[]
  /** Comunidade à qual o post está ligado (mig 160). Alimenta o botão
   *  "Acessar comunidade" no header do card do /feed. Null se não pertence. */
  community?: FeedCommunity | null
  /** Academia à qual o post está ligado (mig 181). Alimenta o chip "Acessar
   *  academia" no header do card do /feed. Null se não pertence. */
  academy?: FeedAcademy | null
  /** Vaquinha de onde o post saiu (mig 272). Alimenta o botão "Ver vaquinha"
   *  no header do card. Null se o post não nasceu numa vaquinha. */
  vaquinha?: { slug: string; title: string | null } | null
  /** Paths (mig 458): este post abre uma história com caminhos alternativos. */
  path_story_id?: string | null
  /** Freelandoo Ads (mig 461): post impulsionado que o feed encaixou. */
  sponsored?: { id_campaign: string; objective: "views" | "profile" | "whatsapp" } | null
  /** Recado: nota só-texto exclusiva do feed de uma comunidade (mig 162). */
  is_recado?: boolean
  recado_id?: number
  author_user_id?: string | null
}

export interface FeedCommunity {
  id_profile: string
  display_name: string | null
  avatar_url: string | null
}

export interface FeedAcademy {
  id_academy: string
  slug: string | null
  nome: string | null
  avatar_url: string | null
}

export interface FeedResponse {
  items: FeedPost[]
  next_cursor: string | null
  has_more: boolean
}

export interface FeedFilters {
  id_machine: number | null
  id_category: number | null
  estado: string | null
  municipio: string | null
  level_min?: number | null
}

export type FeedEventType =
  | "impression"
  | "like"
  | "unlike"
  | "share"
  | "profile_click"
  | "whatsapp_click"
  | "social_click"
  | "view_more_caption"
  | "content_retention"

// ── Bees v2 (stories) ────────────────────────────────────────────────────────

/** Link estilizado anexado a um bee (máx. 3 por bee). */
export interface BeeLink {
  label: string
  url: string
  style: "gold" | "paper" | "ink"
}

/** Item da timeline /bees — GET /bees/timeline. post_id === id_story
 *  (espelha o FeedPost pra reaproveitar CommentsPanel e a anatomia do card). */
export interface BeeItem {
  id_story: string
  post_id: string
  profile_id: string
  profile_name: string | null
  avatar_url: string | null
  username: string | null
  /** Selo verificado do dono (mig 268): pagou ou é admin. */
  is_verified?: boolean
  is_clan: boolean
  sub_profile_slug: string | null
  machine: FeedMachine | null
  city: string | null
  state: string | null
  caption: string | null
  media_type: FeedMediaType
  video_url: string
  thumbnail_url: string | null
  duration_seconds: number
  width: number | null
  height: number | null
  location: string | null
  links: BeeLink[]
  audio: FeedAudio | null
  likes_count: number
  comments_count: number
  shares_count: number
  impressions_count: number
  engagement_score: number
  created_at: string
  published_at: string
  effective_expires_at: string
  viewer_has_liked: boolean
  viewer_has_bookmarked: boolean
  viewer_has_disliked?: boolean
  my_reach?: FeedReach | null
  /** Patamar do alcance para todos (0 cidade … 4 Brasil) = a cor do anel. */
  reach_tier?: number
  public_profile_url: string | null
}

export interface BeeTimelineResponse {
  items: BeeItem[]
  next_cursor: string | null
  has_more: boolean
  scope: "global" | "following"
}
