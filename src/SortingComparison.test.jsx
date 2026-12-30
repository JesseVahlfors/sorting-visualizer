// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from './App';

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
