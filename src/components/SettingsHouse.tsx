import { convertFileSrc } from "@tauri-apps/api/core";
import { CloudRain, Heart, Moon, Sun, Sunrise, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { PetSummary } from "../lib/appTypes";
import { petStates } from "../lib/petStates";
import { availableStories, beds, houseLight, members, routines } from "../lib/lovelyHouse";
import type { Member, Pose } from "../lib/lovelyHouse";
import { useHouseParade } from "../hooks/useHouseParade";
import { usePetVisible } from "../hooks/useAppStore";
import { HouseLife, HousePropHotspots, HouseTools } from "./SettingsHouseLife";
import type { Scene } from "./SettingsHouseLife";
import { HouseHeadphones, HousePianist } from "./SettingsHouseMusic";
import { HousePanorama } from "./SettingsHousePanorama";
import { HouseBed, wakeSteps, wakeDuration } from "./SettingsHouseBed";
import { getClickGreeting, getMotionBubble } from "../lib/houseBubbles";
import { advanceDay, describe, startDay, tickMs, triggerProp } from "../lib/houseRoutines";
import type { HouseProp, Step } from "../lib/houseRoutines";
import "../house.css";
import "../houseRoutines.css";
import "../houseGestures.css";
import "../houseLife.css";
import "../houseDepth.css";
import "../houseMotion.css";

// Outlines on the 1600 × 534 panorama. The same painting supplies every
// foreground crop, so zooming and changing the weather keep it aligned.
const furniture = [
  { depth: 59, points: "1010,294 1012,289 1019,287 1023,281 1030,278 1042,279 1042,290 1039,299 1031,303 1017,302 1011,300" },
  { depth: 72, points: "852,363 857,355 872,349 874,343 880,344 877,332 885,337 892,332 894,328 897,333 909,340 914,337 912,345 923,344 923,337 915,338 915,331 904,327 906,317 915,309 923,301 934,299 946,304 950,309 956,309 964,320 960,330 972,332 972,343 988,342 1000,348 1014,355 1018,361 1017,371 1004,378 984,384 953,388 921,388 885,385 859,378 852,371" },
  { depth: 75, points: "515,352 531,338 568,334 647,335 667,336 692,347 696,357 691,373 672,381 672,396 634,407 633,387 570,387 529,377" },
  { depth: 64, points: "523,320 527,306 539,298 554,298 566,307 567,336 559,340 555,313 543,310 537,315 540,337 526,344" },
  { depth: 65, points: "649,337 650,314 657,305 667,301 682,302 692,311 694,325 686,344 677,340 682,318 675,312 664,315 662,337" },
  { depth: 83, points: "519,365 546,376 587,381 590,403 580,416 570,438 574,444 593,440 606,434 622,440 642,444 647,437 635,421 620,408 621,384 661,380 690,370 694,354 695,368 679,383 675,395 635,407 624,389 574,389 540,382 519,373" },
  { depth: 85, points: "482,334 491,329 507,333 517,346 523,385 547,387 566,395 569,403 564,414 570,446 563,450 556,439 521,446 520,458 513,458 514,442 495,438 492,447 486,445 493,408 487,399 488,389 492,388 480,347" },
  { depth: 85, points: "656,399 661,393 691,386 700,348 713,334 728,329 737,334 741,346 728,390 733,394 731,405 727,409 735,444 728,447 724,439 708,442 709,457 701,458 699,445 663,438 661,450 655,448 660,412 656,408" },
  { depth: 76, points: "855,367 878,378 901,383 960,386 1006,378 1017,367 1016,378 1010,382 1011,392 1005,392 1001,383 1000,404 992,404 990,385 882,387 870,386 869,402 861,402 861,380 854,374" },
].map(({ depth, points }) => ({
  zIndex: depth,
  clipPath: "polygon(" + points.split(" ").map(pair => {
    const [x, y] = pair.split(",").map(Number);
    return x / 16 + "% " + y / 5.34 + "%";
  }).join(",") + ")",
}));

function Item({ index }: { index: number }) {
  return <i aria-hidden="true" className="house-item" style={{
    backgroundPosition: `${index % 4 * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`,
  }} />;
}


function Handheld() {
  return <svg aria-hidden="true" className="house-handheld" viewBox="0 0 120 54">
    <g fill="#88cebf" stroke="#467e7d" strokeWidth="3">
      <ellipse cx="7" cy="26" rx="14" ry="12" />
      <ellipse cx="113" cy="26" rx="14" ry="12" />
    </g>
    <g stroke="#385c62" strokeWidth="2.7" strokeLinejoin="round">
      <rect x="2" y="6" width="116" height="46" rx="14" fill="#598785" />
      <rect x="2" y="3" width="116" height="45" rx="14" fill="#bceadb" />
      <path d="M21 4V47 M99 4V47" stroke="#76b1a4" />
      <path d="M47 10h26" strokeLinecap="round" strokeDasharray="2 4" />
      <path d="M60 36C37 23 56 17 60 25C65 17 82 23 60 36" fill="#fff4ea" stroke="none" />
      <path d="M7 13Q11 8 16 9 M104 9Q110 8 113 13" stroke="#fff" fill="none" />
    </g>
  </svg>;
}

function Sprite({ pet, row, resident }: { pet: PetSummary; row: number; resident?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const idle = resident && row === 0;
  useEffect(() => {
    const node = ref.current;
    if (!idle || !node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const frames = ["mively", "jively", "tzuvely"].includes(pet.slug) ? [0, 2, 3, 3, 4, 0] : [0, 3, 3, 0];
    let timer: number;
    let blink: Animation | undefined;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!document.hidden && !reduced.matches) {
          blink = node.animate(frames.map(frame => ({
            backgroundPositionX: frame * 100 / (pet.gridColumns - 1) + "%",
            easing: "steps(1, end)",
          })), { duration: 205, iterations: Math.random() < .13 ? 2 : 1 });
        }
        schedule();
      }, 3000 + Math.random() * 4000);
    }
    schedule();
    return () => { window.clearTimeout(timer); blink?.cancel(); };
  }, [idle, pet.slug, pet.gridColumns]);
  const animation = petStates[row];
  const src = /^(https?:|asset:|blob:|data:|\/)/i.test(pet.spritePath)
    ? pet.spritePath : convertFileSrc(pet.spritePath);
  return <i ref={ref} key={row} data-idle={idle} className="house-sprite" aria-hidden="true" style={{
    backgroundImage: `url("${src}")`,
    backgroundSize: `${pet.gridColumns * 100}% ${pet.gridRows * 100}%`,
    backgroundPositionY: `${row * 100 / (pet.gridRows - 1)}%`,
    "--sprite-mask": resident ? `url("${src}")` : undefined,
    "--sprite-size": `${pet.gridColumns * 100}% ${pet.gridRows * 100}%`,
    "--sprite-row": `${row * 100 / (pet.gridRows - 1)}%`,
    "--last": `${(animation.frames - 1) * 100 / (pet.gridColumns - 1)}%`,
    animationTimingFunction: `steps(${animation.frames}, jump-none)`,
    animationDuration: animation.durationMs + "ms",
  } as CSSProperties} />;
}

export function HouseCompanion({ pet, zh }: { pet?: PetSummary; zh: boolean }) {
  if (!pet) return null;
  return <div className="house-companion">
    <Sprite pet={pet} row={0} />
    <span><strong>{pet.displayName}</strong>{zh ? "桌面陪伴中" : "On desktop"}</span>
  </div>;
}

function Resident({ pet, zh, pose, picked, away, disabled, glance, choose }: {
  pet: PetSummary;
  zh: boolean;
  pose: Pose | Step;
  picked: boolean;
  away: boolean;
  disabled: boolean;
  glance?: -1 | 1;
  choose: () => void;
}) {
  const auto = "duration" in pose;
  const travelling = auto && (pose.row === 1 || pose.row === 2);
  const label = auto && pose.motion === "tuck" && pose.bed
    ? (zh ? "正在整理 " + pose.bed.toUpperCase() + " 的被子" : "Making " + pose.bed.toUpperCase() + "’s bed")
    : auto ? describe(pose, zh) : undefined;
  const previous = useRef(pose);
  const [walk, setWalk] = useState(0);
  useEffect(() => {
    const dx = pose.x - previous.current.x;
    const dy = pose.y - previous.current.y;
    previous.current = pose;
    if (travelling || Math.abs(dx) + Math.abs(dy) < 3) {
      setWalk(0);
      return;
    }
    setWalk(dx < 0 ? 2 : 1);
    const timer = window.setTimeout(() => setWalk(0), 1150);
    return () => clearTimeout(timer);
  }, [pose.x, pose.y, travelling]);

  const moving = away ? 1 : travelling ? pose.row : walk;
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (moving || pose.motion !== "stepTurn") {
      setStep(0);
      return;
    }
    const id = window.setInterval(() => setStep(n => (n + 1) % 4), 450);
    return () => clearInterval(id);
  }, [moving, pose.motion]);
  const index = members.indexOf(pet.slug as Member);
  const [reaction, setReaction] = useState(0);
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null);
  const bubbleSeq = useRef(0);
  const back = ["mirror", "draw", "tuck", "record", "fridge", "water", "pet"].includes(pose.motion);
  const frame = moving ? undefined : back ? "back" : pose.motion === "slump" ? "down"
    : ["hug", "full", "sofa"].includes(pose.motion) ? "snuggle" : undefined;
  const motion = moving && !["leap", "mount", "dismount"].includes(pose.motion) ? "walk" : pose.motion;
  const body = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = body.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const settle = node.animate([{ scale: "1.018 .968" }, { scale: ".99 1.015" }, { scale: "1" }],
      { duration: 260, easing: "ease-out" });
    return () => settle.cancel();
  }, [motion]);
  useEffect(() => {
    if (moving || away) return;
    const text = getMotionBubble(motion, zh);
    if (!text) return;
    const key = ++bubbleSeq.current;
    setBubble({ text, key });
    const timer = window.setTimeout(() => {
      setBubble((cur) => (cur?.key === key ? null : cur));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [motion, moving, away, zh]);
  const stepRow = pose.motion === "stepTurn" ? [2, 0, 1, 3][step] : pose.row;
  return (
    <button type="button" className="house-resident"
      aria-description={label} title={label}
      style={{ "--breath": (3 + index * .13) + "s", "--phase": -index * .73 + "s",
        "--love": ["#64bded","#96c23c","#ff6198","#bb8cd9","#ffab42","#44bba5","#ffbb81","#ff6265","#849fff"][index],
        left: pose.x + "%", top: pose.y + "%", zIndex: Math.round(pose.y),
        "--sun-x": -(pose.x + pose.y * .16) + "cqw",
        "--sun-strength": Math.max(0, Math.min(1, (pose.y - 60) / 24, (pose.x - 28) / 10)),
        width: (4.05 + pose.y * .017) + "%",
        transitionDuration: travelling ? pose.duration * tickMs + "ms" : undefined,
        transitionTimingFunction: travelling ? "linear" : undefined } as CSSProperties}
      data-member={pet.slug} data-glance={glance ?? undefined} aria-label={pet.displayName} aria-pressed={picked}
      disabled={disabled} onClick={() => {
        const nextCount = reaction + 1;
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          body.current?.animate([
            { scale: "1" }, { scale: "1.06 .94", offset: .24 },
            { scale: ".97 1.05", offset: .56 }, { scale: "1" },
          ], { duration: 430, easing: "ease-in-out" });
        }
        setReaction(nextCount);
        const key = ++bubbleSeq.current;
        setBubble({
          text: getClickGreeting(pet.slug as Member, nextCount - 1, zh),
          key,
        });
        window.setTimeout(() => {
          setBubble((cur) => (cur?.key === key ? null : cur));
        }, 2300);
        choose();
      }}>
      {reaction > 0 && <i className="house-love" key={reaction} aria-hidden="true">♥</i>}
      {bubble && (
        <em className="house-bubble" key={bubble.key} aria-hidden="true">
          {bubble.text}
        </em>
      )}
      <span ref={body} data-bite={auto ? pose.bite : undefined} key={motion} data-motion={motion}>
        {motion === "keys" ? <HousePianist /> : frame ? <i aria-hidden="true" className="gesture-frame" data-frame={frame} style={{
          backgroundPosition: [5, 48, 91][index % 3] + "% " + [3, 48, 93][Math.floor(index / 3)] + "%",
        }} /> : <Sprite resident pet={pet} row={moving || stepRow} />}
        {!moving && ["snack", "hug"].includes(pose.motion) &&
          <i className="gesture-paws" aria-hidden="true"><i /><i /></i>}
        {!moving && pose.motion === "draw" && <i className="gesture-brush" aria-hidden="true" />}
        {(!moving || travelling) && pose.item !== undefined && !["draw", "keys"].includes(pose.motion) &&
          (pose.item === 5 ? <Handheld /> : pose.item === 12 ? <HouseHeadphones member={members[index]} rear={back} /> : <Item index={pose.item} />)}

        {!moving && ["hug","shy","tuck","full","admire","bloom"].includes(pose.motion) && <Heart fill="#ff84ad" stroke="white" />}
      </span>
    </button>
  );
}

interface HouseProps {
  pets: PetSummary[];
  currentId: string;
  onSelect: (pet: PetSummary) => Promise<void>;
  busy: boolean;
  zh: boolean;
}

export function SettingsHouse({ pets, currentId, onSelect, busy, zh }: HouseProps) {
  const home = members.filter(slug => pets.some(p => p.builtIn && p.slug === slug && p.id !== currentId));
  const [picked, setPicked] = useState<Member>();
  const chooser = useRef<HTMLDialogElement>(null);
  const [day, setDay] = useState(() => startDay(home));
  const [now, setNow] = useState(() => new Date());
  const { away, calling, gather } = useHouseParade();
  const visible = usePetVisible(true);
  const selected = picked && home.includes(picked) ? picked : undefined;
  const hour = now.getHours();
  const [mode, setMode] = useState<Scene>("auto");
  const [explore, setExplore] = useState(false);
  const [lampOn, setLampOn] = useState(true);
  const [propPulse, setPropPulse] = useState<{ kind: "lamp" | HouseProp; seq: number } | null>(null);
  const [propNotice, setPropNotice] = useState<string | null>(null);
  const [glancer, setGlancer] = useState<{ member: Member; dir: -1 | 1 } | null>(null);
  const propSeq = useRef(0);
  const light = mode === "auto" ? houseLight(hour) : mode;
  const night = light === "night";
  const [wakeTimes, setWakeTimes] = useState<Partial<Record<Member, number>>>({});
  const [tick, setTick] = useState(Date.now);
  useEffect(() => {
    if (!Object.keys(wakeTimes).length) return;
    const next = Math.min(...Object.values(wakeTimes)
      .flatMap(start => [...wakeSteps, 30000].map(offset => start + offset))
      .filter(time => time > tick));
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => setTick(Date.now()), Math.max(0, next - Date.now()));
    return () => clearTimeout(timer);
  }, [night, wakeTimes, tick]);

  function wake(member: Member) {
    const time = Date.now();
    setTick(time);
    setWakeTimes(previous => ({ ...previous, [member]: time }));
  }

  const waking = Object.values(wakeTimes).some(start => tick - start < wakeDuration);

  const ClockIcon = light === "rain" ? CloudRain : light === "night" ? Moon : light === "day" ? Sun : Sunrise;

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 6000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setPicked(undefined);
    setWakeTimes({});
  }, [currentId, away, night]);


  const roster = home.join(",");
  const paused = night || calling || away;
  const lively = light === "day";
  const story = !paused && lively && !explore
    ? availableStories(home).find(group => Object.keys(group.cast).every(id => day[id as Member]?.steps[0].story === group))
    : undefined;
  useEffect(() => {
    const ids = roster.split(",");
    const residents = members.filter(id => ids.includes(id));
    setDay(previous => {
      const next = startDay(residents);
      for (const id of residents) {
        if (!night && previous[id]) next[id]!.rumpled = previous[id]!.rumpled;
      }
      return next;
    });
  }, [roster, night, lively]);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setDay(previous => advanceDay(previous, Math.random, lively));
    }, tickMs);
    return () => clearInterval(timer);
  }, [paused, lively]);

  function place(slug: Member): Pose | Step {
    const start = wakeTimes[slug];
    if (night || (start && tick - start < wakeDuration)) return beds[slug];
    const routine = routines[slug];
    const normal = day[slug]?.steps[0] ?? routine[0];
    if (calling || away) return normal;
    if (!lively && ("story" in normal || normal.motion === "dance")) {
      return { x: normal.x, y: normal.y, row: 0, motion: "idle" };
    }
    return normal;
  }

  const focus = explore || away || calling ? 0
    : night || waking ? 1 : 2;
  const occupants = members.map(slug => ({slug, pet: pets.find(p => p.builtIn && p.slug === slug && p.id !== currentId), pose: place(slug)}));
  const active = (motion: string) => occupants.some(({pet, pose}) => pet && pose.motion === motion);
  const task = day.jeongvely?.steps[0];
  const making = task?.motion === "tuck" ? task.bed : undefined;
  const mirrorPet = occupants.find(o => o.slug === "navely")?.pet;
  const companion = pets.find(p => p.builtIn && p.slug === selected);

  function showPropFeedback(kind: "lamp" | HouseProp, message: string, durationMs = 2600) {
    const seq = ++propSeq.current;
    setPropPulse({ kind, seq });
    setPropNotice(message);
    window.setTimeout(() => {
      setPropPulse((cur) => (cur?.seq === seq ? null : cur));
      setPropNotice((cur) => (cur === message ? null : cur));
    }, durationMs);
  }

  function handleToggleLamp() {
    const next = !lampOn;
    setLampOn(next);
    showPropFeedback(
      "lamp",
      next
        ? zh ? "打开了小屋暖灯 ✨" : "Warm house lamps on ✨"
        : zh ? "关掉了暖灯，看看窗外星光" : "Lamps off — cozy starlight mode",
      2000,
    );
  }

  function handleTriggerProp(prop: HouseProp) {
    if (paused) {
      showPropFeedback(
        prop,
        zh ? "夜深啦，大家都在乖乖睡觉呢" : "Shh, everyone is sleeping",
        2000,
      );
      return;
    }
    const result = triggerProp(day, prop);
    if (result.actor) {
      setDay(result.day);
      const who = result.actor.toUpperCase();
      const msg =
        prop === "fridge"
          ? zh ? `${who} 闻到草莓蛋糕香味跑过来了！` : `${who} headed to the fridge!`
          : prop === "record"
            ? zh ? `${who} 放起了黑胶唱片 ♪` : `${who} put on a vinyl record ♪`
            : zh ? `${who} 过来摸摸阳台小狗啦` : `${who} came to pet the puppy`;
      showPropFeedback(prop, msg, prop === "record" ? 4000 : 2800);
    } else {
      const msg =
        prop === "fridge"
          ? zh ? "冰箱里冰着草莓蛋糕~" : "Strawberry cake is chilling inside~"
          : prop === "record"
            ? zh ? "唱片轻轻转动起来 ♪" : "The vinyl gently spins ♪"
            : zh ? "小狗在阳台上摇了摇尾巴 ♥" : "The puppy wagged its tail ♥";
      showPropFeedback(prop, msg, 2400);
    }
  }

  function triggerNeighborGlance(clicked: Member) {
    const clickedPose = occupants.find(o => o.slug === clicked)?.pose;
    if (!clickedPose) return;
    let nearest: { member: Member; dist: number; dir: -1 | 1 } | null = null;
    for (const o of occupants) {
      if (!o.pet || o.slug === clicked || o.pose.motion === "sleep") continue;
      const dist = Math.hypot(o.pose.x - clickedPose.x, o.pose.y - clickedPose.y);
      if (dist < 22 && (!nearest || dist < nearest.dist)) {
        nearest = { member: o.slug, dist, dir: clickedPose.x < o.pose.x ? -1 : 1 };
      }
    }
    if (nearest) {
      const target = { member: nearest.member, dir: nearest.dir };
      setGlancer(target);
      window.setTimeout(() => {
        setGlancer((cur) => (cur?.member === target.member ? null : cur));
      }, 1500);
    }
  }

  return <div className="house">
    <header>
      <h2 id="settings-section-panel-heading">{zh ? "Lovely 小屋" : "Lovely House"}</h2>
      <HouseTools {...{zh, mode, setMode, explore, setExplore}} />
      <time><ClockIcon size={19} />{now.toLocaleTimeString("en-GB", {hour:"2-digit",minute:"2-digit"})}</time>
    </header>
    <HousePanorama zh={zh} focus={focus} status={away ? (zh ? "大家出门集合啦！" : "Out on parade!")
          : calling ? (zh ? "集合啦！" : "Gather round!")
          : story ? story.name + " · " + (zh ? story.zh : story.en)
          : propNotice}>
    <div className="house-room" data-story={story?.name} data-light={light} data-lamp={lampOn ? "on" : "off"} data-away={away} data-paused={paused}>
      <HouseLife {...{light, now, zh, explore}} photo={members.map(slug => {
        const member = pets.find(p => p.builtIn && p.slug === slug);
        return member && <Sprite key={slug} pet={member} row={0} />;
      })} />
      {!explore && !away && !calling && (
        <HousePropHotspots
          zh={zh}
          lampOn={lampOn}
          propPulse={propPulse}
          onToggleLamp={handleToggleLamp}
          onTriggerProp={handleTriggerProp}
        />
      )}
      {furniture.map((style, i) => <div aria-hidden="true" className="house-furniture" key={i} style={style} />)}

      {active("mirror") && <div aria-hidden="true" className="gesture-reflection">
        {mirrorPet && <Sprite pet={mirrorPet} row={3} />}
      </div>}
      {(active("record") || propPulse?.kind === "record") && <div aria-hidden="true" className="gesture-disc" />}
      {(active("draw") || active("show")) && <svg aria-hidden="true" className="gesture-paint" viewBox="0 0 60 75">
        <path d="M30 56 C8 43 4 23 18 22 Q26 21 30 30 Q37 17 45 24 C58 35 46 46 30 56Z" />
      </svg>}
      {(active("fridge") || active("take") || propPulse?.kind === "fridge") && <div className="house-fridge" aria-hidden="true">
        {(active("fridge") || propPulse?.kind === "fridge") && <Item index={2} />}<i /><i />
      </div>}
      {(active("water") || active("bloom") || propPulse?.kind === "puppy") && <div className="house-blossoms" aria-hidden="true">
        <i /><i /><i />
      </div>}
      {active("show") && <div aria-hidden="true" className="house-canvas-glint" />}
      {occupants.map(({slug, pet, pose}) => {
        const inBed = pet && !away && pose.motion === "sleep";
        const start = wakeTimes[slug];
        const age = start && tick - start < 30000 ? tick - start : -1;
        return <HouseBed key={slug} slug={slug} zh={zh} selected={selected === slug}
          covers={night ? undefined : making === slug ? "smoothing" : day[slug]?.rumpled ? "rumpled" : undefined}
          age={inBed ? age : undefined} disabled={calling || away}
          onClick={() => {
            if (age < 0) wake(slug);
            setPicked(slug);
          }}>
          {inBed && age >= 0 && <Sprite pet={pet} row={age < wakeDuration ? 4 : 0} />}
        </HouseBed>;
      })}
      {occupants.map(({slug, pet, pose}) => {
        if (!pet || (pose.motion === "sleep" && !away)) return null;
        return <Resident key={slug} zh={zh} pet={pet} pose={pose} picked={selected === slug}
          away={away} disabled={away || calling}
          glance={glancer?.member === slug ? glancer.dir : undefined}
          choose={() => {
            triggerNeighborGlance(slug);
            setPicked(selected !== slug ? slug : undefined);
          }} />;
      })}
    </div>
    </HousePanorama>
    <div className="house-actions">
      <button disabled={!visible || away || calling || home.length < 8} onClick={() => {
        setExplore(false);
        gather();
      }}><UsersRound size={21} />{zh ? "九人集合" : "Parade"}</button>
      <button disabled={busy || away || calling || !home.length}
        onClick={() => companion ? void onSelect(companion) : chooser.current?.showModal()}>
        <Heart size={20} fill="#ff98b9" stroke="#bc507a" />
        {companion ? (zh ? "让 " + companion.displayName + " 陪我" : "Choose " + companion.displayName)
          : (zh ? "让谁来陪我" : "Choose a companion")}
      </button>
    </div>
    <dialog className="house-chooser" ref={chooser} aria-labelledby="house-choose-title">
      <h3 id="house-choose-title">{zh ? "让谁来陪我" : "Choose a companion"}</h3>
      <div>{occupants.map(({ slug, pet }) => pet &&
        <button key={slug} disabled={busy || calling || away} onClick={() => {
          chooser.current?.close();
          void onSelect(pet);
        }}><Sprite pet={pet} row={0} />{pet.displayName}</button>)}</div>
      <button onClick={() => chooser.current?.close()}>{zh ? "取消" : "Cancel"}</button>
    </dialog>
  </div>;
}
