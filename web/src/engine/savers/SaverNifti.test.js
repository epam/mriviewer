/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import { vi } from 'vitest';
import SaverNifti from './SaverNifti';

const HEADER_SIZE = 348;
const DATA_OFFSET = 352;
const VOX_OFFSET_FIELD = 108;
const MAGIC_OFFSET = 344;

const makeVolume = (x, y, z) => {
  const numPixels = x * y * z;
  const volumeData = new Uint8Array(numPixels);
  for (let i = 0; i < numPixels; i++) {
    volumeData[i] = i % 256;
  }
  const volumeSize = { x, y, z, pixdim1: 1.0, pixdim2: 1.0, pixdim3: 1.0 };
  return { volumeData, volumeSize, numPixels };
};

describe('SaverNiftiTests', () => {
  it('writes a header that other NIfTI readers accept', () => {
    const { volumeData, volumeSize, numPixels } = makeVolume(2, 3, 4);
    const arrBuf = SaverNifti.writeBuffer(volumeData, volumeSize);
    const view = new DataView(arrBuf);
    const bytes = new Uint8Array(arrBuf);

    expect(arrBuf.byteLength).toBe(DATA_OFFSET + numPixels * 2);
    expect(view.getInt32(0, true)).toBe(HEADER_SIZE);
    expect(view.getFloat32(VOX_OFFSET_FIELD, true)).toBe(DATA_OFFSET);
    expect(String.fromCharCode(...bytes.slice(MAGIC_OFFSET, MAGIC_OFFSET + 3))).toBe('n+1');
    expect(Array.from(bytes.slice(HEADER_SIZE, DATA_OFFSET))).toEqual([0, 0, 0, 0]);
  });

  it('degenerate input still yields a structurally valid header without throwing', () => {
    const volumeData = new Uint8Array(0);
    const volumeSize = { x: 0, y: 0, z: 0, pixdim1: 1.0, pixdim2: 1.0, pixdim3: 1.0 };
    let arrBuf;
    expect(() => {
      arrBuf = SaverNifti.writeBuffer(volumeData, volumeSize);
    }).not.toThrow();
    expect(arrBuf.byteLength).toBe(DATA_OFFSET);
    const view = new DataView(arrBuf);
    expect(view.getInt32(0, true)).toBe(HEADER_SIZE);
    expect(view.getFloat32(VOX_OFFSET_FIELD, true)).toBe(352);
  });

  it('dimension-mismatch input warns but does not throw', () => {
    const volumeData = new Uint8Array(5);
    const volumeSize = { x: 2, y: 2, z: 2, pixdim1: 1.0, pixdim2: 1.0, pixdim3: 1.0 };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => SaverNifti.writeBuffer(volumeData, volumeSize)).not.toThrow();
    expect(warn).toHaveBeenCalledWith('Volume size mismatch. Got 5, expected 8');
    warn.mockRestore();
  });
});
