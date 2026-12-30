import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { emptyCounts, operationCounters } from '../sortingApi';

const speedDelays = { slow: 400, normal: 150, fast: 50 };

function initialFrame(array) {
  return {
    array: [...array],
    currentStep: 0,
    operation: null,
    counts: { ...emptyCounts },
    active: [],
    sorted: new Set(),
    depths: array.map(() => 0),
    pivot: null,
    held: null,
    gap: null,
  };
}

function applyStep(frame, step) {
  const counter = operationCounters[step.type];
  if (counter) frame.counts[counter] += 1;
  switch (step.type) {
    case 'compare':
      frame.active = step.indices;
      break;
    case 'swap': {
      const [a, b] = step.indices;
      [frame.array[a], frame.array[b]] = [frame.array[b], frame.array[a]];
      frame.active = step.indices;
      break;
    }
    case 'write':
      frame.array[step.index] = step.value;
      frame.active = [step.index];
      break;
    case 'move': {
      const [value] = frame.array.splice(step.from, 1);
      frame.array.splice(step.to, 0, value);
      frame.active = [step.to];
      break;
    }
    case 'sorted':
      step.indices.forEach((index) => frame.sorted.add(index));
      frame.active = [];
      break;
    case 'hold': frame.held = step.value; break;
    case 'release': frame.held = null; break;
    case 'gap': frame.gap = step.index; break;
    case 'ungap': frame.gap = null; break;
    case 'pivot': frame.pivot = step.index; break;
    case 'unpivot': frame.pivot = null; break;
    case 'group': frame.depths.fill(step.depth, step.start, step.start + step.length); break;
  }
}

function isVisualStep(step) {
  return Boolean(operationCounters[step.type]) || step.type === 'sorted';
}

function updatesMutationCue(frame, step) {
  switch (step.type) {
    case 'gap':
      return frame.held !== null && frame.gap !== null;
    case 'pivot': {
      if (frame.operation.type !== 'swap') return false;
      const [a, b] = frame.operation.indices;
      return (frame.pivot === a && step.index === b) || (frame.pivot === b && step.index === a);
    }
    case 'release':
    case 'ungap':
    case 'unpivot':
      return true;
    default:
      return false;
  }
}

function advance(frame, { steps, stats }, lastVisualStep) {
  const next = {
    ...frame,
    array: [...frame.array],
    counts: { ...frame.counts },
    sorted: new Set(frame.sorted),
    depths: [...frame.depths],
  };

  // Use one timed frame per visible operation. Leading bookkeeping sets up
  // its cues, including the pivot and gap before a comparison.
  do {
    const step = steps[next.currentStep++];
    applyStep(next, step);
    next.operation = step;
    if (isVisualStep(step)) break;
  } while (next.currentStep < steps.length);

  const isMutation = ['swap', 'write', 'move'].includes(next.operation.type);
  const isFinalFrame = next.currentStep > lastVisualStep;
  // Keep the current mutation's cues on screen and leave the next pass or
  // partition's setup for its own frame. Drain the full suffix at completion.
  while (next.currentStep < steps.length
    && (isFinalFrame || (isMutation && updatesMutationCue(next, steps[next.currentStep])))) {
    applyStep(next, steps[next.currentStep++]);
  }
  if (next.currentStep === steps.length) next.counts = stats;
  return next;
}

export default function usePlayback(array, result, playing, speed, onComplete) {
  const [frame, setFrame] = useState(() => initialFrame(array));
  const lastVisualStep = useMemo(() => result?.steps.findLastIndex(isVisualStep), [result]);
  const complete = useEffectEvent(onComplete);

  useEffect(() => {
    if (!playing || !result || frame.currentStep >= result.steps.length) return;
    const timer = setTimeout(() => {
      const next = advance(frame, result, lastVisualStep);
      setFrame(next);
      if (next.currentStep === result.steps.length) complete();
    }, speedDelays[speed]);
    return () => clearTimeout(timer);
  }, [frame, lastVisualStep, playing, result, speed]);

  return frame;
}
