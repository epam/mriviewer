# Open items

Branch `web/fix-tests-checklist-failures`, 2026-12-24: the listed defects are fixed and their tests are enabled. The second click on the Sobel filter button restores the image (row 33).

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
- On a DICOM scan shown in 16-bit mode, filters (Sobel, bilateral, lungs, brain) change only the 8-bit data: the 2D view and the export keep the original image. Found by reading the code; no test covers it.
- Brain detection is checked on a synthetic phantom only. Its accuracy on real scans needs a reference scan and an expected mask.
