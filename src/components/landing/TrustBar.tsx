import { CheckCircle2, Camera, Truck, ShieldCheck } from "lucide-react";
import { Reveal } from "./Reveal";

const points = [
  { icon: CheckCircle2, label: "Verified by hand" },
  { icon: Camera, label: "Front & back photographed" },
  { icon: Truck, label: "Shipped in 24h, tracked" },
  { icon: ShieldCheck, label: "Buyer protection" },
];

export function TrustBar() {
  return (
    <div className="border-b border-border/60 py-10">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 md:grid-cols-4 md:px-6">
        {points.map((point, i) => (
          <Reveal key={point.label} index={i}>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[oklch(0.58_0.24_25/0.3)] bg-[oklch(0.58_0.24_25/0.1)]">
                <point.icon className="h-4 w-4 text-neon" />
              </div>
              <span className="font-landing-mono text-xs uppercase tracking-wide text-muted-foreground">
                {point.label}
              </span>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
