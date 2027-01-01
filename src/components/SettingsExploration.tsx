import { RadioGroup } from "./ui/radio-group";
import { Switch } from "./ui/switch";
import { defaultExploration } from "../lib/exploration";
import type { ExplorationPrefs } from "../lib/exploration";

export function SettingsExploration({ zh, value = defaultExploration, change }: {
  zh: boolean; value?: ExplorationPrefs; change: (next: ExplorationPrefs) => void;
}) {
  const controls = [
    ["windowRest", zh ? "窗沿探头" : "Window perch", zh ? "优先去当前窗口，空间不足时会找其他露出的窗沿。" : "Prefer the active window, then another visible edge with room."],
    ["cursorHug", zh ? "鼠标亲密互动" : "Cursor hugs", zh ? "鼠标静止后靠近并抱住光标，点击可穿透。" : "Hug the resting pointer without blocking clicks."],
  ] as const;
  const choices = [
    ["idleSeconds", zh ? "鼠标静止时间" : "Pointer idle time", [30,60,120], value.cursorHug],
    ["restSeconds", zh ? "探头频率" : "Perch frequency", [180,90,45], value.windowRest],
  ] as const;
  return <section className="settings-preferences-group">
    <header className="settings-preferences-group-header">{zh ? "桌面探索" : "Desktop exploration"}</header>
    <div className="settings-preferences-rows">
      {controls.map(([key, label, hint]) => <div className="settings-preferences-row" key={key}>
        <div className="settings-preferences-row-text">
          <span className="settings-preferences-row-title">{label}</span>
          <p className="settings-preferences-row-description">{hint}</p>
        </div>
        <Switch aria-label={label} checked={value[key]} onCheckedChange={v => change({...value,[key]:v})} />
      </div>)}
      {choices.map(([key, label, options, enabled]) => enabled && <div className="settings-preferences-row" key={key}>
        <span className="settings-preferences-row-title">{label}</span>
        <RadioGroup className="language-radio" aria-label={label} value={String(value[key])}
          onValueChange={v => change({...value,[key]:Number(v)})}
          options={options.map((v,i) => ({ value: String(v), label: key === "idleSeconds"
            ? v + (zh ? " 秒" : " s") : (zh ? ["偶尔","适中","频繁"] : ["Low","Medium","High"])[i] }))} />
      </div>)}
    </div>
  </section>;
}
