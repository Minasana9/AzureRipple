import { useEffect, useRef } from "react";

const TWICE_MEMBER_COLORS = [
  "#68C2E8", // Nayeon - Sky Blue
  "#9BCB3C", // Jeongyeon - Yellow-Green
  "#F89CB8", // Momo - Pink
  "#9B72CF", // Sana - Purple
  "#F7B267", // Jihyo - Apricot
  "#67C3BA", // Mina - Mint
  "#FFF5E4", // Dahyun - Cream White
  "#F15A59", // Chaeyoung - Red
  "#3B6EB5", // Tzuyu - Deep Blue
] as const;

const SPARKLE_COLORS = [
  "#FFF6E5",
  "#FCC89B",
  "#FF85B8",
  "#FFE3A3",
  "#B5E8FF",
  "#E3C7FF",
] as const;

type HeroShape =
  | "note-single"
  | "note-double"
  | "heart"
  | "star"
  | "ribbon"
  | "confetti";

interface HeroParticle {
  shape: HeroShape;
  color: string;
  angle: number;
  startRadius: number;
  travelDist: number;
  swirlAmp: number;
  size: number;
  rotStart: number;
  rotSpeed: number;
  life: number;
  duration: number;
  twinklePhase: number;
  /** Temporary jump-synced burst particle removed when life ends */
  ephemeral?: boolean;
}

interface DustSwirlArc {
  angle: number;
  bend: number;
  reach: number;
  colorA: string;
  colorB: string;
}

interface SwirlDust {
  arcIndex: number;
  t: number;
  speed: number;
  perpOffset: number;
  radius: number;
  color: string;
  twinkleSpeed: number;
  twinklePhase: number;
}

interface AmbientDust {
  angle: number;
  startRadius: number;
  travelDist: number;
  radius: number;
  color: string;
  life: number;
  duration: number;
  twinklePhase: number;
  ephemeral?: boolean;
}

export type TwiceCheerCanvasProps = {
  /** Synced to the active pet's jump cycle duration (ms) for beat-locked burst waves */
  jumpDurationMs?: number;
};

const CANVAS_W = 412;
const CANVAS_H = 420;
const EDGE_FADE_MARGIN = 28;

// 6 organic curved stardust dot-matrix clouds (pure sparkling grains, zero rigid lines)
const DUST_ARCS: readonly DustSwirlArc[] = [
  { angle: -Math.PI * 0.86, bend: -32, reach: 158, colorA: "#FF85B8", colorB: "#FCC89B" },
  { angle: -Math.PI * 0.63, bend: 28, reach: 196, colorA: "#FCC89B", colorB: "#FFF5E4" },
  { angle: -Math.PI * 0.37, bend: -30, reach: 204, colorA: "#FFE1A8", colorB: "#FF85B8" },
  { angle: -Math.PI * 0.14, bend: 26, reach: 158, colorA: "#FF85B8", colorB: "#B5E8FF" },
  { angle: Math.PI * 0.14, bend: -20, reach: 122, colorA: "#FCC89B", colorB: "#F89CB8" },
  { angle: Math.PI * 0.86, bend: 20, reach: 122, colorA: "#F89CB8", colorB: "#FFE1A8" },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function edgeFadeAlpha(x: number, y: number, w: number, h: number): number {
  const left = smoothstep(4, EDGE_FADE_MARGIN, x);
  const right = smoothstep(4, EDGE_FADE_MARGIN, w - x);
  const top = smoothstep(4, EDGE_FADE_MARGIN + 6, y);
  const bottom = smoothstep(2, 20, h - y);
  return left * right * top * bottom;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Wide, borderless elliptical radial mist using smooth multi-stop bell-curve decay
 * down to exact 0.0000 well inside the canvas bounds — zero ring or box edge on
 * either pure black wallpapers or pure white webpages.
 */
function drawEllipticalMist(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  apricotPeak: number,
  magentaPeak: number,
  opacityScale: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  ctx.globalAlpha = opacityScale;

  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  const stops = [0, 0.16, 0.34, 0.52, 0.68, 0.84, 0.94, 1];
  for (const s of stops) {
    // Blend Apricot in the center smoothly into Neon Magenta in the outer halo
    const decay = Math.pow(1 - s, 2.55);
    if (s <= 0.38) {
      const a = apricotPeak * decay;
      grad.addColorStop(s, `rgba(252, 200, 155, ${a.toFixed(4)})`);
    } else {
      const a = magentaPeak * decay * 1.15;
      grad.addColorStop(s, `rgba(255, 95, 162, ${a.toFixed(4)})`);
    }
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Organic staggered reach tiers so particles thin out naturally at varied distances
 * (some fade close, some drift 1.5x–2x farther) instead of vanishing on a uniform circle.
 */
function sampleStaggeredTravel(angle: number, isBurst: boolean): { dist: number; duration: number } {
  const sinA = Math.sin(angle);
  const r = Math.random();
  // 3 staggered tiers: near/mid (38%), mid/far (40%), far floaters (22%)
  let tierMult: number;
  let baseDur: number;
  if (r < 0.38) {
    tierMult = 0.62 + Math.random() * 0.34;
    baseDur = 1.55 + Math.random() * 0.85;
  } else if (r < 0.78) {
    tierMult = 0.98 + Math.random() * 0.44;
    baseDur = 2.15 + Math.random() * 1.0;
  } else {
    tierMult = 1.42 + Math.random() * 0.48;
    baseDur = 2.7 + Math.random() * 1.15;
  }

  // Generous upward & sideways reach in 412x420; gently shorter straight downward near feet
  const baseReach = sinA < 0 ? 112 + Math.abs(sinA) * 34 : 66 + (1 - sinA) * 44;
  const dist = baseReach * tierMult * (isBurst ? 1.08 : 1);
  const duration = isBurst ? baseDur * 0.82 : baseDur;
  return { dist, duration };
}

function createHeroParticle(
  index: number,
  total: number,
  initial: boolean,
  ephemeral = false,
): HeroParticle {
  const baseAngle = ephemeral
    ? Math.random() * Math.PI * 2
    : ((index + 0.5) / total) * Math.PI * 2;
  const angle = (baseAngle + (Math.random() - 0.5) * 0.32 + Math.PI * 2) % (Math.PI * 2);

  const shapes: readonly HeroShape[] = [
    "note-single",
    "note-double",
    "heart",
    "star",
    "ribbon",
    "confetti",
    "heart",
    "note-single",
    "star",
  ];
  const shape = ephemeral ? pickRandom(shapes) : shapes[index % shapes.length];
  const color = ephemeral
    ? pickRandom(TWICE_MEMBER_COLORS)
    : TWICE_MEMBER_COLORS[index % TWICE_MEMBER_COLORS.length];

  // Bigger, crisper hero size hierarchy (12px..25px for main shapes)
  const size =
    shape === "confetti"
      ? 9 + Math.random() * 5
      : shape === "ribbon"
        ? 16 + Math.random() * 9
        : 12 + Math.random() * 13;

  const { dist, duration } = sampleStaggeredTravel(angle, ephemeral);

  return {
    shape,
    color,
    angle,
    startRadius: ephemeral ? 16 + Math.random() * 14 : 20 + Math.random() * 18,
    travelDist: dist,
    swirlAmp: (Math.random() - 0.5) * 26,
    size,
    rotStart: (Math.random() - 0.5) * 0.75,
    rotSpeed: (Math.random() - 0.5) * 1.35,
    life: initial ? Math.random() * duration : 0,
    duration,
    twinklePhase: Math.random() * Math.PI * 2,
    ephemeral,
  };
}

function createSwirlDust(arcIndex: number, initial: boolean): SwirlDust {
  const arc = DUST_ARCS[arcIndex];
  const spread = (Math.random() - 0.5 + (Math.random() - 0.5)) * 18;
  return {
    arcIndex,
    t: initial ? Math.random() : Math.random() * 0.1,
    speed: 0.2 + Math.random() * 0.24,
    perpOffset: spread,
    radius: 0.8 + Math.random() * 1.9,
    color:
      Math.random() < 0.5
        ? arc.colorA
        : Math.random() < 0.75
          ? arc.colorB
          : pickRandom(SPARKLE_COLORS),
    twinkleSpeed: 4 + Math.random() * 5,
    twinklePhase: Math.random() * Math.PI * 2,
  };
}

function createAmbientDust(initial: boolean, ephemeral = false): AmbientDust {
  const angle = Math.random() * Math.PI * 2;
  const { dist, duration } = sampleStaggeredTravel(angle, ephemeral);

  return {
    angle,
    startRadius: ephemeral ? 14 + Math.random() * 16 : 18 + Math.random() * 28,
    travelDist: dist * (0.85 + Math.random() * 0.3),
    radius: 0.85 + Math.random() * 2.0,
    color:
      Math.random() < 0.55
        ? pickRandom(SPARKLE_COLORS)
        : pickRandom(TWICE_MEMBER_COLORS),
    life: initial ? Math.random() * duration : 0,
    duration: duration * 0.85,
    twinklePhase: Math.random() * Math.PI * 2,
    ephemeral,
  };
}

function drawHeart(ctx: CanvasRenderingContext2D, s: number, color: string) {
  const r = s * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.75);
  ctx.bezierCurveTo(-r * 1.1, r * 0.1, -r * 1.15, -r * 0.85, 0, -r * 0.3);
  ctx.bezierCurveTo(r * 1.15, -r * 0.85, r * 1.1, r * 0.1, 0, r * 0.75);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.75;
  ctx.strokeStyle =
    color === "#FFF5E4" ? "rgba(215, 178, 134, 0.75)" : "rgba(255, 255, 255, 0.52)";
  ctx.stroke();
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, s: number, color: string) {
  const r = s * 0.52;
  const inner = r * 0.28;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(inner * 0.4, -inner * 0.4, r, 0);
  ctx.quadraticCurveTo(inner * 0.4, inner * 0.4, 0, r);
  ctx.quadraticCurveTo(-inner * 0.4, inner * 0.4, -r, 0);
  ctx.quadraticCurveTo(-inner * 0.4, -inner * 0.4, 0, -r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (color === "#FFF5E4") {
    ctx.lineWidth = 0.65;
    ctx.strokeStyle = "rgba(222, 186, 138, 0.72)";
    ctx.stroke();
  }
}

function drawSingleNote(ctx: CanvasRenderingContext2D, s: number, color: string) {
  const u = s / 18;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.ellipse(-2.4 * u, 5.2 * u, 3.6 * u, 2.6 * u, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.0 * u;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0.6 * u, 4.6 * u);
  ctx.lineTo(0.6 * u, -6.4 * u);
  ctx.quadraticCurveTo(5.6 * u, -5.0 * u, 6.2 * u, -0.8 * u);
  ctx.stroke();
}

function drawDoubleNote(ctx: CanvasRenderingContext2D, s: number, color: string) {
  const u = s / 20;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.ellipse(-5.2 * u, 5.8 * u, 3.2 * u, 2.3 * u, -0.32, 0, Math.PI * 2);
  ctx.ellipse(4.4 * u, 4.2 * u, 3.2 * u, 2.3 * u, -0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.9 * u;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2.4 * u, 5.2 * u);
  ctx.lineTo(-2.4 * u, -5.0 * u);
  ctx.moveTo(7.2 * u, 3.6 * u);
  ctx.lineTo(7.2 * u, -6.8 * u);
  ctx.stroke();
  ctx.lineWidth = 2.8 * u;
  ctx.beginPath();
  ctx.moveTo(-2.4 * u, -5.0 * u);
  ctx.lineTo(7.2 * u, -6.8 * u);
  ctx.stroke();
}

function drawRibbon(ctx: CanvasRenderingContext2D, s: number, color: string) {
  const u = s / 22;
  ctx.beginPath();
  ctx.moveTo(-8 * u, 7 * u);
  ctx.bezierCurveTo(-4 * u, 4 * u, -5 * u, -1 * u, -1 * u, -1.5 * u);
  ctx.bezierCurveTo(3 * u, -2 * u, 3.5 * u, 2.5 * u, 0.8 * u, 2.6 * u);
  ctx.bezierCurveTo(-1.8 * u, 2.7 * u, -1.2 * u, -2.5 * u, 3 * u, -5.5 * u);
  ctx.quadraticCurveTo(6 * u, -7.5 * u, 8.5 * u, -8 * u);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.1 * u;
  ctx.lineCap = "round";
  ctx.stroke();
}

function drawConfettiChip(ctx: CanvasRenderingContext2D, s: number, color: string) {
  const u = s / 12;
  ctx.beginPath();
  ctx.moveTo(-4.5 * u, 1.5 * u);
  ctx.quadraticCurveTo(0, -2.5 * u, 4.8 * u, -0.5 * u);
  ctx.lineTo(3.6 * u, 2.2 * u);
  ctx.quadraticCurveTo(-0.4 * u, 0.5 * u, -3.5 * u, 3.6 * u);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function TwiceCheerCanvas({ jumpDurationMs = 700 }: TwiceCheerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const jumpDurationSecRef = useRef(Math.max(0.4, jumpDurationMs / 1000));
  jumpDurationSecRef.current = Math.max(0.4, jumpDurationMs / 1000);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CANVAS_W * dpr);
    canvas.height = Math.round(CANVAS_H * dpr);

    // Centered on pet body center inside the generous 412x420 transparent sky
    const originX = CANVAS_W * 0.5;
    const originY = CANVAS_H - 76;

    // 46 steady 360° hero particles (+35% density) + jump-synced burst pool
    const BASE_HERO_COUNT = 46;
    const MAX_TOTAL_HEROES = 70;
    const heroes: HeroParticle[] = Array.from({ length: BASE_HERO_COUNT }, (_, i) =>
      createHeroParticle(i, BASE_HERO_COUNT, true, false),
    );

    // 70 curved-arc stardust grains
    const swirlDusts: SwirlDust[] = [];
    for (let ai = 0; ai < DUST_ARCS.length; ai++) {
      const count = ai === 1 || ai === 2 ? 14 : 10;
      for (let j = 0; j < count; j++) {
        swirlDusts.push(createSwirlDust(ai, true));
      }
    }

    // 46 steady 360° ambient stardust dots + jump-synced burst pool
    const MAX_AMBIENT_DUSTS = 84;
    const ambientDusts: AmbientDust[] = Array.from({ length: 46 }, () =>
      createAmbientDust(true, false),
    );

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let burstTimer = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const jumpSec = jumpDurationSecRef.current;

      if (!prefersReducedMotion) {
        elapsed += dt;
        burstTimer += dt;
        // On every jump beat, emit a lively extra burst wave (6-7 hero + 10 stardust)
        if (burstTimer >= jumpSec) {
          burstTimer -= jumpSec;
          const burstHeroCount = 6 + Math.floor(Math.random() * 2);
          for (let b = 0; b < burstHeroCount && heroes.length < MAX_TOTAL_HEROES; b++) {
            heroes.push(createHeroParticle(b, burstHeroCount, false, true));
          }
          for (let b = 0; b < 10 && ambientDusts.length < MAX_AMBIENT_DUSTS; b++) {
            ambientDusts.push(createAmbientDust(false, true));
          }
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // 1. Wide dual-layer borderless TWICE group-color mist covering 75–80% of particle halo
      const jumpPhase = (elapsed % jumpSec) / jumpSec;
      const pulse = 0.8 + 0.2 * Math.sin(jumpPhase * Math.PI * 2);
      const slowBreath = 0.82 + 0.18 * Math.sin(elapsed * 1.9);

      // Outer expansive atmosphere cradling the outer particles (Apricot -> Neon Magenta -> 0)
      drawEllipticalMist(
        ctx,
        originX,
        originY - 62,
        176,
        134,
        0.15,
        0.12,
        slowBreath,
      );
      // Inner warm core pulsing gently with the jump beat
      drawEllipticalMist(
        ctx,
        originX,
        originY - 38,
        118,
        96,
        0.22,
        0.16,
        pulse,
      );

      // 2. Curved stardust dot-matrix clouds
      for (let i = 0; i < swirlDusts.length; i++) {
        const d = swirlDusts[i];
        if (!prefersReducedMotion) {
          d.t += d.speed * dt;
          if (d.t >= 1) {
            swirlDusts[i] = createSwirlDust(d.arcIndex, false);
            continue;
          }
        }
        const arc = DUST_ARCS[d.arcIndex];
        const cosA = Math.cos(arc.angle);
        const sinA = Math.sin(arc.angle);
        const dist = 20 + arc.reach * d.t;
        const bend = Math.sin(d.t * Math.PI) * arc.bend;
        const spreadScale = 0.42 + d.t * 1.25;
        const perp = d.perpOffset * spreadScale;

        const px = originX + cosA * dist - sinA * (bend + perp);
        const py = originY + sinA * dist + cosA * (bend + perp);

        const lifeAlpha = smoothstep(0, 0.16, d.t) * smoothstep(1, 0.72, d.t);
        const twinkle = 0.45 + 0.55 * Math.sin(elapsed * d.twinkleSpeed + d.twinklePhase);
        const alpha = lifeAlpha * twinkle * edgeFadeAlpha(px, py, CANVAS_W, CANVAS_H);
        if (alpha <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = d.color;
        ctx.shadowColor = d.color;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(px, py, d.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. 360° ambient + jump-burst micro-stardust
      for (let i = ambientDusts.length - 1; i >= 0; i--) {
        const a = ambientDusts[i];
        if (!prefersReducedMotion) {
          a.life += dt;
          if (a.life >= a.duration) {
            if (a.ephemeral) {
              ambientDusts.splice(i, 1);
            } else {
              ambientDusts[i] = createAmbientDust(false, false);
            }
            continue;
          }
        }
        const p = a.life / a.duration;
        const eased = 1 - Math.pow(1 - p, a.ephemeral ? 2.1 : 1.65);
        const dist = a.startRadius + a.travelDist * eased;
        const px = originX + Math.cos(a.angle) * dist * 0.95;
        const py = originY + Math.sin(a.angle) * dist;

        const lifeAlpha = smoothstep(0, 0.16, p) * smoothstep(1, 0.62, p);
        const twinkle = 0.48 + 0.52 * Math.sin(elapsed * 5.2 + a.twinklePhase);
        const alpha = lifeAlpha * twinkle * edgeFadeAlpha(px, py, CANVAS_W, CANVAS_H);
        if (alpha <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = a.color;
        ctx.shadowColor = a.color;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(px, py, a.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. 46 steady + jump-burst 360° multi-size nine-color hero particles
      for (let i = heroes.length - 1; i >= 0; i--) {
        const h = heroes[i];
        if (!prefersReducedMotion) {
          h.life += dt;
          if (h.life >= h.duration) {
            if (h.ephemeral) {
              heroes.splice(i, 1);
            } else {
              heroes[i] = createHeroParticle(i, BASE_HERO_COUNT, false, false);
            }
            continue;
          }
        }
        const p = h.life / h.duration;
        // Burst particles launch punchier out of the jump apex, then float gracefully
        const eased = 1 - Math.pow(1 - p, h.ephemeral ? 2.15 : 1.72);
        const dist = h.startRadius + h.travelDist * eased;
        const cosA = Math.cos(h.angle);
        const sinA = Math.sin(h.angle);
        const bend = Math.sin(p * Math.PI) * h.swirlAmp;
        const px = originX + cosA * dist * 0.94 - sinA * bend * 0.45;
        const py = originY + sinA * dist + cosA * bend * 0.45;

        const lifeAlpha = smoothstep(0, 0.14, p) * smoothstep(1, 0.64, p);
        const alpha = lifeAlpha * edgeFadeAlpha(px, py, CANVAS_W, CANVAS_H);
        if (alpha <= 0.02) continue;

        const popScale =
          p < 0.16
            ? 0.32 + (p / 0.16) * 0.78
            : p > 0.7
              ? 1.0 - ((p - 0.7) / 0.3) * 0.45
              : 1.0 + Math.sin(elapsed * 4 + h.twinklePhase) * 0.06;

        const rot = h.rotStart + h.rotSpeed * h.life;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = alpha;
        ctx.shadowColor = h.color;
        ctx.shadowBlur = h.shape === "star" ? 7 : 4;

        switch (h.shape) {
          case "heart":
            drawHeart(ctx, h.size, h.color);
            break;
          case "star":
            drawFourPointStar(ctx, h.size, h.color);
            break;
          case "note-single":
            drawSingleNote(ctx, h.size, h.color);
            break;
          case "note-double":
            drawDoubleNote(ctx, h.size, h.color);
            break;
          case "ribbon":
            drawRibbon(ctx, h.size, h.color);
            break;
          case "confetti":
            drawConfettiChip(ctx, h.size, h.color);
            break;
        }
        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pet-twice-cheer-canvas"
      data-testid="pet-twice-cheer-canvas"
      aria-hidden="true"
    />
  );
}
