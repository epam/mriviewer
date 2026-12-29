/*
 * Copyright 2026 EPAM Systems, Inc. (https://www.epam.com/)
 * SPDX-License-Identifier: Apache-2.0
 */

// Copying in steps keeps the page responsive and shows the same progress bar as the filter itself.
const STEPS = 24;

/**
 * Creates a job that copies a saved image back into the volume.
 * @param {Uint8Array} target Voxels of the volume, changed in place.
 * @param {Uint8Array} original Voxels saved before the filter was applied.
 * @returns {{run: () => boolean, getProgress: () => number}} A job for startJob.
 */
export const restoreJob = (target, original) => {
  let step = 0;

  const run = () => {
    const from = Math.floor((original.length * step) / STEPS);
    step++;
    const to = Math.floor((original.length * step) / STEPS);
    target.set(original.subarray(from, to), from);
    return step >= STEPS;
  };
  // Zero means that the job is not started.
  const getProgress = () => (step % STEPS) * (100 / STEPS);

  return { run, getProgress };
};
