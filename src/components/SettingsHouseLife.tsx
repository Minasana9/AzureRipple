import { useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, Search, Sparkles } from "lucide-react";
import { members } from "../lib/lovelyHouse";
import type { Member } from "../lib/lovelyHouse";

const scenes = [
  ["auto", "跟随时间", "Auto"], ["day", "白天", "Day"], ["dusk", "傍晚", "Sunset"],
  ["rain", "雨夜", "Rain"], ["night", "深夜", "Night"],
] as const;
export type Scene = typeof scenes[number][0];

interface Tools {
  zh: boolean;
  mode: Scene;
  setMode: (scene: Scene) => void;
  explore: boolean;
  setExplore: (active: boolean) => void;
}

export function HouseTools({ zh, mode, setMode, explore, setExplore }: Tools) {
  return <div className="house-tools">
    <button type="button" aria-pressed={explore} onClick={() => setExplore(!explore)}>
      <Search size={15} />{zh ? "找一找" : "Explore"}
    </button>
    <label>
      <select value={mode} aria-label={zh ? "小屋场景" : "House scene"}
        onChange={event => setMode(event.target.value as Scene)}>
        {scenes.map(([id, cn, en]) => <option value={id} key={id}>{zh ? cn : en}</option>)}
      </select>
      <ChevronDown size={14} />
    </label>
  </div>;
}

// Anchors stay in the room even while the owner is on the desktop or on parade.
const belongings: Record<Member, [number, number, string, string]> = {
  navely: [19, 27, "镜子上的蝴蝶结，是她今天挑的发饰。", "She picked the bow on the mirror for today."],
  jeongvely: [12, 44, "刚晒好的被子，她把被沿都掖好了。", "Freshly aired quilts, neatly tucked in."],
  movely: [42, 40, "草莓留到最后一口，旁边还有一杯热饮。", "A warm drink and a strawberry saved for last."],
  savely: [54, 51, "最爱的爱心抱枕，抱着它就想打个盹。", "Her favorite heart cushion, just right for a nap."],
  jively: [77, 48, "唱片还没收起来，今晚要再听一遍。", "She left the record out for another listen tonight."],
  mively: [60, 54, "掌机放在沙发上，双人关卡还差一个搭档。", "A handheld on the sofa, waiting for player two."],
  davely: [71, 46, "钢琴上的谱子，就停在今天练到的那一页。", "The score is open where she stopped practicing."],
  chaevely: [90, 46, "画架上留着窗外的风景，颜料还没干。", "The view from the window, still wet on the easel."],
  tzuvely: [94, 62, "给花浇完水，她把小狗的软窝挪到了花盆边。", "She watered the flowers and moved the puppy beside them."],
};

function Keepsakes({ zh, photo }: { zh: boolean; photo: ReactNode }) {
  const [found, setFound] = useState<Member | "photo">();
  return <div className="house-keepsakes" onKeyDown={event => {
    if (event.key === "Escape") setFound(undefined);
  }}>
    <button type="button" style={{left: "33%", top: "42%"}} aria-pressed={found === "photo"}
      aria-label={zh ? "冰箱上的合照" : "Fridge photo"}
      onClick={() => setFound(found === "photo" ? undefined : "photo")}>
      <Sparkles size={16} fill="currentColor" />
    </button>
    {found === "photo" && <figure className="loft-photo">{photo}
      <figcaption><strong>Our Little Home</strong>Once a family, always a family.</figcaption>
    </figure>}
    {members.map(slug => {
      const [x, y] = belongings[slug];
      return <button type="button" key={slug} aria-pressed={found === slug}
        aria-label={zh ? slug.toUpperCase() + " 的物件" : slug.toUpperCase() + "’s keepsake"}
        style={{ left: x + "%", top: y + "%" }}
        onClick={() => setFound(found === slug ? undefined : slug)}>
        <Sparkles size={16} fill="currentColor" />
      </button>;
    })}
    <div role="status" className="house-note">
      {found === "photo" ? (zh ? "冰箱上贴着大家的第一张合照" : "Our first photo together") : found ? <><strong>{found.toUpperCase()}</strong> {belongings[found][zh ? 2 : 3]}</>
        : zh ? "点亮小星星，看看谁在这里留下了什么" : "Tap a star to discover a keepsake"}
    </div>
  </div>;
}

function WindowLife({ rain, night }: { rain: boolean; night: boolean }) {
  return <>
    {rain && <div className="loft-skylight" />}
    <div className="loft-window">
      {rain ? Array.from({length: 38}, (_, i) =>
        <i key={i} className="loft-drop" style={{
          left: (i * 37 % 100) + "%", top: (i * 29 % 77) + "%",
          animationDelay: -i * 1.3 + "s", animationDuration: 2 + i % 6 + "s",
        }} />)
        : night ? [15, 30, 39, 61, 78, 89].map((left, i) =>
          <i key={left} className="loft-star" style={{ left: left + "%", top: 16 + i * 13 % 29 + "%", animationDelay: -i + "s" }} />)
        : <svg className="loft-birds" viewBox="0 0 64 28" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M1 12q7-2 10 4q4-6 11-5M33 6q5-1 8 3q3-5 8-4M43 21q6-2 10 3q3-5 9-4" />
        </svg>}
      {(night || rain) && [[12,78],[24,72],[34,86],[49,69],[63,78],[76,73],[89,81]].map(([left, top], i) =>
        <i key={left} className="loft-city" style={{left: left + "%", top: top + "%", animationDelay: -i * 3.5 + "s"}} />)}
    </div>
    {!night && !rain && <div className="loft-curtain" />}
  </>;
}

export function HouseLife({ light, now, zh, explore, photo }: {
  photo: ReactNode; light: Exclude<Scene, "auto">; now: Date; zh: boolean; explore: boolean;
}) {
  const rain = light === "rain";
  const night = light === "night";
  return <>
    <div aria-hidden="true" className="loft-life">

      <WindowLife rain={rain} night={night} />
      <div className="loft-glow" />
      <div className="loft-shoes">
        {["#7dd5ff","#b8da68","#ff9fc4","#bd96e1","#ffbc51","#78d4bf","#fff5d9","#ff816e","#8eaffe"]
          .map(color => <i key={color} style={{color}} />)}
      </div>
      <div className="loft-clock">
        <i style={{rotate: (now.getHours() * 30 + now.getMinutes() / 2) + "deg"}} />
        <i style={{rotate: now.getMinutes() * 6 + "deg"}} />
      </div>
      <div className="loft-date">{now.getDate()}</div>
      {!night && <div className="loft-steam"><i /><i /><i /></div>}
      {!night && !rain && Array.from({length: 14}, (_, i) =>
        <i key={i} className="loft-dust" style={{ left: 31 + i * 13 % 45 + "%", top: 28 + i * 23 % 70 + "%",
          animationDelay: -i * 1.7 + "s" }} />)}
    </div>
    {explore && <Keepsakes zh={zh} photo={photo} />}
  </>;
}

export function HousePropHotspots({
  zh,
  lampOn,
  propPulse,
  onToggleLamp,
  onTriggerProp,
}: {
  zh: boolean;
  lampOn: boolean;
  propPulse: { kind: "lamp" | "fridge" | "record" | "puppy"; seq: number } | null;
  onToggleLamp: () => void;
  onTriggerProp: (prop: "fridge" | "record" | "puppy") => void;
}) {
  return (
    <div className="house-props">
      <button
        type="button"
        className="house-prop-hotspot"
        style={{ left: "37.8%", top: "10.5%", width: "4.6%", height: "12%" }}
        aria-label={zh ? "开关小屋暖灯" : "Toggle house lamp"}
        aria-pressed={lampOn}
        title={zh ? (lampOn ? "点击关掉暖灯" : "点击打开暖灯") : (lampOn ? "Turn off warm lamp" : "Turn on warm lamp")}
        onClick={onToggleLamp}
      />
      <button
        type="button"
        className="house-prop-hotspot"
        style={{ left: "33.2%", top: "42%", width: "4.8%", height: "20%" }}
        aria-label={zh ? "打开冰箱找零食" : "Open fridge for a snack"}
        title={zh ? "点一下打开冰箱" : "Open fridge"}
        onClick={() => onTriggerProp("fridge")}
      />
      <button
        type="button"
        className="house-prop-hotspot"
        style={{ left: "77.4%", top: "49%", width: "4.4%", height: "11%" }}
        aria-label={zh ? "播放黑胶唱片" : "Play vinyl record"}
        title={zh ? "点一下放黑胶唱片" : "Play vinyl record"}
        onClick={() => onTriggerProp("record")}
      />
      <button
        type="button"
        className="house-prop-hotspot"
        style={{ left: "94.4%", top: "62.5%", width: "5.2%", height: "10%" }}
        aria-label={zh ? "摸摸阳台小狗" : "Pet balcony puppy"}
        title={zh ? "摸摸阳台小狗" : "Pet the puppy"}
        onClick={() => onTriggerProp("puppy")}
      />
      {propPulse?.kind === "record" && (
        <div className="house-prop-notes" key={propPulse.seq} aria-hidden="true">
          <i>♪</i><i>♫</i><i>♪</i>
        </div>
      )}
      {propPulse?.kind === "puppy" && (
        <div className="house-prop-puppy-fx" key={propPulse.seq} aria-hidden="true">
          <i>♥</i><i>✿</i><i>♥</i>
        </div>
      )}
    </div>
  );
}
