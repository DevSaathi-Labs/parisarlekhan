# Engineering Notes

## PDF Linearization (Fast Web View)
- `pdf-lib` does not support PDF Linearization (Fast Web View). ParisarLekhan does not fake or misreport linearization.
- **Future option:** Adding `qpdf-WASM` behind a lazy-loaded, opt-in toggle is a clean path if byte-range Fast Web View linearization is needed later without inflating the initial JS bundle.
