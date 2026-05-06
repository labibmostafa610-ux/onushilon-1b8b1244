import { useRef } from "react";
import Lottie from "lottie-react";
import bannerBg from "@/assets/dashboard-banner.png";

// Inline Lottie animation data: floating educational icons (book, atom, lightbulb)
const floatingIconsAnimation = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 180,
  w: 600,
  h: 200,
  layers: [
    // Book icon - floating up and down
    {
      ty: 4,
      nm: "Book",
      sr: 1,
      ks: {
        o: { a: 0, k: 70 },
        r: { a: 1, k: [{ t: 0, s: [-5], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 90, s: [5], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 180, s: [-5] }] },
        p: { a: 1, k: [{ t: 0, s: [100, 120, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 90, s: [100, 80, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 180, s: [100, 120, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", d: 1, s: { a: 0, k: [30, 24] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 3 }, nm: "BookBody" },
        { ty: "fl", c: { a: 0, k: [0.2, 0.5, 0.85, 1] }, o: { a: 0, k: 100 } },
        { ty: "rc", d: 1, s: { a: 0, k: [2, 24] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 0 }, nm: "Spine" },
        { ty: "fl", c: { a: 0, k: [0.15, 0.35, 0.7, 1] }, o: { a: 0, k: 100 } },
      ],
      ip: 0, op: 180, st: 0,
    },
    // Atom icon - spinning and floating
    {
      ty: 4,
      nm: "Atom",
      sr: 1,
      ks: {
        o: { a: 0, k: 65 },
        r: { a: 1, k: [{ t: 0, s: [0] }, { t: 180, s: [360] }] },
        p: { a: 1, k: [{ t: 0, s: [300, 90, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 90, s: [300, 130, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 180, s: [300, 90, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "el", d: 1, s: { a: 0, k: [8, 8] }, p: { a: 0, k: [0, 0] }, nm: "Nucleus" },
        { ty: "fl", c: { a: 0, k: [0.9, 0.3, 0.3, 1] }, o: { a: 0, k: 100 } },
        { ty: "el", d: 1, s: { a: 0, k: [40, 16] }, p: { a: 0, k: [0, 0] }, nm: "Orbit1" },
        { ty: "st", c: { a: 0, k: [0.5, 0.3, 0.8, 1] }, o: { a: 0, k: 80 }, w: { a: 0, k: 1.5 } },
        { ty: "el", d: 1, s: { a: 0, k: [16, 40] }, p: { a: 0, k: [0, 0] }, nm: "Orbit2" },
        { ty: "st", c: { a: 0, k: [0.3, 0.7, 0.5, 1] }, o: { a: 0, k: 80 }, w: { a: 0, k: 1.5 } },
      ],
      ip: 0, op: 180, st: 0,
    },
    // Lightbulb - pulsing glow
    {
      ty: 4,
      nm: "Lightbulb",
      sr: 1,
      ks: {
        o: { a: 1, k: [{ t: 0, s: [50], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 45, s: [80], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 90, s: [50], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 135, s: [80], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 180, s: [50] }] },
        r: { a: 0, k: 0 },
        p: { a: 1, k: [{ t: 0, s: [500, 100, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 90, s: [500, 70, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 180, s: [500, 100, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [90, 90, 100], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 45, s: [110, 110, 100], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 90, s: [90, 90, 100], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 135, s: [110, 110, 100], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 180, s: [90, 90, 100] }] },
      },
      shapes: [
        // Bulb
        { ty: "el", d: 1, s: { a: 0, k: [22, 22] }, p: { a: 0, k: [0, -6] }, nm: "Bulb" },
        { ty: "fl", c: { a: 0, k: [1, 0.85, 0.2, 1] }, o: { a: 0, k: 100 } },
        // Base
        { ty: "rc", d: 1, s: { a: 0, k: [10, 8] }, p: { a: 0, k: [0, 9] }, r: { a: 0, k: 2 }, nm: "Base" },
        { ty: "fl", c: { a: 0, k: [0.6, 0.6, 0.6, 1] }, o: { a: 0, k: 100 } },
      ],
      ip: 0, op: 180, st: 0,
    },
    // Pencil icon floating
    {
      ty: 4,
      nm: "Pencil",
      sr: 1,
      ks: {
        o: { a: 0, k: 60 },
        r: { a: 1, k: [{ t: 0, s: [15], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 90, s: [-15], i: { x: [0.5], y: [1] }, o: { x: [0.5], y: [0] } }, { t: 180, s: [15] }] },
        p: { a: 1, k: [{ t: 0, s: [200, 70, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 90, s: [200, 130, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 180, s: [200, 70, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", d: 1, s: { a: 0, k: [6, 30] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 1 }, nm: "Body" },
        { ty: "fl", c: { a: 0, k: [0.95, 0.75, 0.2, 1] }, o: { a: 0, k: 100 } },
      ],
      ip: 0, op: 180, st: 0,
    },
    // Star icon
    {
      ty: 4,
      nm: "Star",
      sr: 1,
      ks: {
        o: { a: 1, k: [{ t: 0, s: [40] }, { t: 60, s: [75] }, { t: 120, s: [40] }, { t: 180, s: [40] }] },
        r: { a: 1, k: [{ t: 0, s: [0] }, { t: 180, s: [180] }] },
        p: { a: 1, k: [{ t: 0, s: [420, 130, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 90, s: [420, 80, 0], i: { x: 0.5, y: 1 }, o: { x: 0.5, y: 0 } }, { t: 180, s: [420, 130, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "sr", sy: 1, d: 1, pt: { a: 0, k: 5 }, p: { a: 0, k: [0, 0] }, or: { a: 0, k: 12 }, ir: { a: 0, k: 5 }, r: { a: 0, k: 0 }, nm: "Star" },
        { ty: "fl", c: { a: 0, k: [1, 0.6, 0.1, 1] }, o: { a: 0, k: 100 } },
      ],
      ip: 0, op: 180, st: 0,
    },
  ],
};

export function DashboardBanner() {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl mb-5" style={{ minHeight: 160 }}>
      {/* Background image */}
      <img
        src={bannerBg}
        alt="অনুশীলন ব্যানার"
        className="w-full h-auto object-cover rounded-2xl"
        loading="eager"
      />
      {/* Lottie overlay in the center/empty area */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <Lottie
          animationData={floatingIconsAnimation}
          loop
          autoplay
          style={{ width: "70%", height: "60%", opacity: 0.7 }}
        />
      </div>
    </div>
  );
}
