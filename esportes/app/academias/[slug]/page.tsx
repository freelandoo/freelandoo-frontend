// Zona de Esportes: a página é a do site principal (app/(header-only)/academias/[slug]/page.tsx), reexportada.
// Fica assim até a PF11 mover o arquivo de verdade para cá.
// Configuração de rota não pode ser reexportada (o Next lê o literal): repetida aqui.
export const dynamic = "force-dynamic"
export { default } from "@/app/(header-only)/academias/[slug]/page"
