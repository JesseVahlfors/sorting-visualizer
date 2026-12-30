const speeds = ['Slow', 'Normal', 'Fast'];

export default function ControlsArea({ action, blocked, speed, onAction, onGenerate, onSpeed }) {
  return (
    <section className="toolbar" aria-label="Shared playback controls">
      <div className="toolbar-actions">
        <button type="button" className="primary" aria-disabled={blocked}
          onClick={() => { if (!blocked) onAction(); }}>{action}</button>
        <button type="button" onClick={onGenerate}>Generate Array</button>
      </div>
      <div className="speed-control">
        <span id="speed-label">Speed</span>
        <div className="segmented" role="group" aria-labelledby="speed-label">
          {speeds.map((label) => {
            const value = label.toLowerCase();
            return (
              <button key={value} type="button" aria-pressed={speed === value} onClick={() => onSpeed(value)}>
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
