/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import Eraser from './Eraser';
import { expectKnownBug } from '../../e2e-tests/tests/helpers/known-bug';

const [X_DIM, Y_DIM, Z_DIM] = [24, 12, 8];
const WINDOW_WIDTH = 3;

/** A solid block and an eraser that is smaller than the block. */
const makeEraser = () => {
  const eraser = new Eraser();
  const voxels = new Uint8Array(X_DIM * Y_DIM * Z_DIM).fill(200);
  const buffers = { bufBF: new Float32Array(4), bufFF: new Float32Array(4), bufTex: new Float32Array(4) };
  eraser.createUpdatableVolumeMask({ xDim: X_DIM, yDim: Y_DIM, zDim: Z_DIM, ...buffers }, voxels);
  eraser.setEraserRadius(2);
  eraser.setEraserDepth(2);

  /** Moves the eraser to the voxel, the way the 3D view does it when the pointer moves. */
  const eraseAt = ([x, y, z], isStart) => {
    buffers.bufFF.set([(x + 0.5) / X_DIM - 0.5, (y + 0.5) / Y_DIM - 0.5, (z + 0.5) / Z_DIM - 0.5]);
    buffers.bufBF.set([buffers.bufFF[0] + 1, buffers.bufFF[1], buffers.bufFF[2]]);
    eraser.eraseStart(0, 0, WINDOW_WIDTH, 0.4, isStart);
  };
  return { eraser, eraseAt, mask: () => Array.from(eraser.bufferMask) };
};

// Why: Erasing must keep working even while Undo has a known bug.
it('[T3-20] erases consecutive strokes and preserves voxels outside them', () => {
  const { eraseAt, mask } = makeEraser();
  const untouched = mask();
  eraseAt([6, 6, 4], true);
  const first = mask();
  expect(first).not.toEqual(untouched);
  eraseAt([8, 6, 4], true);
  eraseAt([16, 6, 4], false);
  const second = mask();
  expect(second).not.toEqual(first);
  expect(second.some((value) => value === 0)).toBe(true);
  expect(second[0]).toBe(255);
  expect(second[second.length - 1]).toBe(255);
});

// Why: Undo is the only way to fix a mistake of the eraser. It must bring back exactly what was erased.
// Known bug: undo guesses the erased shape again and counts one drag as many.
it('[T3-20] @known-bug should bring back one drag with every undo, also where drags overlap', async () => {
  const { eraser, eraseAt, mask } = makeEraser();
  const untouched = mask();
  eraseAt([6, 6, 4], true);
  const afterFirstDrag = mask();
  eraseAt([8, 6, 4], true);
  eraseAt([16, 6, 4], false);
  expect(afterFirstDrag).not.toEqual(untouched);
  expect(mask()).not.toEqual(afterFirstDrag);

  eraser.undoLastErasing();
  await expectKnownBug('Undo restores exactly one complete stroke', () => {
    expect(mask()).toEqual(afterFirstDrag);
    eraser.undoLastErasing();
    expect(mask()).toEqual(untouched);
    eraser.undoLastErasing();
    expect(mask()).toEqual(untouched);
  });
});
