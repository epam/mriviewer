# Web functional checklist

[Source sheet](https://docs.google.com/spreadsheets/d/1AbBbMXWe1ttYNaMj9CnnX_1UJRd4MLrhTg8_mJqhO5M/edit?gid=0#gid=0). Numbers below refer to the Checklist tab. Headings, empty rows and performance checks are excluded. A skipped case or an assertion marked `@known-bug` remains open. When fixing a defect, remove its exemption and run the original assertion unchanged. Manual checks remain separate from automated results.

| Rows | Automated evidence | Remaining checks |
| --- | --- | --- |
| 3–8, 10 | `open-files`, `checklist-files` and `test.spec.ts` cover local files, folders, alternate extensions, NIfTI, KTX and paired HDR/IMG. | |
| 9, 118 | Mixed DICOM series and an unrelated JPEG in a valid series. | Series selection and the filename in the warning are asserted. |
| 11–13 | Playwright file drop, folder picker, direct binary URL and HTTP 403 with recovery. | Drop a folder from the desktop and verify the viewer stays usable. Retest an actual shared Drive link and a restricted link. Routed HTTP responses cover only direct links. |
| 16–18, 21, 23–26, 41–43, 48, 50 | `Graphics2d.measurements.test.js` and projection tests cover physical dimensions, angles, areas, orientation and voxel readout. | Check polygon perimeter separately. Known measurement and last-slice defects remain open. |
| 20, 22, 27–30, 35–37, 39, 45–47 | `view-2d`, `checklist-2d` cover dragging, overlays, fullscreen, slice navigation, window range and zoom. | The Edit tool moves labels. There is no control to change existing text. Rows 36 and 37 repeat the same slider. |
| 31–34, 38, 86, 88, 90 | Lung labels, Sobel output, bilateral smoothing and segmentation drawing have separate checks. | Compare brain detection, AI masks and lung boundaries against annotated cases. Define the interactive ROI workflow and expected mask. Verify the original image can be restored after Sobel. |
| 49, 51–53, 71–72, 74–75, 77–80, 84 | `view-3d`, `checklist-3d` exercise rendering, proportions, V/T tool switching, threshold, transfer function, clipping, wheel zoom in both directions and reset of scale and orientation. | Verify zoom limits, independent camera pan and actual slice content in T mode. |
| 82, 93–94 | DICOM tag values, processing indicator, rendered content, rejected files and WebGL fallback. | Confirm completion feedback and that controls remain usable while processing a large input. |
| 97–103 | `export` and `checklist-files` check NIfTI downloads, pixels and geometry. The real 19-image DICOM export checks slice spacing and intensity variation. Row 100 checks NIfTI spacing and relative intensity order across interior slices. | The save menu offers NIfTI. JPG, PNG, DICOM, STL and batch output need product support. Verify alternate extensions and NIfTI boundary slices separately. |
| 106–107 | Chromium on Linux exercises the primary paths. | Repeat open, inspect, switch views and save on Chrome, Firefox and Edge across Windows, macOS and Linux. |
| 112–113 | Local scans stay in memory only. Reload must clear both scan and slice selection. 3D eraser tests cover Undo. | Redo depends on UI support. |
| 119–121 | Unsupported, truncated and empty files must give an error and allow the next valid scan. | |
| 122–123, 125–128 | No agreed byte or file-count maxima in the sheet. | At each specified maximum accept valid input, reject one byte or file above it and verify recovery. Test denied save permissions in the native download dialog. |

## Docker verification

The 19-image reference series has 3.6 mm between adjacent image positions and 3 mm slice thickness. The Linux Chromium 3D reference now reflects the corrected spacing, final slice and padding. Two independent renders produced identical PNGs.

### Existing failures tracked by `@known-bug`

These tests still execute their unaffected assertions.

- `open-files` covers stale canvas after opening a second scan.
- `view-2d` covers delayed redraw after a slider step and unreachable slices in a 40-slice scan.
- `Graphics2d.measurements.test.js` covers angles ignoring voxel spacing, wrong sagittal rectangle height, position-dependent polygon area and out-of-range final-slice readout.
- `view-3d` covers Undo failing to restore erased voxels and Save losing edits on export or rebuilding the view.
- `export` covers blank first and last slices after 3D preparation and stale export after filtering a previously rendered volume.
