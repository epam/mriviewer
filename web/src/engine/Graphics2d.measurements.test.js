/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import { cleanup } from '@testing-library/react';

import { makeVolume, renderGraphics2d } from './graphics2dTestHelpers';
import { makePositionCodedVolume, voxelIndex } from './savers/niftiTestHelpers';
import Tools2dType from './tools2d/ToolTypes';
import StoreActionType from '../store/ActionTypes';
import Modes2d from '../store/Modes2d';
import { expectKnownBug } from '../../e2e-tests/tests/helpers/known-bug';

// Every axis has its own size and spacing, so swapped axes or a wrong spacing change the result.
const DIMS = [40, 24, 16];
const SPACING = [0.5, 1.25, 3];
const [X_DIM, Y_DIM, Z_DIM] = DIMS;
const [X_MM, Y_MM, Z_MM] = SPACING;

const AXIAL = { mode2d: Modes2d.TRANSVERSE, size: [X_DIM, Y_DIM], columnMm: X_MM, rowMm: Y_MM };
const SAGITTAL = { mode2d: Modes2d.SAGGITAL, size: [Y_DIM, Z_DIM], columnMm: Y_MM, rowMm: Z_MM };
const CORONAL = { mode2d: Modes2d.CORONAL, size: [X_DIM, Z_DIM], columnMm: X_MM, rowMm: Z_MM };
const PROJECTIONS = [
  ['axial', AXIAL],
  ['sagittal', SAGITTAL],
  ['coronal', CORONAL],
];

const voxels = makePositionCodedVolume(...DIMS);
const voxelAt = (x, y, z) => voxels[voxelIndex(x, y, z, X_DIM, Y_DIM)];

const open = (projection, tool, state = {}) =>
  renderGraphics2d(makeVolume(DIMS, SPACING, voxels), { mode2d: projection.mode2d, indexTools2d: tool, ...state });

const measureAngle = async (projection, [corner, first, second]) => {
  const view = await open(projection, Tools2dType.ANGLE);
  for (const point of [corner, first, second]) {
    await view.click(point, projection.size);
  }
  return view.labels('°');
};

/** Clicks the corners one by one, then clicks the first corner again to close the shape. */
const measurePolygon = async (projection, corners) => {
  const view = await open(projection, Tools2dType.AREA);
  for (const corner of [...corners, corners[0]]) {
    await view.click(corner, projection.size);
  }
  return view.labels('mm^2');
};

const measureRect = async (projection, from, to) => {
  const view = await open(projection, Tools2dType.RECT);
  await view.click(from, projection.size);
  await view.click(to, projection.size);
  return view.labels('mm^2');
};

/** Angle in degrees between two directions given in voxels, calculated in mm. */
const angleInMm = ([ax, ay], [bx, by], { columnMm, rowMm }) => {
  const difference = Math.atan2(ay * rowMm, ax * columnMm) - Math.atan2(by * rowMm, bx * columnMm);
  const degrees = Math.abs((difference * 180) / Math.PI);
  return degrees > 180 ? 360 - degrees : degrees;
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Distance', () => {
  // Why: A distance in mm is used to judge the size of a finding. A wrong voxel size gives a wrong number without any error.
  it.each(PROJECTIONS)('[T2-01] [T2-03] should report the distance in mm between two points, %s', async (name, projection) => {
    const view = await open(projection, Tools2dType.DISTANCE);

    await view.drag([4, 3], [16, 12], projection.size);

    const expected = Math.hypot(12 * projection.columnMm, 9 * projection.rowMm);
    expect(await view.labels('mm')).toEqual([expect.closeTo(expected, 2)]);
  });

  // Why: Users zoom in to measure small objects. The zoom must not change the result.
  it('[T2-02] should report the same distance for the same two points after zoom and pan', async () => {
    const view = await open(AXIAL, Tools2dType.DISTANCE);
    await view.set([
      { type: StoreActionType.SET_2D_ZOOM, render2dZoom: 0.4 },
      { type: StoreActionType.SET_2D_X_POS, render2dxPos: 130 },
      { type: StoreActionType.SET_2D_Y_POS, render2dyPos: 70 },
    ]);

    await view.drag([4, 3], [16, 12], AXIAL.size);

    expect(await view.labels('mm')).toEqual([expect.closeTo(Math.hypot(12 * X_MM, 9 * Y_MM), 2)]);
  });
});

describe('Angle', () => {
  // Why: Both are edge cases of the formula, and the result is easy to check by eye.
  it.each([
    ['90', [10, 6], [20, 6], [10, 16], 90],
    ['180', [20, 10], [10, 10], [30, 10], 180],
  ])('[T2-04] should report an angle of %s degrees', async (name, corner, first, second, expected) => {
    expect(await measureAngle(AXIAL, [corner, first, second])).toEqual([expect.closeTo(expected, 2)]);
  });

  // Why: Voxels are rarely cubes. An angle calculated in voxels is wrong on most real scans.
  // Known bug: the angle ignores the voxel size.
  it.each(PROJECTIONS)('[T2-03] [T2-04] @known-bug should use the voxel size for an oblique angle, %s', async (name, projection) => {
    const labels = await measureAngle(projection, [
      [4, 3],
      [14, 3],
      [12, 11],
    ]);

    expect(labels).toHaveLength(1);
    await expectKnownBug('Oblique angles use physical voxel spacing', () => {
      expect(labels).toEqual([expect.closeTo(angleInMm([10, 0], [8, 8], projection), 1)]);
    });
  });
});

describe('Rectangle area', () => {
  const expectRectArea = async (projection) => {
    const labels = await measureRect(projection, [4, 3], [16, 12]);

    expect(labels).toEqual([expect.closeTo(12 * projection.columnMm * 9 * projection.rowMm, 1)]);
  };

  // Why: The area is used to judge the size of a finding, and every projection has its own width and height of a voxel.
  it.each([
    ['axial', AXIAL],
    ['coronal', CORONAL],
  ])('[T2-06] [T2-03] should report width x height in mm^2, %s', async (name, projection) => {
    await expectRectArea(projection);
  });

  // Why: The same rectangle tool must be right on every projection, not only on two of them.
  // Known bug: the height is taken from the wrong axis.
  it('[T2-06] [T2-03] @known-bug should report width x height in mm^2, sagittal', async () => {
    const labels = await measureRect(SAGITTAL, [4, 3], [16, 12]);
    expect(labels).toHaveLength(1);
    await expectKnownBug('Sagittal rectangle uses the correct row spacing', () => {
      expect(labels).toEqual([expect.closeTo(12 * SAGITTAL.columnMm * 9 * SAGITTAL.rowMm, 1)]);
    });
  });
});

describe('Polygon area', () => {
  const CORNERS = [
    [6, 2],
    [18, 2],
    [18, 12],
    [6, 12],
  ];

  // Why: Real findings are in the middle of the image, so the area must not depend on the place of the shape.
  // Known bug: the area is right only for shapes that touch the edge of the image.
  it.each(PROJECTIONS)('[T2-05] [T2-03] @known-bug should report the area in mm^2, %s', async (name, projection) => {
    const labels = await measurePolygon(projection, CORNERS);

    expect(labels).toHaveLength(1);
    await expectKnownBug('Polygon area is independent of its position', () => {
      expect(labels).toEqual([expect.closeTo(12 * projection.columnMm * 10 * projection.rowMm, 1)]);
    });
  });

  // Why: It is easy to cross a line when drawing by hand. The result must be the area of a real closed shape.
  it('[T2-05] should close a self-intersecting shape at the crossing and measure only the closed part', async () => {
    const view = await open(AXIAL, Tools2dType.AREA);
    // The last line crosses the first one at [10, 10].
    for (const corner of [
      [20, 10],
      [0, 10],
      [0, 20],
      [10, 20],
      [10, 4],
    ]) {
      await view.click(corner, AXIAL.size);
    }

    expect(await view.labels('mm^2')).toEqual([expect.closeTo(10 * X_MM * 10 * Y_MM, 1)]);
  });
});

describe('Voxel under the pointer', () => {
  const SLICE = [
    ['first', 0],
    ['middle', 0.5],
  ];

  // Why: The value tells the user what tissue it is. Swapped axes would show the value of another place.
  it.each(SLICE)(
    '[T2-07] should show the coordinates and the value of the voxel on each projection, %s slice',
    async (name, sliceRatio) => {
      const shown = {};
      for (const [projectionName, projection] of PROJECTIONS) {
        const view = await open(projection, Tools2dType.INTENSITY, { sliceRatio });
        await view.move([13, 11], projection.size);
        shown[projectionName] = await view.voxelInfo();
        cleanup();
      }

      const [x, y, z] = DIMS.map((dim) => dim * sliceRatio);
      expect(shown).toEqual({
        axial: { x: 13, y: 11, z, value: voxelAt(13, 11, z) },
        sagittal: { x, y: 13, z: 11, value: voxelAt(x, 13, 11) },
        coronal: { x: 13, y, z: 11, value: voxelAt(13, y, 11) },
      });
    }
  );

  // Why: The last slice is a part of the scan like any other, and an exception stops the tool.
  // Known bug: the slice number is one too big on the last slice and reading the voxel throws.
  it('[T2-07] @known-bug should show the coordinates and the value of the voxel, last slice', async () => {
    const view = await open(AXIAL, Tools2dType.INTENSITY, { sliceRatio: 1 });

    // Accept only this documented out-of-bounds exception, not arbitrary React errors.
    const errors = [];
    const onError = (event) => {
      if (event.error?.name === 'TypeError' && /Cannot read properties of undefined \(reading 'toString'\)/.test(event.error.message)) {
        errors.push(event.error);
        event.preventDefault();
      }
    };
    window.addEventListener('error', onError);
    try {
      await view.move([13, 11], AXIAL.size);
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(errors).toHaveLength(1);
    const info = await view.voxelInfo();
    await expectKnownBug('Last-slice voxel lookup stays inside the volume', () => {
      expect(info).toEqual({ x: 13, y: 11, z: Z_DIM - 1, value: voxelAt(13, 11, Z_DIM - 1) });
    });
  });
});

describe('Projections', () => {
  const slice = ([columns, rows], voxel) => Array.from({ length: columns * rows }, (_, i) => voxel(i % columns, Math.floor(i / columns)));

  // Why: A mirrored or stretched image can lead to a wrong side or a wrong size of a finding.
  it.each([
    ['axial', AXIAL, (column, row, ratio) => voxelAt(column, row, ratio * (Z_DIM - 1))],
    ['sagittal', SAGITTAL, (column, row, ratio) => voxelAt(ratio * (X_DIM - 1), column, row)],
    ['coronal', CORONAL, (column, row, ratio) => voxelAt(column, ratio * (Y_DIM - 1), row)],
  ])('[T2-26] should show the right plane, orientation and proportions, %s', async (name, projection, voxel) => {
    const view = await open(projection, Tools2dType.INTENSITY, { sliceRatio: 0 });
    const [columns, rows] = projection.size;

    expect(view.shownSlice(projection.size)).toEqual(slice(projection.size, (column, row) => voxel(column, row, 0)));
    expect(view.proportion()).toBeCloseTo((columns * projection.columnMm) / (rows * projection.rowMm), 2);

    await view.set([{ type: StoreActionType.SET_SLIDER_2D, sliceRatio: 1 }]);
    expect(view.shownSlice(projection.size)).toEqual(slice(projection.size, (column, row) => voxel(column, row, 1)));
  });
});
