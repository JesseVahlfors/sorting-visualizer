import { useEffect, useRef, useState } from 'react';
import AlgorithmCard from './AlgorithmCard';
import ControlsArea from './ControlsArea';
import { algorithms, loadSort } from '../sortingApi';

const defaults = ['bubble', 'quick', 'insertion', 'merge'];
const legend = {
  unsorted: 'Unsorted', compare: 'Compare', change: 'Swap / Write / Move',
  pivot: 'Pivot', held: 'Held key', gap: 'Gap', sorted: 'Sorted', depth: 'Depth',
};

function createArray() {
  return Array.from({ length: 16 }, () => Math.floor(Math.random() * 10) + 1);
}

function initialCards() {
  const phone = window.matchMedia('(max-width: 780px)').matches;
  return defaults.slice(0, phone ? 2 : 4).map((algorithm, index) => ({ id: index + 1, algorithm }));
}

export default function VisualizationArea() {
  const [array, setArray] = useState(createArray);
  const [cards, setCards] = useState(initialCards);
  const [mode, setMode] = useState('idle');
  const [speed, setSpeed] = useState('normal');
  const [revision, setRevision] = useState(0);
  const nextId = useRef(5);
  const requests = useRef(new Map());
  const grid = useRef(null);

  useEffect(() => {
    const active = requests.current;
    return () => active.forEach((request) => request.abort());
  }, []);

  function updateCard(id, fields) {
    setCards((current) => current.map((card) => card.id === id ? { ...card, ...fields } : card));
  }

  async function requestSteps({ id, algorithm }) {
    const controller = new AbortController();
    requests.current.get(id)?.abort();
    requests.current.set(id, controller);
    updateCard(id, { loading: true, error: false });
    try {
      const result = await loadSort(array, algorithm, controller.signal);
      if (!controller.signal.aborted) updateCard(id, { result });
    } catch {
      if (!controller.signal.aborted) updateCard(id, { error: true });
    } finally {
      if (!controller.signal.aborted) {
        requests.current.delete(id);
        updateCard(id, { loading: false });
      }
    }
  }

  function reset(nextCards, nextArray = array) {
    requests.current.forEach((request) => request.abort());
    requests.current.clear();
    setCards(nextCards.map(({ id, algorithm }) => ({ id, algorithm })));
    setArray(nextArray);
    setRevision((value) => value + 1);
    setMode('idle');
  }

  function addCard() {
    const algorithm = Object.keys(algorithms).find((key) => !cards.some((card) => card.algorithm === key));
    reset([...cards, { algorithm, id: nextId.current++ }]);
    if (cards.length === 3) grid.current.querySelector('select')?.focus();
  }

  function removeCard(id) {
    requests.current.get(id)?.abort();
    requests.current.delete(id);
    setCards((current) => current.filter((card) => card.id !== id));
    const remaining = cards.find((card) => card.id !== id);
    grid.current.querySelector(`[name="algorithm-${remaining.id}"]`)?.focus();
  }

  const ready = cards.every((card) => card.result && !card.loading);
  const complete = cards.every((card) => card.complete);
  const playing = mode === 'active' && ready && !complete;
  const paused = mode === 'paused';
  const waiting = mode === 'active' && !ready;
  const issue = cards.some((card) => card.error);

  function primaryAction() {
    if (playing) {
      setMode('paused');
    } else if (complete) {
      setCards((current) => current.map((card) => ({ ...card, complete: false })));
      setRevision((value) => value + 1);
      setMode('active');
    } else if (paused) {
      setMode('active');
    } else {
      setMode('active');
      cards.forEach(requestSteps);
    }
  }

  const action = complete ? 'Replay' : paused ? 'Resume' : playing ? 'Pause' : 'Start';
  const status = waiting ? (issue ? 'Retry or remove a failed card' : 'Loading steps')
    : complete ? 'Complete' : playing ? 'Playing' : paused ? 'Paused' : 'Ready';

  return (
    <>
      <div className="demo-header">
        <div>
          <a className="back-link" href="https://www.jessevahlfors.com/projects/sorting-visualizer/">
            <span aria-hidden="true">←</span> Back to project
          </a>
          <h1>Sorting Visualizer</h1>
          <p>Compare sorting algorithms on the same array. Django generates the steps, and React replays them side by side.</p>
        </div>
        <div className="header-meta">
          <span>{array.length} values · Shared array</span>
          <span aria-live="polite">{status}</span>
        </div>
      </div>
      <ControlsArea action={action} blocked={waiting} speed={speed}
        onAction={primaryAction} onGenerate={() => reset(cards, createArray())} onSpeed={setSpeed} />
      <div className="meta-bar">
        <aside className="legend" aria-label="Bar visual legend">
          {Object.entries(legend).map(([key, label]) => (
            <span key={key}><span className={`swatch swatch-${key}`} aria-hidden="true">{key === 'pivot' && '◆'}</span>{label}</span>
          ))}
        </aside>
        <div className="card-count">
          <span>{cards.length} of 4 cards</span>
          <button type="button" disabled={cards.length === 4} onClick={addCard}>+ Add card</button>
        </div>
      </div>
      <section ref={grid} className="cards-grid" aria-label="Algorithm comparison cards">
        {cards.map((card) => (
          <AlgorithmCard key={card.id} card={card} array={array} playing={playing} paused={paused}
            speed={speed} revision={revision} removable={cards.length > 1}
            onChange={(id, algorithm) => reset(cards.map((entry) => entry.id === id ? { ...entry, algorithm } : entry))}
            onRemove={removeCard} onRetry={requestSteps} onComplete={(id) => updateCard(id, { complete: true })} />
        ))}
      </section>
    </>
  );
}
