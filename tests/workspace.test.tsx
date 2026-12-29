import { expect, test } from '@rstest/core';
import { screen } from '@testing-library/dom';
import { render } from 'preact';
import App from '../src/App';
import 'fake-indexeddb/auto';

test('environment is shared between Portrait and Studio and reversible', async () => {
  render(<App />, document.body);
  const button = (name: string) => screen.getByRole('button', { name });
  expect(button('Dark Studio')).toHaveAttribute('aria-pressed', 'true');
  button('White Limbo').click();
  await screen.findByText('Matte white cyclorama');
  expect(screen.queryByText('Background')).toBeNull();
  button('Studio').click();
  await Promise.resolve();
  expect(button('White Limbo')).toHaveAttribute('aria-pressed', 'true');
  button('Dark Studio').click();
  expect(await screen.findByText('Background')).toBeVisible();
  render(null, document.body);
});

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
