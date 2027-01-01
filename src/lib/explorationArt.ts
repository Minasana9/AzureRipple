import { convertFileSrc } from "@tauri-apps/api/core";
import type { PetSummary } from "./appTypes";
import type { Pose } from "./exploration";

// Chin, eye line, centre and eye spacing in the 192 x 208 source frame.
const face: Record<string, number[]> = {
  chaevely: [146,104,99,22], davely: [145,105,94,20],
  jeongvely: [151,106,95,21], jively: [134,94,94,20],
  mively: [137,103,93,19], movely: [152,112,93,21],
  navely: [143,106,94,21], savely: [141,103,99,21], tzuvely: [143,105,92,21],
};

// Fur and outline sampled from the original suits. Keep the original head and accessories.
const suits: Record<string, [string, string]> = {
  navely: ["#a5ddf6", "#2c9ed4"],
  jeongvely: ["#bada74", "#658b38"],
  movely: ["#ff9fc3", "#d44b89"],
  savely: ["#ab98ce", "#615489"],
  jively: ["#ffcc6a", "#e48a23"],
  mively: ["#8fcbc5", "#458482"],
  davely: ["#f6e6d8", "#9c7663"],
  chaevely: ["#ff7973", "#c04149"],
  tzuvely: ["#8eaded", "#4466ad"],
};

export async function createPainter(canvas: HTMLCanvasElement, pet: PetSummary, height: number, resolution = 1) {
  const sheet = new Image();
  sheet.src = /^(https?:|data:|blob:|asset:|\/)/i.test(pet.spritePath)
    ? pet.spritePath : convertFileSrc(pet.spritePath);
  await sheet.decode();
  const w = sheet.naturalWidth / pet.gridColumns;
  const h = sheet.naturalHeight / pet.gridRows;
  const [fur, ink] = suits[pet.slug] ?? suits.navely;
  const slug = pet.slug;
  canvas.width = canvas.height = 320 * resolution;
  const unit = height / 208;
  canvas.style.width = canvas.style.height = 320 * unit + "px";
  const ctx = canvas.getContext("2d")!;
  function sprite(row: number, col: number) {
    ctx.drawImage(sheet, col*w, row*h, w,h, -96,-201,192,208);
  }
  function oval(x: number, y: number, rx: number, ry: number, angle = 0, color = fur) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,angle,0,2*Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.7;
    ctx.stroke();
  }
  function symbol(text: string, x: number, y: number) {
    ctx.font = "bold 26px 'Segoe UI Symbol', sans-serif";
    ctx.fillStyle = slug === "savely" ? "#ff6496" : ink;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fff";
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
  function head(nod: number, blink: number, wink = 0) {
    if (slug === "movely") {
      movelyHead(nod, blink, wink);
      return;
    }
    if (slug === "navely") {
      navelyHead(nod, blink, wink);
      return;
    }
    const [chin, eyes, cx, spread] = face[slug] ?? face.navely;
    ctx.save();
    ctx.translate(0, -60);
    ctx.rotate(nod);
    ctx.translate(-cx, -chin);
    // Complete the lower hood behind the face, where the original hands overlap it.
    const radius = slug === "mively" ? 48 : slug === "jively" ? 47 : 54;
    oval(cx,chin-41,radius,44);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(192, 0);
    const cut = slug === "jively" ? 100 : chin - 45;
    ctx.lineTo(192, cut);
    ctx.lineTo(cx+radius, cut);
    if (slug === "jively") ctx.lineTo(cx+45, cut);
    ctx.lineTo(cx+(slug === "jively" ? 41 : 48), chin - 21);
    ctx.quadraticCurveTo(cx+34, chin+2, cx, chin);
    ctx.quadraticCurveTo(cx-34, chin+2, cx-48, chin-21);
    ctx.lineTo(cx-radius, cut);
    ctx.lineTo(0, cut);
    ctx.clip();
    ctx.drawImage(sheet, 0, 3*h, w, h, 0,0,192,208);
    if (slug === "jeongvely") {
      const base = eyes + 17;
      ctx.beginPath();
      ctx.moveTo(cx-36,base);
      ctx.lineTo(cx+36,base);
      ctx.lineTo(cx+36,chin);
      ctx.lineTo(cx-36,chin);
      ctx.fillStyle = fur;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx-34,base);
      ctx.quadraticCurveTo(cx,base+24,cx+34,base);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (blink > .65 || wink > .65) {
      for (const side of [-1,1]) {
        if (blink <= .65 && side === -1) continue;
        const x = cx + side * spread;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(x,eyes,12,15,0,0,2*Math.PI);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x-8,eyes);
        ctx.quadraticCurveTo(x,eyes+8,x+8,eyes);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    ctx.restore();
    if (slug === "savely") {
      for (let i=0; i<8; i++) {
        const angle = i * Math.PI/4;
        oval(-49+14*Math.sin(angle),-65+14*Math.cos(angle),6,10,-angle,"#ffda66");
      }
      oval(-49,-65,9,9,0,"#ffa949");
    }
  }
  function shape(path: string, fill: string | null, stroke?: string, width = 2.2) {
    const outline = new Path2D(path);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(outline);
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(outline);
    }
  }

  function dot(x: number, y: number, rx: number, ry: number, color: string) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // Keep the chin and mouth continuous when the original raised paws move away.
  function movelyHead(tilt: number, blink: number, wink: number) {
    ctx.save();
    ctx.translate(0,-60);
    ctx.rotate(tilt);
    ctx.translate(-93,-152);
    const pink = "#e65589";
    const blush = ctx.createLinearGradient(0,20,0,150);
    blush.addColorStop(0,"#ffc1cb");
    blush.addColorStop(1,"#f99abb");
    function plush(path: string) {
      const p = new Path2D(path);
      ctx.fillStyle = blush;
      ctx.fill(p);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = pink;
      ctx.stroke(p);
    }
    plush("M34 100 C34 38 150 38 150 100 C150 172 34 172 34 100Z");
    plush("M49 73 C29 55 16 28 37 22 Q44 19 51 24 C60 3 94 14 74 59Z");
    plush("M123 65 C103 24 144 7 153 34 C177 25 180 65 151 77Z");
    shape("M63 18 Q73 21 75 31 M130 27 Q123 30 122 44 L131 36 Q132 51 147 52",null,"white",2.8);
    dot(59,18,1.6,1.6,"white");
    shape("M52 84 Q67 91 79 80 Q94 96 109 82 Q118 94 132 88 C154 152 31 158 52 84Z","white",pink,1.65);
    plush("M62 78 C48 57 10 102 27 110 Q43 118 62 78Z");
    plush("M134 83 C152 68 181 125 155 126 Q140 125 134 83Z");
    shape("M32 92 Q34 86 41 82",null,"white",2.7);
    dot(31,96,1.65,1.65,"white");
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side < 0 ? 55 : 136,side < 0 ? 68 : 76);
      ctx.rotate(side < 0 ? .06 : .29);
      shape("M0 0 L-6 16 L-11 12 L-5 0 M0 0 L7 15 L11 12 L5 0","#ffe6ef",pink,1.45);
      shape("M0 0 C-25 -24 -30 20 0 2 C23 25 30 -22 0 0Z","#ffdaed",pink,1.6);
      shape("M-13 0 Q-8 -2 -3 1 M4 1 Q8 -2 12 1",null,pink,1.6);
      oval(0,1,3.4,4.2,0,"#fff0fa");
      ctx.restore();
    }
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(93+side*22,112);
      const closed = Math.max(blink,side > 0 ? wink : 0);
      if (closed > .78) {
        shape("M-8 3 Q0 -5 9 3 l3 -2 M8 1 l2 -3",null,pink,2);
      } else {
        ctx.scale(side,Math.max(.09,1-closed*1.25));
        shape("M7 -6 l4 -3 M8 -4 l5 -2",null,pink,1.6);
        oval(0,0,9.6,11,0,"#c9faff");
        dot(0,0,8,10,"#0ac3ec");
        dot(-.6,-1,6.3,8,"#0083ad");
        dot(-3,-5,2.7,2.7,"white");
        dot(-5,0,1.2,1.2,"white");
      }
      ctx.restore();
    }
    shape("M85 122 Q93 124 101 122 C101 135 85 135 85 122Z","#ffadca",pink,1.5);
    ctx.restore();
  }

  function navelyHead(tilt: number, blink: number, wink: number) {
    ctx.save();
    ctx.translate(0, -60);
    ctx.rotate(tilt);
    ctx.translate(-92, -140);
    ctx.save();
    ctx.clip(new Path2D("M0 0 H192 V121 H140 C124 151 56 149 38 121 H0Z"));
    ctx.drawImage(sheet, 2*w, 0, w, h, 0, 0, 192, 208);
    ctx.restore();
    shape("M54 124 Q89 140 124 124 L119 138 Q93 151 64 138Z", fur);
    shape("M47 125 Q54 134 67 138 M137 124 Q130 134 117 138", null, ink, 2);
    shape("M57 121 Q88 118 119 121 Q91 145 57 121Z", "white");
    shape("M57 121 Q90 147 120 121", null, ink, 1.7);
    for (const x of [71,112]) {
      const closed = x === 112 ? Math.max(wink, blink) : blink;
      if (!closed) continue;
      ctx.save();
      ctx.translate(x, 102);
      dot(0, 0, 14, 15, "#fff");
      if (closed < .75) {
        ctx.scale(1, Math.max(.08, 1 - closed*1.24));
        ctx.drawImage(sheet, 2*w+x-13, 88, 26, 28, -13, -14, 26, 28);
      } else shape("M-8 3 Q0 -6 8 2 M6 0 l2 -3", null, ink);
      ctx.restore();
    }
    ctx.restore();
  }

  function ramp(t: number, start: number, end: number) {
    const u = Math.max(0, Math.min(1, (t-start)/(end-start)));
    return u*u*(3-2*u);
  }

  // The local origin is exactly on the visible window frame, even while dragging.
  function peek(t: number) {
    const rise = ramp(t,.32,1.11) - ramp(t,5.18,5.94);
    const rest = ramp(t,3.16,3.88) - ramp(t,4.68,5.13);
    const left = ramp(t,.94,1.58) - ramp(t,1.86,2.38);
    const right = ramp(t,1.94,2.47) - ramp(t,2.72,3.33);
    const look = right-left;
    const blink = ramp(t,1.69,1.78)-ramp(t,1.78,1.89)+ramp(t,3.66,3.86)-ramp(t,4.64,4.81);
    const lift = rise*(26-22*rest+2*Math.sin(t*4)) + 5*(ramp(t,.83,1.08)-ramp(t,1.08,1.36));
    ctx.save();
    ctx.beginPath();
    ctx.rect(-160,-230,320,230);
    ctx.clip();
    ctx.translate(look*7, 156*(1-rise)-lift);
    shape("M-34 50 Q-47 21 -25 -2 L-16 -26 L16 -26 L25 -2 Q47 21 34 50Z", fur, ink);
    ctx.translate(0,60);
    head(.14*look+.045*rest, blink);
    ctx.restore();
    dot(0,0,54*rise,4*rise,"#507aa435");
    for (const side of [-1,1]) {
      const offset = side < 0 ? 0 : .14;
      const grip = ramp(t,.04+offset,.32+offset)-ramp(t,5.52+offset,5.85+offset);
      if (grip <= 0) continue;
      ctx.save();
      ctx.translate(side*(31-6*rest),-2*grip);
      ctx.scale(grip,grip);
      ctx.rotate(side*.12);
      dot(0,6,15,10,"#6f8fac42");
      shape("M-14 0 C-14 -17 10 -20 14 -4 Q17 13 3 14 C-8 16 -14 10 -14 0Z",fur,ink,2.3);
      dot(-6,-7,3.2,2,"#e6fbff");
      ctx.restore();
    }
  }

  // Outline all limbs first, then fill across the joints for a single silhouette.
  function embrace(open: number, hold: number, tilt: number, blink: number, wink: number, squash: number) {
    const x = 11+24*open-24*hold;
    const y = 13-20*open-23*hold;
    ctx.save();
    ctx.scale(1+squash*.36,1-squash);
    for (const outline of [true,false]) {
      ctx.beginPath();
      ctx.moveTo(-16,-68);
      ctx.bezierCurveTo(-33,-53,-31,-20,-24,-10);
      ctx.bezierCurveTo(-15,-1,15,-1,24,-10);
      ctx.bezierCurveTo(31,-20,33,-53,16,-68);
      ctx.closePath();
      for (const side of [-1,1]) {
        ctx.save();
        ctx.translate(side*12,-18);
        ctx.rotate(-side*.14);
        const tip = side*2;
        ctx.moveTo(-11,-4);
        ctx.bezierCurveTo(-12,5,tip-14,9,tip-9,15);
        ctx.bezierCurveTo(tip-5,22,tip+10,20,tip+11,11);
        ctx.lineTo(11,-3);
        ctx.closePath();
        ctx.restore();
      }
      if (outline) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 4.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = fur;
        ctx.fill();
      }
      for (const side of [-1,1]) {
        ctx.save();
        ctx.scale(side,1);
        ctx.translate(21,-49);
        ctx.beginPath();
        ctx.moveTo(-6,7);
        ctx.bezierCurveTo(0,14,x-8,y+12,x+1,y+10);
        ctx.bezierCurveTo(x+16,y+8,x+12,y-11,x+1,y-11);
        ctx.bezierCurveTo(x-5,y-12,3,-9,-4,-8);
        ctx.closePath();
        if (outline) ctx.stroke();
        else ctx.fill();
        ctx.restore();
      }
    }
    head(tilt, blink, wink);
    if (hold > .01) for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      ctx.globalAlpha = hold;
      ctx.translate(21+x,-49+y);
      ctx.rotate(-.18);
      shape("M14 8 Q6 15 -3 10 C-14 6 -12 -10 -2 -12 Q9 -14 11 -4",fur,ink);
      dot(-3,-6,2.7,1.7,"white");
      ctx.restore();
    }
    ctx.restore();
  }

  let hugBegan = 0;
  let previous: Pose["motion"] | undefined;
  return ({ at, motion, direction, progress: t }: Pose, ms: number, scale: number) => {
    if (motion === "hug" && previous !== "hug") hugBegan = ms;
    previous = motion;
    canvas.style.transform = "translate3d(" + (at[0]/scale - 160*unit) + "px," + (at[1]/scale - 254*unit) + "px,0)";
    ctx.setTransform(resolution,0,0,resolution,160*resolution,254*resolution);
    ctx.clearRect(-160,-254,320,320);
    ctx.lineCap = ctx.lineJoin = "round";
    if (motion === "peek") {
      // Keep the ears inside the work area on tightly spaced window frames.
      const fit = Math.min(1, at[1] / (scale * unit * 186));
      ctx.scale(fit, fit);
      peek(t*6);
    } else if (motion === "duck") {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-160,-225,320,225);
      ctx.clip();
      ctx.translate(0,205*ramp(t,0,1));
      sprite(3,0);
      ctx.restore();
    } else if (motion === "run") {
      sprite(direction < 0 ? 2 : 1, Math.floor(ms / 105) % 8);
    } else if (motion === "jump" || motion === "fall") {
      ctx.rotate(direction * .13 * Math.sin(t * Math.PI * 2));
      sprite(3, t > .2 && t < .8 ? 2 : 0);
    } else if (motion === "look") {
      ctx.rotate(.10 * direction);
      ctx.scale(1, 1 - .15 * t*t);
      sprite(0, 2);
    } else if (motion === "land" || motion === "startle") {
      const recoil = Math.sin(t*Math.PI);
      embrace(recoil,0,.15*recoil,0,0,.2*recoil);
      if (motion === "startle") symbol("!",65,-136);
    } else {
      const age = (ms-hugBegan)/1000;
      const sleep = motion === "sleep";
      const release = motion === "release";
      const reach = motion === "reach";
      const hold = reach ? 0 : sleep ? 1 : release ? 1-ramp(t,0,.75) : ramp(t,0,1);
      const open = reach ? ramp(t,0,1) : release ? ramp(t,0,.75)-ramp(t,.75,1) : 1-hold;
      const wink = ramp(age,.56,.72)-ramp(age,1.1,1.29);
      const cycle = age % 4;
      const blink = sleep ? 1 : ramp(cycle,1.84,1.93)-ramp(cycle,1.93,2.04);
      const squash = reach ? .09*Math.sin(t*Math.PI) : .012*Math.sin(ms/200);
      embrace(open,hold,.11*hold*Math.sin(age*3)-.09*open,blink,wink,squash);
      if (motion === "hug" && age > .53 && age < 1.92) {
        ctx.save();
        ctx.translate(76,-151-35*(age-.53));
        ctx.globalAlpha = ramp(age,.53,.93)-ramp(age,.93,1.92);
        shape("M0 0 C-32 -23 -8 -35 0 -23 C8 -35 32 -23 0 0","#ff779a","#fff",2);
        ctx.restore();
      }
      if (sleep) symbol("z Z",58,-145);
    }
  };
}
