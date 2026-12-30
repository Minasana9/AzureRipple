import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const outDir = path.join(repoRoot, "src-tauri", "installer");
const previewDir = path.join(
  "C:",
  "Users",
  "16567",
  ".gemini",
  "antigravity",
  "brain",
  "523f4927-fa61-4350-8893-9117f6ea012a",
  "scratch",
  "nsis-preview",
);

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(previewDir, { recursive: true });

function readDataUrl(relPath, mime) {
  const full = path.join(repoRoot, relPath);
  const b64 = fs.readFileSync(full).toString("base64");
  return `data:${mime};base64,${b64}`;
}

/**
 * Encodes raw RGBA pixels (top-to-bottom) as a standard 24-bit uncompressed
 * Windows BMP (BITMAPINFOHEADER, BI_RGB, bottom-to-top rows, 4-byte padded).
 * NSIS strictly requires classic uncompressed BMP format.
 */
function encodeBmp24(width, height, rgba) {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelBytes = rowSize * height;
  const headerSize = 14 + 40;
  const fileSize = headerSize + pixelBytes;
  const buf = Buffer.alloc(fileSize);

  // BITMAPFILEHEADER (14 bytes)
  buf.write("BM", 0, 2, "ascii");
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt16LE(0, 6);
  buf.writeUInt16LE(0, 8);
  buf.writeUInt32LE(headerSize, 10);

  // BITMAPINFOHEADER (40 bytes)
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22); // positive = bottom-up
  buf.writeUInt16LE(1, 26); // planes
  buf.writeUInt16LE(24, 28); // bpp
  buf.writeUInt32LE(0, 30); // BI_RGB uncompressed
  buf.writeUInt32LE(pixelBytes, 34);
  buf.writeInt32LE(2835, 38); // ~72 DPI
  buf.writeInt32LE(2835, 42);
  buf.writeUInt32LE(0, 46);
  buf.writeUInt32LE(0, 50);

  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y; // flip bottom-up
    const dstRow = headerSize + y * rowSize;
    for (let x = 0; x < width; x++) {
      const si = (srcY * width + x) * 4;
      const a = rgba[si + 3] / 255;
      // Composite onto white if any alpha remains
      const r = Math.round(rgba[si] * a + 255 * (1 - a));
      const g = Math.round(rgba[si + 1] * a + 255 * (1 - a));
      const b = Math.round(rgba[si + 2] * a + 255 * (1 - a));
      const di = dstRow + x * 3;
      buf[di] = b;
      buf[di + 1] = g;
      buf[di + 2] = r;
    }
  }
  return buf;
}

const MEMBER_DOTS = [
  "#68C2E8", // Nayeon
  "#9BCB3C", // Jeongyeon
  "#F89CB8", // Momo
  "#9B72CF", // Sana
  "#F7B267", // Jihyo
  "#67C3BA", // Mina
  "#FFF5E4", // Dahyun
  "#F15A59", // Chaeyoung
  "#3B6EB5", // Tzuyu
];

const logoUrl = readDataUrl("src/assets/logo.png", "image/png");
const navelyUrl = readDataUrl("src-tauri/assets/pets/navely/spritesheet.webp", "image/webp");
const savelyUrl = readDataUrl("src-tauri/assets/pets/savely/spritesheet.webp", "image/webp");
const movelyUrl = readDataUrl("src-tauri/assets/pets/movely/spritesheet.webp", "image/webp");

const browser = await chromium.launch({
  executablePath: fs.existsSync("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe")
    ? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
    : undefined,
});
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });

  // Helper: crop frame (col=0, row=0) from spritesheet dynamically
  async function extractIdleSprite(dataUrl, cols = 8, rows = 11) {
    return page.evaluate(
      async ({ src, cols, rows }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const fw = Math.round(img.naturalWidth / cols);
        const fh = Math.round(img.naturalHeight / rows);
        const c = document.createElement("canvas");
        c.width = fw;
        c.height = fh;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, fw, fh, 0, 0, fw, fh);
        return { url: c.toDataURL("image/png"), fw, fh, natW: img.naturalWidth, natH: img.naturalHeight };
      },
      { src: dataUrl, cols, rows },
    );
  }

  const navely = await extractIdleSprite(navelyUrl, 8, 11);
  const savely = await extractIdleSprite(savelyUrl, 8, 11);
  const movely = await extractIdleSprite(movelyUrl, 8, 11);
  console.log("Sprites:", {
    navely: `${navely.natW}x${navely.natH} -> frame ${navely.fw}x${navely.fh}`,
    savely: `${savely.natW}x${savely.natH} -> frame ${savely.fw}x${savely.fh}`,
    movely: `${movely.natW}x${movely.natH} -> frame ${movely.fw}x${movely.fh}`,
  });

  async function renderToBmp(html, width, height, scale, bmpPath, previewPngPath) {
    await page.setViewportSize({ width: width * scale, height: height * scale });
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(120);

    const hiPngBuf = await page.screenshot({ type: "png", omitBackground: false });
    const rgbaArr = await page.evaluate(
      async ({ b64, w, h }) => {
        const img = new Image();
        img.src = "data:image/png;base64," + b64;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        return Array.from(data);
      },
      { b64: hiPngBuf.toString("base64"), w: width, h: height },
    );

    const bmp = encodeBmp24(width, height, rgbaArr);
    fs.writeFileSync(bmpPath, bmp);
    // Save upscaled crisp preview PNG and exact-size preview PNG
    fs.writeFileSync(previewPngPath, hiPngBuf);
    console.log(`Wrote ${path.relative(repoRoot, bmpPath)} (${width}x${height}, ${bmp.length} bytes)`);
  }

  const dotsHtml = MEMBER_DOTS.map(
    (hex) => `<span class="dot" style="background:${hex};"></span>`,
  ).join("");

  // 1. SIDEBAR (164 x 314, rendered at 3x = 492 x 942)
  const sidebarHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 492px;
    height: 942px;
    overflow: hidden;
    font-family: "Microsoft YaHei UI", "Segoe UI", "PingFang SC", sans-serif;
  }
  .canvas {
    position: relative;
    width: 492px;
    height: 942px;
    overflow: hidden;
    background:
      radial-gradient(circle at 12% 10%, rgba(252, 200, 155, 0.92) 0%, rgba(252, 200, 155, 0) 56%),
      radial-gradient(circle at 92% 36%, rgba(255, 118, 174, 0.62) 0%, rgba(255, 118, 174, 0) 54%),
      radial-gradient(circle at 8% 72%, rgba(116, 204, 240, 0.56) 0%, rgba(116, 204, 240, 0) 56%),
      radial-gradient(circle at 88% 92%, rgba(252, 200, 155, 0.62) 0%, rgba(252, 200, 155, 0) 54%),
      linear-gradient(168deg, #FFF2EC 0%, #FFEAF2 48%, #EEF7FD 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 96px 24px 52px;
  }
  /* Subtle vertical seam softening on the right edge into #FFF7FA */
  .canvas::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, transparent 90%, rgba(255, 247, 250, 0.72) 100%);
    pointer-events: none;
  }
  /* Soft glass decorative rings */
  .ring {
    position: absolute;
    border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.42);
    pointer-events: none;
  }
  .ring-1 { width: 416px; height: 416px; top: 344px; left: 50%; transform: translateX(-50%); }
  .ring-2 { width: 318px; height: 318px; top: 393px; left: 50%; transform: translateX(-50%); border-color: rgba(255, 255, 255, 0.62); }

  /* Sparkles / hearts / notes */
  .deco {
    position: absolute;
    pointer-events: none;
    filter: drop-shadow(0 6px 12px rgba(255, 95, 162, 0.22));
  }
  .logo-wrap {
    position: relative;
    z-index: 2;
    width: 158px;
    height: 158px;
    border-radius: 42px;
    padding: 12px;
    background: rgba(255, 255, 255, 0.68);
    box-shadow:
      0 22px 44px rgba(255, 95, 162, 0.24),
      0 8px 18px rgba(130, 86, 120, 0.08),
      inset 0 2px 0 rgba(255, 255, 255, 0.96);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .logo {
    width: 100%;
    height: 100%;
    border-radius: 32px;
    display: block;
  }
  .brand {
    position: relative;
    z-index: 2;
    margin-top: 30px;
    font-size: 56px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #3A2639;
    line-height: 1.05;
    text-shadow: 0 2px 12px rgba(255, 255, 255, 0.88);
  }
  .badge {
    position: relative;
    z-index: 2;
    margin-top: 18px;
    padding: 10px 26px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.78);
    border: 2.5px solid rgba(255, 95, 162, 0.26);
    color: #C93A78;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.04em;
    box-shadow: 0 8px 20px rgba(255, 95, 162, 0.14);
  }

  /* Mascot stage */
  .stage {
    position: relative;
    z-index: 2;
    margin-top: auto;
    width: 458px;
    height: 360px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    margin-bottom: 24px;
  }
  .pedestal {
    position: absolute;
    bottom: 10px;
    left: 50%;
    transform: translateX(-50%);
    width: 420px;
    height: 92px;
    border-radius: 50%;
    background: radial-gradient(ellipse at center, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.54) 55%, rgba(255,255,255,0) 78%);
  }
  .pet {
    position: absolute;
    bottom: 22px;
    image-rendering: auto;
    filter: drop-shadow(0 16px 22px rgba(96, 62, 98, 0.18));
  }
  .pet-left {
    left: 6px;
    width: 184px;
    transform: rotate(-7deg) translateY(8px);
    z-index: 2;
  }
  .pet-right {
    right: 6px;
    width: 184px;
    transform: rotate(7deg) translateY(8px);
    z-index: 2;
  }
  .pet-center {
    left: 50%;
    transform: translateX(-50%) translateY(-4px);
    width: 234px;
    z-index: 3;
  }

  /* 9 TWICE member dots */
  .dots-wrap {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .dots {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 11px;
    padding: 10px 20px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.72);
    border: 2px solid rgba(255, 255, 255, 0.9);
    box-shadow: 0 6px 16px rgba(120, 74, 110, 0.08);
  }
  .dot {
    width: 19px;
    height: 19px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.95);
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.12);
  }
  .tagline {
    font-size: 18px;
    font-weight: 700;
    color: rgba(74, 48, 72, 0.72);
    letter-spacing: 0.06em;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="ring ring-1"></div>
    <div class="ring ring-2"></div>

    <!-- Floating SVG sparkles, hearts & notes -->
    <svg class="deco" style="top:54px; left:42px;" width="42" height="42" viewBox="0 0 24 24">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill="#FFFFFF" opacity="0.92"/>
    </svg>
    <svg class="deco" style="top:96px; right:38px;" width="36" height="36" viewBox="0 0 24 24">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#FF5FA2" opacity="0.72"/>
    </svg>
    <svg class="deco" style="top:248px; right:48px;" width="28" height="28" viewBox="0 0 24 24">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill="#FCC89B"/>
    </svg>
    <svg class="deco" style="top:420px; left:36px;" width="38" height="38" viewBox="0 0 24 24">
      <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" fill="#9B72CF" opacity="0.76"/>
    </svg>
    <svg class="deco" style="top:436px; right:36px;" width="36" height="36" viewBox="0 0 24 24">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#F89CB8" opacity="0.88"/>
    </svg>
    <svg class="deco" style="top:510px; right:74px;" width="26" height="26" viewBox="0 0 24 24">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill="#68C2E8" opacity="0.85"/>
    </svg>
    <svg class="deco" style="top:516px; left:72px;" width="22" height="22" viewBox="0 0 24 24">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill="#FF5FA2" opacity="0.7"/>
    </svg>

    <div class="logo-wrap">
      <img class="logo" src="${logoUrl}" alt="TwicePal Logo" />
    </div>
    <div class="brand">TwicePal</div>
    <div class="badge">TWICE 桌面应援伙伴</div>

    <div class="stage">
      <div class="pedestal"></div>
      <img class="pet pet-left" src="${savely.url}" alt="Savely" />
      <img class="pet pet-right" src="${movely.url}" alt="Movely" />
      <img class="pet pet-center" src="${navely.url}" alt="Navely" />
    </div>

    <div class="dots-wrap">
      <div class="dots">${dotsHtml}</div>
      <div class="tagline">9 LOVELYS · ONE IN A MILLION</div>
    </div>
  </div>
</body>
</html>`;

  // 2. HEADER (150 x 57, rendered at 4x = 600 x 228) — placed on RIGHT of white header bar
  const headerHtml = (mode) => `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 600px;
    height: 228px;
    overflow: hidden;
    background: #FFFFFF;
    font-family: "Microsoft YaHei UI", "Segoe UI", "PingFang SC", sans-serif;
  }
  .bar {
    position: relative;
    width: 600px;
    height: 228px;
    background:
      radial-gradient(circle at 86% 24%, ${mode === "uninstall" ? "rgba(126, 200, 238, 0.42)" : "rgba(255, 118, 174, 0.34)"} 0%, rgba(255,255,255,0) 60%),
      radial-gradient(circle at 62% 88%, ${mode === "uninstall" ? "rgba(182, 224, 248, 0.38)" : "rgba(252, 200, 155, 0.44)"} 0%, rgba(255,255,255,0) 58%),
      linear-gradient(90deg, #FFFFFF 0%, #FFFFFF 16%, ${mode === "uninstall" ? "#F4FAFE" : "#FFF6F8"} 100%);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-right: 48px;
    gap: 24px;
  }
  .deco { position: absolute; pointer-events: none; }
  .logo-box {
    width: 126px;
    height: 126px;
    border-radius: 34px;
    padding: 8px;
    background: rgba(255,255,255,0.92);
    box-shadow: 0 12px 26px ${mode === "uninstall" ? "rgba(90, 165, 220, 0.22)" : "rgba(255, 95, 162, 0.22)"};
    flex: 0 0 auto;
  }
  .logo-box img { width: 100%; height: 100%; border-radius: 26px; display: block; }
  .meta {
    display: flex;
    flex-direction: column;
    gap: 14px;
    align-items: flex-start;
  }
  .title {
    font-size: 62px;
    font-weight: 800;
    color: #3A2639;
    letter-spacing: -0.02em;
    line-height: 1;
  }
  .dots {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .dot {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid #FFFFFF;
    box-shadow: 0 2px 4px rgba(0,0,0,0.12);
  }
</style>
</head>
<body>
  <div class="bar">
    <svg class="deco" style="top:24px; left:156px;" width="30" height="30" viewBox="0 0 24 24">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill="${mode === "uninstall" ? "#68C2E8" : "#FF5FA2"}" opacity="0.58"/>
    </svg>
    <svg class="deco" style="bottom:22px; left:120px;" width="22" height="22" viewBox="0 0 24 24">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill="#FCC89B" opacity="0.88"/>
    </svg>
    <div class="logo-box">
      <img src="${logoUrl}" alt="TwicePal" />
    </div>
    <div class="meta">
      <div class="title">TwicePal</div>
      <div class="dots">${dotsHtml}</div>
    </div>
  </div>
</body>
</html>`;

  await renderToBmp(
    sidebarHtml,
    164,
    314,
    3,
    path.join(outDir, "sidebar.bmp"),
    path.join(previewDir, "sidebar-preview.png"),
  );
  await renderToBmp(
    headerHtml("install"),
    150,
    57,
    4,
    path.join(outDir, "header.bmp"),
    path.join(previewDir, "header-preview.png"),
  );
  await renderToBmp(
    headerHtml("uninstall"),
    150,
    57,
    4,
    path.join(outDir, "uninstaller-header.bmp"),
    path.join(previewDir, "uninstaller-header-preview.png"),
  );

  // 3. Render realistic Windows NSIS Wizard mockup previews so the user can see
  //    what the Welcome page and Installing page will actually look like!
  const mockupHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1120px;
    height: 440px;
    background: #F4EEF3;
    font-family: "Microsoft YaHei UI", "Segoe UI", sans-serif;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 36px;
    padding: 20px;
  }
  .win {
    width: 504px;
    height: 392px;
    border-radius: 8px;
    overflow: hidden;
    background: #F3F3F3;
    border: 1px solid #C9BDC7;
    box-shadow: 0 18px 40px rgba(58, 38, 57, 0.16);
    display: flex;
    flex-direction: column;
  }
  .titlebar {
    height: 32px;
    background: #FFFFFF;
    border-bottom: 1px solid #ECE2EA;
    display: flex;
    align-items: center;
    padding: 0 12px;
    gap: 8px;
    font-size: 12px;
    color: #3A2639;
    font-weight: 600;
  }
  .titlebar img { width: 16px; height: 16px; border-radius: 4px; }
  .titlebar .ctrl { margin-left: auto; color: #8B7B8A; font-size: 12px; letter-spacing: 12px; }
  .welcome-body {
    flex: 1;
    display: flex;
    background: #FFF7FA;
  }
  .welcome-sidebar { width: 164px; height: 314px; flex: 0 0 auto; }
  .welcome-content {
    flex: 1;
    padding: 22px 22px 14px 18px;
    color: #362838;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .welcome-content h2 { font-size: 17px; font-weight: 700; line-height: 1.35; }
  .welcome-content p { font-size: 12px; line-height: 1.65; color: #4A384C; }
  .footer {
    height: 46px;
    background: #F6F0F4;
    border-top: 1px solid #E5DCE2;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 16px;
    gap: 8px;
  }
  .btn {
    height: 25px;
    min-width: 78px;
    padding: 0 12px;
    border-radius: 4px;
    font-size: 12px;
    border: 1px solid #C8BAC6;
    background: #FFFFFF;
    color: #362838;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .btn-primary {
    border-color: #E35692;
    background: #FF5FA2;
    color: #FFFFFF;
    font-weight: 600;
  }
  .inner-header {
    height: 57px;
    background: #FFFFFF;
    border-bottom: 1px solid #EAE0E6;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-left: 20px;
  }
  .inner-header-text h3 { font-size: 13px; color: #362838; font-weight: 700; }
  .inner-header-text p { font-size: 11px; color: #6E596F; margin-top: 2px; }
  .inner-header img { width: 150px; height: 57px; }
  .inner-body {
    flex: 1;
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: #FAF4F7;
  }
  .progress-label { font-size: 11.5px; color: #4A384C; }
  .progress-track {
    height: 14px;
    background: #FFFFFF;
    border: 1px solid #DFD2DA;
    border-radius: 3px;
    overflow: hidden;
  }
  .progress-fill {
    width: 68%;
    height: 100%;
    background: linear-gradient(90deg, #FCC89B, #FF5FA2);
  }
  .log-box {
    flex: 1;
    background: #FFF9FB;
    border: 1px solid #DFD2DA;
    padding: 8px 10px;
    font-size: 11px;
    color: #5C445E;
    line-height: 1.55;
    font-family: Consolas, "Microsoft YaHei UI", monospace;
  }
</style>
</head>
<body>
  <div class="win">
    <div class="titlebar">
      <img src="${logoUrl}" />
      <span>TwicePal 安装</span>
      <span class="ctrl">—  □  ×</span>
    </div>
    <div class="welcome-body">
      <img class="welcome-sidebar" src="data:image/png;base64,${fs.readFileSync(path.join(previewDir, "sidebar-preview.png")).toString("base64")}" />
      <div class="welcome-content">
        <h2>欢迎使用 TwicePal<br/>安装向导</h2>
        <p>TWICE 9 只 Lovely 桌面应援伙伴已准备就绪！<br/><br/>
        • 内置 9 位成员专属 Lovely 与应援色主题<br/>
        • 打字互动 / 听歌应援 / 文件暂存 / 全屏避让<br/>
        • 分宠物自定义音效与每日更新提醒<br/><br/>
        点击「下一步」开始安装到你的电脑。</p>
      </div>
    </div>
    <div class="footer">
      <span class="btn btn-primary">下一步(N) &gt;</span>
      <span class="btn">取消(C)</span>
    </div>
  </div>

  <div class="win">
    <div class="titlebar">
      <img src="${logoUrl}" />
      <span>TwicePal 安装</span>
      <span class="ctrl">—  □  ×</span>
    </div>
    <div class="inner-header">
      <div class="inner-header-text">
        <h3>正在安装</h3>
        <p>正在将 TwicePal 安装到你的电脑，请稍候…</p>
      </div>
      <img src="data:image/png;base64,${fs.readFileSync(path.join(previewDir, "header-preview.png")).toString("base64")}" />
    </div>
    <div class="inner-body">
      <div class="progress-label">正在解压内置宠物素材：navely/spritesheet.webp…</div>
      <div class="progress-track"><div class="progress-fill"></div></div>
      <div class="log-box">
        输出目录: C:\\Users\\...\\AppData\\Local\\TwicePal<br/>
        抽取: TwicePal.exe<br/>
        抽取: assets\\pets\\navely\\spritesheet.webp<br/>
        抽取: assets\\pets\\savely\\spritesheet.webp<br/>
        抽取: assets\\pets\\movely\\spritesheet.webp<br/>
        抽取: assets\\sounds\\twicepal\\ui_tap.mp3<br/>
        创建快捷方式: TwicePal.lnk
      </div>
    </div>
    <div class="footer">
      <span class="btn" style="opacity:0.5;">&lt; 上一步(P)</span>
      <span class="btn" style="opacity:0.5;">下一步(N) &gt;</span>
      <span class="btn">取消(C)</span>
    </div>
  </div>
</body>
</html>`;

  await page.setViewportSize({ width: 1120, height: 440 });
  await page.setContent(mockupHtml, { waitUntil: "load" });
  await page.waitForTimeout(150);
  await page.screenshot({
    path: path.join(previewDir, "installer-mockup.png"),
    type: "png",
  });
  console.log("Wrote installer-mockup.png");
} finally {
  await browser.close();
}
