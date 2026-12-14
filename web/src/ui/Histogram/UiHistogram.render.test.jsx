import React from 'react';
import { vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import UiHistogram from './UiHistogram';
import TransfFunc from '../../engine/TransFunc';
import Volume from '../../engine/Volume';

it('mounts the histogram canvas and forwards pointer coordinates through its ref', () => {
  const draw = vi.spyOn(UiHistogram.prototype, 'updateCanvas').mockImplementation(() => {});
  const mouseDown = vi.spyOn(TransfFunc.prototype, 'onMouseDown').mockReturnValue(false);
  try {
    const volume = new Volume();
    volume.createEmptyBytesVolume(4, 4, 4);
    const histogram = React.createRef();
    const { container, unmount } = render(
      <UiHistogram ref={histogram} volume={volume} transfFunc={() => {}} transfFuncUpdate={() => {}} />
    );
    const canvas = container.querySelector('canvas');
    expect(histogram.current.m_canvas.current).toBe(canvas);
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 50, top: 20 });
    fireEvent.mouseDown(canvas, { clientX: 65, clientY: 42 });
    expect(mouseDown).toHaveBeenCalledWith(15, 22);
    unmount();
  } finally {
    draw.mockRestore();
    mouseDown.mockRestore();
  }
});
