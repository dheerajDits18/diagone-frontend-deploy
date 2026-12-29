"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * E-signature box with "Clear Signature", as in the design files. Draw with a
 * finger, stylus or mouse. A signature is always drawn by hand, never filled in for the signer (W8).
 * Emits a PNG data URL, or null after clearing.
 */
export function SignaturePad({
  label,
  signerName,
  value,
  onChange,
  className,
  disabled,
  invalid,
}: {
  label: string;
  signerName: string;
  value?: string | null;
  onChange: (dataUrl: string | null) => void;
  className?: string;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const drawing = React.useRef(false);
  const [hasInk, setHasInk] = React.useState(Boolean(value));

  React.useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ratio = window.devicePixelRatio || 1;
    const rect = c.getBoundingClientRect();
    c.width = rect.width * ratio;
    c.height = rect.height * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#101828";
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
      img.src = value;
    }
    // Only paint the stored value on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = e.currentTarget.getContext("2d")!;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!hasInk) setHasInk(true);
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (canvasRef.current && hasInk) onChange(canvasRef.current.toDataURL("image/png"));
  };
  const clear = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setHasInk(false);
    onChange(null);
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-ink">{label}</p>
        <div className="flex items-center gap-3 text-[11.5px]">
          {!disabled && (
            <button type="button" onClick={clear} disabled={!hasInk} className="text-primary hover:underline disabled:opacity-40">
              Clear Signature
            </button>
          )}
        </div>
      </div>
      {/* Paper-white in both light and dark mode: the ink is dark, and the saved image goes on the report. */}
      <div className={cn("relative rounded-ctl border bg-white", invalid ? "border-danger" : "border-field")}>
        <canvas
          ref={canvasRef}
          className={cn("h-24 w-full touch-none", disabled ? "cursor-default" : "cursor-crosshair")}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          aria-label={`${label} pad for ${signerName}`}
        />
        {!hasInk && <span className="pointer-events-none absolute inset-0 grid place-items-center text-[12px] text-[#5b5f77]">Sign here</span>}
      </div>
    </div>
  );
}

/** Stored signature, drawn image or script fallback. */
export function SignatureView({ name, image, caption }: { name: string; image: string | null; caption?: string }) {
  return (
    <div className="text-center">
      {caption && <p className="mb-1 text-[12px] font-medium text-ink">{caption}</p>}
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={`Signature of ${name}`} className="mx-auto h-12 rounded-md bg-white object-contain" />
      ) : (
        <p className="h-12 pt-2 text-2xl italic text-ink" style={{ fontFamily: '"Segoe Script","Brush Script MT","Snell Roundhand",cursive' }}>
          {name}
        </p>
      )}
    </div>
  );
}
