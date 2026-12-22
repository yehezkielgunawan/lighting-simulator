import { expect, test } from '@rstest/core';
import { screen } from '@testing-library/dom';
import { render } from 'preact';
import App from '../src/App';

test('opens in Portrait with eight lighting choices and editable key light', () => {
  render(<App />, document.body);
  expect(screen.getByRole('button', { name: 'Portrait' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('button', { name: 'Rembrandt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('slider', { name: 'Intensity' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Color gels' })).toBeVisible();
  render(null, document.body);
});
