import benfica1 from "@/assets/card-benfica-1.jpg";
import benfica2 from "@/assets/card-benfica-2.jpg";
import benfica3 from "@/assets/card-benfica-3.jpg";
import football1 from "@/assets/card-football-1.jpg";
import football2 from "@/assets/card-football-2.jpg";
import tcg1 from "@/assets/card-tcg-1.jpg";
import tcg2 from "@/assets/card-tcg-2.jpg";
import tcgLorcana from "@/assets/card-tcg-lorcana.jpg";

export const VINTED_URL = "https://www.vinted.pt/member/scammycollectors";

export type Card = {
  id: string;
  slug: string;
  title: string;
  player: string;
  team: string;
  category: "benfica" | "football" | "tcg";
  subcategory: string;
  rarity: "Common" | "Rare" | "Numbered" | "Auto" | "Holo";
  condition: "Mint" | "Near Mint" | "Excellent";
  price: number;
  image: string;
  description: string;
  featured?: boolean;
  isNew?: boolean;
};

export const cards: Card[] = [
  {
    id: "1",
    slug: "benfica-legend-refractor",
    title: "Benfica Legend — Gold Refractor",
    player: "Eusébio Tribute",
    team: "SL Benfica",
    category: "benfica",
    subcategory: "Legends",
    rarity: "Numbered",
    condition: "Mint",
    price: 249,
    image: benfica2,
    description:
      "A tribute to the king of the Estádio da Luz. Gold prizm refractor with chrome border. Numbered 12/25.",
    featured: true,
  },
  {
    id: "2",
    slug: "benfica-current-squad-prizm",
    title: "Benfica First Team — Prizm Holo",
    player: "Current Squad",
    team: "SL Benfica",
    category: "benfica",
    subcategory: "Current Squad",
    rarity: "Holo",
    condition: "Mint",
    price: 89,
    image: benfica1,
    description: "Holographic refractor of the current Benfica first team. Pulled fresh from the box.",
    featured: true,
    isNew: true,
  },
  {
    id: "3",
    slug: "benfica-rookie-auto",
    title: "Benfica Academy Rookie — Auto",
    player: "Rookie Auto",
    team: "SL Benfica",
    category: "benfica",
    subcategory: "Rookies",
    rarity: "Auto",
    condition: "Mint",
    price: 179,
    image: benfica3,
    description: "On-card autograph from a rising Seixal academy talent. Numbered #31.",
    featured: true,
  },
  {
    id: "4",
    slug: "world-football-superstar-prizm",
    title: "World Football Superstar — Prizm",
    player: "International Star",
    team: "Champions League",
    category: "football",
    subcategory: "International",
    rarity: "Holo",
    condition: "Near Mint",
    price: 129,
    image: football1,
    description: "Holographic prizm card of a global superstar. Perfect centering and corners.",
    isNew: true,
  },
  {
    id: "5",
    slug: "premier-league-gold",
    title: "Premier League Icon — Gold",
    player: "PL Icon",
    team: "Premier League",
    category: "football",
    subcategory: "Premier League",
    rarity: "Numbered",
    condition: "Mint",
    price: 199,
    image: football2,
    description: "Gold parallel of a Premier League icon. Limited print run.",
  },
  {
    id: "6",
    slug: "pokemon-rainbow-dragon",
    title: "Rainbow Charizard — Hyper Rare",
    player: "Pokémon TCG",
    team: "Pokémon",
    category: "tcg",
    subcategory: "Pokémon",
    rarity: "Holo",
    condition: "Mint",
    price: 349,
    image: tcg1,
    description: "Hyper rare rainbow holographic Charizard. Sealed pack pull, perfect centering.",
    featured: true,
  },
  {
    id: "7",
    slug: "lorcana-enchanted-sorceress",
    title: "Enchanted Sorceress — Lorcana",
    player: "Disney Lorcana",
    team: "Lorcana",
    category: "tcg",
    subcategory: "Lorcana",
    rarity: "Holo",
    condition: "Mint",
    price: 189,
    image: tcgLorcana,
    description: "Enchanted-rarity Lorcana card with shimmering foil and ornate border. Pack-fresh.",
    isNew: true,
  },
  {
    id: "8",
    slug: "pokemon-gold-secret",
    title: "Gold Secret Rare — Pokémon",
    player: "Pokémon TCG",
    team: "Pokémon",
    category: "tcg",
    subcategory: "Pokémon",
    rarity: "Numbered",
    condition: "Mint",
    price: 219,
    image: tcg2,
    description: "Gold etched secret rare from a modern Pokémon set. Limited print run.",
  },
];

export const getCard = (slug: string) => cards.find((c) => c.slug === slug);
export const getCardsByCategory = (category: Card["category"]) =>
  cards.filter((c) => c.category === category);
export const getFeatured = () => cards.filter((c) => c.featured);
export const getLatest = () => cards.filter((c) => c.isNew);
export const getRelated = (card: Card, limit = 3) =>
  cards.filter((c) => c.id !== card.id && c.category === card.category).slice(0, limit);
