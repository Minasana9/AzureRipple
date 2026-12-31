import { convertFileSrc } from "@tauri-apps/api/core";
import { Heart, Moon, Sun, Sunrise, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { PetSummary } from "../lib/appTypes";
import { petStates } from "../lib/petStates";
import { activities, availableStories, beds, houseLight, members, routines, storyPose } from "../lib/lovelyHouse";
import type { Member, Pose } from "../lib/lovelyHouse";
import { useHouseParade } from "../hooks/useHouseParade";
import { usePetVisible } from "../hooks/useAppStore";
import "../house.css";

type Action = keyof typeof activities;
const choices = [
  ["feed", "投喂", "Feed", 2],
  ["cuddle", "互动", "Cuddle", 11],
  ["play", "玩耍", "Play", 5],
  ["sleep", "睡觉", "Sleep", -1],
] as const;

function Item({ index }: { index: number }) {
  return <i aria-hidden="true" className="house-item" style={{
    backgroundPosition: `${index % 4 * 100 / 3}% ${Math.floor(index / 4) * 100 / 3}%`,
  }} />;
}

function Sprite({ pet, row }: { pet: PetSummary; row: number }) {
  const animation = petStates[row];
  const src = /^(https?:|asset:|blob:|data:|\/)/i.test(pet.spritePath)
    ? pet.spritePath : convertFileSrc(pet.spritePath);
  return <i key={row} className="house-sprite" aria-hidden="true" style={{
    backgroundImage: `url("${src}")`,
    backgroundSize: `${pet.gridColumns * 100}% ${pet.gridRows * 100}%`,
    backgroundPositionY: `${row * 100 / (pet.gridRows - 1)}%`,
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

const wakeDuration = 2200;

function RestFrame({ member, waking }: { member: Member; waking: boolean }) {
  const index = members.indexOf(member);
  const row = Math.floor(index / 3);
  return <i aria-hidden="true" className="rest-frame" data-waking={waking} style={{
    "--col": [6, 49, 91][index % 3] + "%",
    "--row": [10, 49, 90][Math.floor(index / 3)] + "%",
    "--offset": -index * 1.7 + "s",
    "--x": [5, 48, 91][index % 3] + "%",
    "--push": [0, 43.8, 89.3][row] + "%",
    "--sit": [2.5, 48, 93][row] + "%",
  } as CSSProperties}>
    {waking && <><i className="wake-push" /><i className="wake-sit" /></>}
  </i>;
}

function Resident({ pet, pose, picked, away, disabled, choose, zh }: {
  zh: boolean;
  pet: PetSummary;
  pose: Pose;
  picked: boolean;
  away: boolean;
  disabled: boolean;
  choose: () => void;
}) {
  const previous = useRef(pose);
  const [walk, setWalk] = useState(0);
  useEffect(() => {
    const dx = pose.x - previous.current.x;
    const dy = pose.y - previous.current.y;
    previous.current = pose;
    if (Math.abs(dx) + Math.abs(dy) < 3) {
      setWalk(0);
      return;
    }
    setWalk(dx < 0 ? 2 : 1);
    const timer = window.setTimeout(() => setWalk(0), 1150);
    return () => clearTimeout(timer);
  }, [pose.x, pose.y]);

  const moving = away ? 1 : walk;
  const asleep = pose.motion === "sleep";
  const waking = pose.motion === "wake";
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (moving || pose.motion !== "stepTurn") {
      setStep(0);
      return;
    }
    const id = window.setInterval(() => setStep(n => (n + 1) % 4), 450);
    return () => clearInterval(id);
  }, [moving, pose.motion]);
  const stepRow = pose.motion === "stepTurn" ? [2, 0, 1, 3][step] : pose.row;
  return (
    <button type="button" className="house-resident"
      style={{ left: pose.x + "%", top: pose.y + "%", zIndex: pose.y }}
      aria-description={waking ? (zh ? "正在睡醒" : "Waking up") : asleep ? (zh ? "打瞌睡中，点击叫醒" : "Sleeping, click to wake") : undefined}
      data-member={pet.slug} aria-label={pet.displayName} aria-pressed={picked}
      disabled={disabled} onClick={choose}>
      <span key={moving || (waking ? "sway" : pose.motion)} style={waking ? { "--duration": wakeDuration + "ms" } as CSSProperties : undefined} data-motion={moving ? "walk" : pose.motion}>
        {(moving || !asleep) ? <Sprite pet={pet} row={moving || stepRow} /> : null}
        {!moving && waking && <i className="wake-rise"><Sprite pet={pet} row={3} /></i>}
        {!moving && (asleep || waking) &&
          <RestFrame member={pet.slug as Member} waking={waking} />}
        {!moving && pose.item !== undefined && <Item index={pose.item} />}

        {!moving && ["hug","shy","tuck"].includes(pose.motion) && <Heart fill="#ff84ad" stroke="white" />}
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
  const [action, setAction] = useState<Action>();
  const [beat, setBeat] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [scene, setScene] = useState<number>();
  const { away, calling, gather } = useHouseParade();
  const visible = usePetVisible(true);
  const cast = availableStories(home);
  const selected = picked && home.includes(picked) ? picked : undefined;
  const target = selected ?? home[0];
  const hour = now.getHours();
  const light = houseLight(hour);
  const night = light === "night";
  const [wakeTimes, setWakeTimes] = useState<Partial<Record<Member, number>>>({});
  const [tick, setTick] = useState(Date.now);
  useEffect(() => {
    if (!night || !Object.keys(wakeTimes).length) return;
    const next = Math.min(...Object.values(wakeTimes)
      .flatMap(start => [start + wakeDuration, start + 30000])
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

  const seq = scene ?? (!night && beat % 3 === 2 ? Math.floor(beat / 3) : undefined);
  const story = seq !== undefined && cast.length && !action && !calling && !away
    ? cast[seq % cast.length] : undefined;

  const ClockIcon = light === "night" ? Moon : light === "day" ? Sun : Sunrise;

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
      if (!document.hidden) setBeat(value => value + 1);
    }, 6000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setAction(undefined);
    setPicked(undefined);
    setScene(undefined);
    setWakeTimes({});
  }, [currentId, away, night]);

  useEffect(() => {
    if (!action && scene === undefined) return;
    const id = window.setTimeout(() => {
      setAction(undefined);
      setScene(undefined);
    }, action === "sleep" ? 12000 : 6500);
    return () => clearTimeout(id);
  }, [action, scene]);

  function place(slug: Member): Pose {
    if (calling && slug === "jively") return { ...routines.jively[2], x: 47, y: 79 };
    if (action && slug === target) {
      const activity = activities[action];
      return night ? { ...activity, x: beds[slug].x, y: beds[slug].y } : activity;
    }
    const part = story && storyPose(story, slug, night);
    if (part) return part;
    if (night) {
      const age = tick - (wakeTimes[slug] ?? 0);
      if (age >= 30000) return beds[slug];
      return { ...beds[slug], motion: age < wakeDuration ? "wake" : "sway", row: 0 };
    }
    if (story && slug === "chaevely") return routines.chaevely[1];
    if (story?.name === "2WICE" && slug === "movely") return routines.movely[2];
    const routine = routines[slug];
    // Stagger activity changes so only one group moves at a time.
    const slot = members.indexOf(slug);
    const normal = routine[(Math.floor((beat + slot % 3) / 3) + slot * 2) % routine.length];
    if (calling) return routine[0];
    if (story?.name === "MiSaMo" && slug === "navely") return routine[0];
    if (story?.name === "豆彩" && slug === "mively") return routine[0];
    if (action === "sleep" && slug === "jeongvely") return { ...normal, x: 11, y: 79 };
    if (action && Math.abs(normal.x - activities[action].x) < 10 &&
        Math.abs(normal.y - activities[action].y) < 14) {
      return { ...normal, x: 42, y: 87 };
    }
    return normal;
  }

  const companion = pets.find(p => p.builtIn && p.slug === selected);
  return <div className="house">
    <header>
      <h2 id="settings-section-panel-heading">{zh ? "Lovely 小屋" : "Lovely House"}</h2>
      <time><ClockIcon size={19} />{now.toLocaleTimeString("en-GB", {hour:"2-digit",minute:"2-digit"})}</time>
    </header>
    <div className="house-room" data-story={story?.name} data-light={light} data-away={away}>
      <div className="house-sky" aria-hidden="true" />
      <div className="house-illumination" aria-hidden="true" />
      <div className="house-status" role="status">
        {away ? (zh ? "大家出门集合啦！" : "Out on parade!")
          : calling ? (zh ? "集合啦！" : "Gather round!")
          : story ? story.name + " · " + (zh ? story.zh : story.en) : null}
      </div>
      {home.map(slug => {
        const pet = pets.find(p => p.builtIn && p.slug === slug)!;
        const pose = place(slug);
        return <Resident key={slug} pet={pet} zh={zh} pose={pose} picked={selected === slug}
          away={away} disabled={away || calling} choose={() => {
            if (night) {
              setScene(undefined);
              if (pose.motion === "sleep") wake(slug);
            }
            setPicked(pose.motion === "sleep" || selected !== slug ? slug : undefined);
            setAction(undefined);
          }} />;
      })}
    </div>
    <div className="house-actions">
      {choices.map(([id, cn, en, item]) =>
        <button key={id} disabled={!target || away || calling} aria-pressed={id === action}
          onClick={() => {
            setScene(undefined);
            if (night && id !== "sleep") wake(target);
            if (night && id === "sleep") setWakeTimes(previous => ({ ...previous, [target]: 0 }));
            setPicked(target);
            setAction(action === id ? undefined : id);
          }}>
          {item === -1 ? <Moon fill="#ffda86" stroke="#a78154" /> : <Item index={item} />}
          {zh ? cn : en}
        </button>)}
    </div>
    <footer>
      {companion ? <button disabled={busy || away || calling} onClick={() => void onSelect(companion)}>
        {zh ? "让 " + companion.displayName + " 陪我" : "Choose " + companion.displayName}
      </button> : night ? <span>{zh ? "轻点熟睡的小伙伴，叫醒它" : "Tap a sleeping friend to wake them"}</span> : <span>{zh ? "点击小伙伴，和它互动或带它去桌面" : "Pick a friend to play or join you on the desktop"}</span>}
      {cast.length > 0 && <button disabled={away || calling} onClick={() => {
        setAction(undefined);
        setScene(seq === undefined ? 0 : seq + 1);
      }}>{zh ? "互动彩蛋" : "Group moment"}</button>}
      <button disabled={!visible || away || calling || home.length < 8} onClick={() => {
        setAction(undefined);
        setScene(undefined);
        gather();
      }}><UsersRound size={16} />{zh ? "九人集合" : "Parade"}</button>
    </footer>
  </div>;
}
