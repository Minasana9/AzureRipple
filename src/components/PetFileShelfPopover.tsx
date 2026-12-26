import {
  Check,
  Copy,
  FileText,
  Folder,
  FolderOpen,
  GripVertical,
  Image as ImageIcon,
  Package,
  Trash2,
  X,
} from "lucide-react";
import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import type { ShelfFileEntry } from "../lib/appTypes";

interface PetFileShelfPopoverProps {
  items: ShelfFileEntry[];
  isZh: boolean;
  copiedPath: string | null;
  onClose: () => void;
  onRemove: (path: string) => void;
  onClearAll: () => void;
  onCopyPath: (path: string) => void;
  onRevealInFolder: (path: string) => void;
  onStartDragOut: (path: string) => void;
}

const DRAG_OUT_THRESHOLD_PX = 5;

export function PetFileShelfPopover({
  items,
  isZh,
  copiedPath,
  onClose,
  onRemove,
  onClearAll,
  onCopyPath,
  onRevealInFolder,
  onStartDragOut,
}: PetFileShelfPopoverProps) {
  const dragOriginRef = useRef<{ path: string; x: number; y: number; fired: boolean } | null>(
    null,
  );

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
    if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >= DRAG_OUT_THRESHOLD_PX) {
      origin.fired = true;
      onStartDragOut(origin.path);
    }
  };

  const handleRowPointerUp = () => {
    dragOriginRef.current = null;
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
            return (
              <li className="pet-shelf-item" key={item.path}>
                <div
                  className="pet-shelf-item-main"
                  onPointerCancel={handleRowPointerUp}
                  onPointerDown={(e) => handleRowPointerDown(e, item.path)}
                  onPointerMove={handleRowPointerMove}
                  onPointerUp={handleRowPointerUp}
                  title={
                    isZh
                      ? `${item.path}\n（按住可拖出到其他应用）`
                      : `${item.path}\n(Drag out to other apps)`
                  }
                >
                  <GripVertical aria-hidden="true" className="pet-shelf-drag-grip" />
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
                    title={isCopied ? (isZh ? "已复制" : "Copied") : isZh ? "复制路径" : "Copy path"}
                    type="button"
                  >
                    {isCopied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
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
