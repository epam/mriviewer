# Fix list for the next branch

These tests describe the correct behavior and are disabled (`test.fixme`, `it.skip`) because the app fails them. Fix the code, enable the test, run it unchanged. Each disabled test has a `// FIX:` comment.

"a512754" means branch `fix/web-checklist-defects` has a candidate fix: the test, or an earlier form of it, passed with that commit.

| Rows / ID | Defect | Test file | Candidate fix |
| --- | --- | --- | --- |
| 5 | `.ima` files are not opened | `open-files.spec.ts` | a512754 |
| 9, FL-02 | The last file of a DICOM series is not loaded | `open-files.spec.ts`, `openFiles.test.jsx` | a512754 |
| 9 | Only one of two DICOM series is listed | `checklist-files.spec.ts` | a512754 |
| 118 | An unrelated file in a DICOM upload is skipped without a message | `checklist-files.spec.ts` | a512754 |
| 97, 103 | Last slice and slice spacing are wrong in the saved file | `checklist-files.spec.ts`, `openFiles.test.jsx` | a512754 |
| DI-01 | Pixel Spacing values are swapped | `openFiles.test.jsx` | a512754 |
| T2-01 | Padding changes the voxel size; 16-bit image is shifted | `openFiles.test.jsx` | a512754 |
| 119, FL-15 | A cut KTX file or DICOM series is not rejected | `openFiles.test.jsx` | a512754 |
| FL-23 | 16-bit state and 3D export data stay after opening a second scan | `open-files.spec.ts`, `openFiles.test.jsx` | a512754 |
| 20 | A mouse release outside the image does not stop dragging | `checklist-2d.spec.ts` | a512754 |
| 27 | Canceling a new label removes the existing one | `checklist-2d.spec.ts` | a512754 |
| 29 | Image is not redrawn after "Clear all" | `checklist-2d.spec.ts` | a512754 |
| 17, 24 | Angles ignore the voxel size | `checklist-tools.spec.ts`, `Graphics2d.measurements.test.js` | none checked |
| 18, 25 | Polygon area depends on its position | `checklist-tools.spec.ts`, `Graphics2d.measurements.test.js` | none checked |
| 26 | Wrong rectangle height in sagittal view | `Graphics2d.measurements.test.js` | none checked |
| 48 | NIfTI intensity is shown as a rescaled 8-bit value | `checklist-tools.spec.ts` | none checked |
| 48 | Voxel readout fails on the last slice | `Graphics2d.measurements.test.js` | none checked |
| 36, 37 | No redraw after a slider step; some slices unreachable | `view-2d.spec.ts` | none checked |
| FL-23 | Previous image stays until the pointer moves | `open-files.spec.ts` | none checked |
| EX-01, EX-02 | Export after 3D loses edge slices and the filter result | `export.spec.ts` | none checked |

## Features to build

Decided: keep the test.

| Row | Feature | Test file |
| --- | --- | --- |
| 33 | A second click on the Sobel filter button restores the original image | `checklist-tools.spec.ts` |

## Disabled, waiting for a decision

These may be missing features rather than defects.

| Row | Test | Question |
| --- | --- | --- |
| 32 | Brain detection keeps the brain and removes the skull | The phantom is synthetic. Is there a real reference scan and expected mask? |

## Removed 3D tests

Decided 2026-12-24: 3D will be tested in a different way, based on real DICOM files, so the switched-off 3D tests were removed instead of kept disabled. The defects below were seen and are not fixed; cover them in the new 3D testing.

| Row | What was seen |
| --- | --- |
| 51, 52 | Clicking the active V or T button switches to the other mode (`a512754` has a candidate fix) |
| 78, 80 | Reset does not restore the orientation (`a512754` has a candidate fix) |
| 79 | The 3D view has no panning (wanted feature) |
| 113, T3-20 | Eraser Undo and Save buttons do nothing; undo counts one drag as many |

## Seen, not investigated

- Opening a NIfTI file clears the border voxels.
