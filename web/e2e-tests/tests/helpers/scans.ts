/**
 * Small artificial scans for tests. They are calculated when a test runs, so no medical data is stored.
 *
 * The writers and the reader follow the file format specifications and do not use the app code,
 * so a mistake in the app cannot hide behind the same mistake here.
 */

/** Value of the voxel at column x, row y, slice z. */
export type Voxel = (x: number, y: number, z: number) => number;

export type Scan = {
  /** Number of voxels along x, y, z. */
  dims: [number, number, number];
  /** Voxel size in mm along x, y, z. */
  spacing: [number, number, number];
  voxel: Voxel;
};

/** Every position has its own neighborhood and every slice differs, so moved or lost voxels are visible. */
export const POSITION_SCAN: Scan = {
  dims: [40, 24, 16],
  spacing: [0.5, 1.25, 3],
  voxel: (x, y, z) => 100 + x * 3 + y * 130 + ((z * 7) % 16) * 50,
};

/** The same idea for formats with one byte per voxel. */
export const BYTE_SCAN: Scan = { ...POSITION_SCAN, voxel: (x, y, z) => 10 + x + y * 3 + z * 8 };

/** Every slice has one gray level, so the color on the screen tells which slice is shown. */
export const grayOfSlice = (z: number) => 10 + z * 5;
export const makeGraySlices = (count: number): Scan => ({ dims: [32, 32, count], spacing: [1, 1, 1], voxel: (x, y, z) => grayOfSlice(z) });

/** A ball with a diameter of 48 mm. Voxels are not cubes, so a wrong voxel size makes it look like an egg. */
export const BALL_SCAN: Scan = {
  dims: [64, 32, 24],
  spacing: [1, 2, 8 / 3],
  voxel: (x, y, z) => (Math.hypot(x + 0.5 - 32, (y + 0.5 - 16) * 2, ((z + 0.5 - 12) * 8) / 3) < 24 ? 200 : 0),
};

/** Two blocks with an empty gap. Each side of the picture shows one of them. */
export const TWO_BLOCKS_SCAN: Scan = {
  dims: [64, 32, 24],
  spacing: [1, 1, 1],
  voxel: (x, y, z) => (((x >= 8 && x < 24) || (x >= 40 && x < 56)) && y >= 8 && y < 24 && z >= 4 && z < 20 ? 200 : 0),
};

/** A single flat intensity step: Sobel must produce two bright planes and zero elsewhere. */
export const SOBEL_SCAN: Scan = {
  dims: [32, 16, 8],
  spacing: [1, 1, 1],
  voxel: (x) => (x >= 16 ? 200 : 0),
};

// The current normalized 8-bit Sobel range ends at 254. This analytic step needs no app algorithm to compute its edges.
export const SOBEL_RESULT: Scan = { ...SOBEL_SCAN, voxel: (x) => (x === 15 || x === 16 ? 254 : 0) };

/** Calls `visit` for every voxel in file order: x changes first, z last. */
const eachVoxel = ({ dims: [xDim, yDim, zDim], voxel }: Scan, visit: (value: number, index: number) => void) => {
  let index = 0;
  for (let z = 0; z < zDim; z++) {
    for (let y = 0; y < yDim; y++) {
      for (let x = 0; x < xDim; x++) {
        visit(voxel(x, y, z), index++);
      }
    }
  }
};

const countVoxels = ({ dims }: Scan) => dims[0] * dims[1] * dims[2];

/** All voxel values of a scan in file order. */
export const scanVoxels = (scan: Scan): number[] => {
  const values = new Array<number>(countVoxels(scan));
  eachVoxel(scan, (value, index) => (values[index] = value));
  return values;
};

const NIFTI_HEADER_SIZE = 348;
const NIFTI_DATA_OFFSET = 352;
const NIFTI_INT16 = 4;
const NIFTI_MM_AND_SECONDS = 10;

/** Writes a scan as a 16-bit NIfTI-1 file. */
export const makeNifti = (scan: Scan): Uint8Array => {
  const bytes = new Uint8Array(NIFTI_DATA_OFFSET + countVoxels(scan) * 2);
  const view = new DataView(bytes.buffer);
  view.setInt32(0, NIFTI_HEADER_SIZE, true);
  [3, ...scan.dims, 1, 1, 1, 1].forEach((value, i) => view.setInt16(40 + i * 2, value, true));
  view.setInt16(70, NIFTI_INT16, true);
  view.setInt16(72, 16, true);
  [1, ...scan.spacing].forEach((value, i) => view.setFloat32(76 + i * 4, value, true));
  view.setFloat32(108, NIFTI_DATA_OFFSET, true);
  view.setFloat32(112, 1, true);
  bytes[123] = NIFTI_MM_AND_SECONDS;
  bytes.set([0x6e, 0x2b, 0x31, 0], 344); // "n+1"
  eachVoxel(scan, (value, index) => view.setInt16(NIFTI_DATA_OFFSET + index * 2, value, true));
  return bytes;
};

/** Reads a 16-bit NIfTI-1 file. */
export const readNifti = (bytes: Uint8Array) => {
  const invalid = (condition: boolean, reason: string) => {
    if (condition) throw new Error(`Invalid NIfTI export: ${reason}`);
  };
  invalid(bytes.byteLength < NIFTI_DATA_OFFSET, 'header is truncated');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  invalid(view.getInt32(0, true) !== NIFTI_HEADER_SIZE, 'expected a little-endian NIfTI-1 header');
  invalid(
    [0x6e, 0x2b, 0x31, 0].some((value, i) => bytes[344 + i] !== value),
    'expected n+1 magic'
  );
  invalid(view.getInt16(40, true) !== 3, 'expected three dimensions');
  invalid(view.getInt16(70, true) !== NIFTI_INT16 || view.getInt16(72, true) !== 16, 'expected signed 16-bit voxels');
  const dims = [0, 1, 2].map((i) => view.getInt16(42 + i * 2, true));
  invalid(
    dims.some((value) => value <= 0),
    'dimensions must be positive'
  );
  const spacing = [0, 1, 2].map((i) => view.getFloat32(80 + i * 4, true));
  invalid(
    spacing.some((value) => !Number.isFinite(value) || value <= 0),
    'voxel spacing must be positive and finite'
  );
  const spatialUnit = bytes[123] & 7;
  const unitToMm: Record<number, number> = { 1: 1000, 2: 1, 3: 0.001 };
  invalid(!(spatialUnit in unitToMm), 'spatial units must be metres, millimetres or micrometres');
  const spacingMm = spacing.map((value) => value * unitToMm[spatialUnit]);
  const dataOffset = view.getFloat32(108, true);
  invalid(!Number.isInteger(dataOffset) || dataOffset < NIFTI_DATA_OFFSET || dataOffset % 2 !== 0, 'invalid voxel data offset');
  const count = dims[0] * dims[1] * dims[2];
  invalid(!Number.isSafeInteger(count) || dataOffset + count * 2 > bytes.byteLength, 'voxel data is truncated');
  const rawSlope = view.getFloat32(112, true);
  const rawIntercept = view.getFloat32(116, true);
  invalid(!Number.isFinite(rawSlope) || !Number.isFinite(rawIntercept), 'invalid intensity scaling');
  const slope = rawSlope === 0 ? 1 : rawSlope;
  const intercept = rawSlope === 0 ? 0 : rawIntercept;
  const voxels = Array.from({ length: count }, (_, i) => view.getInt16(dataOffset + i * 2, true) * slope + intercept);
  return { dims, spacing, spacingMm, voxels };
};

const KTX_SIGNATURE = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x31, 0x31, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a];
const KTX_LITTLE_ENDIAN = 0x04030201;
const GL_UNSIGNED_BYTE = 0x1401;
const GL_RED = 0x1903;

/** Writes a scan as an 8-bit KTX file. Voxel values must be from 0 to 255. */
export const makeKtx = (scan: Scan): Uint8Array => {
  const header = [KTX_LITTLE_ENDIAN, GL_UNSIGNED_BYTE, 1, GL_RED, GL_RED, GL_RED, ...scan.dims, 0, 1, 1, 0, countVoxels(scan)];
  const dataOffset = KTX_SIGNATURE.length + header.length * 4;
  const bytes = new Uint8Array(dataOffset + countVoxels(scan));
  const view = new DataView(bytes.buffer);
  bytes.set(KTX_SIGNATURE);
  header.forEach((value, i) => view.setUint32(KTX_SIGNATURE.length + i * 4, value, true));
  eachVoxel(scan, (value, index) => (bytes[dataOffset + index] = value));
  return bytes;
};

const ascii = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));

const joinBytes = (parts: Uint8Array[]) => {
  const bytes = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
};

const uint16 = (...values: number[]) => new Uint8Array(Uint16Array.from(values).buffer);

/** One DICOM data element, explicit VR little endian. */
const dicomElement = (group: number, element: number, type: string, value: string | number | Uint8Array) => {
  let content: Uint8Array;
  if (typeof value === 'number') {
    content = uint16(value);
  } else if (typeof value === 'string') {
    const padding = type === 'UI' ? '\0' : ' ';
    content = ascii(value.length % 2 === 0 ? value : value + padding);
  } else {
    content = value;
  }
  const isLong = type === 'OW';
  const head = new Uint8Array(isLong ? 12 : 8);
  const view = new DataView(head.buffer);
  view.setUint16(0, group, true);
  view.setUint16(2, element, true);
  head.set(ascii(type), 4);
  if (isLong) {
    view.setUint32(8, content.length, true);
  } else {
    view.setUint16(6, content.length, true);
  }
  return joinBytes([head, content]);
};

export const DICOM_SERIES = 'Test pattern';

type SeriesOptions = {
  /** Thickness of one slice in mm. By default slices have no gaps and no overlaps. */
  thickness?: number;
  /** Directions of a row and of a column. */
  orientation?: string;
  /** Position of a slice that is `mm` away from the first one, or null to write no position. */
  position?: (mm: number) => string | null;
};

/** Writes a scan as 16-bit DICOM files, one per slice. Slice numbers start from 1. */
export const makeDicomSeries = (
  scan: Scan,
  { thickness = scan.spacing[2], orientation = '1\\0\\0\\0\\1\\0', position = (mm) => `0\\0\\${mm}` }: SeriesOptions = {}
): Uint8Array[] => {
  const [columns, rows, slices] = scan.dims;
  const [columnSpacing, rowSpacing, sliceSpacing] = scan.spacing;
  return Array.from({ length: slices }, (_, z) => {
    const syntax = dicomElement(0x0002, 0x0010, 'UI', '1.2.840.10008.1.2.1');
    const slicePosition = position(z * sliceSpacing);
    const pixels = new Uint16Array(columns * rows);
    pixels.forEach((_, i) => (pixels[i] = scan.voxel(i % columns, Math.floor(i / columns), z)));
    return joinBytes([
      new Uint8Array(128),
      ascii('DICM'),
      dicomElement(0x0002, 0x0000, 'UL', uint16(syntax.length, 0)),
      syntax,
      dicomElement(0x0008, 0x0060, 'CS', 'OT'),
      dicomElement(0x0008, 0x103e, 'LO', DICOM_SERIES),
      dicomElement(0x0018, 0x0050, 'DS', String(thickness)),
      dicomElement(0x0020, 0x0011, 'IS', '1'),
      dicomElement(0x0020, 0x0013, 'IS', String(z + 1)),
      ...(slicePosition === null ? [] : [dicomElement(0x0020, 0x0032, 'DS', slicePosition)]),
      dicomElement(0x0020, 0x0037, 'DS', orientation),
      dicomElement(0x0028, 0x0002, 'US', 1),
      dicomElement(0x0028, 0x0004, 'CS', 'MONOCHROME2'),
      dicomElement(0x0028, 0x0010, 'US', rows),
      dicomElement(0x0028, 0x0011, 'US', columns),
      // The standard puts the distance between rows first, then the distance between columns.
      dicomElement(0x0028, 0x0030, 'DS', `${rowSpacing}\\${columnSpacing}`),
      dicomElement(0x0028, 0x0100, 'US', 16),
      dicomElement(0x0028, 0x0101, 'US', 16),
      dicomElement(0x0028, 0x0102, 'US', 15),
      dicomElement(0x0028, 0x0103, 'US', 0),
      dicomElement(0x7fe0, 0x0010, 'OW', new Uint8Array(pixels.buffer)),
    ]);
  });
};

/** Values of the tissues in `CHEST_SCAN`. */
export const CHEST_TISSUE = { AIR: 0, AIRWAY: 5, LUNG: 20, BODY: 160 };

/** An ellipsoid with rounded corners, closer to the shape of a chest than a plain one. */
const isInside = (point: number[], center: number[], radius: number[]) =>
  point.reduce((sum, value, i) => sum + ((value - center[i]) / radius[i]) ** 4, 0) <= 1;

/** A body with two lungs. The airway goes from the first slice down and then to both lungs. */
export const CHEST_SCAN: Scan = {
  dims: [96, 72, 32],
  spacing: [3, 3, 6],
  voxel: (x, y, z) => {
    const isWindpipe = z < 16 && isInside([x, y], [48, 36], [4, 4]);
    const isBranch = Math.abs(z - 15) < 2 && Math.abs(y - 36) < 2 && Math.abs(x - 48) < 10;
    if (isWindpipe || isBranch) {
      return CHEST_TISSUE.AIRWAY;
    }
    if (isInside([x, y, z], [27, 36, 18], [13, 26, 12]) || isInside([x, y, z], [69, 36, 18], [13, 26, 12])) {
      return CHEST_TISSUE.LUNG;
    }
    return isInside([x, y], [48, 36], [44, 32]) ? CHEST_TISSUE.BODY : CHEST_TISSUE.AIR;
  },
};
