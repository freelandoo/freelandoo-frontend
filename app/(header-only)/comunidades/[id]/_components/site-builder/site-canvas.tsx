"use client"

// Canvas: o site em si. Renderiza as seções na ordem do array e, para o líder
// em modo de edição, acopla a barra de ações de cada uma.
//
// O MESMO componente serve leitura e edição — não existe "modo preview" com
// outra árvore. Duas árvores divergiriam, e o líder acabaria publicando algo
// diferente do que viu.

import { useCallback, useEffect, useMemo, useState } from "react"
import { Maximize2, Move } from "lucide-react"
import { SITE_SIZES, clampSize } from "@/types/community-site"
import type {
  AboutData,
  CommunitySiteConfig,
  AreasData,
  ContactData,
  FaqData,
  CtaData,
  GalleryData,
  HeroData,
  PersonData,
  ServicesCatalogData,
  ShowcaseProduct,
  ShowcaseService,
  StoreCatalogData,
  SitePage,
  SiteSection,
  SiteSectionKind,
  SiteSectionLayout,
  SiteTextStyle,
  TestimonialsData,
} from "@/types/community-site"
import {
  EMPTY_BOX,
  EMPTY_LAYOUT,
  SECTION_EDIT_GAP,
  SectionHeightHandle,
  SectionResizeDots,
  SiteStyleProvider,
  SiteStyleScope,
  SITE_CONTENT_MAX_WIDTH,
  measuredFontSize,
  measuredSectionHeight,
  measuredSectionPadY,
  type SiteSelection,
} from "./site-style-context"
import { SiteSizeToolbar, type SizeRow } from "./site-size-toolbar"
import { SiteSectionToolbar } from "./site-section-toolbar"
import { sectionLabel } from "./site-add-section-menu"
import {
  SiteFooter,
  SiteNav,
  SiteWhatsAppFab,
  sectionAnchor,
  useSiteChromeInfo,
} from "./site-chrome"
import { visibleSections } from "./section-content"
import { SiteRuntimeProvider } from "./site-runtime"
import { SectionShell } from "./sections/section-shell"
import { HeroBannerSection } from "./sections/hero-banner-section"
import { ServicesCatalogSection } from "./sections/services-catalog-section"
import { StoreCatalogSection } from "./sections/store-catalog-section"
import { AboutSection } from "./sections/about-section"
import { TestimonialsSection } from "./sections/testimonials-section"
import { GallerySection } from "./sections/gallery-section"
import { ContactSection } from "./sections/contact-section"
import { CtaSection } from "./sections/cta-section"
import { PersonSection } from "./sections/person-section"
import { FaqSection } from "./sections/faq-section"
import { AreasSection } from "./sections/areas-section"

/**
 * Seções que desenham o próprio cabeçalho.
 *
 * No banner ele fica sobre a foto; em "quem está por trás", dentro da coluna
 * de texto ao lado do retrato. Nas duas a casca entra com `hideHeader` — senão
 * o título apareceria DUAS vezes.
 */
const OWN_HEADER: SiteSectionKind[] = ["hero", "person"]

/**
 * Seções que ficam FORA da casca — e é uma só.
 *
 * ⚠️ Desenhar o próprio CABEÇALHO não é o mesmo que dispensar a CASCA, e
 * confundir os dois deixou "quem está por trás" sem respiro, sem largura de
 * coluna e — o que se vê — com as alças de tamanho INERTES: `padY` e
 * `maxWidth` são aplicados pela casca, então numa seção que não passa por ela
 * não há onde pousar o número que a alça grava.
 *
 * O banner é a única exceção legítima: ele tem padding, coluna e altura
 * próprios (a foto ocupa a seção inteira, e o texto flutua sobre ela).
 */
const NO_SHELL: SiteSectionKind[] = ["hero"]

/** Blocos que são um destaque no meio da página abrem centralizados. */
const CENTERED_HEADER: SiteSectionKind[] = ["testimonials", "cta", "gallery"]

export function SiteCanvas({
  config,
  editing,
  onChange,
  onUpload,
  t,
  services = [],
  products = [],
  providerHref = null,
  locale = "pt-BR",
  bookingHref = null,
  pageBase = null,
  homeHref = null,
  pages = [],
  activePageSlug = null,
  homeSections,
  communityId = null,
}: {
  config: CommunitySiteConfig
  editing: boolean
  onChange: (next: CommunitySiteConfig) => void
  onUpload: (file: File) => Promise<string | null>
  t: (key: string, fallback: string) => string
  /**
   * Serviços cadastrados que a vitrine mostra. Chegam do backend junto com o
   * site (mesma resposta) e NÃO fazem parte do documento — o construtor e a
   * página pública recebem a mesma lista, que é o que garante que o líder edite
   * contra o que vai ser publicado.
   *
   * O default vazio existe para o site que ainda não tem serviço nenhum: a
   * seção some em leitura e vira instrução em edição.
   */
  services?: ShowcaseService[]
  /** Os produtos da Loja do líder (mig 263). Mesma regra dos serviços. */
  products?: ShowcaseProduct[]
  providerHref?: string | null
  locale?: string
  /**
   * Endereço da página de agendamento DESTE site. Muda conforme por onde o site
   * foi servido (`/c/<slug>/agendar`, `sub.freelandoo.com.br/agendar`, domínio
   * próprio) — por isso quem o monta é a página, não o documento.
   *
   * `null` no construtor: ali os links são inertes de propósito, e um botão que
   * levasse o líder para fora no meio da montagem seria uma armadilha.
   */
  bookingHref?: string | null
  /** Onde vivem as sub-páginas deste site. Ver `site-runtime`. */
  pageBase?: string | null
  /**
   * O caminho da home. É o item de volta do menu quando a pilha na tela é de uma
   * sub-página — sem ele o visitante entra numa página e não sai.
   *
   * Explícito em vez de derivado de `pageBase`: recortar "/pagina" do fim dele
   * funcionaria hoje e amarraria duas peças ao mesmo literal.
   */
  homeHref?: string | null
  /**
   * As sub-páginas do site (mig 238) — o canvas usa SÓ para montar o menu da
   * barra e do rodapé. Ele não desenha página nenhuma além da que recebeu em
   * `config.sections`: quem decide qual pilha está na tela é quem monta o canvas.
   */
  pages?: SitePage[]
  /** A sub-página na tela, para ela não virar um link para si mesma. */
  activePageSlug?: string | null
  /**
   * As seções da HOME. Só precisa ser passado quando `config.sections` é a
   * pilha de uma SUB-PÁGINA: é de onde a casca lê o contato (WhatsApp e redes),
   * que vive na home e vale para o site inteiro. Ver `useSiteChromeInfo`.
   */
  homeSections?: SiteSection[]
  /** A comunidade — é dela que o cartão de chamada pergunta o próximo horário. */
  communityId?: string | null
}) {
  const { theme, sections } = config

  // Seleção mora AQUI, e não no construtor: o canvas é o mesmo componente que
  // serve o site publicado, e é dele que sai tanto a alça quanto o painel — o
  // construtor só precisa saber que existe um site, não qual caixa está
  // selecionada agora.
  const [selection, setSelection] = useState<SiteSelection>(null)

  // Sair da edição não pode deixar a seleção pendurada: o painel some, mas as
  // alças continuariam desenhadas por cima do site em modo leitura.
  useEffect(() => {
    if (!editing) setSelection(null)
  }, [editing])

  useEffect(() => {
    if (!editing || !selection) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelection(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [editing, selection])

  const setTextStyles = useCallback(
    (textStyles: Record<string, SiteTextStyle>) => onChange({ ...config, textStyles }),
    [config, onChange]
  )

  const patchSection = useCallback(
    (sectionId: string, patch: Partial<SiteSection>) => {
      onChange({
        ...config,
        sections: config.sections.map((s) =>
          s.id === sectionId ? ({ ...s, ...patch } as SiteSection) : s
        ),
      })
    },
    [config, onChange]
  )

  const move = useCallback(
    (index: number, delta: number) => {
      const next = [...config.sections]
      const target = index + delta
      if (target < 0 || target >= next.length) return
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      onChange({ ...config, sections: next })
    },
    [config, onChange]
  )

  const remove = useCallback(
    (sectionId: string) => {
      onChange({ ...config, sections: config.sections.filter((s) => s.id !== sectionId) })
    },
    [config, onChange]
  )

  const patchLayout = useCallback(
    (sectionId: string, layout: SiteSectionLayout) => {
      onChange({
        ...config,
        sections: config.sections.map((s) =>
          s.id === sectionId ? ({ ...s, layout } as SiteSection) : s
        ),
      })
    },
    [config, onChange]
  )

  // Em leitura, seção sem conteúdo não entra na página — e é a MOLDURA que
  // fica de fora, não só o miolo. O cabeçalho de três degraus é desenhado pela
  // casca, por fora da seção: se o corte fosse feito lá dentro, sobraria na
  // página um "O QUE OFERECEMOS" anunciando o vazio.
  const contentCtx = useMemo(
    () => ({ serviceCount: services.length, productCount: products.length }),
    [services, products]
  )
  const visible = useMemo(
    () => visibleSections(sections, editing, contentCtx),
    [sections, editing, contentCtx]
  )

  // O que a barra, o rodapé e o botão flutuante mostram sai DAQUI, do próprio
  // documento — nenhuma das três peças guarda texto próprio. O menu recebe o
  // mesmo contexto: link para uma seção que não vai ser desenhada é link para
  // lugar nenhum.
  // ⚠️ Memoizado: `useSiteChromeInfo` guarda o resultado por referência, e um
  // objeto literal aqui nasceria novo a cada render — o menu seria recalculado
  // em toda tecla digitada no construtor.
  const chromeNav = useMemo(
    () => ({
      pages,
      activePageSlug,
      pageBase,
      homeHref,
      homeLabel: t("navHome", "Início"),
    }),
    [pages, activePageSlug, pageBase, homeHref, t]
  )
  const chrome = useSiteChromeInfo(config, editing, contentCtx, chromeNav, homeSections)

  /**
   * Faixa de fundo de cada seção.
   *
   * As seções alternam entre o fundo e a superfície da paleta da comunidade.
   * Não é enfeite: é o que separa um bloco do outro numa página longa sem
   * precisar de uma linha divisória em cada emenda. O banner fica de fora —
   * ele tem foto, e uma faixa por baixo dela não apareceria.
   */
  const bandOf = useCallback(
    (section: SiteSection) => {
      if (section.kind === "hero") return theme.background
      const position = visible.filter((s) => s.kind !== "hero").indexOf(section)
      return position % 2 === 0 ? theme.surface : theme.background
    },
    [visible, theme]
  )

  /**
   * A barra é `fixed` em leitura, então ela flutua SOBRE o conteúdo. Isso é o
   * que se quer quando o site abre com o banner de tela cheia — a manchete
   * ocupa tudo e a barra passa por cima dela.
   *
   * Sem banner no topo, porém, a primeira seção nasceria por baixo da barra,
   * com o título cortado. Aí, e só aí, a página começa mais abaixo.
   */
  const needsTopGap = !editing && visible[0]?.kind !== "hero"

  /** Âncora da seção seguinte — destino do 2º botão do banner. */
  const anchorAfter = useCallback(
    (section: SiteSection) => {
      const next = visible[visible.indexOf(section) + 1]
      return next ? sectionAnchor(next.id) : null
    },
    [visible]
  )

  // Linhas do painel de tamanho do que está selecionado. Montadas aqui porque
  // é aqui que se sabe se o alvo é texto (fonte + largura) ou seção (altura +
  // largura da coluna) — o painel em si só desenha botões.
  const sizePanel = useMemo(() => {
    if (!editing || !selection) return null

    if (selection.type === "text") {
      const key = selection.key
      const mode = selection.mode
      // ⚠️ Spread e não `||`: site salvo ANTES da posição existir tem entradas
      // com dois campos só, e `current.x` viria `undefined` — o painel
      // escreveria "undefined%" onde deveria dizer "Auto".
      const current: SiteTextStyle = { ...EMPTY_BOX, ...(config.textStyles?.[key] || {}) }
      const setStyle = (patch: Partial<SiteTextStyle>) => {
        const merged = { ...current, ...patch }
        const next = { ...(config.textStyles || {}) }
        // ⚠️ Comparar com `null`, nunca por valor falsy: deslocamento ZERO é o
        // líder pedindo a caixa de volta ao lugar, e lê-lo como ausência
        // devolveria o deslocamento antigo no próximo carregamento.
        if (
          merged.fontSize === null &&
          merged.width === null &&
          merged.x === null &&
          merged.y === null
        )
          delete next[key]
        else next[key] = merged
        onChange({ ...config, textStyles: next })
      }

      // O painel mostra o que o MODO faz. Empilhar as quatro linhas de uma vez
      // caberia no computador e estouraria a largura do celular, que é onde ele
      // mais importa — lá a alça de 12px é gesto que dedo não acerta.
      const rows: SizeRow[] =
        mode === "move"
          ? [
              {
                label: t("posX", "Horizontal"),
                value: current.x,
                fallback: () => 0,
                step: 2,
                unit: "%",
                onChange: (n) => setStyle({ x: clampSize(n, SITE_SIZES.X_MIN, SITE_SIZES.X_MAX) }),
              },
              {
                label: t("posY", "Vertical"),
                value: current.y,
                fallback: () => 0,
                step: 8,
                unit: "px",
                onChange: (n) => setStyle({ y: clampSize(n, SITE_SIZES.Y_MIN, SITE_SIZES.Y_MAX) }),
              },
            ]
          : [
              {
                label: t("sizeFont", "Fonte"),
                value: current.fontSize,
                fallback: () => measuredFontSize(key),
                step: 2,
                unit: "px",
                onChange: (n) =>
                  setStyle({ fontSize: clampSize(n, SITE_SIZES.FONT_MIN, SITE_SIZES.FONT_MAX) }),
              },
              {
                label: t("sizeWidth", "Largura"),
                value: current.width,
                fallback: () => 100,
                step: 5,
                unit: "%",
                onChange: (n) =>
                  setStyle({ width: clampSize(n, SITE_SIZES.WIDTH_MIN, SITE_SIZES.WIDTH_MAX) }),
              },
            ]

      return {
        title:
          mode === "move"
            ? t("sizeTitleMove", "Posição da caixa")
            : t("sizeTitleText", "Caixa de texto"),
        rows,
        // O reset desfaz SÓ o que este modo mexe: "voltar o tamanho" não pode
        // jogar de volta ao lugar uma caixa que o líder moveu de propósito.
        reset: () =>
          setStyle(
            mode === "move" ? { x: null, y: null } : { fontSize: null, width: null }
          ),
        modeToggle: {
          label:
            mode === "move"
              ? t("modeSize", "Editar o texto e dimensionar")
              : t("modeMove", "Mover (o texto fica travado)"),
          icon: mode === "move" ? Maximize2 : Move,
          onClick: () =>
            setSelection({ type: "text", key, mode: mode === "move" ? "size" : "move" }),
        },
      }
    }

    const section = sections.find((s) => s.id === selection.id)
    if (!section) return null
    const layout: SiteSectionLayout = { ...EMPTY_LAYOUT, ...(section.layout || {}) }
    const rows: SizeRow[] = [
      {
        label: t("sizeHeight", "Altura"),
        value: layout.minHeight,
        fallback: () => measuredSectionHeight(section.id),
        step: 20,
        unit: "px",
        onChange: (n) =>
          patchLayout(section.id, {
            ...layout,
            minHeight: clampSize(n, SITE_SIZES.HEIGHT_MIN, SITE_SIZES.HEIGHT_MAX),
          }),
      },
      {
        label: t("sizeWidth", "Largura"),
        value: layout.maxWidth,
        fallback: () => SITE_CONTENT_MAX_WIDTH,
        step: 40,
        unit: "px",
        onChange: (n) =>
          patchLayout(section.id, {
            ...layout,
            maxWidth: clampSize(n, SITE_SIZES.MAXW_MIN, SITE_SIZES.MAXW_MAX),
          }),
      },
      {
        // O respiro é o que a alça da linha divisória mexe primeiro; aqui ele
        // ganha número exato, para quem prefere digitar a arrastar.
        label: t("sizePad", "Respiro"),
        value: layout.padY,
        fallback: () => measuredSectionPadY(section.id),
        step: 8,
        unit: "px",
        onChange: (n) =>
          patchLayout(section.id, {
            ...layout,
            padY: clampSize(n, SITE_SIZES.PADY_MIN, SITE_SIZES.PADY_MAX),
          }),
      },
    ]
    return {
      title: t("sizeTitleSection", "Seção"),
      rows,
      reset: () => patchLayout(section.id, EMPTY_LAYOUT),
      // Seção não tem os dois modos: ela é empilhada, não deslocada. Declarado
      // como ausente para os dois ramos terem a MESMA forma — sem isto o painel
      // teria de saber qual dos dois recebeu.
      modeToggle: undefined,
    }
  }, [editing, selection, config, sections, onChange, patchLayout, t])

  return (
    <SiteRuntimeProvider
      bookingHref={bookingHref}
      communityId={communityId}
      pageBase={pageBase}
    >
    <SiteStyleProvider
      editing={editing}
      styles={config.textStyles}
      onChangeStyles={setTextStyles}
      selection={selection}
      onSelect={setSelection}
    >
    <div
      className="fl-sharp w-full"
      style={{
        background: theme.background,
        color: theme.textPrimary,
        paddingTop: needsTopGap ? "4.5rem" : undefined,
      }}
      // Tocar no fundo do site (fora de qualquer caixa) desfaz a seleção. Sem
      // isto a única saída seria o X do painel, e a alça ficaria pendurada numa
      // caixa que a pessoa já esqueceu.
      onPointerDown={editing ? () => setSelection(null) : undefined}
    >
      {/* A barra é a identidade do site — fica fora das seções de propósito,
          não é um bloco que se possa remover. Ela mostra o nome e o menu, e é
          nela que o líder edita o nome: a mesma caixa que o visitante lê. */}
      <SiteNav
        config={config}
        info={chrome}
        theme={theme}
        editing={editing}
        onChangeSiteName={(v) => onChange({ ...config, siteName: v })}
        labels={{
          openMenu: t("navOpen", "Abrir menu"),
          closeMenu: t("navClose", "Fechar menu"),
          whatsapp: t("navWhatsapp", "WhatsApp"),
          siteName: t("siteNamePlaceholder", "Nome do site"),
        }}
      />

      {visible.length === 0 && (
        <div className="px-5 py-20 text-center md:px-10">
          <p className="text-sm" style={{ color: theme.textSecondary }}>
            {editing
              ? t("canvasEmptyEditing", "Adicione a primeira seção pelo botão acima.")
              : t("canvasEmpty", "Este site ainda não tem conteúdo.")}
          </p>
        </div>
      )}

      {visible.map((section) => {
        const index = sections.indexOf(section)
        const layout: SiteSectionLayout = { ...EMPTY_LAYOUT, ...(section.layout || {}) }
        // A altura vai na moldura; a largura da coluna desce pelo contexto até
        // a casca da seção (é ela quem centraliza o conteúdo), junto do escopo.
        const frameStyle: React.CSSProperties = {
          minHeight: layout.minHeight ?? undefined,
          background: bandOf(section),
        }
        const isResizing = editing && selection?.type === "section" && selection.id === section.id
        const body = renderSection(section)

        // Banner e "quem está por trás" desenham o próprio cabeçalho (um sobre
        // a foto, o outro dentro da coluna de texto), então a casca entra com
        // `hideHeader`. Só o banner dispensa a casca inteira — ele tem
        // padding, coluna e altura próprios.
        const content = NO_SHELL.includes(section.kind) ? (
          body
        ) : (
          <SectionShell
            editing={editing}
            theme={theme}
            title={section.title}
            subtitle={section.subtitle}
            onTitle={(v) => patchSection(section.id, { title: v })}
            onSubtitle={(v) => patchSection(section.id, { subtitle: v })}
            titlePlaceholder={t("sectionTitlePlaceholder", "Título da seção")}
            subtitlePlaceholder={t("sectionSubtitlePlaceholder", "Subtítulo (opcional)")}
            eyebrow={sectionLabel(section.kind, t)}
            align={CENTERED_HEADER.includes(section.kind) ? "center" : "left"}
            // Quem desenha o próprio cabeçalho continua na casca — só esconde o
            // dela, senão o título sairia duas vezes.
            hideHeader={OWN_HEADER.includes(section.kind)}
          >
            {body}
          </SectionShell>
        )

        if (!editing) {
          return (
            <SiteStyleScope key={section.id} scope={`sec:${section.id}`} layout={layout}>
              {/* A âncora vive na moldura, que é o topo real da seção. O
                  `scroll-mt` paga a altura da barra fixa: sem ele o link do
                  menu para justo com o título escondido atrás dela. */}
              <div id={sectionAnchor(section.id)} className="scroll-mt-20" style={frameStyle}>
                {content}
              </div>
            </SiteStyleScope>
          )
        }

        return (
          <SiteStyleScope key={section.id} scope={`sec:${section.id}`} layout={layout}>
          <div
            data-section-id={section.id}
            id={sectionAnchor(section.id)}
            className="relative scroll-mt-20"
            style={{
              ...frameStyle,
              // ⚠️ A altura gravada é a do site publicado. No construtor a
              // moldura ainda carrega a faixa da barra da seção, então ela
              // entra AQUI — e só aqui. Sem somar, pedir 400px devolveria uma
              // seção de 456 e a alça pareceria não obedecer.
              minHeight:
                layout.minHeight === null || layout.minHeight === undefined
                  ? undefined
                  : layout.minHeight + SECTION_EDIT_GAP,
              outline: isResizing
                ? "2px solid #5AC8FA"
                : "1px dashed rgba(245,241,232,0.12)",
              outlineOffset: "-1px",
              // Seção oculta continua visível PARA O LÍDER, esmaecida: sumir de
              // vez no modo de edição esconderia que ela existe e ele a
              // recriaria do zero.
              opacity: section.enabled ? 1 : 0.45,
            }}
          >
            <div className="absolute left-3 top-3 z-30">
              <SiteSectionToolbar
                label={sectionLabel(section.kind, t)}
                enabled={section.enabled}
                canMoveUp={index > 0}
                canMoveDown={index < sections.length - 1}
                onMoveUp={() => move(index, -1)}
                onMoveDown={() => move(index, 1)}
                onToggleEnabled={() => patchSection(section.id, { enabled: !section.enabled })}
                onRemove={() => remove(section.id)}
                onToggleResize={() =>
                  setSelection(isResizing ? null : { type: "section", id: section.id })
                }
                resizing={isResizing}
                labels={{
                  moveUp: t("moveUp", "Mover para cima"),
                  moveDown: t("moveDown", "Mover para baixo"),
                  show: t("showSection", "Mostrar seção"),
                  hide: t("hideSection", "Ocultar seção"),
                  remove: t("removeSection", "Remover seção"),
                  confirmRemove: t("confirmRemove", "Remover"),
                  cancel: t("cancel", "Cancelar"),
                  resize: t("resizeSection", "Tamanho da seção"),
                }}
              />
            </div>
            {/* Espaço para a barra não cobrir o conteúdo da seção. O número
                sai da MESMA constante que a conta de altura desconta — escrito
                duas vezes, um ajuste de layout aqui faria a alça errar lá. */}
            <div style={{ paddingTop: SECTION_EDIT_GAP }}>{content}</div>
            {isResizing && (
              <SectionResizeDots
                layout={layout}
                onChange={(next) => patchLayout(section.id, next)}
                label={t("resizeSection", "Tamanho da seção")}
              />
            )}
            {/* A divisa para a seção seguinte é alça de altura — sempre, sem
                precisar ligar o modo tamanho antes. */}
            <SectionHeightHandle
              layout={layout}
              onChange={(next) => patchLayout(section.id, next)}
              label={t("resizeSectionHeight", "Arraste para apertar ou soltar a seção")}
            />
          </div>
          </SiteStyleScope>
        )
      })}

      {/* Rodapé: fecha a página e repete o menu para quem chegou ao fim sem
          voltar ao topo. Como a barra, não é uma seção — não some, não
          reordena, e o texto dele já existe no documento. */}
      <SiteFooter
        config={config}
        info={chrome}
        theme={theme}
        editing={editing}
        onChangeTagline={(v) => onChange({ ...config, tagline: v })}
        labels={{
          rights: t("footerRights", "Todos os direitos reservados."),
          tagline: t("taglinePlaceholder", "Uma frase que resume a comunidade"),
        }}
      />
    </div>

    {/* Só em leitura: no construtor o botão flutuante cobriria as ferramentas
        do líder num canto que ele precisa alcançar. */}
    {!editing && (
      <SiteWhatsAppFab
        info={chrome}
        theme={theme}
        label={t("navWhatsapp", "WhatsApp")}
      />
    )}

    {sizePanel && (
      <SiteSizeToolbar
        title={sizePanel.title}
        rows={sizePanel.rows}
        autoLabel={t("sizeAuto", "Auto")}
        resetLabel={t("sizeReset", "Voltar ao automático")}
        closeLabel={t("sizeClose", "Fechar")}
        onReset={sizePanel.reset}
        onClose={() => setSelection(null)}
        modeToggle={sizePanel.modeToggle}
      />
    )}
    </SiteStyleProvider>
    </SiteRuntimeProvider>
  )

  function renderSection(section: SiteSection) {
    const setData = (data: SiteSection["data"]) =>
      patchSection(section.id, { data } as Partial<SiteSection>)

    switch (section.kind) {
      case "hero":
        return (
          <HeroBannerSection
            data={section.data}
            onChange={(d: HeroData) => setData(d)}
            editing={editing}
            theme={theme}
            onUpload={onUpload}
            nextAnchor={anchorAfter(section)}
            labels={{
              headline: t("heroHeadline", "Manchete do banner"),
              subheadline: t("heroSubheadline", "Uma linha de apoio"),
              ctaText: t("heroCtaText", "Texto do botão"),
              ctaUrl: t("heroCtaUrl", "Link do botão (https://...)"),
              ctaSecondaryText: t("heroCtaSecondaryText", "Texto do 2º botão"),
              ctaSecondaryUrl: t("heroCtaSecondaryUrl", "Link do 2º botão (vazio = seção abaixo)"),
              scrollHint: t("heroScrollHint", "Ver o que vem abaixo"),
              addSlide: t("heroAddSlide", "Novo banner"),
              removeSlide: t("heroRemoveSlide", "Remover banner"),
              changeImage: t("changeImage", "Trocar imagem"),
              framing: t("framing", "Enquadramento"),
              removeImage: t("removeImage", "Remover imagem"),
              imageHint: t("imageHint", "Clique para enviar uma imagem"),
              prev: t("prev", "Anterior"),
              next: t("next", "Próximo"),
            }}
          />
        )

      case "services_catalog":
        return (
          <ServicesCatalogSection
            data={section.data}
            onChange={(d: ServicesCatalogData) => setData(d)}
            editing={editing}
            theme={theme}
            services={services}
            providerHref={providerHref}
            // O MESMO número da seção de contato que a barra e o botão
            // flutuante já usam — a casca é a fonte única do canal.
            whatsapp={chrome.whatsapp}
            locale={locale}
            labels={{
              perView: t("servicePerView", "Por tela"),
              cta: t("serviceCta", "Quero este"),
              book: t("serviceBook", "Agendar"),
              quoteBadge: t("serviceQuoteBadge", "Sob orçamento"),
              quoteCta: t("serviceQuoteCta", "Pedir orçamento"),
              quoteMessage: t(
                "serviceQuoteMessage",
                "Olá! Vim pelo site e queria um orçamento para: {service}"
              ),
              empty: t("serviceEmpty", "Nenhum serviço cadastrado ainda."),
              emptyHint: t(
                "serviceEmptyHint",
                "Esta vitrine mostra os serviços do seu perfil. Cadastre em Meu perfil → Serviços e eles aparecem aqui."
              ),
              noPhoto: t("serviceNoPhoto", "Sem foto — adicione no cadastro do serviço"),
              prev: t("servicePrev", "Ver serviços anteriores"),
              next: t("serviceNext", "Ver mais serviços"),
              hourSuffix: t("serviceHourSuffix", "h"),
              minSuffix: t("serviceMinSuffix", "min"),
            }}
          />
        )

      case "store_catalog":
        return (
          <StoreCatalogSection
            data={section.data}
            onChange={(d: StoreCatalogData) => setData(d)}
            editing={editing}
            theme={theme}
            products={products}
            locale={locale}
            labels={{
              perRow: t("storePerRow", "Por linha"),
              cta: t("storeCta", "Comprar"),
              ctaLink: t("storeCtaLink", "Ver na loja"),
              ctaInterest: t("storeCtaInterest", "Tenho interesse"),
              soldOut: t("storeSoldOut", "Esgotado"),
              empty: t("storeEmpty", "Nenhum produto na sua loja ainda."),
              emptyHint: t(
                "storeEmptyHint",
                "Esta seção mostra os produtos da Loja do seu perfil. Cadastre em Meu perfil → Loja e eles aparecem aqui."
              ),
              noPhoto: t("storeNoPhoto", "Sem foto — adicione no cadastro do produto"),
            }}
          />
        )

      case "about":
        return (
          <AboutSection
            data={section.data}
            onChange={(d: AboutData) => setData(d)}
            editing={editing}
            theme={theme}
            onUpload={onUpload}
            labels={{
              body: t("aboutBody", "Conte a história da comunidade."),
              highlightTitle: t("aboutHighlightTitle", "Título do destaque"),
              highlightDescription: t("aboutHighlightDescription", "Uma linha explicando"),
              addHighlight: t("aboutAddHighlight", "Novo destaque"),
              removeHighlight: t("aboutRemoveHighlight", "Remover destaque"),
              addPhoto: t("aboutAddPhoto", "Nova foto"),
              removePhoto: t("removePhoto", "Remover foto"),
              icon: t("aboutHighlightIcon", "Ícone"),
              changeImage: t("changeImage", "Trocar imagem"),
              framing: t("framing", "Enquadramento"),
              removeImage: t("removeImage", "Remover imagem"),
              imageHint: t("imageHint", "Clique para enviar uma imagem"),
            }}
          />
        )

      case "testimonials":
        return (
          <TestimonialsSection
            data={section.data}
            onChange={(d: TestimonialsData) => setData(d)}
            editing={editing}
            theme={theme}
            onUpload={onUpload}
            locale={locale}
            labels={{
              name: t("testimonialName", "Nome"),
              role: t("testimonialRole", "Quem é (opcional)"),
              text: t("testimonialText", "O que essa pessoa disse"),
              date: t("testimonialDate", "Data"),
              addItem: t("testimonialAdd", "Novo depoimento"),
              removeItem: t("testimonialRemove", "Remover depoimento"),
              changeImage: t("changeImage", "Trocar imagem"),
              framing: t("framing", "Enquadramento"),
              removeImage: t("removeImage", "Remover imagem"),
              imageHint: t("imageHint", "Clique para enviar uma imagem"),
              ratingLabel: t("testimonialRating", "Nota"),
              empty: t("testimonialEmpty", "Nenhum depoimento ainda."),
            }}
          />
        )

      case "cta":
        return (
          <CtaSection
            data={section.data}
            onChange={(d: CtaData) => setData(d)}
            editing={editing}
            theme={theme}
            labels={{
              badge: t("ctaBadge", "Um selo curto (ex.: atendimento com hora marcada)"),
              itemLabel: t("ctaItemLabel", "Rótulo"),
              itemValue: t("ctaItemValue", "Valor"),
              addItem: t("ctaAddItem", "Nova informação"),
              removeItem: t("ctaRemoveItem", "Remover informação"),
              ctaText: t("ctaButtonText", "Texto do botão"),
              ctaUrl: t("ctaButtonUrl", "Link do botão (https://...)"),
              note: t("ctaNote", "Uma observação curta (opcional)"),
              liveTitle: t("ctaLiveTitle", "Próximo horário disponível"),
              liveDate: t("ctaLiveDate", "Data"),
              liveTime: t("ctaLiveTime", "Horário"),
              liveWho: t("ctaLiveWho", "Profissional"),
              liveToday: t("ctaLiveToday", "Hoje"),
              liveTomorrow: t("ctaLiveTomorrow", "Amanhã"),
              liveNote: t("ctaLiveNote", "Próximo horário: {when} às {time} com {who}"),
              liveHint: t(
                "ctaLiveHint",
                "Data, horário e profissional vêm da agenda de quem atende — não são texto. Quem visita vê o próximo horário livre de verdade."
              ),
              liveFallback: t("ctaLiveFallback", "Aparece quando não houver horário livre"),
            }}
            locale={locale}
          />
        )

      case "person":
        return (
          <PersonSection
            data={section.data}
            onChange={(d: PersonData) => setData(d)}
            editing={editing}
            theme={theme}
            onUpload={onUpload}
            title={section.title}
            subtitle={section.subtitle}
            onTitle={(v) => patchSection(section.id, { title: v })}
            onSubtitle={(v) => patchSection(section.id, { subtitle: v })}
            eyebrow={sectionLabel(section.kind, t)}
            labels={{
              title: t("sectionTitlePlaceholder", "Título da seção"),
              subtitle: t("sectionSubtitlePlaceholder", "Subtítulo (opcional)"),
              body: t("personBody", "Quem é essa pessoa e o que ela faz."),
              tag: t("personTag", "Selo"),
              addTag: t("personAddTag", "Novo selo"),
              removeTag: t("personRemoveTag", "Remover selo"),
              ctaText: t("personCtaText", "Texto do botão"),
              ctaUrl: t("personCtaUrl", "Link do botão (https://...)"),
              changeImage: t("changeImage", "Trocar imagem"),
              framing: t("framing", "Enquadramento"),
              removeImage: t("removeImage", "Remover imagem"),
              imageHint: t("imageHint", "Clique para enviar uma imagem"),
            }}
          />
        )

      case "gallery":
        return (
          <GallerySection
            data={section.data}
            onChange={(d: GalleryData) => setData(d)}
            editing={editing}
            theme={theme}
            onUpload={onUpload}
            labels={{
              caption: t("galleryCaption", "Legenda (opcional)"),
              addPhoto: t("galleryAdd", "Nova foto"),
              removePhoto: t("removePhoto", "Remover foto"),
              changeImage: t("changeImage", "Trocar imagem"),
              framing: t("framing", "Enquadramento"),
              removeImage: t("removeImage", "Remover imagem"),
              imageHint: t("imageHint", "Clique para enviar uma imagem"),
              columns: t("columns", "Colunas"),
              empty: t("galleryEmpty", "Nenhuma foto ainda."),
            }}
          />
        )

      case "contact":
        return (
          <ContactSection
            data={section.data}
            onChange={(d: ContactData) => setData(d)}
            editing={editing}
            theme={theme}
            labels={{
              address: t("contactAddress", "Rua, número, bairro, cidade"),
              mapsUrl: t("contactMapsUrl", "Link do Google Maps"),
              whatsapp: t("contactWhatsapp", "WhatsApp com DDD"),
              email: t("contactEmail", "E-mail de contato"),
              hours: t("contactHours", "Horário de funcionamento"),
              addressLabel: t("contactAddressLabel", "Endereço"),
              whatsappLabel: t("contactWhatsappLabel", "WhatsApp"),
              emailLabel: t("contactEmailLabel", "E-mail"),
              hoursLabel: t("contactHoursLabel", "Horários"),
              mapTitle: t("contactMapTitle", "Mapa do endereço"),
              socialLabel: t("contactSocialLabel", "Rede"),
              socialUrl: t("contactSocialUrl", "Link do perfil"),
              addSocial: t("contactAddSocial", "Nova rede"),
              removeSocial: t("contactRemoveSocial", "Remover rede"),
              openMaps: t("contactOpenMaps", "Abrir no mapa"),
              talkWhatsapp: t("contactTalkWhatsapp", "Falar no WhatsApp"),
              empty: t("contactEmpty", "Sem informações de contato."),
            }}
          />
        )

      case "faq":
        return (
          <FaqSection
            data={section.data}
            onChange={(d: FaqData) => setData(d)}
            editing={editing}
            theme={theme}
            labels={{
              question: t("faqQuestion", "A pergunta que te fazem"),
              answer: t("faqAnswer", "A resposta, do jeito que você explicaria"),
              addItem: t("faqAdd", "Nova pergunta"),
              removeItem: t("faqRemove", "Remover pergunta"),
              empty: t("faqEmpty", "Nenhuma pergunta ainda."),
            }}
          />
        )

      case "areas":
        return (
          <AreasSection
            data={section.data}
            onChange={(d: AreasData) => setData(d)}
            editing={editing}
            theme={theme}
            labels={{
              name: t("areaName", "Cidade ou bairro"),
              uf: t("areaUf", "UF"),
              note: t("areaNote", "Detalhe do atendimento (opcional)"),
              url: t("areaUrl", "Destino: pagina:<endereço>, agendar ou um link"),
              sectionNote: t("areaSectionNote", "Observação no rodapé da seção"),
              addItem: t("areaAdd", "Nova área"),
              removeItem: t("areaRemove", "Remover área"),
              empty: t("areaEmpty", "Nenhuma área atendida ainda."),
            }}
          />
        )
    }
  }
}
