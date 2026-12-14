import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tooltip } from './Tooltip';

it('positions a tooltip on hover and removes it when the pointer leaves', async function testTooltipHover() {
  const user = userEvent.setup();
  render(
    <Tooltip content="Open a volume">
      <button>Open</button>
    </Tooltip>
  );
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  await user.hover(screen.getByRole('button', { name: 'Open' }));
  const tooltip = await screen.findByRole('tooltip');
  expect(tooltip).toHaveTextContent('Open a volume');
  await waitFor(() => expect(tooltip).toHaveAttribute('data-popper-placement'));
  expect(tooltip).toHaveStyle({ position: 'absolute' });
  await user.unhover(screen.getByRole('button', { name: 'Open' }));
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});
