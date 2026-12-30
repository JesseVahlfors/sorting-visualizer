import usePlayback from '../hooks/usePlayback';
import { algorithms } from '../sortingApi';

const counterLabels = {
  comparisons: 'Comparisons',
  writes: 'Writes',
  swaps: 'Swaps',
  moves: 'Moves',
};

function describeOperation(step) {
  if (!step) return 'Waiting';
  if (step.type === 'move') return `move ${step.from}→${step.to}`;
  if (step.indices) return `${step.type} ${step.indices.join(', ')}`;
  return `${step.type} ${step.index ?? ''}`.trim();
}

function Bars({ frame }) {
  const { active, array, sorted, pivot, held, gap, operation } = frame;
  const showValues = array.length <= 20;
  return (
    <div
      className="bars"
      role="img"
      aria-label={`Current array: ${array.map((value, index) => index === gap ? 'gap' : value).join(', ')}${held === null ? '' : `. Held key: ${held}`}${pivot === null ? '' : `. Pivot at index ${pivot}`}`}
    >
      {array.map((value, index) => {
        const isGap = index === gap;
        const isPivot = index === pivot;
        let highlight = '';
        if (active.includes(index)) highlight = operation?.type === 'compare' ? 'compare' : 'change';
        const classes = ['bar', highlight, sorted.has(index) && 'sorted', isPivot && 'pivot'];
        return (
          <div className={isGap ? 'bar-slot gap' : 'bar-slot'} key={index}>
            {isGap ? (
              held !== null && <span className="held-key">{showValues && held}</span>
            ) : (
              <span className={classes.filter(Boolean).join(' ')} style={{ '--value': value }}>
                {isPivot && <span className="pivot-marker">◆</span>}
                {showValues && value}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PlaybackView({ array, result, playing, speed, complete, onComplete, error, onRetry, name }) {
  const frame = usePlayback(array, result, playing, speed, onComplete);
  const depth = Math.max(...frame.depths);
  const operation = complete ? 'Finished' : describeOperation(frame.operation);

  return (
    <>
      <div className="visualizer">
        <Bars frame={frame} />
        {error && (
          <div className="error-box">
            <p role="alert">{name} could not load steps.</p>
            <button type="button" onClick={onRetry} aria-label={`Retry ${name}`}>Retry</button>
          </div>
        )}
      </div>
      <div className="depth-row">
        {result?.steps.some((step) => step.type === 'group') && (
          <>
            <span className="depth-strip" aria-hidden="true">
              <span style={{ width: `${Math.min(depth, array.length - 1) / Math.max(array.length - 1, 1) * 100}%` }} />
            </span>
            <span>Depth {depth}</span>
          </>
        )}
      </div>
      <div className="step-row">
        <span>Step {frame.currentStep} / {result?.steps.length ?? 0}</span>
        <span className="current-operation" title={operation}>{operation}</span>
      </div>
      <dl className="operation-counts">
        {Object.entries(counterLabels).map(([key, label]) => (
          <div key={key}><dt>{label}</dt><dd>{frame.counts[key]}</dd></div>
        ))}
      </dl>
    </>
  );
}

export default function AlgorithmCard({
  card, array, playing, paused, speed, revision, removable, onChange, onComplete, onRemove, onRetry,
}) {
  const { id, algorithm, result, complete, loading, error } = card;
  const name = algorithms[algorithm];
  const status = complete ? 'Complete'
    : error ? 'Error'
      : loading ? 'Loading'
        : playing ? 'Playing'
          : paused ? 'Paused'
            : result ? 'Ready' : 'Idle';

  return (
    <article aria-labelledby={`card-${id}-heading`} className="card-container" data-status={status}>
      <h2 className="visually-hidden" id={`card-${id}-heading`}>{name}</h2>
      <div className="card-header">
        <select
          name={`algorithm-${id}`}
          aria-label={`Algorithm for card ${id}`}
          value={algorithm}
          onChange={(event) => onChange(id, event.target.value)}
        >
          {Object.entries(algorithms).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <span className="card-status">{status}</span>
        <button type="button" className="remove-card" aria-label={`Remove ${name}, card ${id}`}
          disabled={!removable} onClick={() => onRemove(id)}>×</button>
      </div>
      <PlaybackView
        key={revision}
        array={array}
        result={result}
        playing={playing && !complete}
        speed={speed}
        complete={complete}
        onComplete={() => onComplete(id)}
        error={error}
        onRetry={() => onRetry(card)}
        name={name}
      />
    </article>
  );
}
