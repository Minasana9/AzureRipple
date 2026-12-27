import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  Eye,
  EyeOff,
  Globe,
  Info,
  LocateFixed,
  LogOut,
  MessageSquare,
  MessageSquareOff,
  Package,
  PawPrint,
  Plug,
  RotateCcw,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";

import azurerippleLogoUrl from "./assets/logo.png";
import type { PetStateId } from "./lib/appTypes";

export interface ContextMenuPetOption {
  id: string;
  displayName: string;
}

export interface ContextMenuOpenPayload {
  mode: "tray" | "pet";
  locale: "zh-CN" | "en-US";
  petVisible: boolean;
  messagesVisible: boolean;
  version: string;
  currentPetId?: string;
  pets?: ContextMenuPetOption[];
}

const COMPACT_ACTION_ITEMS: readonly {
  id: PetStateId;
  zh: string;
  en: string;
}[] = [
  { id: "idle", zh: "待机", en: "Idle" },
  { id: "running-right", zh: "向右跑", en: "Right" },
  { id: "running-left", zh: "向左跑", en: "Left" },
  { id: "waving", zh: "挥手", en: "Wave" },
  { id: "jumping", zh: "跳跃", en: "Jump" },
  { id: "failed", zh: "哭哭", en: "Cry" },
  { id: "waiting", zh: "等待", en: "Wait" },
  { id: "running", zh: "干活", en: "Work" },
  { id: "review", zh: "抱牌", en: "Review" },
];

export function ContextMenuWindow() {
  const [payload, setPayload] = useState<ContextMenuOpenPayload>({
    mode: "tray",
    locale: "zh-CN",
    petVisible: true,
    messagesVisible: true,
    version: __APP_VERSION__,
  });

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;

    void listen<ContextMenuOpenPayload>("azureripple-context-menu-open", (event) => {
      setPayload(event.payload);
    }).then((cleanup) => {
      if (disposed) cleanup();
      else unlisten = cleanup;
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void invoke("hide_context_menu");
      }
    };
    const onContextMenu = (event: MouseEvent) => event.preventDefault();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("contextmenu", onContextMenu);
    return () => {
      disposed = true;
      unlisten?.();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, []);

  const isZh = payload.locale === "zh-CN";

  const runAction = (action: string) => {
    void invoke("execute_context_menu_action", { action });
  };

  return (
    <div className="custom-menu-viewport">
      <div className="custom-menu-card" role="menu">
        <div className="custom-menu-header">
          <div className="custom-menu-brand">
            <img
              alt=""
              aria-hidden="true"
              className="custom-menu-logo"
              draggable={false}
              src={azurerippleLogoUrl}
            />
            <span className="custom-menu-title">AzureRipple</span>
          </div>
          <span className="custom-menu-version">V{payload.version}</span>
        </div>

        {payload.mode === "tray" ? (
          <>
            <div className="custom-menu-group">
              <button
                className="custom-menu-item"
                onClick={() => runAction("toggle-visibility")}
                role="menuitem"
                type="button"
              >
                {payload.petVisible ? (
                  <EyeOff aria-hidden="true" />
                ) : (
                  <Eye aria-hidden="true" />
                )}
                <span>
                  {payload.petVisible
                    ? isZh
                      ? "隐藏宠物"
                      : "Hide Pet"
                    : isZh
                      ? "显示宠物"
                      : "Show Pet"}
                </span>
              </button>

              <button
                className="custom-menu-item"
                onClick={() => runAction("toggle-messages")}
                role="menuitem"
                type="button"
              >
                {payload.messagesVisible ? (
                  <MessageSquareOff aria-hidden="true" />
                ) : (
                  <MessageSquare aria-hidden="true" />
                )}
                <span>
                  {payload.messagesVisible
                    ? isZh
                      ? "隐藏消息"
                      : "Hide Messages"
                    : isZh
                      ? "显示消息"
                      : "Show Messages"}
                </span>
              </button>

              <button
                className="custom-menu-item"
                onClick={() => runAction("reset-position")}
                role="menuitem"
                type="button"
              >
                <LocateFixed aria-hidden="true" />
                <span>{isZh ? "重置宠物位置" : "Reset Position"}</span>
              </button>
            </div>

            <div className="custom-menu-divider" />

            <div className="custom-menu-nav-grid">
              <button
                className="custom-menu-pill"
                onClick={() => runAction("nav:pets")}
                role="menuitem"
                type="button"
              >
                <PawPrint aria-hidden="true" />
                <span>{isZh ? "宠物" : "Pets"}</span>
              </button>
              <button
                className="custom-menu-pill"
                onClick={() => runAction("nav:agents")}
                role="menuitem"
                type="button"
              >
                <Plug aria-hidden="true" />
                <span>Agent</span>
              </button>
              <button
                className="custom-menu-pill"
                onClick={() => runAction("nav:preferences")}
                role="menuitem"
                type="button"
              >
                <Settings2 aria-hidden="true" />
                <span>{isZh ? "通用" : "General"}</span>
              </button>
              <button
                className="custom-menu-pill"
                onClick={() => runAction("nav:about")}
                role="menuitem"
                type="button"
              >
                <Info aria-hidden="true" />
                <span>{isZh ? "关于" : "About"}</span>
              </button>
            </div>

            <div className="custom-menu-divider" />

            <div className="custom-menu-lang-row">
              <span className="custom-menu-lang-label">
                <Globe aria-hidden="true" />
                {isZh ? "语言" : "Language"}
              </span>
              <div className="custom-menu-lang-pills">
                <button
                  className="custom-menu-lang-btn"
                  data-active={isZh}
                  onClick={() => runAction("lang:zh-CN")}
                  type="button"
                >
                  中文
                </button>
                <button
                  className="custom-menu-lang-btn"
                  data-active={!isZh}
                  onClick={() => runAction("lang:en-US")}
                  type="button"
                >
                  EN
                </button>
              </div>
            </div>

            <div className="custom-menu-divider" />

            <button
              className="custom-menu-item custom-menu-item-danger"
              onClick={() => runAction("quit")}
              role="menuitem"
              type="button"
            >
              <LogOut aria-hidden="true" />
              <span>{isZh ? "退出应用" : "Quit AzureRipple"}</span>
            </button>
          </>
        ) : (
          <>
            <div className="custom-menu-group">
              <button
                className="custom-menu-item"
                onClick={() => runAction("open-settings")}
                role="menuitem"
                type="button"
              >
                <Settings2 aria-hidden="true" />
                <span>{isZh ? "打开设置" : "Open Settings"}</span>
              </button>

              <button
                className="custom-menu-item"
                onClick={() => runAction("toggle-file-shelf")}
                role="menuitem"
                type="button"
              >
                <Package aria-hidden="true" />
                <span>{isZh ? "文件暂存区" : "File Shelf"}</span>
              </button>
            </div>

            {payload.pets && payload.pets.length > 0 ? (
              <>
                <div className="custom-menu-divider" />
                <div className="custom-menu-section-header">
                  <PawPrint aria-hidden="true" />
                  <span>{isZh ? "切换宠物" : "Switch Pet"}</span>
                </div>
                <div className="custom-menu-pet-grid">
                  {payload.pets.map((pet) => {
                    const active = pet.id === payload.currentPetId;
                    return (
                      <button
                        className="custom-menu-pet-chip"
                        data-active={active ? "true" : undefined}
                        key={pet.id}
                        onClick={() => runAction(`switch-pet:${pet.id}`)}
                        role="menuitem"
                        title={pet.displayName}
                        type="button"
                      >
                        {pet.displayName}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            <div className="custom-menu-divider" />

            <div className="custom-menu-section-header">
              <Sparkles aria-hidden="true" />
              <span>{isZh ? "切换动作 / 预览表情" : "Preview Action"}</span>
              <button
                className="custom-menu-auto-btn"
                onClick={() => runAction("preview:auto")}
                title={isZh ? "恢复自动模式" : "Back to Auto"}
                type="button"
              >
                <RotateCcw aria-hidden="true" />
                <span>{isZh ? "自动" : "Auto"}</span>
              </button>
            </div>

            <div className="custom-menu-action-grid">
              {COMPACT_ACTION_ITEMS.map((item) => (
                <button
                  className="custom-menu-action-chip"
                  key={item.id}
                  onClick={() => runAction(`preview:${item.id}`)}
                  role="menuitem"
                  type="button"
                >
                  {isZh ? item.zh : item.en}
                </button>
              ))}
            </div>

            <div className="custom-menu-divider" />

            <div className="custom-menu-group">
              <button
                className="custom-menu-item"
                onClick={() => runAction("toggle-messages")}
                role="menuitem"
                type="button"
              >
                {payload.messagesVisible ? (
                  <MessageSquareOff aria-hidden="true" />
                ) : (
                  <MessageSquare aria-hidden="true" />
                )}
                <span>
                  {payload.messagesVisible
                    ? isZh
                      ? "隐藏消息"
                      : "Hide Messages"
                    : isZh
                      ? "显示消息"
                      : "Show Messages"}
                </span>
              </button>

              <button
                className="custom-menu-item"
                onClick={() => runAction("hide-pet")}
                role="menuitem"
                type="button"
              >
                <EyeOff aria-hidden="true" />
                <span>{isZh ? "隐藏宠物" : "Hide Pet"}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
