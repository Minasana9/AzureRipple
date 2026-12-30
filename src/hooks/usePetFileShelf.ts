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
  selectedPaths: string[];
  shelfOpen: boolean;
  phase: FileShelfPhase;
  catchBubble: string | null;
  copiedPath: string | null;
  batchCopiedCount: number | null;
  toggleShelf: () => void;
  closeShelf: () => void;
  selectItem: (
    path: string,
    modifiers?: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  ) => void;
  toggleSelectAll: () => void;
  clearSelection: () => void;
  removeItem: (path: string) => void;
  clearAll: () => void;
  copyPath: (path: string) => Promise<void>;
  copyFiles: (paths: string[]) => Promise<void>;
  revealInFolder: (path: string) => Promise<void>;
  startDragOut: (paths: string | string[]) => Promise<void>;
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
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [catching, setCatching] = useState(false);
  const [catchBubble, setCatchBubble] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [batchCopiedCount, setBatchCopiedCount] = useState<number | null>(null);

  const catchTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const batchCopiedTimerRef = useRef<number | null>(null);
  const lastSelectedAnchorRef = useRef<string | null>(null);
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
    if (batchCopiedTimerRef.current !== null) {
      window.clearTimeout(batchCopiedTimerRef.current);
      batchCopiedTimerRef.current = null;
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
    setSelectedPaths([]);
    lastSelectedAnchorRef.current = null;
  }, []);

  const selectItem = useCallback(
    (
      path: string,
      modifiers?: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
    ) => {
      const multi = Boolean(modifiers?.ctrlKey || modifiers?.metaKey);
      const range = Boolean(modifiers?.shiftKey);

      setSelectedPaths((prev) => {
        if (range && lastSelectedAnchorRef.current) {
          const anchorIdx = items.findIndex(
            (item) => item.path === lastSelectedAnchorRef.current,
          );
          const targetIdx = items.findIndex((item) => item.path === path);
          if (anchorIdx !== -1 && targetIdx !== -1) {
            const start = Math.min(anchorIdx, targetIdx);
            const end = Math.max(anchorIdx, targetIdx);
            const rangePaths = items.slice(start, end + 1).map((item) => item.path);
            if (multi) {
              const merged = new Set([...prev, ...rangePaths]);
              return items
                .map((item) => item.path)
                .filter((p) => merged.has(p));
            }
            return rangePaths;
          }
        }

        lastSelectedAnchorRef.current = path;

        if (multi) {
          if (prev.includes(path)) {
            return prev.filter((p) => p !== path);
          }
          return [...prev, path];
        }

        // Plain click toggles single selection if clicking the only selected item,
        // otherwise selects just this item.
        if (prev.length === 1 && prev[0] === path) {
          return [];
        }
        return [path];
      });
    },
    [items],
  );

  const toggleSelectAll = useCallback(() => {
    setSelectedPaths((prev) => {
      if (prev.length === items.length) {
        return [];
      }
      return items.map((item) => item.path);
    });
  }, [items]);

  const clearSelection = useCallback(() => {
    setSelectedPaths([]);
    lastSelectedAnchorRef.current = null;
  }, []);

  const removeItem = useCallback((path: string) => {
    setSelectedPaths((prev) => prev.filter((p) => p !== path));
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
    setSelectedPaths([]);
    lastSelectedAnchorRef.current = null;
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

  const copyFiles = useCallback(async (paths: string[]) => {
    const unique = Array.from(new Set(paths.filter(Boolean)));
    if (unique.length === 0) return;
    let copiedCount = unique.length;
    try {
      copiedCount = await invoke<number>("copy_files_to_clipboard", {
        paths: unique,
      });
    } catch {
      // Fallback to newline-separated paths when outside Windows/Tauri
      try {
        await invoke("copy_text_to_clipboard", { text: unique.join("\n") });
      } catch {
        try {
          await navigator.clipboard.writeText(unique.join("\n"));
        } catch {
          return;
        }
      }
    }
    setBatchCopiedCount(copiedCount);
    if (batchCopiedTimerRef.current !== null) {
      window.clearTimeout(batchCopiedTimerRef.current);
    }
    batchCopiedTimerRef.current = window.setTimeout(() => {
      batchCopiedTimerRef.current = null;
      setBatchCopiedCount(null);
    }, 1_600);
  }, []);

  const revealInFolder = useCallback(async (path: string) => {
    try {
      await invoke("reveal_file_in_folder", { path });
    } catch {
      // Ignore error if file was moved.
    }
  }, []);

  const startDragOut = useCallback(async (paths: string | string[]) => {
    const list = Array.isArray(paths) ? paths : [paths];
    const unique = Array.from(new Set(list.filter(Boolean)));
    if (unique.length === 0) return;
    try {
      await invoke("start_file_drag_out", { paths: unique });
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
    selectedPaths,
    shelfOpen,
    phase,
    catchBubble: effectiveBubble,
    copiedPath,
    batchCopiedCount,
    toggleShelf,
    closeShelf,
    selectItem,
    toggleSelectAll,
    clearSelection,
    removeItem,
    clearAll,
    copyPath,
    copyFiles,
    revealInFolder,
    startDragOut,
  };
}
