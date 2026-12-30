// Generates warm, copyright-free Lo-fi / City Pop instrumental BGM (48s, 44.1kHz stereo WAV)
// plus two soft, pleasant UI SFX (ui-pop.wav, ui-tick.wav) for TwicePal promo video.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const SAMPLE_RATE = 44100;

function writeWavStereo(filePath, left, right) {
  const numSamples = left.length;
  const dataBytes = numSamples * 4; // 16-bit stereo = 4 bytes per frame
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
  }
  writeFileSync(filePath, buf);
}

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Deterministic PRNG for soft lo-fi hi-hat/snare noise
let seed = 1337;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// 1. Warm Lo-fi City Pop BGM (108 BPM, 48 seconds)
function generateBgm(outPath) {
  const durationSec = 48;
  const totalSamples = Math.floor(SAMPLE_RATE * durationSec);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const bpm = 108;
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;

  // Dreamy City Pop / K-pop chill progression: Fmaj7 -> Em7 -> Dm7 -> G13 -> Cmaj7 -> Am7 -> Dm7 -> G9
  const chords = [
    { bass: 41, notes: [57, 60, 64, 69] }, // Fmaj7
    { bass: 40, notes: [55, 59, 62, 67] }, // Em7
    { bass: 38, notes: [57, 60, 64, 65] }, // Dm9
    { bass: 43, notes: [59, 62, 65, 69] }, // G9
    { bass: 48, notes: [59, 64, 67, 71] }, // Cmaj7
    { bass: 45, notes: [55, 60, 64, 67] }, // Am7
    { bass: 38, notes: [57, 60, 64, 69] }, // Dm9
    { bass: 43, notes: [59, 62, 65, 67] }, // G7
  ];

  // Cute sparkling bell arpeggio notes (pentatonic)
  const arpPattern = [72, 76, 79, 84, 79, 76, 74, 79];

  // Low-pass filter state for warm lo-fi tone
  let lpL = 0;
  let lpR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const barFloat = t / barSec;
    const barIdx = Math.floor(barFloat);
    const barPos = barFloat - barIdx; // 0..1 within bar
    const beatInBar = barPos * 4; // 0..4
    const beatIdx = Math.floor(beatInBar);
    const beatFrac = beatInBar - beatIdx;
    const eighthFloat = beatInBar * 2;
    const eighthIdx = Math.floor(eighthFloat);
    const eighthFrac = eighthFloat - eighthIdx;

    const chord = chords[barIdx % chords.length];

    // Intro energy ramp: first 2.75s (pain-point hook) stays gentle & atmospheric,
    // then full groove kicks in cleanly at 2.75s when TwicePal logo reveals!
    const grooveMix = t < 2.65 ? 0.15 : Math.min(1, (t - 2.65) / 0.35);

    // --- Warm Rhodes Electric Piano Chord ---
    const chordEnv =
      Math.min(1, barPos * 28) * Math.exp(-barPos * 1.45) * 0.85 + 0.15;
    let epL = 0;
    let epR = 0;
    for (let n = 0; n < chord.notes.length; n++) {
      const hz = midiToHz(chord.notes[n]);
      const pan = -0.35 + (n / (chord.notes.length - 1)) * 0.7;
      // Warm fundamental + gentle 2nd/3rd Rhodes tine shimmer
      const tone =
        Math.sin(2 * Math.PI * hz * t) * 0.72 +
        Math.sin(2 * Math.PI * hz * 2 * t) * 0.18 * Math.exp(-barPos * 4) +
        Math.sin(2 * Math.PI * hz * 3 * t) * 0.06 * Math.exp(-barPos * 8);
      const tremolo = 1 + 0.08 * Math.sin(2 * Math.PI * 3.8 * t);
      const s = tone * chordEnv * tremolo * 0.11;
      epL += s * (1 - pan * 0.45);
      epR += s * (1 + pan * 0.45);
    }

    // --- Soft Round Sub-Bass (plays on beat 0 and 2.5) ---
    let bass = 0;
    const bFreq = midiToHz(chord.bass);
    const bassHit1 = Math.exp(-beatInBar * 2.2);
    const bassHit2 = beatInBar >= 2.5 ? Math.exp(-(beatInBar - 2.5) * 3.2) : 0;
    const bassEnv = Math.min(1, bassHit1 + bassHit2 * 0.75);
    bass =
      (Math.sin(2 * Math.PI * bFreq * t) * 0.8 +
        Math.sin(2 * Math.PI * bFreq * 2 * t) * 0.2) *
      bassEnv *
      0.22 *
      grooveMix;

    // --- Sparkling City-Pop Pluck Arp (every 8th note, subtle) ---
    const arpMidi = arpPattern[(barIdx * 2 + eighthIdx) % arpPattern.length];
    const arpHz = midiToHz(arpMidi);
    const arpEnv = Math.exp(-eighthFrac * 7.5);
    const arpGate = eighthIdx % 2 === 0 || eighthIdx === 5 ? 1 : 0.45;
    const arp =
      Math.sin(2 * Math.PI * arpHz * t) *
      arpEnv *
      arpGate *
      0.048 *
      grooveMix;
    const arpPan = Math.sin(t * 1.4) * 0.45;

    // --- Soft Lo-fi Kick (beat 0 & beat 2.5) ---
    let kick = 0;
    if (beatInBar < 0.22) {
      const kt = beatInBar * beatSec;
      const kFreq = 52 + 95 * Math.exp(-kt * 32);
      kick = Math.sin(2 * Math.PI * kFreq * kt) * Math.exp(-kt * 16) * 0.28;
    } else if (beatInBar >= 2.5 && beatInBar < 2.72) {
      const kt = (beatInBar - 2.5) * beatSec;
      const kFreq = 52 + 88 * Math.exp(-kt * 32);
      kick = Math.sin(2 * Math.PI * kFreq * kt) * Math.exp(-kt * 16) * 0.22;
    }
    kick *= grooveMix;

    // --- Soft Brushed Rim/Snare (beat 1 & beat 3) ---
    let snare = 0;
    if ((beatIdx === 1 || beatIdx === 3) && beatFrac < 0.14) {
      const st = beatFrac * beatSec;
      const noise = (rand() * 2 - 1) * Math.exp(-st * 42);
      const body = Math.sin(2 * Math.PI * 210 * st) * Math.exp(-st * 50);
      snare = (noise * 0.12 + body * 0.08) * grooveMix;
    }

    // --- Gentle Lo-fi Shaker/Hat (8th notes) ---
    let hat = 0;
    if (eighthFrac < 0.08) {
      const ht = eighthFrac * (beatSec / 2);
      const accent = eighthIdx % 2 === 0 ? 1 : 0.55;
      hat = (rand() * 2 - 1) * Math.exp(-ht * 95) * 0.032 * accent * grooveMix;
    }

    // Mix + Master Fade In/Out
    let mixL = epL + bass + arp * (1 - arpPan) + kick + snare + hat * 0.9;
    let mixR = epR + bass + arp * (1 + arpPan) + kick + snare + hat * 1.1;

    // One-pole low-pass for cozy lo-fi warmth (~4.8 kHz feel)
    const alpha = 0.42;
    lpL += alpha * (mixL - lpL);
    lpR += alpha * (mixR - lpR);

    const fadeIn = Math.min(1, t / 0.6);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 2.2));
    const master = fadeIn * fadeOut * 0.92;

    left[i] = Math.tanh(lpL * master * 1.15);
    right[i] = Math.tanh(lpR * master * 1.15);
  }

  writeWavStereo(outPath, left, right);
}

// 2. Soft Bubble Pop UI SFX (180ms)
function generateUiPop(outPath) {
  const n = Math.floor(SAMPLE_RATE * 0.18);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 420 + 520 * Math.min(1, t / 0.075);
    const env = Math.sin(Math.min(1, t / 0.012) * (Math.PI / 2)) * Math.exp(-t * 28);
    const s = Math.sin(2 * Math.PI * freq * t) * env * 0.42;
    l[i] = s;
    r[i] = s;
  }
  writeWavStereo(outPath, l, r);
}

// 3. Soft Wooden Click / Key Tick SFX (90ms)
function generateUiTick(outPath) {
  const n = Math.floor(SAMPLE_RATE * 0.09);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.exp(-t * 68);
    const s =
      (Math.sin(2 * Math.PI * 760 * t) * 0.6 +
        Math.sin(2 * Math.PI * 1520 * t) * 0.25) *
      env *
      0.34;
    l[i] = s;
    r[i] = s;
  }
  writeWavStereo(outPath, l, r);
}

const outDir = resolve("public/sounds");
generateBgm(resolve(outDir, "bgm-lofi.wav"));
generateUiPop(resolve(outDir, "ui-pop.wav"));
generateUiTick(resolve(outDir, "ui-tick.wav"));
console.log("Generated bgm-lofi.wav, ui-pop.wav, ui-tick.wav successfully!");
