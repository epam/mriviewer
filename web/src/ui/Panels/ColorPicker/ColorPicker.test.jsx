import React from 'react';
import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ColorPicker from './ColorPicker';

it('renders the existing color picker and selects a preset under React 19', () => {
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    const onChange = vi.fn();
    render(<ColorPicker selectedColor="#ffffff" onChange={onChange} />);
    fireEvent.click(screen.getByTitle('#ff0000'));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ hex: '#ff0000' }), expect.anything());
  } finally {
    canvas.mockRestore();
  }
});
