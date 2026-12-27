import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useCallback, useEffect, useRef, useState } from "react";

import type { ShelfFileEntry } from "../lib/appTypes";

const STORAGE_KEY = "azureripple:file-shelf:v1";
const CATCH_ANIMATION_MS = 850;
const CATCH_BUBBLE_MS = 2_200;

export type FileShelfPhase = "none" | "drag_over" | "catch" | "holding";

export type UsePetFileShelfOptions = {
  isZh: boolean;
  onCatchSound?: () => void;
};

export type UsePetFileShelfResult = {
  items: ShelfFileEntry[];
  shelfOpen: boolean;
  phase: FileShelfPhase;
  catchBubble: string | null;
  copiedPath: string | null;
  toggleShelf: () => void;
  closeShelf: () => void;
  removeItem: (path: string) => void;
  clearAll: () => void;
  copyPath: (path: string) => Promise<void>;
  revealInFolder: (path: string) => Promise<void>;
  startDragOut: (path: string) => Promise<void>;
};

function loadPersistedItems(): ShelfFileEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is ShelfFileEntry =>
        Boolean(entry) &&
        typeof entry.path === "string" &&
        typeof entry.name === "string" &&
        typeof entry.extension === "string" &&
        typeof entry.isImage === "boolean" &&
        typeof entry.isDir === "boolean",
    );
  } catch {
    return [];
  }
}

function savePersistedItems(items: ShelfFileEntry[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors.
  }
}

export function usePetFileShelf(
  options: UsePetFileShelfOptions,
): UsePetFileShelfResult {
  const { isZh, onCatchSound } = options;
  const [items, setItems] = useState<ShelfFileEntry[]>(loadPersistedItems);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [catching, setCatching] = useState(false);
  const [catchBubble, setCatchBubble] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const catchTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const onCatchSoundRef = useRef(onCatchSound);
  const isZhRef = useRef(isZh);

  useEffect(() => {
    onCatchSoundRef.current = onCatchSound;
  }, [onCatchSound]);

  useEffect(() => {
    isZhRef.current = isZh;
  }, [isZh]);

  useEffect(() => {
    savePersistedItems(items);
  }, [items]);

  const clearTimers = useCallback(() => {
    if (catchTimerRef.current !== null) {
      window.clearTimeout(catchTimerRef.current);
      catchTimerRef.current = null;
    }
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const triggerCatchFeedback = useCallback((added: ShelfFileEntry[]) => {
    if (catchTimerRef.current !== null) {
      window.clearTimeout(catchTimerRef.current);
    }
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }

    setCatching(true);
    onCatchSoundRef.current?.();

    const zh = isZhRef.current;
    const bubble =
      added.length === 1
        ? zh
          ? `接住了 ${added[0].name}`
          : `Caught ${added[0].name}`
        : zh
          ? `接住了 +${added.length}`
          : `Caught +${added.length}`;
    setCatchBubble(bubble);

    catchTimerRef.current = window.setTimeout(() => {
      catchTimerRef.current = null;
      setCatching(false);
    }, CATCH_ANIMATION_MS);

    bubbleTimerRef.current = window.setTimeout(() => {
      bubbleTimerRef.current = null;
      setCatchBubble(null);
    }, CATCH_BUBBLE_MS);
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;

    const handleDropPaths = async (paths: string[]) => {
      if (!paths || paths.length === 0) return;
      try {
        const entries = await invoke<ShelfFileEntry[]>("inspect_dropped_files", {
          paths,
        });
        if (entries.length === 0) return;
        setItems((prev) => {
          const existingPaths = new Set(prev.map((item) => item.path));
          const uniqueNew = entries.filter((entry) => !existingPaths.has(entry.path));
          return uniqueNew.length > 0 ? [...uniqueNew, ...prev] : prev;
        });
        triggerCatchFeedback(entries);
      } catch {
        // Ignore inspect failure.
      }
    };

    try {
      void getCurrentWebviewWindow()
        .onDragDropEvent((event) => {
          const payload = event.payload;
          if (payload.type === "enter" || payload.type === "over") {
            setDragOver(true);
          } else if (payload.type === "leave") {
            setDragOver(false);
          } else if (payload.type === "drop") {
            setDragOver(false);
            void handleDropPaths(payload.paths);
          }
        })
        .then((cleanup) => {
          if (disposed) cleanup();
          else unlisten = cleanup;
        })
        .catch(() => undefined);
    } catch {
      // Running outside Tauri (e.g. Playwright browser harness).
    }

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [triggerCatchFeedback]);

  const toggleShelf = useCallback(() => {
    setShelfOpen((open) => !open);
  }, []);

  const closeShelf = useCallback(() => {
    setShelfOpen(false);
  }, []);

  const removeItem = useCallback((path: string) => {
    setItems((prev) => {
      const next = prev.filter((item) => item.path !== path);
      if (next.length === 0) {
        setShelfOpen(false);
      }
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setItems([]);
    setShelfOpen(false);
  }, []);

  const copyPath = useCallback(async (path: string) => {
    try {
      await invoke("copy_text_to_clipboard", { text: path });
    } catch {
      try {
        await navigator.clipboard.writeText(path);
      } catch {
        return;
      }
    }
    setCopiedPath(path);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopiedPath(null);
    }, 1_400);
  }, []);

  const revealInFolder = useCallback(async (path: string) => {
    try {
      await invoke("reveal_file_in_folder", { path });
    } catch {
      // Ignore error if file was moved.
    }
  }, []);

  const startDragOut = useCallback(async (path: string) => {
    try {
      await invoke("start_file_drag_out", { paths: [path] });
    } catch {
      // Ignore if native drag-out unavailable.
    }
  }, []);

  const phase: FileShelfPhase = dragOver
    ? "drag_over"
    : catching
      ? "catch"
      : items.length > 0
        ? "holding"
        : "none";

  const effectiveBubble = dragOver
    ? isZh
      ? "松手接住~"
      : "Drop to catch~"
    : catchBubble;

  return {
    items,
    shelfOpen,
    phase,
    catchBubble: effectiveBubble,
    copiedPath,
    toggleShelf,
    closeShelf,
    removeItem,
    clearAll,
    copyPath,
    revealInFolder,
    startDragOut,
  };
}
