// 128px WebP: shown at 32–64px, so this covers 2× screens (the 1024px PNG weighed 1.8 MB).
const logoMark = "/brand/scammy-mark-128.webp";
import logoText from "@/assets/scammy-logo-text.png";

export function LogoMark({
  className = "h-10 w-10",
  glow = true,
}: {
  className?: string;
  glow?: boolean;
}) {
  return (
    <div className={`relative ${className}`}>
      {glow && (
        <div className="absolute inset-0 rounded-full blur-xl bg-[oklch(0.58_0.24_25/0.45)]" />
      )}
      <img
        src={logoMark}
        alt="Scammy Collectors"
        className="relative h-full w-full object-contain"
      />
    </div>
  );
}

export function LogoText({ className = "h-10" }: { className?: string }) {
  return <img src={logoText} alt="Scammy Collectors" className={`${className} w-auto`} />;
}
