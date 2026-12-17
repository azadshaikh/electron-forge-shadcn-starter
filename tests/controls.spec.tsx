// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Option } from '@/components/controls';
import { change } from '@/bridge';
vi.mock('@/bridge', () => ({ change: vi.fn(), perform: vi.fn() }));

it('exposes a labelled switch and only changes preferences on user interaction', () => {
  const ui = render(
    <Option name="launch" label="Launch at login" hint="Start automatically" checked={false} disabled />,
  );
  const control = screen.getByRole('switch', { name: 'Launch at login' });
  fireEvent.click(control);
  expect(change).not.toHaveBeenCalled();
  ui.rerender(
    <Option name="launch" label="Launch at login" hint="Start automatically" checked={false} />,
  );
  fireEvent.click(control);
  expect(change).toHaveBeenCalledWith('launch', true);
});
