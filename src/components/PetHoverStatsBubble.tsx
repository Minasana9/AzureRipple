export type PetHoverStatsBubbleProps = {
  visible: boolean;
  todayCount: number;
  songTitle?: string | null;
};

export function PetHoverStatsBubble({
  visible,
  todayCount,
  songTitle,
}: PetHoverStatsBubbleProps) {
  const formattedCount = todayCount.toLocaleString();
  const trimmedSong = songTitle?.trim() || null;

  return (
    <div
      className="pet-hover-stats-bubble"
      data-visible={visible ? "true" : "false"}
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
    >
      <div className="pet-hover-stats-row">
        <span className="pet-hover-stats-icon" aria-hidden="true">
          ♥
        </span>
        <span className="pet-hover-stats-count">{formattedCount}</span>
      </div>
      {trimmedSong ? (
        <div className="pet-hover-stats-song" title={trimmedSong}>
          <span className="pet-hover-stats-note" aria-hidden="true">
            ♪
          </span>
          <span className="pet-hover-stats-song-text">{trimmedSong}</span>
        </div>
      ) : null}
    </div>
  );
}
