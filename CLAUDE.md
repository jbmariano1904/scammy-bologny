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

Dois tipos de letra apenas. **Orbitron** para títulos, etiquetas e qualquer coisa em maiúsculas, sempre através da classe `.display-font`. **Inter** para texto corrido e interface.

Os títulos grandes usam pesos extremos e entrelinha apertada: `display-font text-5xl md:text-7xl font-black leading-tight`. As etiquetas acima dos títulos (eyebrows) são pequenas, maiúsculas e muito espaçadas: `display-font text-xs uppercase tracking-[0.3em] text-neon`. Micro-etiquetas descem a `text-[10px]` com `tracking-widest`.

## Classes utilitárias do projeto

**Texto.** `.text-chrome` aplica o gradiente metálico ao texto e é a escolha por defeito para títulos. `.text-neon` dá cor néon com halo de texto, para palavras em destaque dentro de um título ou para ligações.

**Superfícies.** `.surface-glass` é vidro fosco com blur de 20px e contorno subtil, usado na navbar, em painéis e caixas de informação. `.surface-card` é o cartão sólido com sombra profunda que ao hover ganha contorno néon e sobe quatro pixéis.

**Botões.** `.btn-neon` é o primário, com gradiente vermelho, brilho e um reflexo que atravessa o botão da esquerda para a direita ao passar o rato. `.btn-chrome` é o secundário metálico com texto preto. `.btn-outline-neon` é o terciário, transparente com contorno vermelho. Todos levam `px-6 py-3.5 rounded-md font-semibold` e quase sempre um ícone à direita.

**Efeitos.** `.scan-line` faz passar um reflexo diagonal lento por cima de imagens e cartões. `.float-slow` cria flutuação vertical de seis segundos. `.pulse-neon` pulsa o brilho em pontos indicadores. `.grid-bg` desenha uma grelha vermelha ténue de 60px, normalmente com `opacity-30` ou `opacity-40`. `.badge-neon` é a etiqueta vermelha translúcida. `.divider-neon` é uma linha que desvanece nas pontas. `.particle` são as partículas que sobem no ecrã, geradas pelo componente `Particles`.

## Padrões de composição

**Secções.** `relative py-24 px-4 md:px-6` com um `mx-auto max-w-7xl` por dentro. Secções de destaque acrescentam um gradiente absoluto em `oklch(0.15 0.1 25/0.15)` mais `grid-bg` por cima.

**Cabeçalhos de secção.** Usar o componente `SectionHeader` com `eyebrow`, `title` e `description`. Quando a secção tem uma página própria, colocar à direita uma ligação "View all" com seta que desliza no hover.

**Grelhas de produto.** `grid gap-6 sm:grid-cols-2 lg:grid-cols-4` na homepage, `lg:grid-cols-3` nas páginas de categoria.

**Cartões de produto.** Imagem em `aspect-[3/4]` que faz zoom a 110% em 700ms no hover, gradiente escuro por cima vindo de baixo, etiquetas no canto superior esquerdo, preço em vidro escuro no canto inferior direito, e o título muda para néon quando o cartão está em hover.

**Hero.** Altura de ecrã inteiro com imagem de fundo a 50% de opacidade, gradiente triplo por cima, grelha, partículas, e depois o título com partes em `text-chrome` alternadas com uma palavra em `text-neon italic`.

**Filtros.** Pílulas `rounded-full` que trocam para `badge-neon` quando ativas, com o estado guardado nos parâmetros de pesquisa do URL através de `zodValidator`.

## Tom da escrita

Confiante, direto e com humor de colecionador. O slogan da casa é "Where the only thing we're ripping off is card packs." Frases curtas, ritmo cortado, referências à cultura de cartas (the chase, grails, rips, hits). Nunca corporativo nem excessivamente formal. O conteúdo do site está em inglês.

## Regras a não quebrar

Nunca usar fundos claros nem inverter o esquema para modo claro, porque o site é permanentemente escuro. Nunca introduzir uma cor de destaque que não seja o vermelho néon, salvo nas etiquetas de raridade que já têm paleta própria definida em `markerToneClasses`. Nunca usar sombras neutras onde deve haver brilho néon. Manter o crómio para títulos e o néon para ação, sem os trocar. Todas as animações usam `cubic-bezier(0.4, 0, 0.2, 1)` e duram entre 300 e 700ms.
