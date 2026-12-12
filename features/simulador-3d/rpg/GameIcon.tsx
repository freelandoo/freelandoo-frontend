// Ícones do jogo (B1): desenhados aqui, cheios, com dourado metálico vindo do
// <defs> que o RpgRoot põe uma vez na tela (`url(#rpg-gold)`). Fora do RpgRoot,
// ou com `tone` diferente, pinta com a cor do texto.
import type { ReactNode } from "react"

export type IconName =
  // locais (menu lateral)
  | "bairros" | "prefeitura" | "hospital" | "escola" | "legislativo" | "praca" | "polo_industrial"
  | "centro_comercial" | "imprensa" | "fiscalizacao" | "transporte" | "seguranca" | "saneamento"
  | "rural" | "residencia" | "residencial" | "panorama"
  // HUD e painéis
  | "tesouro" | "pessoas" | "escudo" | "louros" | "moedas" | "usuario" | "coracao" | "tendencia"
  | "queda" | "alerta" | "martelo" | "documento" | "cabide" | "trofeu" | "maleta" | "fechar"
  | "seta_cima" | "seta_baixo" | "voltar" | "medico" | "megafone" | "capelo" | "investir"
  | "cadeado" | "check" | "estrela" | "engrenagem" | "aperto" | "grafico" | "interrogacao" | "som" | "mudo"
  // slots do personagem (B6)
  | "cabelo" | "rosto" | "camisa" | "blazer" | "calca" | "sapato" | "relogio" | "oculos" | "lapis" | "girar"

const P: Record<IconName, ReactNode> = {
  bairros: <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2Z" />,
  prefeitura: (
    <>
      <path d="M12 2 2 7v2h20V7L12 2Z" />
      <path d="M4 10h2.4v8H4zM8.4 10h2.4v8H8.4zM13.2 10h2.4v8h-2.4zM17.6 10H20v8h-2.4zM2 19h20v3H2z" />
    </>
  ),
  hospital: <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7V2Z" />,
  escola: (
    <>
      <path d="M12 3 1 8.5 12 14l9-4.5V16h2V8.5L12 3Z" />
      <path d="M5 12.6V17c0 1.7 3.1 3.5 7 3.5s7-1.8 7-3.5v-4.4l-7 3.5-7-3.5Z" />
    </>
  ),
  legislativo: (
    <>
      <path d="M12 2.5a.9.9 0 0 1 .9.9V5a6 6 0 0 1 5.1 5H6a6 6 0 0 1 5.1-5V3.4a.9.9 0 0 1 .9-.9Z" />
      <path d="M3 11h18v2H3zM5 14h2.2v5H5zM9 14h2.2v5H9zM12.8 14H15v5h-2.2zM16.8 14H19v5h-2.2zM2 20h20v2H2z" />
    </>
  ),
  praca: (
    <>
      <path d="M12 2c2.8 0 5 2.3 5 5.1 0 2.5-1.8 4.6-4.1 5V16h-1.8v-3.9C8.8 11.7 7 9.6 7 7.1 7 4.3 9.2 2 12 2Z" />
      <path d="M3 17h18v2H3zM5 20h14v2H5z" />
    </>
  ),
  polo_industrial: <path d="M2 22V11l6 3.5V11l6 3.5V4h3v4h2V4h3v18H2Zm4-5v2h2v-2H6Zm5 0v2h2v-2h-2Zm5 0v2h2v-2h-2Z" />,
  centro_comercial: (
    <>
      <path d="M3 3h18l1 6H2l1-6Z" />
      <path d="M2 10h20a3.3 3.3 0 0 1-5 0 3.3 3.3 0 0 1-5 0 3.3 3.3 0 0 1-5 0 3.3 3.3 0 0 1-5 0Z" opacity=".85" />
      <path d="M4 13.6h16V22h-6v-5h-4v5H4v-8.4Z" />
    </>
  ),
  imprensa: (
    <>
      <path d="M3 4h15v14.5a1.5 1.5 0 0 0 3 0V8h1v10.5A3.5 3.5 0 0 1 18.5 22h-13A2.5 2.5 0 0 1 3 19.5V4Z" />
      <path d="M6 7h9v4H6zM6 13h9v1.6H6zM6 16h9v1.6H6z" fill="#0A1626" />
    </>
  ),
  fiscalizacao: <path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-2 2-5.4-5.4A8 8 0 1 1 10 2Zm0 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" />,
  transporte: (
    <path d="M5 3h14a2 2 0 0 1 2 2v12a1 1 0 0 1-1 1v2.5a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1V18H7.5v2.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V18a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2Zm1 3v6h12V6H6Zm1 8.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm10 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z" />
  ),
  seguranca: <path d="M12 1.5 3.5 5v6.2c0 5.1 3.6 9.8 8.5 11.3 4.9-1.5 8.5-6.2 8.5-11.3V5L12 1.5Zm0 5 1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4L7.1 10l3.4-.5L12 6.5Z" />,
  saneamento: <path d="M12 2s7 7.6 7 12.6A7 7 0 0 1 5 14.6C5 9.6 12 2 12 2Zm-3.2 12.4a1 1 0 0 0-1 1 4.2 4.2 0 0 0 4.2 4.2 1 1 0 0 0 0-2 2.2 2.2 0 0 1-2.2-2.2 1 1 0 0 0-1-1Z" />,
  rural: <path d="M12 2 2 9v2h1.5v11h17V11H22V9L12 2Zm-3 10h6l-3 3.5L9 12Zm0 9v-4.5l3-3.5 3 3.5V21H9Z" />,
  residencia: <path d="M12 2.5 1.5 11.5h3V22H10v-6h4v6h5.5V11.5h3L12 2.5Z" />,
  residencial: (
    <path d="M3 22V5l7-3v20H3Zm2-14v2h3V8H5Zm0 4v2h3v-2H5Zm0 4v2h3v-2H5ZM11 22V8h10v14h-4v-4h-2v4h-4Zm2-11v2h2v-2h-2Zm4 0v2h2v-2h-2Zm-4 4v2h2v-2h-2Zm4 0v2h2v-2h-2Z" />
  ),
  panorama: <path d="M2 4h20v16H2V4Zm2 2v10.6l4.6-5.6 3.4 4 2.6-3L20 18.4V6H4Zm12.5 1.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />,
  tesouro: (
    <>
      <path d="M4 4h16a2 2 0 0 1 2 2v4H2V6a2 2 0 0 1 2-2Z" />
      <path d="M2 11.5h8v2.5h4v-2.5h8V20a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-8.5Z" />
    </>
  ),
  pessoas: (
    <path d="M12 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM5 6a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 5 6Zm14 0a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 19 6ZM12 12c3.9 0 6.5 2.2 6.5 5v3h-13v-3c0-2.8 2.6-5 6.5-5Zm-7.3 1c-.8.9-1.2 2.3-1.2 4v3H0v-2.6C0 15 2 13.3 4.7 13Zm14.6 0C22 13.3 24 15 24 17.4V20h-3.5v-3c0-1.7-.4-3.1-1.2-4Z" />
  ),
  escudo: <path d="M12 1.5 3.5 5v6.2c0 5.1 3.6 9.8 8.5 11.3 4.9-1.5 8.5-6.2 8.5-11.3V5L12 1.5Zm0 3.2 5.5 2.3v4.2c0 3.6-2.3 7-5.5 8.3V4.7Z" />,
  louros: (
    <>
      <ellipse cx="7" cy="4" rx="1.9" ry="3.3" transform="rotate(-20 7 4)" /><ellipse cx="5" cy="8" rx="1.9" ry="3.3" transform="rotate(-40 5 8)" /><ellipse cx="4" cy="12.5" rx="1.9" ry="3.3" transform="rotate(-60 4 12.5)" /><ellipse cx="4.6" cy="17" rx="1.9" ry="3.3" transform="rotate(-80 4.6 17)" /><ellipse cx="7" cy="20.6" rx="1.9" ry="3.3" transform="rotate(-105 7 20.6)" /><ellipse cx="17" cy="4" rx="1.9" ry="3.3" transform="rotate(20 17 4)" /><ellipse cx="19" cy="8" rx="1.9" ry="3.3" transform="rotate(40 19 8)" /><ellipse cx="20" cy="12.5" rx="1.9" ry="3.3" transform="rotate(60 20 12.5)" /><ellipse cx="19.4" cy="17" rx="1.9" ry="3.3" transform="rotate(80 19.4 17)" /><ellipse cx="17" cy="20.6" rx="1.9" ry="3.3" transform="rotate(105 17 20.6)" />
      <path d="M10 22.5c-3.8-1.6-6.8-5.6-7.4-10.5l1.2-.2c.6 4.4 3.3 8 6.7 9.5l-.5 1.2Zm4 0-.5-1.2c3.4-1.5 6.1-5.1 6.7-9.5l1.2.2c-.6 4.9-3.6 8.9-7.4 10.5Z" />
    </>
  ),
  moedas: (
    <>
      <ellipse cx="9" cy="6" rx="7" ry="2.6" />
      <path d="M2 7.6c1 1.4 3.8 2.3 7 2.3s6-.9 7-2.3V10c0 1.4-3.1 2.6-7 2.6S2 11.4 2 10V7.6Zm0 4c1 1.4 3.8 2.3 7 2.3l1-.1v2.7l-1 .1c-3.9 0-7-1.2-7-2.6v-2.4Z" />
      <ellipse cx="17" cy="13" rx="5.5" ry="2.2" />
      <path d="M11.5 14.4c.9 1.1 3 1.9 5.5 1.9s4.6-.8 5.5-1.9v2.2c0 1.2-2.5 2.2-5.5 2.2s-5.5-1-5.5-2.2v-2.2Zm0 3.6c.9 1.1 3 1.9 5.5 1.9s4.6-.8 5.5-1.9v2.2c0 1.2-2.5 2.2-5.5 2.2s-5.5-1-5.5-2.2V18Z" />
    </>
  ),
  usuario: <path d="M12 2.5a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.6ZM12 13.5c5 0 8.5 2.7 8.5 6V22h-17v-2.5c0-3.3 3.5-6 8.5-6Z" />,
  coracao: <path d="M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1A6 6 0 0 1 16.5 3C19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4Zm-4.6-9.9h2.2l1.1-2.2 2 4.6 1.4-2.4h2.5v-1.6h-3.4l-.4.7-2.1-4.8-2.1 4.1H7.4v1.6Z" />,
  tendencia: <path d="M14 5h8v8l-3-3-6.5 6.5-4-4L3 18l-1.5-1.5L8.5 9.5l4 4L17 9l-3-4Z" />,
  queda: <path d="M14 19h8v-8l-3 3-6.5-6.5-4 4L3 6 1.5 7.5l7 7 4-4L17 15l-3 4Z" />,
  alerta: <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1.4 5v7h2.8V7h-2.8Zm0 8.6v2.8h2.8v-2.8h-2.8Z" />,
  martelo: <path d="m13.4 2.5 6.1 6.1-2.1 2.1-1-1-2.9 2.9 7.3 7.3-2.1 2.1-7.3-7.3-2.9 2.9 1 1-2.1 2.1-6.1-6.1 2.1-2.1 1 1 7.1-7.1-1-1 2.9-1.9ZM2 21h10v2H2z" />,
  documento: <path d="M5 2h10l5 5v15H5V2Zm9 1.5V8h4.5L14 3.5ZM8 11v1.8h9V11H8Zm0 3.6v1.8h9v-1.8H8Zm0 3.6V20h6v-1.8H8Z" />,
  cabide: <path d="M12 3a3 3 0 0 1 3 3c0 1.3-.8 2.3-2 2.8v1.4l9 6.2c.9.6.5 2.1-.6 2.1H2.6c-1.1 0-1.5-1.5-.6-2.1l9-6.2V7.5h1.5A1.5 1.5 0 1 0 10.5 6H9a3 3 0 0 1 3-3Zm0 9.3L5.8 16.6h12.4L12 12.3Z" />,
  trofeu: <path d="M6 2h12v2h4v3a5 5 0 0 1-4.6 5 6 6 0 0 1-4.4 3.9V18h3v2.5H8V18h3v-2.1A6 6 0 0 1 6.6 12 5 5 0 0 1 2 7V4h4V2ZM4 6v1a3 3 0 0 0 2 2.8V6H4Zm14 0v3.8A3 3 0 0 0 20 7V6h-2ZM6 21.5h12V23H6z" />,
  cabelo: <path d="M12 2.5c-5 0-8.5 3.4-8.5 8.2 0 2.6.8 4.6 1.6 6 .3-2.6.7-4.9 1.9-6.4 1.4 1 3.4 1.5 5.7 1.4 1.9-.1 3.4-.7 4.5-1.6 1 1.4 1.5 3.7 1.8 6.6.8-1.4 1.5-3.4 1.5-6 0-4.8-3.5-8.2-8.5-8.2ZM7 17.6c.9 2.3 2.7 3.9 5 3.9s4.1-1.6 5-3.9c-1.4.7-3.1 1-5 1s-3.6-.3-5-1Z" />,
  rosto: <path d="M12 2a7 7 0 0 0-7 7v2.2c0 4.6 3.2 8.8 7 10.8 3.8-2 7-6.2 7-10.8V9a7 7 0 0 0-7-7Zm-3 8.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Zm6 0a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6ZM8.7 15.4h6.6c-.6 1.6-1.9 2.6-3.3 2.6s-2.7-1-3.3-2.6Z" />,
  camisa: <path d="M8.5 2.5 12 5l3.5-2.5L21 5.2l1 5.3-3 .9V21H5v-9.6l-3-.9 1-5.3 5.5-2.7Zm2.6 4.2L12 18l.9-11.3L12 7.6l-.9-.9Z" />,
  blazer: <path d="M8 2.5h8l5 2.7 1 7.8-3 .8V21h-5.2L12 13.5 10.2 21H5v-7.2l-3-.8 1-7.8 5-2.7Zm1.2 1.6L12 11l2.8-6.9L12 6 9.2 4.1Zm6.6 9.4h1.9v1.2h-1.9z" />,
  calca: <path d="M6 2h12l1.8 19.5h-5.6L12 9.5l-2.2 12H4.2L6 2Zm1.6 1.6v1.6h8.8V3.6H7.6Z" />,
  sapato: <path d="M3 9.5c1.2.5 2.4.7 3.6.4L8 9l2.3 3c.6.8 1.6 1.3 2.6 1.4l5.2.6c2 .2 3.4 1.6 3.6 3.5V19H2.5L3 9.5ZM2.5 20.2h19.3V21H2.5z" />,
  relogio: <path d="M8.5 2h7l.8 3.6A7.2 7.2 0 0 1 19.2 12a7.2 7.2 0 0 1-2.9 6.4L15.5 22h-7l-.8-3.6A7.2 7.2 0 0 1 4.8 12a7.2 7.2 0 0 1 2.9-6.4L8.5 2ZM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm-.8 1.6h1.6v3.1l2.2 1.4-.8 1.3-3-1.9V8.6Z" />,
  oculos: <path d="M2 9h20v1.6h-1.1l-.5 3.2a3.4 3.4 0 0 1-3.4 2.9h-1.4a3.4 3.4 0 0 1-3.3-2.6L12 12.4l-.3 1.7A3.4 3.4 0 0 1 8.4 16.7H7a3.4 3.4 0 0 1-3.4-2.9l-.5-3.2H2V9Zm2.8 1.6.4 2.9c.1.9.9 1.6 1.8 1.6h1.4c.9 0 1.6-.6 1.8-1.4l.7-3.1H4.8Zm8.3 0 .7 3.1c.2.8.9 1.4 1.8 1.4H17c.9 0 1.7-.7 1.8-1.6l.4-2.9h-6.1Z" />,
  lapis: <path d="M15.6 3.2a2 2 0 0 1 2.8 0l2.4 2.4a2 2 0 0 1 0 2.8L9 20.2 3 21l.8-6L15.6 3.2Zm-1.1 3.9L5.6 16l-.4 2.8 2.8-.4 8.9-8.9-2.4-2.4Z" />,
  girar: <path d="M12 4a8 8 0 0 1 7.7 5.9l1.8-1.2.9 1.4-4.2 2.8-2.6-4.3 1.4-.8 1 1.6A6.3 6.3 0 0 0 5.7 11H4a8 8 0 0 1 8-7Zm-8.3 7.9 4.2-2.8 2.6 4.3-1.4.8-1-1.6A6.3 6.3 0 0 0 18.3 13H20a8 8 0 0 1-15.7 1.1l-1.8 1.2-.9-1.4Z" />,
  maleta: <path d="M9 3h6a2 2 0 0 1 2 2v1.5h4a1 1 0 0 1 1 1V12H2V7.5a1 1 0 0 1 1-1h4V5a2 2 0 0 1 2-2Zm0 2v1.5h6V5H9ZM2 13.5h8V15h4v-1.5h8V20a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-6.5Z" />,
  fechar: <path d="m5.6 3.5 6.4 6.4 6.4-6.4 2.1 2.1-6.4 6.4 6.4 6.4-2.1 2.1-6.4-6.4-6.4 6.4-2.1-2.1 6.4-6.4-6.4-6.4 2.1-2.1Z" />,
  seta_cima: <path d="M12 3 4 13h5v8h6v-8h5l-8-10Z" />,
  seta_baixo: <path d="m12 21 8-10h-5V3H9v8H4l8 10Z" />,
  voltar: <path d="M9 4 2 10.5 9 17v-4.2c5.3 0 8.6 1.5 11 5.7-.8-6-4.3-10.3-11-11.1V4Z" />,
  medico: <path d="M5 2h3v2H6.5v5a4 4 0 0 0 8 0V4H13V2h3v7a6 6 0 0 1-4.8 5.9V16a3.5 3.5 0 0 0 7 0v-2.2a2.6 2.6 0 1 1 2 0V16a5.5 5.5 0 0 1-11 0v-1.1A6 6 0 0 1 4.5 9V2H5Z" />,
  megafone: <path d="M19 3v16l-6-3.6H8.6l1.2 5.1-2.7.6-1.4-5.7H5a3 3 0 0 1-3-3V9.6a3 3 0 0 1 3-3h8L19 3Zm2 5.2a3.6 3.6 0 0 1 0 5.6V8.2Z" />,
  capelo: (
    <>
      <path d="M12 3 1 8.5 12 14l9-4.5V16h2V8.5L12 3Z" />
      <path d="M5 12.6V17c0 1.7 3.1 3.5 7 3.5s7-1.8 7-3.5v-4.4l-7 3.5-7-3.5Z" />
    </>
  ),
  investir: <path d="M3 17.5 9.5 11l4 4L19 9.5V13h2V6h-7v2h3.5l-4 4-4-4L1.6 16.1 3 17.5ZM2 20h20v2H2z" />,
  cadeado: <path d="M12 2a5 5 0 0 1 5 5v3h1.5a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20.5v-9A1.5 1.5 0 0 1 5.5 10H7V7a5 5 0 0 1 5-5Zm0 2.2A2.8 2.8 0 0 0 9.2 7v3h5.6V7A2.8 2.8 0 0 0 12 4.2Zm-1 9.3v4h2v-4h-2Z" />,
  check: <path d="m9 16.2-4.2-4.2-2.1 2.1L9 20.4 21.3 8.1l-2.1-2.1L9 16.2Z" />,
  estrela: <path d="m12 2 3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.6 5.9 20.9 7.1 14l-5-4.8 6.9-.9L12 2Z" />,
  engrenagem: <path d="M10.3 2h3.4l.5 2.6c.7.2 1.3.5 1.9.9l2.3-1.4 2.4 2.4-1.4 2.3c.4.6.7 1.2.9 1.9l2.7.5v3.4l-2.7.5c-.2.7-.5 1.3-.9 1.9l1.4 2.3-2.4 2.4-2.3-1.4c-.6.4-1.2.7-1.9.9l-.5 2.6h-3.4l-.5-2.6c-.7-.2-1.3-.5-1.9-.9l-2.3 1.4-2.4-2.4 1.4-2.3c-.4-.6-.7-1.2-.9-1.9L2 13.7v-3.4l2.6-.5c.2-.7.5-1.3.9-1.9L4.1 5.6l2.4-2.4 2.3 1.4c.6-.4 1.2-.7 1.9-.9l.5-2.7Zm1.7 6.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4Z" />,
  aperto: <path d="m1 9 4.5-4.5 4 2.5 2-1.2c1-.6 2.2-.5 3.1.2L21 11l2-1.5v5L19.5 17l-5 3.5c-.8.5-1.8.5-2.5-.1L6 15.5 1 14V9Zm8.5 1.5 4.5 3.5 2-1.2-6-4.8-2.4 1.3 1.9 1.2Z" />,
  grafico: <path d="M3 21V13h4v8H3Zm7 0V8h4v13h-4Zm7 0V3h4v18h-4Z" />,
  interrogacao: <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-1.3 14.2v2.6h2.6v-2.6h-2.6ZM12 5.5c-2.2 0-4 1.6-4 3.8h2.5c0-.9.7-1.4 1.5-1.4s1.5.5 1.5 1.3c0 1.7-2.8 1.6-2.8 4.6h2.5c0-2 2.8-2.3 2.8-4.7 0-2.1-1.8-3.6-4-3.6Z" />,
  som: <path d="M3 9h4l5-4.5v15L7 15H3V9Zm12.5-1.5a6 6 0 0 1 0 9l-1.4-1.4a4 4 0 0 0 0-6.2l1.4-1.4Zm2.8-2.8a10 10 0 0 1 0 14.6l-1.4-1.4a8 8 0 0 0 0-11.8l1.4-1.4Z" />,
  mudo: <path d="M3 9h4l5-4.5v15L7 15H3V9Zm12.6.1 1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.4-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1-2.1-2.1Z" />,
}

export function GameIcon({
  name,
  size = 22,
  tone = "gold",
  className,
  title,
}: {
  name: IconName
  size?: number
  tone?: "gold" | "current"
  className?: string
  title?: string
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill={tone === "gold" ? "url(#rpg-gold)" : "currentColor"}
      style={tone === "gold" ? { filter: "drop-shadow(0 1px 0 rgba(0,0,0,.7))" } : undefined}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      data-rpg-icon={name}
    >
      {title && <title>{title}</title>}
      {P[name]}
    </svg>
  )
}

/** Os locais do menu lateral, na ordem do jogo. */
export const PLACE_ICONS: IconName[] = [
  "bairros", "prefeitura", "hospital", "escola", "legislativo", "praca", "polo_industrial", "centro_comercial",
  "imprensa", "fiscalizacao", "transporte", "seguranca", "saneamento", "rural", "residencia",
]

/** Gradiente dourado usado pelos ícones; o RpgRoot põe uma vez. */
export function RpgDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <linearGradient id="rpg-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF0BE" />
          <stop offset=".45" stopColor="#F2C566" />
          <stop offset="1" stopColor="#B07C25" />
        </linearGradient>
      </defs>
    </svg>
  )
}
