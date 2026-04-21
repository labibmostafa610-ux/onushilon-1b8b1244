import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

const sizes: Record<NonNullable<LogoProps["size"]>, string> = {
  sm: "text-2xl",
  md: "text-4xl",
  lg: "text-6xl",
  xl: "text-7xl md:text-8xl",
};

// Pencil dimensions per logo size. `gap` is the horizontal space reserved between
// "অনু" and "শীলন". Pencil is rotated near-vertical and sized so its rotated bounding
// box stays inside the gap — no overlay onto the text.
const pencilSizes: Record<
  NonNullable<LogoProps["size"]>,
  { w: number; h: number; gap: number }
> = {
  sm: { w: 44, h: 12, gap: 14 },
  md: { w: 70, h: 18, gap: 22 },
  lg: { w: 104, h: 26, gap: 32 },
  xl: { w: 134, h: 34, gap: 42 },
};

/**
 * Wooden 3D pencil SVG — sits at an angle inside the gap between "অনু" and "শীলন".
 * Body is wood-colored, with a metal ferrule, pink eraser, and a sharpened graphite tip.
 */
function PencilSVG({ width, height, className }: { width: number; height: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 200 60"
      width={width}
      height={height}
      className={className}
      aria-hidden
    >
      <defs>
        {/* Wood barrel shading */}
        <linearGradient id="pencil-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f4c47a" />
          <stop offset="45%" stopColor="#e0a050" />
          <stop offset="100%" stopColor="#9a5a1f" />
        </linearGradient>
        {/* Wood stripe highlight */}
        <linearGradient id="pencil-wood-highlight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff1cf" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fff1cf" stopOpacity="0" />
        </linearGradient>
        {/* Metal ferrule */}
        <linearGradient id="pencil-ferrule" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dcdcdc" />
          <stop offset="50%" stopColor="#7a7a7a" />
          <stop offset="100%" stopColor="#3a3a3a" />
        </linearGradient>
        {/* Eraser */}
        <linearGradient id="pencil-eraser" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff9aa8" />
          <stop offset="100%" stopColor="#d04a5e" />
        </linearGradient>
        {/* Sharpened wood cone */}
        <linearGradient id="pencil-cone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbe2b3" />
          <stop offset="100%" stopColor="#b97a35" />
        </linearGradient>
      </defs>

      {/* Eraser (right end) */}
      <path
        d="M170,8 H186 a8,8 0 0 1 8,8 v28 a8,8 0 0 1 -8,8 H170 Z"
        fill="url(#pencil-eraser)"
      />
      {/* Ferrule (metal band) */}
      <rect x="150" y="8" width="22" height="44" fill="url(#pencil-ferrule)" />
      <rect x="153" y="8" width="1.5" height="44" fill="#000" opacity="0.25" />
      <rect x="167" y="8" width="1.5" height="44" fill="#000" opacity="0.25" />

      {/* Wooden barrel */}
      <rect x="40" y="8" width="112" height="44" fill="url(#pencil-wood)" />
      {/* Wood top highlight stripe */}
      <rect x="40" y="10" width="112" height="10" fill="url(#pencil-wood-highlight)" />
      {/* Wood bottom shadow stripe */}
      <rect x="40" y="44" width="112" height="8" fill="#000" opacity="0.18" />

      {/* Sharpened wood cone */}
      <polygon points="40,8 40,52 14,30" fill="url(#pencil-cone)" />
      <polygon points="40,8 40,52 14,30" fill="#000" opacity="0.08" />

      {/* Graphite tip */}
      <polygon points="14,30 22,24 22,36" fill="#2a2a2a" />
      <polygon points="14,30 18,28 18,32" fill="#000" />
    </svg>
  );
}

export function Logo({ className, size = "md" }: LogoProps) {
  const p = pencilSizes[size];
  return (
    <span
      className={cn(
        "inline-flex items-center font-display text-foreground select-none leading-none tracking-tight",
        sizes[size],
        className,
      )}
    >
      <span>অনু</span>
      {/* Small gap holds the angled pencil; pencil width matches gap so it touches both texts */}
      <span
        className="relative inline-block align-middle"
        style={{ width: p.gap, height: 0 }}
        aria-hidden
      >
        <span
          className="absolute inline-flex items-center justify-center"
          style={{
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%) rotate(-75deg)",
          }}
        >
          <PencilSVG width={p.w} height={p.h} />
        </span>
      </span>
      <span>শীলন</span>
    </span>
  );
}
