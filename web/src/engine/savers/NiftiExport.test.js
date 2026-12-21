import SaverNifti from './SaverNifti';
import { BYTE_SCAN, makeNifti, readNifti, scanVoxels } from '../../../e2e-tests/tests/helpers/scans';

it('exports physical voxel spacing in millimetres, not just equal header numbers', () => {
  const [x, y, z] = BYTE_SCAN.dims;
  const [pixdim1, pixdim2, pixdim3] = BYTE_SCAN.spacing;
  const bytes = new Uint8Array(SaverNifti.writeBuffer(Uint8Array.from(scanVoxels(BYTE_SCAN)), { x, y, z, pixdim1, pixdim2, pixdim3 }));
  expect(readNifti(bytes).spacingMm).toEqual(BYTE_SCAN.spacing);
});

it('interprets metre units when checking an independent file', () => {
  const bytes = makeNifti(BYTE_SCAN);
  bytes[123] = 9; // metres + seconds, with the same numeric pixdim values
  expect(readNifti(bytes).spacingMm).toEqual(BYTE_SCAN.spacing.map((value) => value * 1000));
});

it.each([
  ['magic', (bytes, view) => view.setUint8(344, 0)],
  ['bit depth', (bytes, view) => view.setInt16(72, 8, true)],
  ['datatype', (bytes, view) => view.setInt16(70, 2, true)],
  ['data offset', (bytes, view) => view.setFloat32(108, 348, true)],
  [
    'units',
    (bytes) => {
      bytes[123] = 0;
    },
  ],
  ['header byte order', (bytes, view) => view.setInt32(0, 348, false)],
])('rejects an export whose %s cannot be interpreted correctly', (name, corrupt) => {
  const bytes = makeNifti(BYTE_SCAN);
  corrupt(bytes, new DataView(bytes.buffer));
  expect(() => readNifti(bytes)).toThrow('Invalid NIfTI export');
});

it('rejects a truncated payload instead of silently accepting a partial scan', () => {
  const bytes = makeNifti(BYTE_SCAN);
  expect(() => readNifti(bytes.slice(0, -1))).toThrow('voxel data is truncated');
});
