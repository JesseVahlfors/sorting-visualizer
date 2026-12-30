// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from './App';
import AlgorithmCard from './components/AlgorithmCard';

let requests;

function open(phone = true) {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: phone })));
  render(<App />);
}

function click(name) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function card(name) {
  return within(screen.getByRole('article', { name }));
}

function reply(request, operations = [], overrides = {}) {
  const { array } = request.body;
  const steps = [...operations, { type: 'sorted', indices: array.map((_, index) => index) }];
  const stats = { comparisons: 0, swaps: 0, moves: 0, writes: 0 };
  const counters = { compare: 'comparisons', swap: 'swaps', move: 'moves', write: 'writes' };
  for (const step of operations) {
    if (counters[step.type]) stats[counters[step.type]] += 1;
  }
  request.resolve({ ok: true, json: async () => ({ sorted: [...array], stats, steps, ...overrides }) });
}

function renderPlayback(algorithm, array, result) {
  const onComplete = vi.fn();
  render(<AlgorithmCard card={{ id: 1, algorithm, result }} array={array} playing speed="normal" onComplete={onComplete} />);
  return onComplete;
}

async function tick(count = 1, interval = 150) {
  for (let i = 0; i < count; i += 1) {
    await act(() => vi.advanceTimersByTimeAsync(interval));
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.42);
  requests = [];
  vi.stubGlobal('fetch', vi.fn((_url, options) => new Promise((resolve) => {
    requests.push({ resolve, body: JSON.parse(options.body), signal: options.signal });
  })));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test.each([
  [false, ['bubble', 'quick', 'insertion', 'merge']],
  [true, ['bubble', 'quick']],
])('opens with the visible defaults (phone: %s)', (phone, expected) => {
  open(phone);
  expect(screen.getAllByRole('combobox').map((select) => select.value)).toEqual(expected);
  expect(screen.getByRole('button', { name: 'Normal' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('link', { name: 'Back to project' }).href)
    .toBe('https://www.jessevahlfors.com/projects/sorting-visualizer/');
});

test('ordinary bars show no numeric text and retain the accessible array values', () => {
  vi.mocked(Math.random).mockReturnValueOnce(0);
  open();
  const expectedArray = [1, ...Array(15).fill(5)].join(', ');
  const chart = card('Bubble Sort').getByRole('img', { name: `Current array: ${expectedArray}` });
  expect(chart.querySelectorAll('.bar')).toHaveLength(16);
  expect(chart.textContent).toBe('');
});

test('allows one to four cards and offers all five algorithms', () => {
  open();
  click(/Remove Quick Sort/);
  expect(screen.getByRole('button', { name: /Remove Bubble Sort/ }).disabled).toBe(true);
  for (let i = 0; i < 3; i += 1) click(/Add card/);
  expect(screen.getAllByRole('combobox')).toHaveLength(4);
  expect(screen.getByRole('button', { name: /Add card/ }).disabled).toBe(true);
  expect(screen.getAllByRole('combobox')[0].options).toHaveLength(5);
});

test('shares the generated array, waits for all cards, and completes independently', async () => {
  open();
  click('Generate Array');
  click('Start');
  expect(requests.map(({ body }) => body.algorithm)).toEqual(['bubble', 'quick']);
  expect(requests[0].body.array).toEqual(Array(16).fill(5));
  expect(requests[1].body.array).toEqual(requests[0].body.array);
  await act(() => reply(requests[0]));
  await tick(2);
  expect(card('Bubble Sort').getByText('Ready')).toBeTruthy();
  expect(card('Bubble Sort').getByText('Step 0 / 1')).toBeTruthy();
  await act(() => reply(requests[1], [{ type: 'compare', indices: [0, 1] }]));
  await tick();
  expect(card('Bubble Sort').getByText('Complete')).toBeTruthy();
  expect(card('Quick Sort').getByText('Step 1 / 2')).toBeTruthy();
  click('Pause');
  await tick(2);
  expect(card('Quick Sort').getByText('Step 1 / 2')).toBeTruthy();
  click('Resume');
  await tick();
  click('Replay');
  expect(requests).toHaveLength(2);
  expect(card('Bubble Sort').getByText('Step 0 / 1')).toBeTruthy();
});

test('shows live counts and applies bookkeeping on the same tick as a visual step', async () => {
  open();
  click('Start');
  await act(() => {
    reply(requests[0], [
      { type: 'group', start: 0, length: 16, depth: 15 },
      { type: 'pivot', index: 0 },
      { type: 'compare', indices: [0, 1] },
      { type: 'unpivot' },
      { type: 'hold', value: 5 },
      { type: 'gap', index: 0 },
      { type: 'write', index: 1, value: 5 },
      { type: 'move', from: 0, to: 1 },
      { type: 'swap', indices: [1, 2] },
    ]);
    reply(requests[1]);
  });
  await tick();
  const bubble = card('Bubble Sort');
  expect(bubble.getByText('Depth 15')).toBeTruthy();
  expect(bubble.getByText('Step 3 / 10')).toBeTruthy();
  expect(bubble.getByText('Comparisons').parentElement.textContent).toBe('Comparisons1');
  expect(bubble.getByRole('img').querySelector('.bar.pivot.compare .pivot-marker')?.textContent).toBe('◆');
  expect(card('Quick Sort').queryByText(/Depth \d/)).toBeNull();
  await tick();
  expect(bubble.getByRole('img').querySelector('.gap .held-key')?.textContent).toBe('5');
  await tick(3);
  for (const label of ['Comparisons', 'Writes', 'Swaps', 'Moves']) {
    expect(bubble.getByText(label).parentElement.textContent).toBe(label + '1');
  }
});

test('moves the Quick Sort pivot in the swap frame and paces the next comparison', async () => {
  vi.mocked(Math.random).mockReturnValueOnce(0.42).mockReturnValueOnce(0);
  open();
  click('Start');
  const sorted = [1, ...Array(15).fill(5)];
  await act(() => {
    reply(requests[0], [], { sorted });
    reply(requests[1], [
      { type: 'pivot', index: 0 },
      { type: 'compare', indices: [0, 1] },
      { type: 'swap', indices: [0, 1] },
      { type: 'pivot', index: 1 },
      { type: 'compare', indices: [1, 2] },
      { type: 'unpivot' },
    ], { sorted });
  });

  const quick = card('Quick Sort');
  const chart = quick.getByRole('img');
  await tick();
  expect(chart.children[0].querySelector('.bar.pivot.compare .pivot-marker')).toBeTruthy();
  await tick();
  expect(chart.getAttribute('aria-label')).toBe(`Current array: ${sorted.join(', ')}. Pivot at index 1`);
  expect(chart.children[1].querySelector('.bar.pivot.change .pivot-marker')).toBeTruthy();
  expect(quick.getByText('swap 0, 1')).toBeTruthy();
  expect(quick.getByText('Comparisons').parentElement.textContent).toBe('Comparisons1');
  expect(quick.getByText('Swaps').parentElement.textContent).toBe('Swaps1');

  await tick();
  expect(quick.getByText('compare 1, 2')).toBeTruthy();
  await tick();
  expect(quick.getByText('Complete')).toBeTruthy();
  expect(chart.getAttribute('aria-label')).toBe(`Current array: ${sorted.join(', ')}`);
  expect(quick.getByText('Comparisons').parentElement.textContent).toBe('Comparisons2');
  expect(quick.getByText('Swaps').parentElement.textContent).toBe('Swaps1');
});

test('updates the Insertion Sort gap after a write and clears it after the key write', async () => {
  vi.mocked(Math.random).mockReturnValueOnce(0.42).mockReturnValueOnce(0);
  open();
  fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'insertion' } });
  click('Start');
  const sorted = [1, ...Array(15).fill(5)];
  await act(() => {
    reply(requests[0], [
      { type: 'hold', value: 1 },
      { type: 'gap', index: 1 },
      { type: 'compare', indices: [0] },
      { type: 'write', index: 1, value: 5 },
      { type: 'gap', index: 0 },
      { type: 'write', index: 0, value: 1 },
      { type: 'ungap' },
      { type: 'release' },
    ], { sorted });
    reply(requests[1], [], { sorted });
  });

  const insertion = card('Insertion Sort');
  const chart = insertion.getByRole('img');
  await tick(2);
  expect(chart.children[0].querySelector('.held-key')?.textContent).toBe('1');
  expect(chart.children[1].querySelector('.bar.change')).toBeTruthy();
  expect(insertion.getByText('write 1')).toBeTruthy();
  expect(insertion.getByText('Writes').parentElement.textContent).toBe('Writes1');

  await tick();
  expect(chart.getAttribute('aria-label')).toBe(`Current array: ${sorted.join(', ')}`);
  expect(chart.children[0].querySelector('.bar.change')).toBeTruthy();
  expect(insertion.getByText('Playing')).toBeTruthy();
  await tick();
  expect(insertion.getByText('Complete')).toBeTruthy();
  expect(insertion.getByText('Writes').parentElement.textContent).toBe('Writes2');
});

test('reveals an Insertion Sort move into the gap before the next paced step', async () => {
  vi.mocked(Math.random).mockReturnValueOnce(0.42).mockReturnValueOnce(0);
  open();
  fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'insertion' } });
  click('Start');
  const sorted = [1, ...Array(15).fill(5)];
  await act(() => {
    reply(requests[0], [
      { type: 'hold', value: 1 },
      { type: 'gap', index: 0 },
      { type: 'move', from: 1, to: 0 },
      { type: 'ungap' },
      { type: 'release' },
    ], { sorted });
    reply(requests[1], [], { sorted });
  });

  const insertion = card('Insertion Sort');
  await tick();
  const chart = insertion.getByRole('img', { name: `Current array: ${sorted.join(', ')}` });
  expect(chart.children[0].querySelector('.bar.change')).toBeTruthy();
  expect(insertion.getByText('Playing')).toBeTruthy();
  await tick();
  expect(insertion.getByText('Complete')).toBeTruthy();
  expect(insertion.getByText('Moves').parentElement.textContent).toBe('Moves1');
});

test('clears the Insertion Sort key before the next pass starts', async () => {
  const onComplete = renderPlayback('insertion', [6, 2, 4], {
    sorted: [2, 4, 6],
    stats: { comparisons: 3, writes: 4, swaps: 0, moves: 0 },
    steps: [
      { type: 'hold', value: 2 },
      { type: 'gap', index: 1 },
      { type: 'compare', indices: [0] },
      { type: 'write', index: 1, value: 6 },
      { type: 'gap', index: 0 },
      { type: 'write', index: 0, value: 2 },
      { type: 'release' },
      { type: 'ungap' },
      { type: 'hold', value: 4 },
      { type: 'gap', index: 2 },
      { type: 'compare', indices: [1] },
      { type: 'write', index: 2, value: 6 },
      { type: 'gap', index: 1 },
      { type: 'compare', indices: [0] },
      { type: 'write', index: 1, value: 4 },
      { type: 'release' },
      { type: 'ungap' },
      { type: 'sorted', indices: [0, 1, 2] },
    ],
  });

  const insertion = card('Insertion Sort');
  const chart = insertion.getByRole('img');
  await tick(2);
  expect(chart.getAttribute('aria-label')).toBe('Current array: gap, 6, 4. Held key: 2');
  expect(chart.children[1].querySelector('.bar.change')).toBeTruthy();
  await tick();
  expect(chart.getAttribute('aria-label')).toBe('Current array: 2, 6, 4');
  expect(chart.children[0].querySelector('.bar.change')).toBeTruthy();
  expect(insertion.getByText('write 0')).toBeTruthy();
  expect(insertion.getByText('Comparisons').parentElement.textContent).toBe('Comparisons1');

  await tick();
  expect(chart.getAttribute('aria-label')).toBe('Current array: 2, 6, gap. Held key: 4');
  expect(insertion.getByText('compare 1')).toBeTruthy();
  await tick(4);
  expect(chart.getAttribute('aria-label')).toBe('Current array: 2, 4, 6');
  expect(insertion.getByText('Comparisons').parentElement.textContent).toBe('Comparisons3');
  expect(insertion.getByText('Writes').parentElement.textContent).toBe('Writes4');
  expect(onComplete).toHaveBeenCalledTimes(1);
});

test('defers Quick Sort pivot and depth setup until the next partition', async () => {
  const onComplete = renderPlayback('quick', [6, 4, 8, 2], {
    sorted: [2, 4, 6, 8],
    stats: { comparisons: 5, writes: 0, swaps: 2, moves: 0 },
    steps: [
      { type: 'pivot', index: 3 },
      { type: 'compare', indices: [0, 3] },
      { type: 'compare', indices: [1, 3] },
      { type: 'compare', indices: [2, 3] },
      { type: 'swap', indices: [0, 3] },
      { type: 'pivot', index: 0 },
      { type: 'unpivot' },
      { type: 'group', start: 1, length: 3, depth: 1 },
      { type: 'pivot', index: 3 },
      { type: 'compare', indices: [1, 3] },
      { type: 'compare', indices: [2, 3] },
      { type: 'swap', indices: [2, 3] },
      { type: 'pivot', index: 2 },
      { type: 'sorted', indices: [0, 1, 2, 3] },
      { type: 'unpivot' },
      { type: 'group', start: 1, length: 3, depth: 0 },
    ],
  });

  const quick = card('Quick Sort');
  const chart = quick.getByRole('img');
  await tick(4);
  expect(chart.getAttribute('aria-label')).toBe('Current array: 2, 4, 8, 6');
  expect(quick.getByText('Depth 0')).toBeTruthy();
  expect(quick.getByText('swap 0, 3')).toBeTruthy();
  expect(quick.getByText('Comparisons').parentElement.textContent).toBe('Comparisons3');

  await tick();
  expect(quick.getByText('compare 1, 3')).toBeTruthy();
  expect(quick.getByText('Depth 1')).toBeTruthy();
  expect(chart.children[3].querySelector('.bar.pivot.compare .pivot-marker')).toBeTruthy();
  await tick(2);
  expect(quick.getByText('swap 2, 3')).toBeTruthy();
  expect(chart.children[2].querySelector('.bar.pivot.change .pivot-marker')).toBeTruthy();

  await tick();
  expect(chart.getAttribute('aria-label')).toBe('Current array: 2, 4, 6, 8');
  expect(quick.getByText('Depth 0')).toBeTruthy();
  expect(quick.getByText('Comparisons').parentElement.textContent).toBe('Comparisons5');
  expect(quick.getByText('Swaps').parentElement.textContent).toBe('Swaps2');
  expect(onComplete).toHaveBeenCalledTimes(1);
});

test.each(['retry', 'remove'])('a failed card can %s before playback', async (recovery) => {
  open();
  click('Start');
  await act(() => {
    reply(requests[0]);
    requests[1].resolve({ ok: false });
  });
  await tick(2);
  expect(card('Bubble Sort').getByText('Step 0 / 1')).toBeTruthy();
  if (recovery === 'retry') {
    click(/Retry Quick Sort/);
    expect(requests.map(({ body }) => body.algorithm)).toEqual(['bubble', 'quick', 'quick']);
    await act(() => reply(requests[2]));
  } else {
    click(/Remove Quick Sort/);
  }
  await tick();
  expect(card('Bubble Sort').getByText('Complete')).toBeTruthy();
});

test.each(['generate', 're-sort', 'algorithm', 'add', 'remove pending'])(
  'ignores stale requests after %s', async (change) => {
    open();
    click('Start');
    await act(() => reply(requests[0]));
    if (change === 'generate' || change === 're-sort') click('Generate Array');
    if (change === 'algorithm') {
      fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'selection' } });
    }
    if (change === 'add') click(/Add card/);
    if (change === 'remove pending') click(/Remove Quick Sort/);
    expect(requests[1].signal.aborted).toBe(true);
    if (change === 're-sort') click('Start');
    await act(() => reply(requests[1], [{ type: 'compare', indices: [0, 1] }]));
    await tick(4);
    if (change === 'remove pending') {
      expect(card('Bubble Sort').getByText('Complete')).toBeTruthy();
      expect(screen.queryByRole('article', { name: 'Quick Sort' })).toBeNull();
    } else {
      expect(screen.queryByRole('button', { name: 'Replay' })).toBeNull();
      expect(card('Quick Sort').getByText(change === 're-sort' ? 'Loading' : 'Idle')).toBeTruthy();
    }
  },
);

test.each(['algorithm', 'add'])('resets all cards after a paused run and %s change', async (change) => {
  open();
  click('Start');
  await act(() => requests.forEach((request) => reply(request, [{ type: 'compare', indices: [0, 1] }])));
  await tick();
  click('Pause');
  if (change === 'algorithm') {
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'selection' } });
  } else {
    click(/Add card/);
  }
  expect(card('Quick Sort').getByText('Step 0 / 0')).toBeTruthy();
  click('Start');
  expect(requests[2].body.array).toEqual(requests[0].body.array);
});

test.each([[], [{ type: 'swap', indices: [0, 90] }], [null], [{ type: 'unknown' }]].map((steps) => ({ steps })))(
  'rejects malformed or empty steps and recovers on retry ($steps)', async ({ steps }) => {
    open();
    click('Start');
    await act(() => {
      reply(requests[0]);
      reply(requests[1], [], { steps });
    });
    expect(card('Quick Sort').getByRole('alert')).toBeTruthy();
    click(/Retry Quick Sort/);
    await act(() => reply(requests[2]));
    await tick();
    expect(card('Quick Sort').getByText('Complete')).toBeTruthy();
  },
);
