/*
 * Copyright 2021 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

import { CHEST_SCAN, CHEST_TISSUE, scanVoxels } from '../../../../../e2e-tests/tests/helpers/scans';
import { makeVolume } from '../../../../engine/graphics2dTestHelpers';
import { lungsFillJob } from './lungsFillJob';

const LUNG_LABEL = 127;
const AIRWAY_LABEL = 255;

// Why: The right answer is known for a generated chest, so the test checks the result and not only that the filter runs.
it('[SF-01] should label the lungs and the airway of a chest and leave the rest of the body', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const tissues = scanVoxels(CHEST_SCAN);
  const volume = makeVolume(CHEST_SCAN.dims, CHEST_SCAN.spacing, Uint8Array.from(tissues));
  const onSeedNotFound = vi.fn();

  const job = lungsFillJob(volume, onSeedNotFound);
  while (!job.run());

  expect(onSeedNotFound).not.toHaveBeenCalled();
  /** Which part of the voxels of a tissue got the label, from 0 to 1. */
  const labeledPart = (tissue, label) => {
    const result = volume.m_dataArray.filter((_, i) => tissues[i] === tissue);
    return result.filter((value) => value === label).length / result.length;
  };
  expect(labeledPart(CHEST_TISSUE.LUNG, LUNG_LABEL)).toBeGreaterThan(0.95);
  expect(labeledPart(CHEST_TISSUE.AIRWAY, AIRWAY_LABEL)).toBeGreaterThan(0.85);
  expect(labeledPart(CHEST_TISSUE.BODY, 0)).toBeGreaterThan(0.99);
  vi.restoreAllMocks();
});
