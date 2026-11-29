# Meu Mundo — rede, autoridade e ciclo de vida (mm3d-27)

Leia antes de mexer em `engine/net.ts`, `engine/car-sync.ts`, `engine/remote-*.ts`,
`jetpack/net/*` ou nas salas do backend (`src/realtime/meuMundo*.js`).

## Transporte

Colyseus 0.18 (`@colyseus/core` 0.18.19, `@colyseus/sdk` 0.18.5) sobre WebSocket (TCP): ordem garantida na mesma conexão, perda vira
atraso (não é UDP). Estado da sala por patch a 10 Hz (`PATCH_MS`); mensagens
avulsas (`drive`, `in`, `h`, `ping`) chegam na ordem enviada.

## Quem manda em quê

| Entidade | Envia comando | Decide / simula | Só desenha |
|---|---|---|---|
| Pessoa a pé (rua, centro, casa) | dono: `in` (intenção, repetida a cada 1 s andando) | sala (`step`/`stepInterior`, 20 Hz) | cliente prevê o próprio; os outros por `remote-walker.ts` |
| Veículo dirigido | só o motorista (`c.driver === sessionId`): `drive` com passo `k` e época `e` | sala (`advanceDriven`, passos de 1/60 s) | motorista prevê e reconcilia (`car-sync.ts`); os outros por `remote-vehicle.ts` |
| Veículo parado | ninguém (entrar = pedido `car`, a sala confere dono e distância) | sala | todos |
| Jetpack em grupo | cada um o próprio botão: `h` com passo `k` | sala (`JetpackRoom`, 120 Hz, sim gerada do TS) | cliente prevê todos (`predict.ts`); os outros são fantasmas com erro suavizado |

O servidor nunca aceita posição do cliente; só intenção/volante/botão. A
interpolação desenha em variáveis próprias (pose desenhada), nunca no estado
simulado.

## Passos e épocas

- Volante: o cliente muda o volante só a cada `DRIVE_EVERY` passos e manda o passo
  `k`; a sala aplica no mesmo passo + folga fixa (`meuMundoDriveSync.js`).
- **Época (`e`)**: todo recomeço do passo (montar, recuperar, voltar do segundo
  plano) abre época nova. Sem ela, o passo 1 parecia "atrasado" e a sala voltava
  2 s no tempo com o volante errado.
- Jetpack: passo da partida (`tick`), relógio em `jetpack/net/clock.ts`.

## Aba em segundo plano (o bug do mm3d-27)

O navegador para `requestAnimationFrame`; a sala continua. Regras:

1. Ao esconder: dirigindo, manda `drive` com `z:1` (a sala freia e estaciona sem
   ré); a pé, manda intenção zero; no jetpack, `PartySim.release()` solta o botão.
2. A sala não confia no silêncio: volante sem notícia por 1,5 s → freia
   (`expireDrive`); intenção andando sem notícia por 2,5 s → para.
3. Ao voltar: o veículo previsto assume o estado da sala (com velocidade) e abre
   época nova. As linhas do tempo dos outros (`remote-walker.ts`,
   `remote-vehicle.ts`) recomeçam depois de 0,6 s sem estado, sem "percorrer" o
   intervalo vazio.

## Eu a pé: reconciliação pelo passado (`walk-sync.ts`)

A posição da sala chega atrasada (meia latência + patch + passo). Nunca comparar
com a posição de AGORA (era o "puxado para trás correndo pelo centro"): cada
posição nova da sala é comparada com o ponto do nosso passado (2 s) mais
parecido; só a diferença real é corrigida, a no máximo 2 m/s; acima de 6 m
assume a sala. A sala ainda aplica a intenção quando ela chega (sem passo
marcado), então num pico de rede a curva diverge de verdade e é corrigida
deslizando. Teste: `meuMundoWalkSync.test.js`.

## Jogadores remotos

Desenhados no passado, entre dois estados da sala, sem extrapolar além do
último (parado, a sala não manda estado novo). Teleporte (> 8 m a pé, > 12 m de
veículo) não interpola. A pé (`remote-walker.ts`) e veículo (`remote-vehicle.ts`,
2026-11-29): cada estado ganha o horário em que SAIU da sala (ritmo de 100 ms,
não a chegada — rajada não comprime o trajeto) e a folga se adapta à fila da
rede (150–600 ms); faltando ponto, o relógio espera no último e alcança a
≤ 15 % (veículo segue pela velocidade até 0,25 s antes de esperar). Testes:
`meuMundoRemoteWalker.test.js`, `meuMundoRemoteVehicle.test.js`.

## Jetpack: pose pelo estado, não por evento

Eventos da re-simulação são descartados (sem som/efeito repetido). Por isso a pose
(`idle` em pé, `fly` deitado, `impact` caindo) vem do estado do jogador a cada
quadro (`syncClip` em `party.ts`); evento serve só para efeito.

## Quem sou eu na sala

O Colyseus manda o estado completo ANTES de qualquer mensagem do `onJoin`
(`welcome`). Identificar o próprio jogador sempre pelo `sessionId` (chave do
mapa do estado), nunca por um dado que só chega depois — no jetpack isso criava
um boneco de "outro" na própria vaga (dois de si em cada tela, mm3d-27b).

## Ao sair de uma cena

Cada cena (`game.ts`, `house-game.ts`, `hospital-game.ts`, `jetpack/game.ts`) tem
`dispose()` que solta a sala, o laço de render, os listeners de documento
(`visibilitychange`), os remotos e os observers. Listener novo em `document`/`window`
entra no `dispose()` no mesmo commit.

## Testes que guardam isto (backend `test/unit/`)

`meuMundoDriveSync.test.js` (volante, época, aba escondida, pessoa remota) e
`meuMundoJetpackClient.test.js` (predição, fantasma sem salto, release).
