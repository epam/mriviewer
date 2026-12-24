# Web test catalogue

68 Playwright tests (`e2e-tests/tests`, listed with `playwright test --list`), the unit test files under `src`, and the planned tests from [test-proposal.md](e2e-tests/test-proposal.md). Rows refer to the Checklist tab of the source sheet; "—" means no row.

**Last run (2026-12-24, branch `refactor/e2e-checklist-tests`):** Playwright 61 passed, 19 disabled. Unit 179 passed, 19 disabled. Switched-off 3D tests were removed (see FIX-LIST); tables below may still name them. Disabled tests are listed in [FIX-LIST.md](e2e-tests/FIX-LIST.md). The tables below do not yet list `checklist-tools.spec.ts`, and their known-bug and "Fixed" notes predate disabling.

**Priority:** P1 — wrong data, lost data or a scan that cannot be opened. P2 — core interaction. P3 — appearance and layout.

**Review:** to be filled in when the existing tests are checked. Proposed action is from the proposal: Keep, Remove, Merge or Add. Descriptions come from test titles and have not yet been checked against each test body.

## File opening

| Test | What it covers | Rows | Priority | Action | Review |
| --- | --- | --- | --- | --- | --- |
| `[FL-01]` progress, then image of one DICOM file | Single DICOM open | 3 | P1 | Keep | OK (static review) |
| DICOM slice named `.dicom` | Alternate extension | 4 | P1 | Keep | OK (static review) |
| DICOM slice named `.ima` | Alternate extension | 5 | P1 | Keep | OK (static review) |
| `[FL-02]` list every file of a series | DICOM series | 9 | P1 | Keep | OK (static review) |
| `[FL-04]` open a NIfTI file | NIfTI | 6 | P1 | Keep | Fixed: checks slice and orientation by a marked block |
| `[Checklist 8]` HDR/IMG pair geometry and intensities | Analyze | 8 | P1 | Keep | OK (static review) |
| `[Checklist 9]` two DICOM series selectable | Multiple series | 9 | P1 | Keep | Fixed: each series checked by exported image size |
| `[Checklist 10, 11]` open a local folder | Folder picker | 10, 11 | P1 | Keep | OK (static review) |
| `[Checklist 11]` drop a file on the upload area | Drag and drop | 11 | P2 | Keep | |
| `[Checklist 12]` direct URL, HTTP 200 | Open by link | 12 | P2 | Keep | |
| `[Checklist 13]` direct URL, HTTP 403 | Link without access | 13 | P2 | Keep | |
| `[FL-23]` second scan replaces slider and export | Stale state | — | P1 | Keep | OK (static review) |
| `[FL-23]` image of the second scan (known bug) | Stale state | — | P1 | Keep | OK (static review) |
| `[FL-23]` export second scan after 3D | Stale state | — | P1 | Keep | OK; one repeated dims assertion |
| `[FL-25]` 16-bit "Yes" | Window range slider | 39 | P2 | Keep | |
| `[FL-25]` 16-bit "No", then "Apply" | Manual window | 39 | P2 | Keep | |
| `[DI-01]` size and tags of a DICOM file | Tag display | 82 | P1 | Keep | OK (static review) |
| `should open from device` | Modal screenshot | 10 | P3 | Keep | |
| `should open dialog with demo data` | Demo data dialog | — | P3 | Keep | |

## Errors and session

| Test | What it covers | Rows | Priority | Action | Review |
| --- | --- | --- | --- | --- | --- |
| `[FL-14]` unsupported type, then valid file | Rejection and recovery | 120 | P1 | Keep | Fixed: recovery checks slice range and image |
| `[FL-15]` damaged file, then valid file | Rejection and recovery | 119 | P1 | Keep | Fixed: recovery checks slice range and image |
| `[Checklist 121]` zero-byte scan | Empty file | 121 | P2 | Keep | |
| `[Checklist 118]` unrelated file in a DICOM upload | Mixed upload warning | 118 | P1 | Keep | Fixed: one path, the error appears without the 16-bit question |
| `[Checklist 112]` reload clears scan and selection | Scans stay in memory | 112 | P1 | Keep | OK (static review) |
| WebGL2 unavailable | 3D error message | — | P2 | Keep | |

## 2D viewing and tools

| Test | What it covers | Rows | Priority | Action | Review |
| --- | --- | --- | --- | --- | --- |
| `should check the image` | DICOM rendering baseline | 3 | P1 | Keep | OK (static review) |
| `[T2-21]` reach every slice under the pointer | Slice navigation | 36, 37 | P1 | Keep | OK (static review) |
| `[T2-21]` image right after a slider step (known bug) | Redraw | 36 | P1 | Keep | OK (static review) |
| `[T2-21]` every slice of 40 (known bug) | Slice range | 36 | P1 | Keep | OK (static review) |
| `[T2-17]` image moves with the pointer | Explore drag | 20 | P2 | Keep | |
| `[Checklist 20]` release outside stops drag | Explore drag | 20 | P2 | Keep | |
| `[Checklist 45–47]` zoom limits and restore | Zoom | 45–47 | P2 | Keep | |
| `[Checklist 39]` change and restore window | Window range | 39 | P1 | Keep | OK (static review) |
| `[Checklist 35]` fullscreen keeps slice | Fullscreen | 35 | P3 | Keep | |
| `[Checklist 22, 29]` clear paint and labels | Paint, clear | 22, 29 | P2 | Keep | |
| `[Checklist 27]` cancel new label | Text | 27 | P3 | Keep | |
| `[Checklist 27, 28]` move one label | Text move | 27, 28 | P2 | Keep | |
| `[Checklist 29, 30]` cancel clear after delete | Delete, clear | 29, 30 | P2 | Keep | |
| `[Checklist 29]` confirm clear after cancel | Clear | 29 | P2 | Keep | |
| `[Checklist 34]` bilateral smoothing | Denoise, edges kept | 34 | P2 | Keep | |
| `[SF-01]` label the lungs | Lung segmentation | 31, 90 | P2 | Keep | |

## 3D

| Test | What it covers | Rows | Priority | Action | Review |
| --- | --- | --- | --- | --- | --- |
| `[T3-01]` fast and full 3D | Rendering | 71, 72 | P1 | Keep | OK (static review) |
| `[T3-05]` ball as filled circle | Proportions | 72 | P1 | Keep | OK (static review) |
| `should check the 3D viewer` | DICOM 3D baseline | 72 | P2 | Keep | |
| `[T3-13]` rotate there and back | Rotation | 78 | P2 | Keep | |
| `[Checklist 51, 52]` volume to slice tools and back | V/T switch | 51, 52 | P2 | Keep | |
| `[Checklist 51, 52]` active V again | V button | 51 | P3 | Keep | |
| `[Checklist 51, 52]` active T again | T button | 52 | P3 | Keep | |
| `[Checklist 74]` isosurface | Isosurface | 74 | P2 | Keep | |
| `[Checklist 75]` opacity | Transfer function | 75 | P2 | Keep | |
| `[Checklist 84]` clipping | Volume clipping | 84 | P2 | Keep | |
| `[Checklist 77, 80]` wheel zoom and reset | Zoom | 77, 80 | P2 | Keep | |
| `[Checklist 78, 80]` default position | Orientation reset | 78, 80 | P2 | Keep | |
| `[T3-20]` erase one block | Eraser, source unchanged | 88 | P1 | Keep | OK (static review) |
| `[T3-20]` Undo (known bug) | Eraser undo | 113 | P2 | Keep | |
| `[T3-20]` Save to export and 3D (known bug) | Edited volume | 88, 100 | P1 | Keep | OK (static review) |

## Export

| Test | What it covers | Rows | Priority | Action | Review |
| --- | --- | --- | --- | --- | --- |
| `[EX-01]` every voxel from 2D | NIfTI content | 100 | P1 | Keep | OK (static review) |
| `[EX-01]` same from 3D and after 3D | View independence | 100 | P1 | Keep | OK (static review) |
| `[EX-01]` edge slices after 3D (known bug) | Lost slices | 100 | P1 | Keep | OK (static review) |
| `[EX-02]` filter result in 3D and file | Sobel | 33 | P2 | Keep | |
| `[EX-02]` filter after 3D (known bug) | Stale export | 33 | P1 | Keep | Fixed: compares with the same filter applied without 3D |
| `[Checklist 100]` spacing and slice order | Geometry | 100 | P1 | Keep | Skips edge slices: NIfTI loader clears the volume border (LoaderNifti.js:143). Likely defect |
| `[Checklist 97, 103]` 19 DICOM images | DICOM to NIfTI | 97, 103 | P1 | Keep | OK; row 103 (multiple files saved) is not what it tests |

## Layout and appearance

| Test | What it covers | Rows | Priority | Action | Review |
| --- | --- | --- | --- | --- | --- |
| `should open initial screen view` | Page title and start screen | — | P3 | Keep | Merged with title check |
| `should show the toolbars and the slider around the image` | Full viewer screenshot | — | P3 | Keep | Replaces three screenshots |
| Toolbar tooltip shows and hides | Tooltip | — | P3 | Keep | |
| Toolbar vs logo and zoom controls, 1280×600 and 3440×1032 (2 tests) | Overlap | — | P3 | Keep | Merged |

## Planned

| Test | What it covers | Rows | Priority | Action | Review |
| --- | --- | --- | --- | --- | --- |
| Measure a distance through the UI | Measurement | 16, 23 | P1 | Add | |
| Sagittal, coronal, axial show the correct plane | Projections | 41–43 | P1 | Add | |
| Opening a local scan sends no scan data | Privacy | — | P1 | Add | |
| Hover shows coordinates and value | Voxel readout | 21, 48 | P2 | Add | |
| Pan the 3D model, then reset | Pan | 79, 80 | P2 | Add | |
| 3D zoom stops at limits | Zoom | 77 | P2 | Add | |
| Brain detection against a known mask | Segmentation | 32, 38 | P2 | Add, blocked until mask is agreed | |

## Unit tests

One line per file under `web/src`.

| File | What it covers | Priority | Review |
| --- | --- | --- | --- |
| `engine/lib/core/readers/openFiles.test.jsx` | Series order, last file, size in mm | P1 | Titles reviewed; no problem seen |
| `engine/loaders/LoaderDcmDaikon.test.js` | DICOM decoding, RLE, bad buffers | P1 | Titles reviewed; no problem seen |
| `engine/loaders/LoaderDcmDaikon.deflate.realfile.test.js` | Deflate transfer syntax | P2 | |
| `engine/loaders/LoaderDicom.test.js` | JPEG 12-bit UID, flip tolerance | P1 | Titles reviewed; no problem seen |
| `engine/loaders/LoaderDicom.orientation.realfile.test.js` | Image mirroring by orientation | P1 | Titles reviewed; no problem seen |
| `engine/loaders/loaderNifti/LoaderNifti.test.js` | Offsets, truncated files | P1 | Titles reviewed; no problem seen |
| `engine/loaders/loaderNifti/NiftiValidator.test.js` | Header rejection | P2 | |
| `engine/savers/NiftiExport.test.js` | Spacing units, truncated payload | P1 | Titles reviewed; no problem seen |
| `engine/savers/SaverNifti.test.js` | Header validity | P1 | Fixed: size mismatch case checks the warning |
| `engine/savers/SaverNiftiRoundTrip.test.js` | Save and read voxels | P1 | Asserts the cleared border as expected behavior (same likely defect) |
| `engine/Graphics2d.measurements.test.js` | Distance, angle, area, voxel readout, projections | P1 | Titles reviewed; no problem seen |
| `engine/Graphics2d.test.js` | Polygon intersections and area | P2 | |
| `engine/resamplePixels.test.js` | Image scaling | P2 | |
| `engine/Segm2d.test.js` | Segmentation redraw after resize | P2 | |
| `engine/Eraser.test.js` | Eraser strokes and undo | P2 | |
| `engine/VolumeRenderer3d.test.js` | 3D render passes and timing | P2 | |
| `engine/volumeFilter3d.test.js` | GPU volume filter | P2 | |
| `engine/Graphics3d.test.jsx` | 3D error overlay | P2 | |
| `engine/actvolume/georender.test.js` | Mesh welding | P2 | |
| `engine/tools23d/geometry.test.js` | Line, circle and text geometry | P3 | |
| `engine/resizeObserver.test.js` | Resize notifications | P3 | |
| `ui/TopToolbar/Filter/Jobs/lungsFillJob.test.js` | Lung segmentation and failures | P2 | |
| `ui/TopToolbar/Filter/Jobs/lungsFillJob.phantom.test.js` | Lung labels on a phantom | P2 | |
| `ui/TopToolbar/Filter/Jobs/sobelJob.test.js` | Sobel edges | P2 | |
| `ui/Histogram/UiHistogram.test.js` | Histogram values and peaks | P2 | |
| `ui/Histogram/UiHistogram.render.test.jsx` | Histogram mount and pointer | P3 | |
| `ui/LeftToolbar/LeftToolbar.test.jsx` | Toolbar by mode | P3 | |
| `ui/LeftToolbar/Mode2dToolbar.test.jsx` | Projection buttons | P2 | |
| `ui/LeftToolbar/ModeFast3dToolbar.test.jsx` | V and T buttons | P3 | |
| `ui/LeftToolbar/ModeSwitcherToolbar.test.jsx` | 2D/3D switching and saved mode | P2 | |
| `ui/Panels/ModeFast3dSettingsPanel.test.jsx` | Panel renders | P3 | |
| `ui/Panels/ColorPicker/ColorPicker.test.jsx` | Color preset | P3 | |
| `ui/Tooltip/Tooltip.test.jsx` | Tooltip | P3 | |
| `utils/knownBug.test.js` | Known-bug test helper | P3 | |
