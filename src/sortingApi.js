export const algorithms = {
  bubble: 'Bubble Sort',
  quick: 'Quick Sort',
  insertion: 'Insertion Sort',
  merge: 'Merge Sort',
  selection: 'Selection Sort',
};

export const operationCounters = {
  compare: 'comparisons',
  write: 'writes',
  swap: 'swaps',
  move: 'moves',
};

export const emptyCounts = { comparisons: 0, writes: 0, swaps: 0, moves: 0 };

function isValue(value) {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}

function validStep(step, size) {
  const isIndex = (index) => Number.isInteger(index) && index >= 0 && index < size;
  const validIndices = (min, max) => Array.isArray(step.indices)
    && step.indices.length >= min && step.indices.length <= max
    && step.indices.every(isIndex)
    && new Set(step.indices).size === step.indices.length;

  switch (step?.type) {
    case 'compare': return validIndices(1, 2);
    case 'swap': return validIndices(2, 2);
    case 'sorted': return validIndices(1, size);
    case 'write': return isIndex(step.index) && isValue(step.value);
    case 'hold': return isValue(step.value);
    case 'gap':
    case 'pivot': return isIndex(step.index);
    case 'move': return isIndex(step.from) && isIndex(step.to) && step.from !== step.to;
    case 'group': return isIndex(step.start) && Number.isInteger(step.length)
      && step.length >= 2 && step.start + step.length <= size
      && Number.isSafeInteger(step.depth) && step.depth >= 0;
    case 'release':
    case 'ungap':
    case 'unpivot': return true;
    default: return false;
  }
}

function validResult(data, array) {
  const size = array.length;
  const expected = [...array].sort((a, b) => a - b);
  if (!Array.isArray(data?.steps) || !data.steps.length || data.steps.length > 2048
    || !Array.isArray(data.sorted) || data.sorted.length !== size
    || !expected.every((value, index) => data.sorted[index] === value)
    || !data.stats) {
    return false;
  }

  const counts = { ...emptyCounts };
  for (const step of data.steps) {
    if (!validStep(step, size)) return false;
    const counter = operationCounters[step.type];
    if (counter) counts[counter] += 1;
  }
  return Object.keys(counts).every((key) => data.stats[key] === counts[key]);
}

export async function loadSort(array, algorithm, signal) {
  const url = import.meta.env.VITE_SORTING_API_URL
    || (import.meta.env.DEV && 'http://127.0.0.1:8000/api/sorting/sort/');
  if (!url) throw new Error('The sorting service URL is missing.');

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    body: JSON.stringify({ array, algorithm }),
    signal,
  });
  if (!response.ok) throw new Error('The sorting service could not load steps.');

  const data = await response.json();
  if (!validResult(data, array)) throw new Error('The sorting service sent invalid steps.');
  return data;
}
