/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import LoaderDicom, { TRANSFER_SYNTAX_COMPRESSION_JPEG_BASELINE_12BIT } from './LoaderDicom';

describe('LoaderDicom transfer-syntax constants', () => {
  it('exposes the canonical JPEG baseline 12-bit UID without stray characters', () => {
    expect(TRANSFER_SYNTAX_COMPRESSION_JPEG_BASELINE_12BIT).toBe('1.2.840.10008.1.2.4.51');
  });
});

describe('LoaderDicom orientation flip tolerance', () => {
  const negatedAxialRotatedBy = (degrees) => {
    const rad = (degrees * Math.PI) / 180;
    return [-Math.cos(rad), Math.sin(rad), 0, -Math.sin(rad), -Math.cos(rad), 0];
  };

  it('flips for a negated axial image rotated by 0.5 degrees, inside the tolerance', () => {
    expect(LoaderDicom.getOrientationFlipFlags(negatedAxialRotatedBy(0.5))).toEqual({ x: true, y: true, z: false });
  });

  it('does not flip for a negated axial image rotated by 0.6 degrees, outside the tolerance', () => {
    expect(LoaderDicom.getOrientationFlipFlags(negatedAxialRotatedBy(0.6))).toEqual({ x: false, y: false, z: false });
  });
});
