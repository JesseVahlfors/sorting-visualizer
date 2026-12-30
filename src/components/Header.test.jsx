// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import Header, { Footer } from './Header';

afterEach(cleanup);

function openPhoneMenu() {
  const control = screen.getByText('Menu');
  fireEvent.click(control);
  const menu = control.closest('details');
  expect(menu.open).toBe(true);
  return { control, menu };
}

test('marks Projects as current in primary navigation only', () => {
  render(<><Header /><Footer /></>);
  const { menu } = openPhoneMenu();
  const primary = screen.getAllByRole('navigation', { name: 'Primary' });
  expect(primary).toHaveLength(2);
  expect(primary).toContain(within(menu).getByRole('navigation', { name: 'Primary' }));
  for (const navigation of primary) {
    expect(within(navigation).getByRole('link', { name: 'Projects', current: true })).toBeTruthy();
  }

  const footer = screen.getByRole('navigation', { name: 'Footer' });
  expect(within(footer).getByRole('link', { name: 'Projects' }).hasAttribute('aria-current')).toBe(false);
});

test('Escape closes the phone menu and restores focus from a menu link', () => {
  render(<Header />);
  const { control, menu } = openPhoneMenu();
  const link = within(menu).getByRole('link', { name: 'Projects' });
  link.focus();
  expect(document.activeElement).toBe(link);

  fireEvent.keyDown(link, { key: 'Escape' });

  expect(menu.open).toBe(false);
  expect(document.activeElement).toBe(control);
});

test('Escape closes the phone menu and restores focus after focus leaves it', () => {
  render(<><Header /><button>Outside control</button></>);
  const { control, menu } = openPhoneMenu();
  const outside = screen.getByRole('button', { name: 'Outside control' });
  outside.focus();
  expect(document.activeElement).toBe(outside);
  expect(menu.open).toBe(true);

  fireEvent.keyDown(outside, { key: 'Escape' });

  expect(menu.open).toBe(false);
  expect(document.activeElement).toBe(control);
});

test('only an outside pointer interaction closes the phone menu without taking focus', () => {
  render(<><Header /><button>Outside control</button></>);
  const { menu } = openPhoneMenu();
  fireEvent.pointerDown(within(menu).getByRole('link', { name: 'Projects' }));
  expect(menu.open).toBe(true);

  const outside = screen.getByRole('button', { name: 'Outside control' });
  outside.focus();
  expect(fireEvent.pointerDown(outside)).toBe(true);
  fireEvent.click(outside);

  expect(menu.open).toBe(false);
  expect(document.activeElement).toBe(outside);
});
