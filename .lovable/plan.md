# Auditoria /vault — resultados e correções propostas

Auditoria feita em leitura pura no commit 51d6252 (sem edições, sem commits, sem escritas na base de dados).

## Factos observados

Ambiente: preview local, Chromium headless (WebGL por software). Viewports: 1440x900 e 390x844.

1. Texturas locais do Prestianni — OK
   - `/cards/prestianni-front.jpg` 200 (188 424 B) e `/cards/prestianni-back.jpg` 200 (163 666 B). Sem 404.
   - Só existe 1 peça com `in_vault = true` na base de dados, com o `vinted_url` exato do Prestianni, logo usa as digitalizações locais.

2. Frente e verso — OK (1440x900 e 390x844)
   - Frente: vertical, centrada, sem moldura branca, aresta escura discreta no contorno.
   - Verso (após arrastar, desktop): vertical, alinhado, cartão branco original com aresta escura fina; sem moldura adicionada.

3. Emblemas
   - `/brand/benfica.png` 200 e carregado no DOM (`naturalWidth > 0`), visível em marca de água atrás da peça (opacity 0.12) em ambos os viewports.
   - `/brand/scammy-mark.png` 200 no servidor, mas não é usado nesta página (é apenas fallback; a peça resolve para Benfica). Não foi possível observá-lo em cena.

4. Peça única — OK
   - Canvas com `aria-label` "Vitrine 3D interativa de The Vault com 1 peça colecionáveis." Sem fan inicial e sem setas de navegação em nenhum dos viewports.
   - Nota textual: o aria-label diz "1 peça colecionáveis" (concordância errada no singular).

5. Clique e rotação — OK
   - Desktop 1440x900: clique na peça abre a ficha (COLEÇÃO, PARALELO, MARCA, EQUIPA, NUMERAÇÃO 02/10, CONDIÇÃO Mint, PREÇO €150, Buy on Vinted). Arrastar com a ficha aberta roda a peça e mostra o verso, de forma coerente.
   - Mobile 390x844: clique abre a ficha. O arrasto no centro do ecrã cai sobre o painel da ficha (que ocupa o centro), pelo que selecionou texto do painel em vez de rodar a peça; a peça só é arrastável na faixa visível acima do painel.

6. Identidade visual vermelho/preto/branco — mantida em ambos os viewports (navbar, marca de água do nome, painel da ficha, CTA vermelho).

## Divergências concretas encontradas

- Bloqueio de entrada: `GET /vault.mp4` devolve 404. O overlay de intro (`fixed inset-0 z-[60]`) fica em fase "blocked" — ecrã totalmente preto, contador "0%" — e clicar nele não o fecha (o handler chama `video.play()`, que rejeita). Só o temporizador de segurança de 16 s liberta a página. Afeta ambos os viewports; elemento: `VaultIntro`.
- `GET /brand/scammy-text.png` 404 — o logótipo dentro do overlay de intro aparece como texto alternativo partido "Scammy Collectors". Elemento: `VaultIntro`.
- Concordância no `aria-label` do canvas com 1 peça.
- Mobile: painel da ficha tapa o centro do canvas, reduzindo a zona arrastável e permitindo seleção de texto durante o arrasto.

## Correções propostas (a executar só se aprovares)

1. `VaultIntro`: tratar erro/ausência do vídeo — se `error`/`stalled` ou 404, fechar de imediato em vez de esperar 16 s; e no clique em fase "blocked", fechar quando o `play()` rejeitar.
2. Repor ou substituir os ficheiros em falta: `public/vault.mp4` e `public/brand/scammy-text.png` (ou apontar o logótipo do intro para o asset existente).
3. Corrigir o texto do `aria-label` para "1 peça colecionável".
4. Mobile: `user-select: none` na área do canvas e/ou deslocar/encolher o painel para libertar uma faixa de arrasto.

Nenhuma alteração de design, geometria three.js, curadoria ou base de dados está incluída.
