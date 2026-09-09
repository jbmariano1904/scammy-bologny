# Scammy Collectors — Design System

Guia de referência do estilo visual do projeto. Qualquer componente, página ou secção nova deve seguir estas regras para manter a coerência com o resto do site.

## A vibe

Luxo sombrio com energia de colecionador. Fundo quase preto, superfícies de vidro escuro, detalhes em crómio metálico e néon vermelho a brilhar por cima. A referência mental é StockX cruzado com streetwear de gama alta e cultura de futebol. Tudo deve parecer caro, fiável e viciante de navegar. Nunca usar cinzentos lavados, cores pastel, nem o visual genérico de dashboard.

## Stack

TanStack Start com router baseado em ficheiros (`src/routes/`), React, TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query para dados, Supabase no backend. Ícones são de `lucide-react`. As classes utilitárias personalizadas vivem em `src/styles.css` dentro de `@layer components`.

## Tokens de cor

Todas as cores estão em oklch e definidas como variáveis CSS em `:root`. Usar sempre as variáveis, nunca valores hexadecimais soltos.

| Token | Valor | Uso |
|---|---|---|
| `--background` | `oklch(0.08 0.005 20)` | Fundo global, quase preto com toque quente |
| `--foreground` | `oklch(0.97 0.005 20)` | Texto principal |
| `--card` | `oklch(0.12 0.008 20)` | Superfícies elevadas |
| `--neon` | `oklch(0.58 0.24 25)` | Vermelho néon, cor primária da marca |
| `--neon-bright` | `oklch(0.68 0.27 25)` | Vermelho néon mais claro, para texto e estados hover |
| `--chrome` | `oklch(0.78 0.005 240)` | Crómio metálico |
| `--chrome-bright` | `oklch(0.92 0.003 240)` | Crómio claro, para títulos |
| `--muted-foreground` | `oklch(0.62 0.01 20)` | Texto secundário |
| `--border` | `oklch(0.22 0.01 20)` | Contornos |

Para transparências em Tailwind usar a sintaxe arbitrária: `bg-[oklch(0.58_0.24_25/0.15)]`.

## Gradientes e brilhos

`--gradient-neon` faz o vermelho escurecer na diagonal e serve de fundo aos botões primários. `--gradient-chrome` alterna claro, escuro e claro para simular reflexo metálico. `--gradient-card` escurece de cima para baixo nas superfícies. Os brilhos `--glow-neon` e `--glow-neon-strong` são sombras duplas de raio largo, o segundo reservado para estados hover.

## Tipografia

Três tipos de letra, nenhum outro. **Inter, Roboto, Helvetica e Orbitron ficam proibidos** — não voltar a introduzi-los, nem em CSS, nem em componentes, nem em `head()` de rotas.

**Archivo** — títulos, display, botões, etiquetas e qualquer texto em maiúsculas, sempre através da classe `.display-font`. Substitui o antigo Orbitron em todos os usos.

**Space Grotesk** — texto corrido, parágrafos, interface e navegação. É o `--font-sans` global, aplicado ao `body`; não precisa de classe própria a não ser que se esteja a repor o corpo depois de outra fonte. Substitui o antigo Inter.

**JetBrains Mono** — números e dados técnicos: preços, numerações de cartas (`02/10`), gradings, estatísticas, referências e micro-etiquetas técnicas. Usar a utilitária `font-mono`, que já aplica `font-variant-numeric: tabular-nums` globalmente (definido em `styles.css`) para os algarismos alinharem na vertical em listas, grelhas e tabelas — nunca é preciso repetir essa regra à mão.

Os títulos grandes usam peso 800, `line-height` entre 0.9 e 1.05 conforme o tamanho, e tracking ligeiramente negativo (`tracking-[-0.03em]`) — o Archivo é mais largo que o Orbitron e fica melhor apertado nos títulos grandes. As etiquetas acima dos títulos (eyebrows) são pequenas, maiúsculas e espaçadas a cerca de `tracking-[0.4em]`: `display-font text-xs uppercase tracking-[0.4em] text-neon`. Micro-etiquetas descem a `text-[10px]` com o mesmo espaçamento em vez do antigo `tracking-widest`, que no Archivo fica curto demais.

## Classes utilitárias do projeto

**Texto.** Títulos de secção e de página são brancos puros (`text-foreground`), peso 800 — não `.text-chrome`. O gradiente metálico de `.text-chrome` só lê bem quando há luz por trás a justificá-lo (o hero 3D da `/landing`, o ecrã do `/vault`); sobre fundo liso fica cinzento apagado e ilegível. `.text-neon` dá cor néon com halo de texto, para palavras em destaque dentro de um título ou para ligações.

**Superfícies.** `.surface-glass` é vidro fosco com blur de 20px e contorno subtil, usado na navbar, em painéis e caixas de informação. `.surface-card` é o cartão sólido com sombra profunda que ao hover ganha contorno néon e sobe quatro pixéis.

**Botões.** `.btn-neon` é o primário, com gradiente vermelho, brilho e um reflexo que atravessa o botão da esquerda para a direita ao passar o rato. `.btn-chrome` é o secundário metálico com texto preto. `.btn-outline-neon` é o terciário, transparente com contorno vermelho. Todos levam `px-6 py-3.5 rounded-md font-semibold` e quase sempre um ícone à direita.

**Efeitos.** `.scan-line` faz passar um reflexo diagonal lento por cima de imagens e cartões. `.float-slow` cria flutuação vertical de seis segundos. `.pulse-neon` pulsa o brilho em pontos indicadores. `.grid-bg` desenha uma grelha vermelha ténue de 60px, normalmente com `opacity-30` ou `opacity-40`. `.badge-neon` é a etiqueta vermelha translúcida. `.divider-neon` é uma linha que desvanece nas pontas. `.particle` são as partículas que sobem no ecrã, geradas pelo componente `Particles`.

## Padrões de composição

**Secções.** `relative py-24 px-4 md:px-6` com um `mx-auto max-w-7xl` por dentro. Secções de destaque acrescentam um gradiente absoluto em `oklch(0.15 0.1 25/0.15)` mais `grid-bg` por cima.

**Cabeçalhos de secção.** Usar o componente `SectionHeader` com `eyebrow`, `title` e `description`. Quando a secção tem uma página própria, colocar à direita uma ligação "View all" com seta que desliza no hover.

**Grelhas de produto.** `grid gap-6 sm:grid-cols-2 lg:grid-cols-4` na homepage, `lg:grid-cols-3` nas páginas de categoria.

**Cartões de produto.** Imagem em `aspect-[3/4]` que faz zoom a 110% em 700ms no hover, gradiente escuro por cima vindo de baixo, até 3 etiquetas no canto superior esquerdo (por ordem de importância — `cardBadges()` em `lib/cards.ts`; o resto só aparece na página de detalhe), preço em branco sobre vidro escuro no canto inferior direito, e o título muda para néon quando o cartão está em hover.

**Etiquetas / badges.** Uma única cor de destaque — vermelho — em três intensidades, nunca por categoria: `solid` (fundo vermelho sólido, só para "Featured"), `hit` (vidro escuro, borda vermelha viva, glow subtil — para achados genuínos: case hit, numerado, graded, autógrafo), `common` (vidro escuro, borda vermelha ténue, sem glow — para o resto). A distinção entre tipos de etiqueta faz-se pelo texto, nunca pela cor. Definido em `badgeToneClasses`/`cardBadges` (`lib/cards.ts`), partilhado pela grelha (`CardItem`) e pela página de carta.

**Hero.** Altura de ecrã inteiro com imagem de fundo a 50% de opacidade, gradiente triplo por cima, grelha, partículas, e depois o título com uma palavra em `text-neon italic` — o resto do título é branco (`text-foreground`); a homepage é a única excepção que ainda usa `text-chrome` num título grande, porque assenta sobre a imagem de fundo iluminada.

**Filtros.** Pílulas `rounded-full` que trocam para `badge-neon` quando ativas, com o estado guardado nos parâmetros de pesquisa do URL através de `zodValidator`.

## Tom da escrita

Confiante, direto e com humor de colecionador. O slogan da casa é "Where the only thing we're ripping off is card packs." Frases curtas, ritmo cortado, referências à cultura de cartas (the chase, grails, rips, hits). Nunca corporativo nem excessivamente formal. O conteúdo do site está em inglês.

## Regras a não quebrar

Nunca usar fundos claros nem inverter o esquema para modo claro, porque o site é permanentemente escuro. Nunca introduzir uma cor de destaque que não seja o vermelho néon — sem excepção; as etiquetas de raridade já não têm paleta própria, usam as três intensidades de vermelho descritas acima. Nunca usar sombras neutras onde deve haver brilho néon. O crómio fica reservado a contextos com luz por trás a justificá-lo, nunca como cor por defeito de título; o néon é para ação e para o texto que precisa de se destacar. Todas as animações usam `cubic-bezier(0.4, 0, 0.2, 1)` e duram entre 300 e 700ms.
