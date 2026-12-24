# Web test proposal

Sources: [checklist sheet](https://docs.google.com/spreadsheets/d/1AbBbMXWe1ttYNaMj9CnnX_1UJRd4MLrhTg8_mJqhO5M/edit?gid=0) (Checklist tab; its `Sanity`, `draft` and `automation` tabs were not reviewed) and the current tests. Row numbers refer to the sheet. Tests were not run for this review. Performance rows 92 and 109–116 are out of scope.

## Verdict

- **Sheet:** covers the main paths, but is not complete.
- **Automation:** file opening, 2D navigation, NIfTI export and basic 3D are well covered. Measurements have no test through the UI. Pan, brain detection and projections are weak or missing.
- **Redundancy:** yes, mainly the layout matrix and old screenshot tests.

## Add

| Priority | Test | Rows | Why |
| --- | --- | --- | --- |
| High | Measure a distance through the UI on a scan with known spacing | 16, 23 | Only unit tests exist. A broken toolbar or pointer path would pass. |
| High | Switch sagittal, coronal and axial and check the image of an asymmetric scan | 41–43 | A wrong or flipped plane is a clinical error. |
| High | Opening a local scan sends no network request with its data | not in sheet | Patient data must stay local. |
| Medium | Hover a voxel and read its coordinates and value | 21, 48 | UI wiring is untested. |
| Medium | Pan the 3D model, then reset | 79, 80 | No coverage. |
| Medium | Zoom stops at minimum and maximum in 3D | 77 | 2D limits are covered, 3D are not. |
| Medium | Brain detection against a phantom with a known mask | 32, 38 | No coverage. Needs an agreed expected mask. |

Check the loader unit tests before adding cases for compressed DICOM, `MONOCHROME1` and rescale slope/intercept. These are not in the sheet, and their coverage was not verified.

## Reduce

| Current tests | Change | Saved |
| --- | --- | --- |
| Left toolbar layout: 5 viewports × 2 tests | Keep the smallest and widest viewport, one test each with both overlap checks | 8 |
| `download the image a 2D model` and `3D model` | Remove. They check only name and size; `EX-01` and row 97 check content | 2 |
| Slider, upper toolbar and left toolbar screenshots | One full viewer screenshot | 2 |
| 16-bit modal screenshot | Remove. `FL-25` covers both answers | 1 |
| `has title` and initial screen screenshot | Merge | 1 |

Result: 14 fewer tests, about 7 added.

The reductions were applied on 2026-12-24 (82 → 68 tests, all passed). The additions are still open.

## Cannot be automated yet

| Rows | Blocker |
| --- | --- |
| 97–103 (JPG, PNG, DICOM, STL, batch) | The app exports NIfTI only |
| 122, 125–128 | No agreed size or file count limits |
| 113 (Redo) | No UI |
| 12, 13 (shared Drive links) | External service; direct links with HTTP 200 and 403 are covered |
| 106, 107 | Only Chromium on Linux runs; a browser matrix is a CI decision |
| 31, 86, 90 (accuracy) | No annotated reference cases |

## Problems in the sheet

- Rows 36 and 37 repeat "Slider"; rows 54–69 are empty.
- Rows 36–39, 49–52 have no expected result.
- Rows 98 and 99 ask to save `.dicom` and `.ima`, which the app cannot write.
- Rows 122 and 126 are the same case.
- Rows 9, 20 and 71 are marked Failed, rows 11 and 12 Retest. Update them after a functional run; row 71 (3D view) has no comment to reproduce it.
