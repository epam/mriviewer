# Web test catalogue

The full list of web tests: 80 Playwright tests (`e2e-tests/tests`, listed with `playwright test --list`) and the unit test files under `src`. Rows refer to the functional checklist; "—" means no row.

**Last run (2026-12-24, branch `web/fix-tests-checklist-failures`):** all Playwright and unit tests passed, none disabled. Checklist rows without a test are listed in [CHECKLIST-GAPS.md](e2e-tests/CHECKLIST-GAPS.md), open items in [FIX-LIST.md](e2e-tests/FIX-LIST.md).

**Priority:** P1 — wrong data, lost data or a scan that cannot be opened. P2 — core interaction. P3 — appearance and layout.

## File opening

| Test | What it covers | Rows | Priority |
| --- | --- | --- | --- |
| `[FL-01]` progress, then image of one DICOM file | Single DICOM open | 3 | P1 |
| DICOM slice named `.dicom` | Alternate extension | 4 | P1 |
| DICOM slice named `.ima` | Alternate extension | 5 | P1 |
| `[FL-02]` list every file of a series | DICOM series, including the last file | 9 | P1 |
| `[FL-04]` open a NIfTI file | Slice and orientation of a marked block | 6 | P1 |
| `[Checklist 8]` HDR/IMG pair | Geometry and intensities | 8 | P1 |
| `[Checklist 9]` two DICOM series | Each series selectable, checked by exported image size | 9 | P1 |
| `[Checklist 10, 11]` open a local folder | Folder picker | 10, 11 | P1 |
| `[Checklist 11]` drop a file on the upload area | Drag and drop | 11 | P2 |
| `[Checklist 12]` direct URL, HTTP 200 | Open by link | 12 | P2 |
| `[Checklist 13]` direct URL, HTTP 403 | Link without access, then recovery | 13 | P2 |
| `[FL-23]` second scan replaces slider and export | Stale state | — | P1 |
| `[FL-23]` image of the second scan | Stale state | — | P1 |
| `[FL-23]` export second scan after 3D | Stale state | — | P1 |
| `[FL-25]` 16-bit "Yes" | Window range slider | 39 | P2 |
| `[FL-25]` 16-bit "No", then "Apply" | Manual window center and width | 39 | P2 |
| `[DI-01]` size and tags of a DICOM file | Tag display | 82 | P1 |
| `should open from device` | Modal screenshot | 10 | P3 |
| `should open dialog with demo data` | Demo data dialog | — | P3 |

Manual checks: drop a folder from the desktop and verify the viewer stays usable (11); open a real shared Drive link and a restricted link (12, 13; the tests cover only direct links with mocked responses).

## Errors and session

| Test | What it covers | Rows | Priority |
| --- | --- | --- | --- |
| `[FL-14]` unsupported type, then valid file | Rejection and recovery | 120 | P1 |
| `[FL-15]` damaged file, then valid file | Rejection and recovery | 119 | P1 |
| `[Checklist 121]` zero-byte scan | Empty file, then recovery | 121 | P2 |
| `[Checklist 118]` unrelated file in a DICOM upload | Warning names the file | 118 | P1 |
| `[Checklist 112]` reload clears scan and selection | Scans stay in memory only | 112 | P1 |
| `should explain unavailable WebGL2 without crashing the app` | 3D error message | — | P2 |

Manual checks: at each agreed size or file count limit accept valid input, reject one byte or file above it and recover (122, 123, 125–128; no limits agreed yet); denied save permission in the native download dialog; Chrome, Firefox and Edge on Windows, macOS and Linux (106, 107; only Chromium on Linux runs).

## 2D viewing and tools

| Test | What it covers | Rows | Priority |
| --- | --- | --- | --- |
| `should check the image` | DICOM rendering baseline | 3 | P1 |
| `[T2-21]` reach every slice under the pointer | Slice navigation | 36, 37 | P1 |
| `[T2-21]` image right after a slider step | Redraw | 36 | P1 |
| `[T2-21]` every slice of 40 | Slice range | 36 | P1 |
| `[T2-17]` image moves with the pointer | Explore drag | 20 | P2 |
| `[Checklist 20]` release outside stops drag | Explore drag | 20 | P2 |
| `[Checklist 45–47]` zoom limits and restore | Zoom | 45–47 | P2 |
| `[Checklist 39]` change and restore window | Window range | 39 | P1 |
| `[Checklist 35]` fullscreen keeps slice | Fullscreen | 35 | P3 |
| `[Checklist 22, 29]` clear paint and labels | Paint, clear | 22, 29 | P2 |
| `[Checklist 27]` cancel new label | Text | 27 | P3 |
| `[Checklist 27, 28]` move one label | Text move | 27, 28 | P2 |
| `[Checklist 29, 30]` cancel clear after delete | Delete, clear | 29, 30 | P2 |
| `[Checklist 29]` confirm clear after cancel | Clear | 29 | P2 |
| `[Checklist 34]` bilateral smoothing | Noise reduced, edges kept | 34 | P2 |
| `[SF-01]` label the lungs | Lung segmentation | 31, 90 | P2 |
| `[Checklist 16, 23]` distance along a row, a column and diagonally (3 tests) | Distance in mm | 16, 23 | P1 |
| `[Checklist 17, 24]` right and oblique angle (2 tests) | Angle, voxels that are not square | 17, 24 | P1 |
| `[Checklist 18, 26]` rectangular area | Area in mm² | 18, 26 | P1 |
| `[Checklist 18, 25]` polygon area | Area in mm² | 18, 25 | P1 |
| `[Checklist 21, 48]` voxel under the pointer, KTX and NIfTI (2 tests) | Coordinates and value | 21, 48 | P1 |
| `[Checklist 41–43]` axial, sagittal, coronal | Each plane shows its own image | 41–43 | P1 |
| `[Checklist 33]` Sobel leaves only the edge | Filter result on screen | 33 | P2 |
| `[Checklist 33]` Sobel can be switched off | Second click restores the image | 33 | P2 |
| `[Checklist 32]` brain detection | Skull removed from a synthetic head | 32 | P2 |
| `[Checklist 94]` frames drawn while a filter runs | Page stays responsive | 94 | P2 |

Manual checks: polygon perimeter (25, not shown by the app); brain detection, AI masks and lung boundaries against annotated cases (31, 32, 38); interactive ROI workflow and its expected mask (86, 88, 90). There is no control to change the text of an existing label.

## 3D

| Test | What it covers | Rows | Priority |
| --- | --- | --- | --- |
| `[T3-01]` fast and full 3D | Rendering | 71, 72 | P1 |
| `[T3-05]` ball as filled circle | Proportions | 72 | P1 |
| `should check the 3D viewer` | DICOM 3D baseline | 72 | P2 |
| `[T3-13]` rotate there and back | Rotation | 78 | P2 |
| `[Checklist 51, 52]` volume to slice tools and back | V/T switch keeps the model | 51, 52 | P2 |
| `[Checklist 50]` another slice in T mode | Cut slider | 50 | P2 |
| `[Checklist 74]` isosurface | Surface changes and reverts | 74 | P2 |
| `[Checklist 75]` opacity | Transfer function | 75 | P2 |
| `[Checklist 84]` clipping | Volume clipping | 84 | P2 |
| `[Checklist 77, 80]` wheel zoom and reset | Zoom | 77, 80 | P2 |
| `[Checklist 77]` zoom in and zoom out stop at the limit (2 tests) | Zoom limits | 77 | P2 |
| `[T3-20]` erase one block | Eraser leaves other voxels unchanged | 88 | P1 |

Orientation reset, panning, repeated V/T click and eraser Undo and Save have no test: 3D will be tested with real DICOM files (see [FIX-LIST.md](e2e-tests/FIX-LIST.md)).

## Export

| Test | What it covers | Rows | Priority |
| --- | --- | --- | --- |
| `[EX-01]` every voxel from 2D | NIfTI content | 100 | P1 |
| `[EX-01]` same from 3D and after 3D | View does not change the file | 100 | P1 |
| `[EX-01]` edge slices after 3D | No lost slices | 100 | P1 |
| `[EX-02]` filter result in 3D and file | Sobel | 33 | P2 |
| `[EX-02]` filter after 3D | Export is not stale | 33 | P1 |
| `[Checklist 100]` spacing and slice order | Geometry of interior slices | 100 | P1 |
| `[Checklist 97, 103]` 19 DICOM images | DICOM to NIfTI, spacing and all slices | 97, 103 | P1 |

The save menu offers NIfTI only. Saving as JPG, PNG, DICOM, STL or a batch of files (98, 99, 101–103) needs product support.

## Layout and appearance

| Test | What it covers | Rows | Priority |
| --- | --- | --- | --- |
| `should open initial screen view` | Page title and start screen | — | P3 |
| `should show the toolbars and the slider around the image` | Full viewer screenshot | — | P3 |
| `should show and dismiss a toolbar tooltip` | Tooltip | — | P3 |
| Toolbar vs logo and zoom controls, 1280×600 and 3440×1032 (2 tests) | No overlap | — | P3 |

## Planned

| Test | What it covers | Rows | Priority |
| --- | --- | --- | --- |
| Opening a local scan sends no scan data over the network | Patient privacy | — | P1 |
| Pan the 3D model, then reset | Pan (not in the app yet) | 79, 80 | P2 |
| Brain detection against a real scan with a known mask | Accuracy; blocked until the mask is agreed | 32, 38 | P2 |

## Unit tests

One line per file under `web/src`.

| File | What it covers | Priority |
| --- | --- | --- |
| `engine/lib/core/readers/openFiles.test.jsx` | Series order, last file, size in mm | P1 |
| `engine/loaders/LoaderDcmDaikon.test.js` | DICOM decoding, RLE, bad buffers | P1 |
| `engine/loaders/LoaderDcmDaikon.deflate.realfile.test.js` | Deflate transfer syntax | P2 |
| `engine/loaders/LoaderDicom.test.js` | JPEG 12-bit UID, flip tolerance | P1 |
| `engine/loaders/LoaderDicom.orientation.realfile.test.js` | Image mirroring by orientation | P1 |
| `engine/loaders/loaderNifti/LoaderNifti.test.js` | Offsets, truncated files | P1 |
| `engine/loaders/loaderNifti/NiftiValidator.test.js` | Header rejection | P2 |
| `engine/savers/NiftiExport.test.js` | Spacing units, truncated payload | P1 |
| `engine/savers/SaverNifti.test.js` | Header validity | P1 |
| `engine/savers/SaverNiftiRoundTrip.test.js` | Save and read voxels; expects the cleared border (see FIX-LIST) | P1 |
| `engine/Graphics2d.measurements.test.js` | Distance, angle, area, voxel readout, projections | P1 |
| `engine/Graphics2d.test.js` | Polygon intersections and area | P2 |
| `engine/resamplePixels.test.js` | Image scaling | P2 |
| `engine/Segm2d.test.js` | Segmentation redraw after resize | P2 |
| `engine/Eraser.test.js` | Eraser strokes and undo | P2 |
| `engine/VolumeRenderer3d.test.js` | 3D render passes and timing | P2 |
| `engine/volumeFilter3d.test.js` | GPU volume filter | P2 |
| `engine/Graphics3d.test.jsx` | 3D error overlay | P2 |
| `engine/actvolume/georender.test.js` | Mesh welding | P2 |
| `engine/tools23d/geometry.test.js` | Line, circle and text geometry | P3 |
| `engine/resizeObserver.test.js` | Resize notifications | P3 |
| `ui/TopToolbar/Filter/Jobs/lungsFillJob.test.js` | Lung segmentation and failures | P2 |
| `ui/TopToolbar/Filter/Jobs/lungsFillJob.phantom.test.js` | Lung labels on a phantom | P2 |
| `ui/TopToolbar/Filter/Jobs/sobelJob.test.js` | Sobel edges | P2 |
| `ui/Histogram/UiHistogram.test.js` | Histogram values and peaks | P2 |
| `ui/Histogram/UiHistogram.render.test.jsx` | Histogram mount and pointer | P3 |
| `ui/LeftToolbar/LeftToolbar.test.jsx` | Toolbar by mode | P3 |
| `ui/LeftToolbar/Mode2dToolbar.test.jsx` | Projection buttons | P2 |
| `ui/LeftToolbar/ModeFast3dToolbar.test.jsx` | V and T buttons | P3 |
| `ui/LeftToolbar/ModeSwitcherToolbar.test.jsx` | 2D/3D switching and saved mode | P2 |
| `ui/Panels/ModeFast3dSettingsPanel.test.jsx` | Panel renders | P3 |
| `ui/Panels/ColorPicker/ColorPicker.test.jsx` | Color preset | P3 |
| `ui/Tooltip/Tooltip.test.jsx` | Tooltip | P3 |
