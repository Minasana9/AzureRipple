import {
  Check,
  CheckSquare,
  Copy,
  FileText,
  Folder,
  FolderOpen,
  GripVertical,
  Image as ImageIcon,
  Package,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

import type { ShelfFileEntry } from "../lib/appTypes";

interface PetFileShelfPopoverProps {
  items: ShelfFileEntry[];
  selectedPaths: string[];
  isZh: boolean;
  copiedPath: string | null;
  batchCopiedCount: number | null;
  onClose: () => void;
  onSelectItem: (
    path: string,
    modifiers?: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  ) => void;
  onToggleSelectAll: () => void;
  onRemove: (path: string) => void;
  onClearAll: () => void;
  onCopyPath: (path: string) => void;
  onCopyFiles: (paths: string[]) => void;
  onRevealInFolder: (path: string) => void;
  onStartDragOut: (paths: string[]) => void;
}

const DRAG_OUT_THRESHOLD_PX = 5;

export function PetFileShelfPopover({
  items,
  selectedPaths,
  isZh,
  copiedPath,
  batchCopiedCount,
  onClose,
  onSelectItem,
  onToggleSelectAll,
  onRemove,
  onClearAll,
  onCopyPath,
  onCopyFiles,
  onRevealInFolder,
  onStartDragOut,
}: PetFileShelfPopoverProps) {
  const dragOriginRef = useRef<{
    path: string;
    x: number;
    y: number;
    fired: boolean;
  } | null>(null);

  const selectedSet = new Set(selectedPaths);
  const allSelected = items.length > 0 && selectedPaths.length === items.length;
  const effectiveCopyPaths =
    selectedPaths.length > 0 ? selectedPaths : items.map((item) => item.path);

  // Support Ctrl+A (select all) and Ctrl+C (copy selected files) while shelf is open
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "a" && items.length > 0) {
        event.preventDefault();
        onToggleSelectAll();
      } else if (key === "c" && selectedPaths.length > 0) {
        event.preventDefault();
        onCopyFiles(selectedPaths);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [items.length, onCopyFiles, onToggleSelectAll, selectedPaths]);

  const handleRowPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    path: string,
  ) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    if ((event.target as Element).closest("button")) return;
    dragOriginRef.current = {
      path,
      x: event.clientX,
      y: event.clientY,
      fired: false,
    };
  };

  const handleRowPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.fired) return;
    if ((event.buttons & 1) === 0) {
      dragOriginRef.current = null;
      return;
    }
    if (
      Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >=
      DRAG_OUT_THRESHOLD_PX
    ) {
      origin.fired = true;
      // If dragging a selected row, drag all selected files together!
      const dragTargets =
        selectedSet.has(origin.path) && selectedPaths.length > 1
          ? selectedPaths
          : [origin.path];
      onStartDragOut(dragTargets);
    }
  };

  const handleRowPointerUp = () => {
    dragOriginRef.current = null;
  };

  const handleRowClick = (
    event: ReactMouseEvent<HTMLDivElement>,
    path: string,
  ) => {
    event.stopPropagation();
    if ((event.target as Element).closest("button")) return;
    onSelectItem(path, {
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
    });
  };

  return (
    <section
      aria-label={isZh ? "文件暂存区" : "File Shelf"}
      className="pet-shelf-popover"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <header className="pet-shelf-header">
        <div className="pet-shelf-title-wrap">
          <Package aria-hidden="true" className="pet-shelf-title-icon" />
          <span className="pet-shelf-title">
            {isZh ? "文件暂存区" : "File Shelf"}
          </span>
          <span className="pet-shelf-count">{items.length}</span>
        </div>
        <div className="pet-shelf-header-actions">
          {items.length > 0 ? (
            <button
              className="pet-shelf-header-btn pet-shelf-clear-btn"
              onClick={onClearAll}
              title={isZh ? "一键清空" : "Clear all"}
              type="button"
            >
              <Trash2 aria-hidden="true" />
              <span>{isZh ? "清空" : "Clear"}</span>
            </button>
          ) : null}
          <button
            aria-label={isZh ? "关闭" : "Close"}
            className="pet-shelf-icon-btn"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
        </div>
      </header>

      {items.length > 0 ? (
        <div className="pet-shelf-batch-bar">
          <button
            className="pet-shelf-select-all-btn"
            onClick={onToggleSelectAll}
            title={
              isZh
                ? "全选 / 取消全选（支持 Ctrl / Shift 多选）"
                : "Select all / none (Ctrl / Shift multi-select)"
            }
            type="button"
          >
            {allSelected ? (
              <CheckSquare aria-hidden="true" />
            ) : (
              <Square aria-hidden="true" />
            )}
            <span>
              {selectedPaths.length > 0
                ? isZh
                  ? `已选 ${selectedPaths.length}`
                  : `${selectedPaths.length} selected`
                : isZh
                  ? "全选"
                  : "All"}
            </span>
          </button>
          <button
            className="pet-shelf-copy-files-btn"
            data-copied={batchCopiedCount !== null ? "true" : undefined}
            onClick={() => onCopyFiles(effectiveCopyPaths)}
            title={
              isZh
                ? "复制文件到剪贴板，可直接 Ctrl+V 粘贴到文件夹或聊天窗口"
                : "Copy files to clipboard so you can paste them anywhere"
            }
            type="button"
          >
            {batchCopiedCount !== null ? (
              <>
                <Check aria-hidden="true" />
                <span>
                  {isZh
                    ? `已复制 ${batchCopiedCount} 个`
                    : `Copied ${batchCopiedCount}`}
                </span>
              </>
            ) : (
              <>
                <Copy aria-hidden="true" />
                <span>
                  {selectedPaths.length > 0
                    ? isZh
                      ? `复制已选 (${selectedPaths.length})`
                      : `Copy (${selectedPaths.length})`
                    : isZh
                      ? "复制全部文件"
                      : "Copy all"}
                </span>
              </>
            )}
          </button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="pet-shelf-empty">
          {isZh
            ? "把文件或图片拖到桌宠身上即可接住~"
            : "Drop files or images onto the pet to stash them~"}
        </p>
      ) : (
        <ul className="pet-shelf-list">
          {items.map((item) => {
            const isCopied = copiedPath === item.path;
            const isSelected = selectedSet.has(item.path);
            return (
              <li
                aria-selected={isSelected}
                className="pet-shelf-item"
                data-selected={isSelected ? "true" : undefined}
                key={item.path}
              >
                <div
                  className="pet-shelf-item-main"
                  onClick={(e) => handleRowClick(e, item.path)}
                  onPointerCancel={handleRowPointerUp}
                  onPointerDown={(e) => handleRowPointerDown(e, item.path)}
                  onPointerMove={handleRowPointerMove}
                  onPointerUp={handleRowPointerUp}
                  title={
                    isZh
                      ? `${item.path}\n（单击选中 / Ctrl+单击多选 / 按住可拖出）`
                      : `${item.path}\n(Click to select / Ctrl+Click multi-select / Drag out)`
                  }
                >
                  <button
                    aria-label={
                      isSelected
                        ? isZh
                          ? "取消选中"
                          : "Deselect"
                        : isZh
                          ? "选中文件"
                          : "Select file"
                    }
                    className="pet-shelf-check-btn"
                    data-checked={isSelected ? "true" : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectItem(item.path, {
                        ctrlKey: true,
                        shiftKey: e.shiftKey,
                      });
                    }}
                    type="button"
                  >
                    {isSelected ? (
                      <CheckSquare aria-hidden="true" />
                    ) : (
                      <GripVertical
                        aria-hidden="true"
                        className="pet-shelf-drag-grip"
                      />
                    )}
                  </button>
                  <span className="pet-shelf-file-icon" aria-hidden="true">
                    {item.isDir ? (
                      <Folder />
                    ) : item.isImage ? (
                      <ImageIcon />
                    ) : (
                      <FileText />
                    )}
                  </span>
                  <span className="pet-shelf-file-name">{item.name}</span>
                  {item.extension ? (
                    <span className="pet-shelf-ext">{item.extension}</span>
                  ) : null}
                </div>
                <div className="pet-shelf-item-actions">
                  <button
                    aria-label={isZh ? "复制路径" : "Copy path"}
                    className="pet-shelf-icon-btn"
                    data-copied={isCopied ? "true" : undefined}
                    onClick={() => onCopyPath(item.path)}
                    title={
                      isCopied
                        ? isZh
                          ? "已复制路径"
                          : "Copied path"
                        : isZh
                          ? "复制路径"
                          : "Copy path"
                    }
                    type="button"
                  >
                    {isCopied ? (
                      <Check aria-hidden="true" />
                    ) : (
                      <Copy aria-hidden="true" />
                    )}
                  </button>
                  <button
                    aria-label={isZh ? "打开所在文件夹" : "Reveal in folder"}
                    className="pet-shelf-icon-btn"
                    onClick={() => onRevealInFolder(item.path)}
                    title={isZh ? "打开所在文件夹" : "Reveal in folder"}
                    type="button"
                  >
                    <FolderOpen aria-hidden="true" />
                  </button>
                  <button
                    aria-label={isZh ? "移除" : "Remove"}
                    className="pet-shelf-icon-btn pet-shelf-remove-btn"
                    onClick={() => onRemove(item.path)}
                    title={isZh ? "移除" : "Remove"}
                    type="button"
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
