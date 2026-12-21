import { sobelJob } from './sobelJob';
import { makeVolume } from '../../../../engine/graphics2dTestHelpers';
import { SOBEL_SCAN, SOBEL_RESULT, scanVoxels } from '../../../../../e2e-tests/tests/helpers/scans';

it('finds the two planes of a flat edge and leaves both uniform interiors black', () => {
  const volume = makeVolume(SOBEL_SCAN.dims, SOBEL_SCAN.spacing, Uint8Array.from(scanVoxels(SOBEL_SCAN)));
  const job = sobelJob(volume);
  let complete = false;
  for (let step = 0; step < 100 && !complete; step++) {
    complete = job.run();
  }
  expect(complete).toBe(true);
  expect(job.getProgress()).toBe(0);
  expect(Array.from(volume.m_dataArray)).toEqual(scanVoxels(SOBEL_RESULT));
});
