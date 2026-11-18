import { useMemo } from "react";
import qrcode from "qrcode-generator";

/**
 * A QR code drawn as one SVG path, generated in the browser (qrcode-generator, MIT). Dark
 * modules on a light tile, so phone cameras read it.
 */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, d } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let path = "";
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
    return { size: n, d: path };
  }, [value]);

  return (
    <svg
      className="qr"
      viewBox={`-2 -2 ${size + 4} ${size + 4}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <rect x={-2} y={-2} width={size + 4} height={size + 4} fill="#f6f1f1" />
      <path d={d} fill="#050304" />
    </svg>
  );
}
