/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';

import {
  BYTE_SCAN,
  DICOM_SERIES,
  POSITION_SCAN,
  makeDicomSeries,
  makeKtx,
  makeNifti,
  readNifti,
  scanVoxels,
} from '../../../../../e2e-tests/tests/helpers/scans';
import { store } from '../../../../store';
import { renderGraphics2d } from '../../../graphics2dTestHelpers';
import SaverNifti from '../../../savers/SaverNifti';
import { interiorIndices, isStrictlyIncreasingMapping } from '../../../savers/niftiTestHelpers';
import { MriEvents } from '../../enums';
import MriViewer from '../../MRIViewer';
import { expectKnownBug } from '../../../../../e2e-tests/tests/helpers/known-bug';

// Dialogs look for the page root when they are imported.
document.body.innerHTML = '<div id="root"></div>';
const { default: ModalInfo } = await import('../../../../ui/Modals/ModalInfo');
const { default: UiModalConfirmation } = await import('../../../../ui/Modals/UiModalConfirmation');

const DIMS = POSITION_SCAN.dims;
const BOX_MM = { x: 20, y: 30, z: 48 };

/** Opens files the way the open dialog does and waits for the result. */
const openFiles = (files) =>
  new Promise((resolve) => {
    const listeners = [];
    const finish = (result) => () => {
      listeners.forEach((unsubscribe) => unsubscribe());
      resolve(result);
    };
    listeners.push(
      MriViewer.events.on(MriEvents.FILE_READ_SUCCESS, finish('asks for 16-bit')),
      MriViewer.events.on(MriEvents.VOLUME_LOAD_SUCCESS, finish('loaded')),
      MriViewer.events.on(MriEvents.FILE_READ_ERROR, ({ error }) => finish(error)())
    );
    const list = files.map(([name, bytes], order) => new File([bytes], name, { lastModified: order }));
    MriViewer.read(list);
  });

/** Opens DICOM files and answers "Yes" to the 16-bit question. */
const openDicom = async (files) => {
  expect(await openFiles(files)).toBe('asks for 16-bit');
  const dialog = render(
    <Provider store={store}>
      <UiModalConfirmation />
    </Provider>
  );
  fireEvent.click(screen.getByText('Yes'));
  dialog.unmount();
};

const openedVolume = () => {
  const { volumeSet, volumeIndex } = store.getState();
  return volumeSet.getVolume(volumeIndex);
};
const dimsOf = (volume) => [volume.m_xDim, volume.m_yDim, volume.m_zDim];

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('DICOM series', () => {
  const slices = makeDicomSeries(POSITION_SCAN).map((bytes, z) => [`slice-${z}.dcm`, bytes]);
  const lowest = Math.min(...scanVoxels(POSITION_SCAN));
  const expected = scanVoxels(POSITION_SCAN).map((value) => value - lowest);
  // The files come in a mixed order, only the last one is in its place.
  const mixed = [...slices.slice(0, -1).reverse(), slices[slices.length - 1]];
  const sliceSize = DIMS[0] * DIMS[1];

  // Why: A browser gives files in any order. Mixed slices show a body that does not exist.
  it('[FL-02] should put slices in the order of their numbers', async () => {
    await openDicom(mixed);

    const volume = openedVolume();
    expect(dimsOf(volume)).toEqual(DIMS);
    const readSlices = (DIMS[2] - 1) * sliceSize;
    expect(Array.from(volume.m_dataArray16.slice(0, readSlices))).toEqual(expected.slice(0, readSlices));
  });

  // Why: A lost slice can hide a finding, and the user gets no error.
  // Known bug: the last file is counted but never parsed.
  it('[FL-02] @known-bug should make a slice from the last file', async () => {
    await openDicom(mixed);

    const last = Array.from(openedVolume().m_dataArray16.slice(-sliceSize));
    expect(last).toHaveLength(sliceSize);
    await expectKnownBug('DICOM loading includes the final file', () => expect(last).toEqual(expected.slice(-sliceSize)));
  });

  // Why: All measurements use this size. Swapped values make every distance and area wrong.
  // Known bug: the two values of Pixel Spacing are swapped.
  it('[FL-02] [DI-01] @known-bug should take the width and the height in mm from the file', async () => {
    await openDicom(mixed);

    const size = openedVolume().m_boxSize;
    await expectKnownBug('DICOM Pixel Spacing is row first, column second', () => expect(size).toMatchObject({ x: BOX_MM.x, y: BOX_MM.y }));
  });

  const THICKNESS = 2 * POSITION_SCAN.spacing[2];
  const thickSlices = (options) => makeDicomSeries(POSITION_SCAN, { thickness: THICKNESS, ...options });
  // Why: Slices can overlap or be missing, so their thickness is not the distance. Sagittal, coronal and 3D would be stretched.
  // Known bug: the slice thickness is used as the distance, and lost or added slices change it too.
  it.each([
    ['overlapping slices', thickSlices(), POSITION_SCAN.spacing[2]],
    ['a missing slice', thickSlices().filter((_, z) => z !== 5), POSITION_SCAN.spacing[2]],
    ['a sagittal series', thickSlices({ orientation: '0\\1\\0\\0\\0\\-1', position: (mm) => `${mm}\\0\\0` }), POSITION_SCAN.spacing[2]],
    ['no positions, the thickness is used', thickSlices({ position: () => null }), THICKNESS],
  ])('[FL-02] [T2-01] @known-bug should take the distance between slices from their positions, %s', async (name, files, expectedMm) => {
    await openDicom(files.map((bytes, z) => [`slice-${z}.dcm`, bytes]));

    const volume = openedVolume();
    await expectKnownBug('Slice spacing follows positions and preserves thickness fallback', () => {
      expect(volume.m_boxSize.z / volume.m_zDim).toBeCloseTo(expectedMm);
    });
  });

  // Why: The user checks here which scan is open and how it was made.
  it('[DI-01] should show the dimensions, the series and the tags of the file', async () => {
    await openDicom(mixed);
    render(
      <Provider store={store}>
        <ModalInfo stateVis={true} onHide={() => {}} />
      </Provider>
    );

    expect(screen.getByText('volume dim = 40 * 24 * 16')).toBeInTheDocument();
    const row = (tag) => Array.from(screen.getByText(tag).closest('tr').cells, (cell) => cell.textContent);
    expect(row('(0x0028,0x0010)')).toEqual(['(0x0028,0x0010)', expect.stringMatching(/rows/i), '24']);
    expect(row('(0x0028,0x0011)')).toEqual(['(0x0028,0x0011)', expect.stringMatching(/columns/i), '40']);
    expect(row('(0x0028,0x0030)')).toEqual(['(0x0028,0x0030)', expect.stringMatching(/pixel ?spacing/i), '1.25,0.5']);
    expect(row('(0x0008,0x103e)')).toEqual(['(0x0008,0x103e)', expect.stringMatching(/series ?description/i), DICOM_SERIES]);
  });
});

describe('NIfTI', () => {
  // Why: NIfTI has its own header and reader. A wrong offset moves all voxels but still shows an image.
  it('[FL-04] should keep dimensions, physical size and the place of every voxel', async () => {
    expect(await openFiles([['scan.nii', makeNifti(BYTE_SCAN)]])).toBe('loaded');

    const volume = openedVolume();
    expect(dimsOf(volume)).toEqual(DIMS);
    expect(volume.m_boxSize).toEqual(BOX_MM);
    expect(isStrictlyIncreasingMapping(scanVoxels(BYTE_SCAN), volume.m_dataArray, interiorIndices(...DIMS))).toBe(true);
  });

  // Why: Other programs open the exported file. A wrong voxel size there makes their measurements wrong.
  it('[EX-01] should export the same dimensions, voxel size and voxels, with the first and the last slice', () => {
    const [x, y, z] = DIMS;
    const [pixdim1, pixdim2, pixdim3] = POSITION_SCAN.spacing;
    const voxels = Uint8Array.from(scanVoxels(BYTE_SCAN));

    const file = readNifti(new Uint8Array(SaverNifti.writeBuffer(voxels, { x, y, z, pixdim1, pixdim2, pixdim3 })));

    expect(file.dims).toEqual(DIMS);
    expect(file.spacing).toEqual(POSITION_SCAN.spacing);
    expect(file.spacingMm).toEqual(POSITION_SCAN.spacing);
    expect(file.voxels).toEqual(Array.from(voxels, (value) => Math.round((value * 4095) / 255)));
  });
});

describe('Sizes that are not multiples of 4', () => {
  const ODD_SCAN = { dims: [42, 26, 9], spacing: [0.5, 1.25, 3], voxel: BYTE_SCAN.voxel };
  const [columns, rows] = ODD_SCAN.dims;

  // Why: Many scans have such sizes. The added empty voxels must not change the measurements.
  // Known bug: empty voxels are added up to a multiple of 4, but the size of the scan in mm stays the same.
  it('[FL-04] [T2-01] @known-bug should keep the voxel size in mm', async () => {
    expect(await openFiles([['scan.nii', makeNifti(ODD_SCAN)]])).toBe('loaded');

    const volume = openedVolume();
    const { x, y, z } = volume.m_boxSize;
    await expectKnownBug('Padding a volume preserves physical voxel size', () => {
      expect([x / volume.m_xDim, y / volume.m_yDim, z / volume.m_zDim]).toEqual(ODD_SCAN.spacing);
    });
  });

  // Why: A shifted image looks like a damaged scan and cannot be used.
  // Known bug: only the 8-bit voxels get the empty columns, so every row of the 16-bit image is shifted.
  it('[FL-02] @known-bug should show a 16-bit DICOM image without a shift', async () => {
    await openDicom(makeDicomSeries(ODD_SCAN).map((bytes, z) => [`slice-${z}.dcm`, bytes]));
    const { loaderDicom, is16bit } = store.getState();
    const volume = openedVolume();
    const view = await renderGraphics2d(volume, { loaderDicom, is16bit });

    const shown = view.shownSlice([volume.m_xDim, volume.m_yDim]).filter((_, i) => i % volume.m_xDim < columns);
    // Slices of this scan differ only in brightness, so any of them has the right pattern.
    const pattern = scanVoxels(ODD_SCAN).slice(0, columns * rows);
    expect(shown.length).toBeGreaterThanOrEqual(pattern.length);
    await expectKnownBug('16-bit rows are padded consistently with 8-bit rows', () => {
      expect(isStrictlyIncreasingMapping(pattern, shown, [...pattern.keys()])).toBe(true);
    });
  });
});

// Why: Users open scans one after another. The state of the first scan must not break the second one.
// Known bug: the 2D view looks for 16-bit voxels, which the new scan does not have, and throws.
it('[FL-23] @known-bug should show a NIfTI scan that is opened after a 16-bit DICOM series', async () => {
  await openDicom(makeDicomSeries(POSITION_SCAN).map((bytes, z) => [`slice-${z}.dcm`, bytes]));
  await openFiles([['next.nii', makeNifti(POSITION_SCAN)]]);
  const { loaderDicom, is16bit } = store.getState();
  const volume = openedVolume();
  const sliceSize = DIMS[0] * DIMS[1];
  const middle = (DIMS[2] / 2) * sliceSize;
  await expectKnownBug(
    'Opening NIfTI resets the 16-bit DICOM view',
    async () => {
      const view = await renderGraphics2d(volume, { loaderDicom, is16bit });
      expect(view.shownSlice([DIMS[0], DIMS[1]])).toEqual(Array.from(volume.m_dataArray.slice(middle, middle + sliceSize)));
    },
    { name: 'TypeError', message: /^Cannot read properties of null \(reading 'length'\)$/ }
  );
});

describe('Damaged files', () => {
  const half = (bytes) => bytes.slice(0, bytes.length / 2);
  const damagedSlices = (damaged) =>
    makeDicomSeries(POSITION_SCAN)
      .slice(0, 5)
      .map((bytes, z) => [`slice-${z}.dcm`, z === damaged ? half(bytes) : bytes]);

  const expectErrorThenOpen = async (files, message) => {
    expect(await openFiles(files)).toMatch(message);
    expect(store.getState()).toMatchObject({ isLoaded: false, spinner: false });

    expect(await openFiles([['next.nii', makeNifti(POSITION_SCAN)]])).toBe('loaded');
    expect(store.getState().isLoaded).toBe(true);
    expect(dimsOf(openedVolume())).toEqual(DIMS);
  };

  // Why: Downloads are often cut. The user must see the reason and go on without a page reload.
  it.each([
    ['cut DICOM file', [['a.dcm', half(makeDicomSeries(POSITION_SCAN)[0])]], /./],
    ['cut file inside a DICOM series', damagedSlices(2), /slice-2\.dcm/],
    ['cut NIfTI file', [['a.nii', half(makeNifti(POSITION_SCAN))]], /Bad header/],
    ['KTX file with a broken header', [['a.ktx', new Uint8Array(500)]], /Bad header/],
  ])('[FL-15] [FL-17] should report an error and then open a valid file, %s', async (name, files, message) => {
    await expectErrorThenOpen(files, message);
  });

  // Why: A damaged file that opens without an error shows empty slices, which look like real data.
  // Known bug: the last file of a series is never parsed, and the size of a KTX file is not checked.
  it.each([
    ['cut last file of a DICOM series', damagedSlices(4), /slice-4\.dcm/],
    ['cut KTX file', [['a.ktx', half(makeKtx(BYTE_SCAN))]], /data size/i],
  ])('[FL-15] [FL-17] @known-bug should report an error and then open a valid file, %s', async (name, files, message) => {
    const result = await openFiles(files);
    await expectKnownBug('Truncated files are rejected, including the last DICOM slice', () => expect(result).toMatch(message));
    // Recovery is working behavior and must not be accepted as a known failure.
    expect(await openFiles([['next.nii', makeNifti(POSITION_SCAN)]])).toBe('loaded');
    expect(store.getState()).toMatchObject({ isLoaded: true, spinner: false });
    expect(dimsOf(openedVolume())).toEqual(DIMS);
  });

  // Why: It proves that the cut KTX file above is rejected because it is cut, not because the test file is wrong.
  it('[FL-15] should open the same KTX file when it is complete', async () => {
    expect(await openFiles([['a.ktx', makeKtx(BYTE_SCAN)]])).toBe('loaded');
    expect(Array.from(openedVolume().m_dataArray)).toEqual(scanVoxels(BYTE_SCAN));
  });
});
