import { convertFileSrc } from "@tauri-apps/api/core";
import { CloudRain, Heart, Moon, Sun, Sunrise, UsersRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { PetSummary } from "../lib/appTypes";
import { petStates } from "../lib/petStates";
import { activities, availableStories, beds, houseLight, members, routines, storyPose } from "../lib/lovelyHouse";
import type { Member, Pose } from "../lib/lovelyHouse";
import { useHouseParade } from "../hooks/useHouseParade";
import { usePetVisible } from "../hooks/useAppStore";
import { HouseLife, HouseTools } from "./SettingsHouseLife";
import type { Scene } from "./SettingsHouseLife";
import { HousePanorama } from "./SettingsHousePanorama";
import { HouseBed, wakeSteps, wakeDuration } from "./SettingsHouseBed";
import "../house.css";
import "../houseLife.css";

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

function Resident({ pet, pose, picked, away, disabled, choose }: {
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
      data-member={pet.slug} aria-label={pet.displayName} aria-pressed={picked}
      disabled={disabled} onClick={choose}>
      <span key={moving || pose.motion} data-motion={moving ? "walk" : pose.motion}>
        <Sprite pet={pet} row={moving || stepRow} />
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
  const [mode, setMode] = useState<Scene>("auto");
  const [explore, setExplore] = useState(false);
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
  const seq = scene ?? (!night && !waking && beat % 3 === 2 ? Math.floor(beat / 3) : undefined);
  const story = !explore && seq !== undefined && cast.length && !action && !calling && !away
    ? cast[seq % cast.length] : undefined;

  const ClockIcon = light === "rain" ? CloudRain : light === "night" ? Moon : light === "day" ? Sun : Sunrise;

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
      if (action === "sleep") return beds[slug];
      const activity = activities[action];
      return night ? { ...activity, x: beds[slug].x, y: beds[slug].y + 14 } : activity;
    }
    const part = story && storyPose(story, slug);
    if (part) return part;
    const start = wakeTimes[slug];
    if (night || (start && tick - start < wakeDuration)) return beds[slug];
    const routine = routines[slug];
    // Stagger activity changes so only one group moves at a time.
    const slot = members.indexOf(slug);
    const normal = routine[(Math.floor((beat + slot % 3) / 3) + slot * 2) % routine.length];
    if (calling) return routine[0];
    if (story?.name === "豆彩" && slug === "jively") return { ...routine[0], x: 65, y: 84 };
    if (story?.name === "豆彩" && slug === "tzuvely") return { ...routine[0], x: 93, y: 76 };
    if (action && Math.abs(normal.x - activities[action].x) < 10 &&
        Math.abs(normal.y - activities[action].y) < 14) {
      return { ...normal, x: 34, y: 86 };
    }
    return normal;
  }

  const focus = explore || away || calling ? 0
    : story && scene !== undefined ? (story.name === "2WICE" ? 1 : 2)
    : night || waking || action === "sleep" ? 1 : 2;
  const occupants = members.map(slug => ({slug, pet: pets.find(p => p.builtIn && p.slug === slug && p.id !== currentId), pose: place(slug)}));
  const companion = pets.find(p => p.builtIn && p.slug === selected);
  return <div className="house">
    <header>
      <h2 id="settings-section-panel-heading">{zh ? "Lovely 小屋" : "Lovely House"}</h2>
      <HouseTools {...{zh, mode, setMode, explore, setExplore}} />
      <time><ClockIcon size={19} />{now.toLocaleTimeString("en-GB", {hour:"2-digit",minute:"2-digit"})}</time>
    </header>
    <HousePanorama zh={zh} focus={focus} status={away ? (zh ? "大家出门集合啦！" : "Out on parade!")
          : calling ? (zh ? "集合啦！" : "Gather round!")
          : story ? story.name + " · " + (zh ? story.zh : story.en) : null}>
    <div className="house-room" data-story={story?.name} data-light={light} data-away={away}>
      <HouseLife {...{light, now, zh, explore}} photo={members.map(slug => {
        const member = pets.find(p => p.builtIn && p.slug === slug);
        return member && <Sprite key={slug} pet={member} row={0} />;
      })} />

      {occupants.map(({slug, pet, pose}) => {
        const inBed = pet && !away && pose.motion === "sleep";
        const start = wakeTimes[slug];
        const age = start && tick - start < 30000 ? tick - start : -1;
        return <HouseBed key={slug} slug={slug} zh={zh} selected={selected === slug}
          age={inBed ? age : undefined} disabled={calling || away}
          onClick={() => {
            if (age < 0) wake(slug);
            setPicked(slug);
            setScene(undefined);
            setAction(undefined);
          }}>
          {inBed && age >= 0 && <Sprite pet={pet} row={age < wakeDuration ? 4 : 0} />}
        </HouseBed>;
      })}
      {occupants.map(({slug, pet, pose}) => {
        if (!pet || (pose.motion === "sleep" && !away)) return null;
        return <Resident key={slug + (pose.x < 30 ? "-bedroom" : "-main")} pet={pet} pose={pose} picked={selected === slug}
          away={away} disabled={away || calling} choose={() => {
            if (night) setScene(undefined);
            setPicked(selected !== slug ? slug : undefined);
            setAction(undefined);
          }} />;
      })}
    </div>
    </HousePanorama>
    <div className="house-actions">
      {choices.map(([id, cn, en, item]) =>
        <button key={id} disabled={!target || away || calling} aria-pressed={id === action}
          onClick={() => {
            setScene(undefined);
            if (night && id !== "sleep") wake(target);
            if (id === "sleep") setWakeTimes(previous => ({ ...previous, [target]: 0 }));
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
        setExplore(false);
        setScene(seq === undefined ? 0 : seq + 1);
      }}>{zh ? "互动彩蛋" : "Group moment"}</button>}
      <button disabled={!visible || away || calling || home.length < 8} onClick={() => {
        setAction(undefined);
        setScene(undefined);
        setExplore(false);
        gather();
      }}><UsersRound size={16} />{zh ? "九人集合" : "Parade"}</button>
    </footer>
  </div>;
}
