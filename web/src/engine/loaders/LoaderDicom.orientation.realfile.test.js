import fs from 'fs';
import path from 'path';
import LoaderDicom from './LoaderDicom';
import LoaderDcmDaikon from './LoaderDcmDaikon';

const FIXTURE = path.resolve(__dirname, '../../../e2e-tests/tests/test-data/dcm/1-01.dcm');
// Why: the file is cropped to a non-square image. In a square one a mix-up of width and height is not visible.
const WIDTH = 320;
const HEIGHT = 200;
const DICOM_PREAMBLE = 132;
const ORIENTATION_TAG = [0x20, 0x00, 0x37, 0x00, 0x44, 0x53];
const ROWS_TAG = [0x28, 0x00, 0x10, 0x00, 0x55, 0x53];
const PIXEL_DATA_TAG = [0xe0, 0x7f, 0x10, 0x00, 0x4f, 0x57];
const BYTES_PER_PIXEL = 2;
const VALUE_LENGTH_OFFSET = 6;
const VALUE_OFFSET = 8;

const findTag = (bytes, tag) => {
  for (let i = DICOM_PREAMBLE; i < bytes.length - VALUE_OFFSET; i++) {
    if (tag.every((b, k) => bytes[i + k] === b)) {
      return i;
    }
  }
  throw new Error(`tag ${tag} not found in fixture`);
};

/** Reads the file and keeps only the first HEIGHT rows of the image. */
const loadFixture = () => {
  const bytes = fs.readFileSync(FIXTURE);
  const pixelsLength = WIDTH * HEIGHT * BYTES_PER_PIXEL;
  const pixelsAt = findTag(bytes, PIXEL_DATA_TAG);
  bytes.writeUInt16LE(HEIGHT, findTag(bytes, ROWS_TAG) + VALUE_OFFSET);
  bytes.writeUInt32LE(pixelsLength, pixelsAt + VALUE_OFFSET);
  return bytes.subarray(0, pixelsAt + VALUE_OFFSET + 4 + pixelsLength);
};

const withOrientation = (bytes, value) => {
  const padded = value.length % 2 === 0 ? value : `${value} `;
  const at = findTag(bytes, ORIENTATION_TAG);
  const oldLength = bytes.readUInt16LE(at + VALUE_LENGTH_OFFSET);
  const head = Buffer.from(bytes.subarray(0, at + VALUE_LENGTH_OFFSET));
  const lengthBytes = Buffer.alloc(2);
  lengthBytes.writeUInt16LE(padded.length, 0);
  const tail = bytes.subarray(at + VALUE_OFFSET + oldLength);
  const out = Buffer.concat([head, lengthBytes, Buffer.from(padded, 'latin1'), tail]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
};

const withoutOrientation = (bytes) => {
  const at = findTag(bytes, ORIENTATION_TAG);
  const oldLength = bytes.readUInt16LE(at + VALUE_LENGTH_OFFSET);
  const out = Buffer.concat([bytes.subarray(0, at), bytes.subarray(at + VALUE_OFFSET + oldLength)]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
};

const readWithLoaderDicom = (arrBuf) => {
  const loader = new LoaderDicom(1);
  const ret = loader.readFromBuffer(
    0,
    'fixture.dcm',
    1,
    arrBuf,
    () => {},
    () => {}
  );
  expect(ret).toBe(0);
  return Array.from(loader.m_slicesVolume.m_series[0].m_slices[0].m_image);
};

const readWithDaikon = (arrBuf) => {
  const loader = new LoaderDicom(1);
  const ret = new LoaderDcmDaikon().readSingleSlice({ dispatch: () => {} }, loader, 0, 'fixture.dcm', arrBuf);
  expect(ret).toBe(0);
  return Array.from(loader.m_slicesVolume.m_series[0].m_slices[0].m_image);
};

const mirror = (image, flipX, flipY) => {
  const out = new Array(image.length);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const sx = flipX ? WIDTH - 1 - x : x;
      const sy = flipY ? HEIGHT - 1 - y : y;
      out[y * WIDTH + x] = image[sy * WIDTH + sx];
    }
  }
  return out;
};

const firstDifference = (a, b) => {
  if (a.length !== b.length) {
    return -2;
  }
  return a.findIndex((v, i) => v !== b[i]);
};

const IDENTITY = '1\\0\\0\\0\\1\\0';
const SUPPORTED = [
  { name: 'axial, row axis negated', value: '-1\\0\\0\\0\\1\\0', flipX: true, flipY: false },
  { name: 'axial, column axis negated', value: '1\\0\\0\\0\\-1\\0', flipX: false, flipY: true },
  { name: 'axial, both axes negated', value: '-1\\0\\0\\0\\-1\\0', flipX: true, flipY: true },
];
const UNCHANGED = [
  { name: 'the fixture own sagittal orientation', value: null },
  { name: 'coronal with negated row axis', value: '-1\\0\\0\\0\\0\\-1' },
  { name: 'in-plane rotation of 150 degrees', value: '-0.866\\0.5\\0\\-0.5\\-0.866\\0' },
  { name: 'in-plane rotation of 170 degrees', value: '-0.985\\0.17\\0\\-0.17\\-0.985\\0' },
  { name: 'negated axial rotated by 2 degrees in-plane', value: '-0.99939\\0.0349\\0\\-0.0349\\-0.99939\\0' },
  { name: 'a malformed value with 5 components', value: '1\\0\\0\\0\\1' },
  { name: 'a non-numeric value', value: 'a\\b\\c\\d\\e\\f' },
  { name: 'the orientation tag being absent', value: undefined },
];

describe.each([
  ['LoaderDicom.readFromBuffer', readWithLoaderDicom],
  ['LoaderDcmDaikon.readSingleSlice', readWithDaikon],
])('%s orientation handling on a real DICOM file', (_name, read) => {
  const reference = read(withOrientation(loadFixture(), IDENTITY));

  it('has a reference image that a mirror would visibly change', () => {
    expect(reference.length).toBe(WIDTH * HEIGHT);
    expect(firstDifference(mirror(reference, true, false), reference)).toBeGreaterThanOrEqual(0);
    expect(firstDifference(mirror(reference, false, true), reference)).toBeGreaterThanOrEqual(0);
  });

  it.each(SUPPORTED)('mirrors the image for $name', ({ value, flipX, flipY }) => {
    const image = read(withOrientation(loadFixture(), value));
    expect(firstDifference(image, mirror(reference, flipX, flipY))).toBe(-1);
  });

  it.each(UNCHANGED)('leaves the image untouched for $name', ({ value }) => {
    const bytes = loadFixture();
    const own = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const source = value === null ? own : value === undefined ? withoutOrientation(bytes) : withOrientation(bytes, value);
    expect(firstDifference(read(source), reference)).toBe(-1);
  });
});
