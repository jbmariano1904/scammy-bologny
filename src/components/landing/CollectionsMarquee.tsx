const COLLECTIONS = [
  "Topps Chrome",
  "Panini Obsidian",
  "Select FIFA",
  "Prizm",
  "Immaculate",
  "Flawless",
  "Panini Mosaic",
  "Bowman Chrome",
  "Topps Finest",
  "National Treasures",
  "Donruss Optic",
  "Museum Collection",
  "Panini Select",
  "Topps Update",
  "Match Attax",
  "Panini Revolution",
];

export function CollectionsMarquee() {
  const items = [...COLLECTIONS, ...COLLECTIONS];

  return (
    <div className="relative z-[16] overflow-hidden border-b border-white/[0.12] bg-[#040304] py-[15px]">
      <div className="landing-marquee-track flex w-max items-center">
        {items.map((name, i) => (
          <span
            key={`${name}-${i}`}
            className={`font-landing-body mr-11 flex items-center whitespace-nowrap text-[12.5px] uppercase tracking-[0.3em] ${
              i % 3 === 1 ? "text-foreground" : "text-[#6d6465]"
            }`}
          >
            <i className="mr-3 not-italic text-[#ff2d1a]">●</i>
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
