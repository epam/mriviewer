# Checklist rows without a test

Branch `refactor/e2e-checklist-tests`, 2026-12-24: Playwright 61 passed, 19 disabled; unit 179 passed, 19 disabled. Disabled tests and their reasons are in [FIX-LIST.md](FIX-LIST.md). Numbers are checklist rows.

Each group waits for a decision: needed or not.

| Rows | What the checklist asks | Why there is no test |
| --- | --- | --- |
| 25 (part) | Polygon perimeter | The app shows the area only |
| 38 | AI brain segmentation (Beta) | No expected result |
| 86, 90 (part) | Automatic segmentation and its display | Only lungs have a test (SF-01) |
| 88 | Semi-automatic segmentation | No such feature found |
| 93 | Conversion accuracy | No reference result |
| 98, 99, 101–103 | Save as DICOM, KTX, HDR, several files | The app exports NIfTI only |
| 78, 79, part of 51, 52, 80, 113 | Orientation reset, panning, repeated V/T click, eraser Undo and Save | Removed: 3D will be tested with real DICOM files (see FIX-LIST) |
| 106, 107 | Browsers and operating systems | Only Chromium on Linux runs |
| 113 (Redo) | Redo | No UI |
| 122, 123, 125–128 | Size and file count limits, save errors | No agreed limits |
| 53–69 | Empty rows | No description |
| 92, 109–111, 114–116 | Performance | Out of scope |

Row 112: the checklist expects the session to be restored; the agreed behavior is that reload clears it. The test follows the agreement.

Manual only: drag a folder from the desktop (11), a real shared Drive link (12, 13).
