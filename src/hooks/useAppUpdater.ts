import { relaunch } from "@tauri-apps/plugin-process";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { useCallback, useRef, useState } from "react";

const CHECK_TIMEOUT_MS = 15_000;

export type UpdaterState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "up-to-date" }
  | {
      status: "available";
      version: string;
      body: string;
      date?: string;
    }
  | {
      status: "downloading";
      version: string;
      body: string;
      downloadedBytes: number;
      totalBytes: number | null;
      percent: number;
    }
  | {
      status: "installing";
      version: string;
    }
  | {
      status: "error";
      message: string;
    };

function formatFriendlyError(error: unknown, isZh: boolean): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes("timeout") || lower.includes("timed out")) {
    return isZh
      ? "检查更新超时，请检查网络连接或代理设置后重试"
      : "Update check timed out. Please check your network or proxy settings.";
  }
  if (
    lower.includes("404") ||
    lower.includes("not found") ||
    lower.includes("latest.json") ||
    lower.includes("valid release json")
  ) {
    return isZh
      ? "未找到可用的更新描述文件（latest.json），可能尚未发布支持自动更新的版本"
      : "Update manifest (latest.json) not found on GitHub Releases yet.";
  }
  if (
    lower.includes("pubkey") ||
    lower.includes("public key") ||
    lower.includes("signature")
  ) {
    return isZh
      ? "更新签名校验未配置或公钥无效，请检查 updater pubkey 配置"
      : "Updater public key is not configured or signature verification failed.";
  }
  if (
    lower.includes("proxy") ||
    lower.includes("dns") ||
    lower.includes("connect") ||
    lower.includes("network") ||
    lower.includes("sendrequest") ||
    lower.includes("error sending request")
  ) {
    return isZh
      ? "网络连接或代理异常，无法访问 GitHub 更新服务，请稍后重试"
      : "Network or proxy error while reaching GitHub Releases. Please try again.";
  }

  return isZh ? `检查更新失败：${raw}` : `Update failed: ${raw}`;
}

export function useAppUpdater(isZh: boolean) {
  const [state, setState] = useState<UpdaterState>({ status: "idle" });
  const pendingUpdateRef = useRef<Update | null>(null);

  const checkForUpdate = useCallback(async (): Promise<UpdaterState> => {
    setState({ status: "checking" });
    pendingUpdateRef.current = null;

    let timeoutId: number | null = null;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => {
          reject(new Error("Request timed out"));
        }, CHECK_TIMEOUT_MS);
      });

      const update = await Promise.race([check(), timeoutPromise]);
      if (timeoutId !== null) window.clearTimeout(timeoutId);

      if (!update) {
        const next: UpdaterState = { status: "up-to-date" };
        setState(next);
        return next;
      }

      pendingUpdateRef.current = update;
      const next: UpdaterState = {
        status: "available",
        version: update.version,
        body: (update.body ?? "").trim(),
        date: update.date,
      };
      setState(next);
      return next;
    } catch (error) {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      const next: UpdaterState = {
        status: "error",
        message: formatFriendlyError(error, isZh),
      };
      setState(next);
      return next;
    }
  }, [isZh]);

  const installUpdate = useCallback(async (): Promise<void> => {
    let update = pendingUpdateRef.current;
    if (!update) {
      try {
        update = await check();
        pendingUpdateRef.current = update;
      } catch (error) {
        setState({
          status: "error",
          message: formatFriendlyError(error, isZh),
        });
        return;
      }
    }
    if (!update) {
      setState({ status: "up-to-date" });
      return;
    }

    const version = update.version;
    const body = (update.body ?? "").trim();
    let downloadedBytes = 0;
    let totalBytes: number | null = null;

    setState({
      status: "downloading",
      version,
      body,
      downloadedBytes: 0,
      totalBytes: null,
      percent: 0,
    });

    try {
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") {
          totalBytes = event.data.contentLength ?? null;
          setState({
            status: "downloading",
            version,
            body,
            downloadedBytes: 0,
            totalBytes,
            percent: 0,
          });
        } else if (event.event === "Progress") {
          downloadedBytes += event.data.chunkLength;
          const percent =
            totalBytes && totalBytes > 0
              ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100))
              : 0;
          setState({
            status: "downloading",
            version,
            body,
            downloadedBytes,
            totalBytes,
            percent,
          });
        } else if (event.event === "Finished") {
          setState({
            status: "installing",
            version,
          });
        }
      });

      setState({ status: "installing", version });
      await relaunch();
    } catch (error) {
      setState({
        status: "error",
        message: formatFriendlyError(error, isZh),
      });
    }
  }, [isZh]);

  return {
    state,
    checkForUpdate,
    installUpdate,
  };
}
