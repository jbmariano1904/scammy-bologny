export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "left",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={`mb-10 ${align === "center" ? "text-center mx-auto max-w-2xl" : ""}`}>
      {eyebrow && (
        <p className="display-font text-xs uppercase tracking-[0.3em] text-neon mb-3">
          {eyebrow}
        </p>
      )}
      <h2 className="display-font text-3xl md:text-4xl lg:text-5xl font-bold text-chrome">
        {title}
      </h2>
      {description && (
        <p className="mt-4 text-muted-foreground text-base md:text-lg max-w-xl leading-relaxed">
          {description}
        </p>
      )}
    </div>
  );
}
