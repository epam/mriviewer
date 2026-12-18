/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, fireEvent, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { vi } from 'vitest';

import Graphics2d from './Graphics2d';
import Volume from './Volume';
import VolumeSet from './VolumeSet';
import medReducer, { initialState } from '../store/Store';

const BACKGROUND = '#000000';
const CANVAS_WIDTH = 900;
const CANVAS_HEIGHT = 600;

/**
 * Builds a one-byte volume.
 *
 * @param {number[]} dims - number of voxels along x, y, z
 * @param {number[]} spacing - voxel size in mm along x, y, z
 * @param {Uint8Array} data - voxels, empty volume if omitted
 */
export const makeVolume = ([xDim, yDim, zDim], [xSpacing, ySpacing, zSpacing], data) => {
  const volume = new Volume();
  volume.createEmptyBytesVolume(xDim, yDim, zDim);
  volume.m_boxSize = { x: xDim * xSpacing, y: yDim * ySpacing, z: zDim * zSpacing };
  if (data) {
    volume.m_dataArray.set(data);
  }
  return volume;
};

/**
 * Shows a volume in the real 2D view (real component, tools and store) on a fake canvas
 * and lets a test act and look as a user does: move the pointer, read the labels, see the image.
 */
export const renderGraphics2d = async (volume, state = {}) => {
  let texts = [];
  let image = null;
  let drawing = null;
  const context = new Proxy(
    {
      createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      measureText: (text) => ({ width: text.length * 8 }),
      fillRect() {
        if (this.fillStyle === BACKGROUND) {
          texts = [];
        }
      },
      fillText: (text) => texts.push(text),
      drawImage: (bitmap, ...place) => {
        image = bitmap;
        drawing = place;
      },
    },
    { get: (target, name) => (name in target ? target[name] : () => {}) }
  );
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(CANVAS_WIDTH);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(CANVAS_HEIGHT);
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
  });
  vi.stubGlobal('createImageBitmap', async (imageData) => imageData);

  const volumeSet = new VolumeSet();
  volumeSet.addVolume(volume);
  const store = createStore(medReducer, { ...initialState, volumeSet, isLoaded: true, ...state });
  const view = render(
    <Provider store={store}>
      <Graphics2d />
    </Provider>
  );
  const canvas = view.getByTestId('canvas');
  const redraw = () => act(async () => store.getState().graphics2d.forceUpdate());
  await redraw();

  /** Screen position of the middle of a voxel. `column` and `row` count voxels of the shown slice. */
  const at = ([column, row], [columns, rows]) => {
    const [left, top, width, height, , , drawnWidth, drawnHeight] = drawing;
    return {
      clientX: ((((column + 0.5) / columns) * image.width - left) * drawnWidth) / width,
      clientY: ((((row + 0.5) / rows) * image.height - top) * drawnHeight) / height,
    };
  };

  return {
    /** Changes the store and redraws, as the toolbar and the sliders do. */
    async set(changes) {
      await act(async () => changes.forEach((change) => store.dispatch(change)));
      await redraw();
    },
    /** Moves the pointer to a voxel of the shown slice. */
    async move(voxel, size) {
      await act(async () => fireEvent.mouseMove(canvas, at(voxel, size)));
    },
    /** Moves the pointer to a voxel, then presses and releases the button. */
    async click(voxel, size) {
      await act(async () => fireEvent.mouseMove(canvas, at(voxel, size)));
      await act(async () => fireEvent.mouseDown(canvas, at(voxel, size)));
      await act(async () => fireEvent.mouseUp(canvas, at(voxel, size)));
    },
    /** Presses the button on the first voxel and releases it on the second one. */
    async drag(from, to, size) {
      await act(async () => fireEvent.mouseMove(canvas, at(from, size)));
      await act(async () => fireEvent.mouseDown(canvas, at(from, size)));
      await act(async () => fireEvent.mouseMove(canvas, at(to, size)));
      await act(async () => fireEvent.mouseUp(canvas, at(to, size)));
    },
    /** Numbers drawn on the image with the given unit, for example 'mm' or '°'. */
    async labels(unit) {
      await redraw();
      const pattern = new RegExp(`^(-?[\\d.]+) ?${unit.replace('^', '\\^')}$`);
      return texts.map((text) => pattern.exec(text)).flatMap((match) => (match ? [Number(match[1])] : []));
    },
    /** The line with the coordinates and the value of the voxel under the pointer. */
    async voxelInfo() {
      await redraw();
      const match = /^x: (\d+) {2}y: (\d+) {2}z: (\d+) {2}val: (\d+)$/.exec(texts.find((text) => text.startsWith('x:')));
      return match && { x: Number(match[1]), y: Number(match[2]), z: Number(match[3]), value: Number(match[4]) };
    },
    /** Gray values of the shown slice, one per voxel, taken in the middle of each voxel. */
    shownSlice([columns, rows]) {
      const gray = [];
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const x = Math.floor(((column + 0.5) / columns) * image.width);
          const y = Math.floor(((row + 0.5) / rows) * image.height);
          gray.push(image.data[(y * image.width + x) * 4]);
        }
      }
      return gray;
    },
    /** Width divided by height of the shown slice. */
    proportion: () => image.width / image.height,
  };
};
