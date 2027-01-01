import { createPainter } from "../../src/lib/explorationArt";
import type { Pose } from "../../src/lib/exploration";
import { delayRender, continueRender, cancelRender } from "remotion";
import React from "react";
import {
  AbsoluteFill as Fill,
  Audio,
  Img,
  staticFile as file,
  useCurrentFrame,
  Sequence,
  Composition,
  registerRoot,
} from "remotion";
import {
  MousePointer2,
  Music2,
  Check,
  Camera,
  Search,
  Play,
  ArrowDownToLine,
  Github,
  Sun,
  Moon,
  CloudRain,
  Sunset,
} from "lucide-react";
import { SpritePet } from "./components/SpritePet";
import { HousePianist } from "./UpdateMusic";
const ids =
  "navely jeongvely movely savely jively mively davely chaevely tzuvely".split(
    " ",
  );
const colors = [
  "#89ceff",
  "#b6d677",
  "#ff93b8",
  "#bb9ce7",
  "#ffc562",
  "#83d6c5",
  "#ffe6cf",
  "#ff796d",
  "#779aea",
];
const pink = "#ec507e",
  ink = "#26263f",
  paper =
    "radial-gradient(ellipse at 5% 90%,#d2edff,transparent 60%),radial-gradient(ellipse at 93% 15%,#ffdce8,transparent 58%),#fffaf3";
const abs = (left: number, top: number): React.CSSProperties => ({
  position: "absolute",
  left,
  top,
});
const center = (top: number, fontSize: number): React.CSSProperties => ({
  ...abs(0, top),
  width: "100%",
  fontSize,
  textAlign: "center",
  fontWeight: 900,
});
const card: React.CSSProperties = {
  border: "3px solid white",
  borderRadius: 54,
  background: "#ffffffce",
  boxShadow: "0 38px 88px #55437222",
};
const row: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 22,
};
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number, d = 0, len = 0.65) =>
  0.5 - 0.5 * Math.cos(Math.PI * clamp((t - d) / len));
const rise = (t: number, d = 0) => ({
  opacity: ease(t, d, 0.42),
  transform: "translateY(" + 48 * (1 - ease(t, d)) + "px)",
});
const img = (n: string) => file("update/" + n);
const brand = (s = 70) => (
  <div
    style={{
      ...row,
      fontFamily: "Arial",
      fontSize: s * 0.79,
      fontWeight: 800,
      letterSpacing: -2,
    }}
  >
    <Img src={file("logo.png")} style={{ width: s, borderRadius: s * 0.24 }} />
    TwicePal
  </div>
);
function Pet({
  i,
  x,
  y,
  s = 1,
  a = "idle",
  dance = false,
}: {
  i: number;
  x: number;
  y: number;
  s?: number;
  a?: React.ComponentProps<typeof SpritePet>["action"];
  dance?: boolean;
}) {
  const t = useCurrentFrame() / 60,
    b = Math.sin(t * 7.3 + (dance ? i * 0.32 : i)),
    h = dance ? Math.abs(b) * 20 : 0;
  return (
    <div
      style={{
        ...abs(x - 96 * s, y - 208 * s),
        transformOrigin: "bottom",
        transform:
          "translateY(" +
          -h +
          "px) rotate(" +
          b * (dance ? 6 : 1.6) +
          "deg) scaleY(" +
          (1 + 0.018 * b) +
          ")",
      }}
    >
      <div
        style={{
          ...abs(30 * s, 192 * s + h),
          width: 132 * s,
          height: 16 * s,
          background: "#58375c29",
          borderRadius: "100%",
        }}
      />
      <SpritePet petId={ids[i]} scale={s} action={a} frameOffset={i * 9} />
    </div>
  );
}
function Line({ t, y = 865, s = 1 }: { t: number; y?: number; s?: number }) {
  return (
    <>
      {ids.map((_, i) => (
        <div
          key={i}
          style={{ ...abs(0, 0), ...rise(t, 0.12 + Math.abs(i - 4) * 0.072) }}
        >
          <Pet
            i={i}
            x={960 + (i - 4) * 190 * s}
            y={y + 16 * Math.cos(i * 1.6)}
            s={1.09 * s}
            a={i === 4 || i === 0 || i === 8 ? "waving" : "idle"}
          />
        </div>
      ))}
    </>
  );
}
function Dust({ t, party = false }: { t: number; party?: boolean }) {
  return (
    <>
      {Array.from({ length: party ? 94 : 25 }, (_, i) => {
        const a = i * 2.39996,
          r = (t * (0.23 + (i % 6) * 0.05) + i * 0.173) % 1;
        return (
          <div
            key={i}
            style={{
              ...abs(
                party
                  ? 960 + 1140 * r * Math.cos(a)
                  : ((i * 379) % 1920) + 25 * Math.sin(t + i),
                party ? 560 + 760 * r * Math.sin(a) : 1080 - r * 1080,
              ),
              opacity: Math.sin(Math.PI * r) * 0.85,
              width: party ? 13 : 9,
              height: party ? 28 : 9,
              background: party ? colors[i % 9] : "#fff",
              borderRadius: party ? 4 : 9,
              boxShadow: party ? "none" : "0 0 20px #ffe499",
              transform: "rotate(" + (t * 180 + i * 31) + "deg)",
            }}
          />
        );
      })}
    </>
  );
}
function Copy({
  t,
  k,
  title,
  sub,
  dark = false,
}: {
  t: number;
  k: string;
  title: string;
  sub: string;
  dark?: boolean;
}) {
  return (
    <div style={{ ...abs(130, 322), color: dark ? "white" : ink }}>
      <div
        style={{
          ...rise(t),
          font: "bold 28px Arial",
          letterSpacing: 5,
          color: dark ? "#ffc1d6" : pink,
        }}
      >
        {k}
      </div>
      <div
        style={{
          ...rise(t, 0.08),
          fontSize: 94,
          fontWeight: 900,
          letterSpacing: -4,
          lineHeight: 1.22,
          whiteSpace: "pre-line",
          margin: "30px 0 32px",
        }}
      >
        {title}
      </div>
      <div
        style={{
          ...rise(t, 0.22),
          fontSize: 37,
          lineHeight: 1.7,
          whiteSpace: "pre-line",
          color: dark ? "#e4dafc" : "#58586e",
        }}
      >
        {sub}
      </div>
    </div>
  );
}
function Cursor({ x, y, hit = 0 }: { x: number; y: number; hit?: number }) {
  return (
    <div style={abs(x, y)}>
      {hit > 0 && (
        <div
          style={{
            ...abs(-100 * hit, -100 * hit),
            border: "6px solid white",
            width: 200 * hit,
            height: 200 * hit,
            borderRadius: "100%",
            opacity: 1 - hit,
          }}
        />
      )}
      <MousePointer2
        size={91}
        color="#fff"
        strokeWidth={1.4}
        fill={ink}
        style={{ ...abs(-14, -14), filter: "drop-shadow(0 6px 5px #32214455)" }}
      />
    </div>
  );
}
// Render the application's actual poses at output resolution, including subframe motion.
function Movely({
  motion,
  x,
  y,
  time,
  progress,
}: {
  motion: Pose["motion"];
  x: number;
  y: number;
  time: number;
  progress: number;
}) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useLayoutEffect(() => {
    const handle = delayRender("MOVELY");
    const canvas = ref.current!;
    let live = true;
    const pet = {
      slug: "movely",
      gridRows: 11,
      gridColumns: 8,
      spritePath: new URL(file("pets/movely.webp"), location.href).href,
    };
    createPainter(canvas, pet as Parameters<typeof createPainter>[1], 208, 2.5)
      .then((draw) => {
        if (!live) return;
        const pose = { at: [500, 500], motion, direction: 1, progress } as Pose;
        if (motion === "hug") draw(pose, 0, 1);
        draw(pose, time * 1000, 1);
        canvas.style.transform = "none";
        canvas.style.width = canvas.style.height = "800px";
        continueRender(handle);
      })
      .catch(cancelRender);
    return () => {
      live = false;
      continueRender(handle);
    };
  }, [motion, time, progress]);
  return <canvas ref={ref} style={abs(x - 400, y - 635)} />;
}
function Room({ t, part }: { t: number; part: number }) {
  const dance = part === 5,
    weather = part === 6;
  const z = dance
    ? 3.3 + 0.15 * Math.sin(t * 0.8)
    : weather
      ? 2.13
      : 2.12 + 0.21 * ease(t, 2, 5);
  const x = dance
    ? 923
    : weather
      ? 975 + 16 * t
      : 469 + 640 * ease(t, 0.15, 6.4);
  const phase = ["day", "dusk", "rain", "night"],
    j = Math.min(3, Math.floor(t / 1.17));
  const title = dance
    ? "MiSaMo 的客厅舞台"
    : weather
      ? "从晴天，一直到晚安"
      : "推开 Lovely 小屋的门";
  return (
    <Fill style={{ background: "#513648" }}>
      <div
        style={{
          ...abs(960 - x * z, 540 - (dance ? 329 : 267) * z),
          width: 1600,
          height: 534,
          transformOrigin: "0 0",
          transform: "scale(" + z + ")",
        }}
      >
        {phase.map(
          (n, i) =>
            (i === 0 || weather) && (
              <Img
                key={n}
                src={img("panorama-" + n + ".png")}
                style={{
                  ...abs(0, 0),
                  width: 1600,
                  height: 534,
                  opacity: i ? ease(t, i * 1.17 - 0.25, 0.73) : 1,
                }}
              />
            ),
        )}
        {!weather && (
          <>
            {!dance && (
              <>
                <Pet i={2} x={487} y={425} s={0.54} a="waving" />
                <Pet i={0} x={708} y={465} s={0.58} />
                <Pet i={4} x={1230} y={392} s={0.55} a="waiting" />
                <div
                  style={{
                    ...abs(1091, 217),
                    width: 83,
                    transform: "rotate(" + Math.sin(t * 6) * 3 + "deg)",
                  }}
                >
                  <HousePianist />
                </div>
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    style={{
                      ...abs(
                        1091 + 36 * i,
                        230 - 80 * ((t * 0.64 + i / 3) % 1),
                      ),
                      opacity: 1 - ((t * 0.64 + i / 3) % 1),
                    }}
                  >
                    <Music2 size={21} fill={pink} color={pink} />
                  </div>
                ))}
              </>
            )}
            {[2, 3, 5].map((i, a) => (
              <Pet
                key={i}
                i={i}
                x={922 + (a - 1) * (dance ? 139 : 118)}
                y={dance ? 422 : 445}
                s={dance ? 0.75 : 0.52}
                dance={dance}
                a={dance ? "waving" : "idle"}
              />
            ))}
          </>
        )}
      </div>
      <Dust t={t} />
      <Fill
        style={{
          background: weather
            ? "linear-gradient(transparent 60%,#23142cdd 100%)"
            : "linear-gradient(#23142cd9,transparent 41%)",
          color: "white",
        }}
      >
        <div style={{ ...center(weather ? 806 : 60, 76), ...rise(t) }}>
          {title}
        </div>
        <div
          style={{
            ...center(weather ? 925 : 182, 37),
            fontWeight: 500,
            ...rise(t, 0.18),
          }}
        >
          {dance
            ? "还藏着 2WICE 整理床铺、SaTzu 拥抱和豆彩合奏"
            : weather
              ? "跟随时间变化，也能手动切换白天、傍晚、雨夜和深夜"
              : t < 3.4
                ? "拖动全景，放大到 400%，看看她们在忙什么"
                : "找齐九件小物，再拍一张小屋合照"}
        </div>
      </Fill>
      {weather && (
        <div
          style={{
            ...abs(710, 85),
            ...row,
            width: 500,
            height: 100,
            background: "#31244199",
            borderRadius: 60,
          }}
        >
          {[Sun, Sunset, CloudRain, Moon].map((Icon, i) => (
            <Icon
              key={i}
              size={48}
              color={i === j ? "#ffdf80" : "#fffd"}
              style={{
                margin: 12,
                transform: "scale(" + (i === j ? 1.3 : 0.86) + ")",
              }}
            />
          ))}
        </div>
      )}
      {part === 4 && (
        <div
          style={{
            ...abs(1430, 844),
            ...row,
            ...card,
            padding: "20px 40px",
            fontSize: 34,
            fontWeight: 700,
            ...rise(t, 3.2),
          }}
        >
          <Search size={42} />
          找一找　
          <Camera size={44} />
          拍照
        </div>
      )}
    </Fill>
  );
}
function Scene({ p }: { p: number }) {
  const f = useCurrentFrame(),
    t = f / 60;
  let content: React.ReactNode;
  if (p === 0 || p === 11)
    content = (
      <>
        <Img
          src={img("panorama-dusk.png")}
          style={{
            ...abs(-1060, -70),
            height: 1310,
            transform: "scale(" + (1.05 - t * 0.012) + ")",
          }}
        />
        <Fill
          style={{
            background:
              "linear-gradient(#fff6eeeb,#fff5f4d9 42%,#fff2e68c 75%,#fff2e6b0)",
          }}
        />
        <Dust t={t} />
        <div style={{ ...center(155, 50), ...rise(t) }}>{brand(94)}</div>
        <div
          style={{
            ...center(303, p ? 116 : 146),
            letterSpacing: -7,
            ...rise(t, 0.09),
          }}
        >
          {p ? (
            "今天，让谁来陪你？"
          ) : (
            <>
              她们住进<span style={{ color: "#dc436f" }}>桌面</span>了
            </>
          )}
        </div>
        <div style={{ ...center(539, 42), ...row, ...rise(t, 0.26) }}>
          {p ? (
            <>
              <Github size={49} />
              github.com/Minasana9/TwicePal
            </>
          ) : (
            "Lovely 小屋   ·   九人集合   ·   桌面新互动"
          )}
        </div>
        <Line t={t} y={889} />
      </>
    );
  else if (p === 1)
    content = (
      <>
        <Copy
          t={t}
          k="01   /   PEEKABOO"
          title={"窗沿上，\n冒出一双耳朵"}
          sub={"优先出现在当前活动窗口\n看着看着，还会打个盹"}
        />
        <div
          style={{
            ...abs(930, 615),
            ...card,
            width: 1200,
            height: 760,
            background: "#fffcfe",
          }}
        >
          <div style={{ ...abs(58, 49), ...row }}>
            {colors.slice(6).map((c) => (
              <div
                key={c}
                style={{
                  width: 25,
                  height: 25,
                  borderRadius: "50%",
                  background: c,
                }}
              />
            ))}
          </div>
          <div
            style={{
              ...abs(0, 122),
              borderTop: "3px solid #eee6ec",
              padding: 63,
              width: "100%",
            }}
          >
            {[630, 480, 690].map((w) => (
              <div
                key={w}
                style={{
                  background: "#f3eaf1",
                  borderRadius: 20,
                  width: w,
                  height: 26,
                  marginBottom: 36,
                }}
              />
            ))}
          </div>
        </div>
        <Movely
          motion="peek"
          progress={clamp(t / 6)}
          time={t}
          x={1370}
          y={615}
        />
      </>
    );
  else if (p === 2) {
    const run = clamp((t - 0.36) / 1.13);
    const approach = (run - 2 * Math.max(0, run - 0.75) ** 2) / 0.875;
    const back = ease(t, 3.66, 0.86);
    const movement = ease(t, 3.04, 0.64);
    const x = 1660 - 455 * (approach - back);
    const y = 815 - 72 * (approach - back) - 540 * back * (1 - back);
    content = (
      <>
        <Copy
          t={t}
          k="02   /   CURSOR HUG"
          title={"鼠标歇一会儿\n她就跑来抱抱"}
          sub={"默认静止 60 秒触发，可调时长\n移开鼠标，她就松手回到原位"}
        />
        {t < 1.33 || t >= 3.66 ? (
          <Pet
            i={2}
            x={x}
            y={y}
            s={2.47}
            a={
              t < 0.36 || t >= 4.52
                ? "idle"
                : t < 1.33
                  ? "running-left"
                  : "jumping"
            }
          />
        ) : (
          <Movely
            motion={t < 1.49 ? "reach" : t < 3.17 ? "hug" : "release"}
            x={x}
            y={y}
            time={Math.max(0, t - 1.49)}
            progress={
              t < 1.49
                ? clamp((t - 1.33) / 0.16)
                : t < 3.17
                  ? clamp((t - 1.49) / 0.5)
                  : clamp((t - 3.17) / 0.49)
            }
          />
        )}
        <Cursor x={1205 - 193 * movement} y={613 + 201 * movement} />
      </>
    );
  } else if (p === 3)
    content = (
      <>
        <div
          style={{
            ...center(200, 35),
            letterSpacing: 7,
            color: pink,
            ...rise(t),
          }}
        >
          03　/　ALL NINE
        </div>
        <div style={{ ...center(285, 114), ...rise(t, 0.08) }}>
          九人集合，出发！
        </div>
        <div style={{ ...center(475, 43), ...rise(t, 0.18) }}>
          每五分钟沿任务栏跑一圈，也能从小屋一键召集
        </div>
        <div
          style={{
            ...abs(0, 857),
            width: 1920,
            height: 240,
            background: "#ffffffb3",
            borderTop: "3px solid white",
          }}
        >
          <div style={{ ...row, marginTop: 34 }}>
            {colors.map((c, i) => (
              <div
                key={c}
                style={{
                  width: i === 1 ? 230 : 51,
                  height: 51,
                  background: i === 1 ? "white" : c,
                  borderRadius: i === 1 ? 30 : 13,
                }}
              />
            ))}
          </div>
        </div>
        {ids.map((_, i) => (
          <Pet
            key={i}
            i={i}
            s={1.16}
            x={1780 + i * 200 - Math.max(0, t - 0.52) * 665}
            y={866 + 6 * Math.sin(t * 16 + i)}
            a={t < 0.52 ? "waving" : "running-left"}
          />
        ))}
      </>
    );
  else if (p <= 6) content = <Room t={t} part={p} />;
  else if (p === 7)
    content = (
      <Fill style={{ background: "linear-gradient(115deg,#19192f,#533868)" }}>
        <Dust t={t} />
        <Copy
          t={t}
          dark
          k="04   /   GOOD NIGHT"
          title={"嘘，她们睡了"}
          sub={"轻轻点一下，叫醒一只\n在「让谁来陪我」里选她陪你"}
        />
        <div
          style={{
            ...abs(879, 228),
            width: 944,
            height: 590,
            ...card,
            overflow: "hidden",
            transform: "scale(" + (1 + 0.08 * ease(t, 0.5, 3)) + ")",
          }}
        >
          {["sleep", "awake"].map((n, i) => (
            <Img
              key={n}
              src={img(n + ".jpg")}
              style={{
                ...abs(0, 0),
                width: "100%",
                opacity: i ? ease(t, 1.81, 0.22) : 1,
              }}
            />
          ))}
        </div>
        <Cursor
          x={1740 - 478 * ease(t, 0.55, 1.3)}
          y={970 - 589 * ease(t, 0.55, 1.3) + 236 * ease(t, 2.2, 1)}
          hit={clamp((t - 1.82) * 2)}
        />
      </Fill>
    );
  else if (p === 8)
    content = (
      <Fill
        style={{
          background:
            "radial-gradient(ellipse at 50% 75%,#8f4580,#302152 54%,#121222)",
          color: "white",
        }}
      >
        <Dust party t={t} />
        <div style={{ ...center(152, 97), ...rise(t) }}>把桌面变成应援现场</div>
        <div style={{ ...center(318, 41), ...rise(t, 0.13) }}>
          播放 TWICE 歌曲，九色彩带 360° 绽放
        </div>
        {Array.from({ length: 71 }, (_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 110 + i * 24,
              bottom: 174,
              width: 12,
              height: 28 + Math.pow(Math.sin(i * 3.32 + t * 5), 2) * 144,
              background: colors[i % 9],
              opacity: 0.63,
              borderRadius: 16,
            }}
          />
        ))}
        <Pet i={0} s={1.78} x={960} y={825} a="jumping" />
        <div style={{ ...center(901, 36), fontWeight: 500 }}>
          支持 20 款播放器　 · 　全屏时可隐藏或探头
        </div>
      </Fill>
    );
  else if (p === 9)
    content = (
      <>
        <Copy
          t={t}
          k="05   /   CUSTOM SOUND"
          title={"每只 Lovely\n都有自己的声音"}
          sub={"为 14 种动作分别设置音效\n导入、试听、调音量，连点三下试试"}
        />
        <div
          style={{
            ...abs(1000, 168),
            ...card,
            width: 740,
            height: 744,
            ...rise(t, 0.17),
            background:
              "linear-gradient(155deg,white," + colors[t < 2.3 ? 2 : 5] + "80)",
          }}
        >
          <Pet i={t < 2.3 ? 2 : 5} x={370} y={317} s={1.28} a="waving" />
          <div style={{ ...center(344, 36) }}>
            {t < 2.3 ? "MOVELY" : "MIVELY"}　·　主题色跟随桌宠
          </div>
          <div
            style={{
              ...abs(54, 455),
              ...row,
              background: "white",
              borderRadius: 36,
              width: 628,
              height: 122,
            }}
          >
            <Play fill={pink} color={pink} size={44} />
            {Array.from({ length: 31 }, (_, i) => (
              <div
                key={i}
                style={{
                  height: 10 + 58 * Math.abs(Math.sin(i * 4 + t * 6)),
                  width: 8,
                  marginLeft: -8,
                  marginRight: -8,
                  background: colors[t < 2.3 ? 2 : 5],
                  borderRadius: 8,
                }}
              />
            ))}
          </div>
          <div style={{ ...center(628, 31), letterSpacing: 5 }}>
            MP3　 /　 WAV　 /　 OGG
          </div>
        </div>
      </>
    );
  else
    content = (
      <>
        <Copy
          t={t}
          k="06   /   INSTALL"
          title={"一键安装\n每天检查更新"}
          sub={"选择磁盘，自动创建 TwicePal 文件夹\n检测到旧版，直接覆盖升级"}
        />
        <div
          style={{
            ...abs(945, 241),
            ...card,
            width: 832,
            height: 596,
            background: paper,
            ...rise(t, 0.1),
          }}
        >
          <div style={{ ...center(76, 50) }}>{brand(79)}</div>
          <div style={abs(-547, 0)}>
            <Line t={t} s={0.44} y={329} />
          </div>
          <div
            style={{
              ...abs(222, 384),
              ...row,
              width: 388,
              height: 98,
              background: "linear-gradient(110deg,#fa608b,#ff995f)",
              borderRadius: 80,
              color: "white",
              fontSize: 44,
              fontWeight: 900,
            }}
          >
            {t < 2 ? (
              <>
                <ArrowDownToLine size={44} />
                一键安装
              </>
            ) : (
              <>
                <Check size={46} />
                打开
              </>
            )}
          </div>
          <div style={{ ...center(508, 29) }}>D:\\TwicePal</div>
        </div>
        <Cursor
          x={1650 - 200 * ease(t, 0.3, 1)}
          y={945 - 246 * ease(t, 0.3, 1)}
          hit={clamp((t - 1.35) * 2)}
        />
      </>
    );
  return (
    <Fill
      style={{
        background: paper,
        overflow: "hidden",
        opacity: p ? ease(t, 0, 0.38) : 1,
        transform:
          "scale(" + (p ? 1 + 0.036 * (1 - ease(t, 0, 0.63)) : 1) + ")",
      }}
    >
      {content}
    </Fill>
  );
}
const cuts = [0, 4, 10, 15, 21, 28, 33, 38, 42, 47, 52, 56, 60];
function Film() {
  return (
    <Fill
      style={{
        fontFamily: '"Microsoft YaHei",sans-serif',
        color: ink,
        background: paper,
      }}
    >
      <Audio
        src={file("sounds/bgm-lofi.wav")}
        volume={(f) => 0.41 * ease(f, 0, 32) * (1 - ease(f, 3470, 128))}
      />
      {cuts.slice(0, -1).map((start, p) => (
        <Sequence
          key={p}
          from={start * 60}
          durationInFrames={(cuts[p + 1] - start) * 60 + 24}
        >
          <Scene p={p} />
        </Sequence>
      ))}
      {[
        0.48, 4.7, 11.53, 15.3, 21.2, 24.5, 28.5, 33.25, 39.84, 42.21, 47.45,
        49.3, 53.38, 54.04, 56.58,
      ].map((s, i) => (
        <Sequence key={s} from={Math.round(s * 60)} durationInFrames={100}>
          <Audio
            volume={0.21}
            src={file(
              "sounds/" +
                [
                  "ui-pop.wav",
                  "peek.mp3",
                  "purr.mp3",
                  "wheee.mp3",
                  "ui-pop.wav",
                  "ui-tick.wav",
                  "yay.mp3",
                  "ui-tick.wav",
                  "hmm.mp3",
                  "ui-pop.wav",
                  "tap.mp3",
                  "yay.mp3",
                  "ui-tick.wav",
                  "ui-pop.wav",
                  "yay.mp3",
                ][i],
            )}
          />
        </Sequence>
      ))}
    </Fill>
  );
}
function LovelyCover() {
  return (
    <Fill style={{fontFamily:'"Microsoft YaHei",sans-serif', color: ink, background:paper}}>
      <Img src={img("panorama-dusk.png")} style={{...abs(-1480,-40), height:1540}}/>
      <Fill style={{background:"linear-gradient(#fff7f0de,#fff5f3ea 31%,#fff2e674 65%,#ffefeab5)"}}/>
      <Dust t={2}/>
      <div style={center(109,60)}>{brand(108)}</div>
      <div style={{...center(251,194),letterSpacing:-10,textShadow:"0 7px 0 white, 0 16px 35px #97415b25"}}>
        她们住进<span style={{color:"#df406f"}}>桌面</span>了
      </div>
      <div style={{...center(555,56),letterSpacing:2}}>Lovely 小屋　·　九人集合　·　桌面新互动</div>
      {[0,1,4,6,8,2,3,5,7].map((i,k)=>(
        <div key={i} style={{filter:"drop-shadow(0 5px 1px #fff) drop-shadow(0 -3px 2px #fff) drop-shadow(0 12px 14px #74354233)"}}>
          <Pet i={i} x={960+(k<5?k-2:k-6.5)*342}
            y={k<5?1010+Math.abs(k-2)*27:1336-Math.abs(k-6.5)*7}
            s={k<5?1.77:1.94} a={[0,4,8,3].includes(i)?"waving":"idle"}/>
        </div>
      ))}
    </Fill>
  );
}
registerRoot(() => (
  <>
    <Composition id="LovelyCover" component={LovelyCover} width={1920} height={1440} fps={60} durationInFrames={120}/>
  <Composition
    id="LovelyUpdate"
    component={Film}
    width={1920}
    height={1080}
    fps={60}
    durationInFrames={3600}
  />
  </>
));


