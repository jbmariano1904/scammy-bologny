import logoMark from "@/assets/scammy-logo-mark.jpg";
import logoText from "@/assets/scammy-logo-text.png";

export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0 rounded-full blur-md bg-[oklch(0.58_0.24_25/0.5)]" />
      <img
        src={logoMark}
        alt="Scammy Collectors"
        className="relative h-full w-full rounded-full object-cover"
        style={{ mixBlendMode: "screen" }}
      />
    </div>
  );
}

export function LogoText({ className = "h-10" }: { className?: string }) {
  return <img src={logoText} alt="Scammy Collectors" className={`${className} w-auto`} />;
}
