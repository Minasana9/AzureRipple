import { listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { AlertCircle, Download, ExternalLink, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";

import { PetSprite } from "./components/PetSprite";
import { Button } from "./components/ui/button";
import { useAppState, useLocale, useSelectedPet } from "./hooks/useAppStore";
import { useAppUpdater } from "./hooks/useAppUpdater";
import { useOpenExternalUrl } from "./hooks/useOpenExternalUrl";
import { AZURERIPPLE_REPO_URL } from "./lib/appLinks";
import { getPetActionConfig } from "./lib/petActionConfigs";

type UpdatePromptPayload = {
  version: string;
  body: string;
};

declare global {
  interface Window {
    __TWICEPAL_UPDATE_PROMPT__?: UpdatePromptPayload;
  }
}

const AVATAR_COMPOSED = {
  bodySpriteRow: "idle" as const,
  emotionOverlay: null,
  dragging: false,
};

function readInitialPayload(): UpdatePromptPayload {
  const raw = window.__TWICEPAL_UPDATE_PROMPT__;
  if (raw && typeof raw.version === "string") {
    return {
      version: raw.version,
      body: typeof raw.body === "string" ? raw.body : "",
    };
  }
  return { version: "", body: "" };
}

const startWindowDrag = (event: ReactPointerEvent<HTMLElement>) => {
  if (event.button !== 0) return;
  const target = event.target;
  if (
    target instanceof Element &&
    target.closest("button, a, input, [role='button'], [data-no-drag]")
  ) {
    return;
  }
  void getCurrentWebviewWindow().startDragging();
};

export function UpdatePromptWindow() {
  const appState = useAppState();
  const selectedPet = useSelectedPet();
  const locale = useLocale();
  const isZh = locale !== "en-US";
  const openExternal = useOpenExternalUrl();
  const updater = useAppUpdater(isZh);
  const [payload, setPayload] = useState<UpdatePromptPayload>(readInitialPayload);

  useEffect(() => {
    document.documentElement.classList.add("update-prompt-doc");
    document.body.classList.add("update-prompt-doc");
    return () => {
      document.documentElement.classList.remove("update-prompt-doc");
      document.body.classList.remove("update-prompt-doc");
    };
  }, []);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    let disposed = false;
    void listen<UpdatePromptPayload>("twicepal-update-prompt-data", (event) => {
      if (event.payload && typeof event.payload.version === "string") {
        setPayload({
          version: event.payload.version,
          body: typeof event.payload.body === "string" ? event.payload.body : "",
        });
      }
    }).then((cleanup) => {
      if (disposed) cleanup();
      else dispose = cleanup;
    });
    return () => {
      disposed = true;
      dispose?.();
    };
  }, []);

  // Pre-fetch the live Tauri Update handle so clicking "立即更新" starts instantly.
  useEffect(() => {
    void updater.checkForUpdate().then((res) => {
      if (res.status === "available") {
        setPayload((prev) => ({
          version: res.version || prev.version,
          body: res.body || prev.body,
        }));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closePrompt = () => {
    void getCurrentWebviewWindow().close();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        updater.state.status !== "downloading" &&
        updater.state.status !== "installing"
      ) {
        closePrompt();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [updater.state.status]);

  const activePet = useMemo(() => {
    if (selectedPet) return selectedPet;
    return appState?.pets?.[0] ?? null;
  }, [appState?.pets, selectedPet]);

  const memberTheme = useMemo(
    () => getPetActionConfig(activePet?.slug),
    [activePet?.slug],
  );

  const cardStyle = useMemo(
    () =>
      ({
        "--member-accent": memberTheme.accentColor,
        "--member-accent-soft": memberTheme.accentSoft,
        "--member-accent-text": memberTheme.accentText,
      }) as CSSProperties,
    [memberTheme],
  );

  const isBusy =
    updater.state.status === "downloading" ||
    updater.state.status === "installing";
  const displayVersion =
    updater.state.status === "available" ||
    updater.state.status === "downloading" ||
    updater.state.status === "installing"
      ? updater.state.version
      : payload.version;
  const displayBody =
    updater.state.status === "available" || updater.state.status === "downloading"
      ? updater.state.body || payload.body
      : payload.body;

  return (
    <main className="update-prompt-window">
      <section
        aria-label={isZh ? "发现新版本" : "Update Available"}
        className="update-prompt-card"
        style={cardStyle}
      >
        <header
          className="update-prompt-header"
          data-tauri-drag-region
          onPointerDown={startWindowDrag}
        >
          <div className="update-prompt-identity">
            <span className="update-prompt-avatar" aria-hidden="true">
              {activePet ? (
                <PetSprite
                  animated={false}
                  composed={AVATAR_COMPOSED}
                  pet={activePet}
                  scale={Math.min(
                    42 / activePet.frameWidth,
                    42 / activePet.frameHeight,
                  )}
                />
              ) : (
                <Sparkles className="update-prompt-avatar-fallback" />
              )}
            </span>
            <div className="update-prompt-title-group">
              <div className="update-prompt-title-row">
                <h1 className="update-prompt-title">
                  {isZh ? "发现新版本" : "New Version Available"}
                </h1>
                {displayVersion ? (
                  <span className="update-prompt-version-pill">
                    V{displayVersion}
                  </span>
                ) : null}
              </div>
              <p className="update-prompt-subtitle">
                {isZh
                  ? `当前 V${__APP_VERSION__} · ${activePet?.displayName ?? "TwicePal"} 提醒你升级`
                  : `Current V${__APP_VERSION__} · Update ready for ${activePet?.displayName ?? "TwicePal"}`}
              </p>
            </div>
          </div>

          <button
            aria-label={isZh ? "关闭更新提醒" : "Close update reminder"}
            className="update-prompt-close"
            disabled={isBusy}
            onClick={closePrompt}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="update-prompt-notes" data-no-drag>
          <div className="update-prompt-notes-label">
            {isZh ? "本次更新内容" : "What's New"}
          </div>
          <div className="update-prompt-notes-body">
            {displayBody ||
              (isZh
                ? "包含体验优化与问题修复，建议升级到最新版本。"
                : "Includes improvements and bug fixes. Updating is recommended.")}
          </div>
        </div>

        {updater.state.status === "error" ? (
          <div className="update-prompt-error" role="alert">
            <AlertCircle aria-hidden="true" />
            <span>{updater.state.message}</span>
          </div>
        ) : null}

        {updater.state.status === "downloading" ||
        updater.state.status === "installing" ? (
          <div className="update-prompt-progress-wrap">
            <div className="update-prompt-progress-meta">
              <span>
                {updater.state.status === "installing"
                  ? isZh
                    ? "正在安装并重启应用…"
                    : "Installing and restarting…"
                  : isZh
                    ? "正在下载更新包…"
                    : "Downloading update…"}
              </span>
              <span className="update-prompt-progress-pct">
                {updater.state.status === "downloading"
                  ? `${updater.state.percent}%`
                  : "100%"}
              </span>
            </div>
            <div
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={
                updater.state.status === "downloading"
                  ? updater.state.percent
                  : 100
              }
              className="update-prompt-progress-track"
              role="progressbar"
            >
              <div
                className="update-prompt-progress-fill"
                style={{
                  width: `${
                    updater.state.status === "downloading"
                      ? updater.state.percent
                      : 100
                  }%`,
                }}
              />
            </div>
          </div>
        ) : (
          <footer className="update-prompt-footer">
            <div className="update-prompt-footer-left">
              <Button
                onClick={closePrompt}
                size="sm"
                type="button"
                variant="outline"
              >
                {isZh ? "稍后提醒" : "Later"}
              </Button>
              {updater.state.status === "error" ? (
                <button
                  className="update-prompt-gh-link"
                  onClick={() =>
                    void openExternal(`${AZURERIPPLE_REPO_URL}/releases/latest`)
                  }
                  type="button"
                >
                  <ExternalLink aria-hidden="true" />
                  <span>{isZh ? "手动下载" : "GitHub"}</span>
                </button>
              ) : null}
            </div>
            <Button
              className="update-prompt-primary-btn"
              onClick={() => void updater.installUpdate()}
              size="sm"
              type="button"
            >
              <Download aria-hidden="true" />
              {updater.state.status === "error"
                ? isZh
                  ? "重试更新"
                  : "Retry Update"
                : isZh
                  ? "立即更新"
                  : "Update Now"}
            </Button>
          </footer>
        )}
      </section>
    </main>
  );
}
