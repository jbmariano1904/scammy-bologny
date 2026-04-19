export function Particles({ count = 20 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className="particle"
          style={{
            left: `${(i * 53) % 100}%`,
            animationDelay: `${(i * 0.7) % 8}s`,
            animationDuration: `${6 + ((i * 1.3) % 6)}s`,
          }}
        />
      ))}
    </div>
  );
}
