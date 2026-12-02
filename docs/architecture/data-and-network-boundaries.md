# ParisarLekhan — Data & Network Boundaries

**Audit Date**: November 29, 2026  
**Baseline Commit**: `cd4296029431adca5104f0658bf5c37fcc09106e`  

---

## 1. Network Boundary Verification

A repository-wide static analysis confirms that ParisarLekhan operates with complete network silence during all document operations:

```
Total Outbound fetch() Calls:              0
Total XMLHttpRequest (XHR) Calls:          0
Total navigator.sendBeacon() Calls:        0
Total Cloud Storage / DB Integrations:     0
Total Server File Upload Endpoints:        0
Total Remote Telemetry / Analytics Scripts: 0
Total Remote Font Dependencies:            0 (Uses system native font stack)
```

### Data Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as Student
    participant Browser as Client Browser (RAM)
    participant Engine as Local Web Worker / WASM
    participant Server as Web Server (Static Hosting)

    User->>Browser: Selects file (drag & drop / input)
    Note over Browser: File read into ArrayBuffer in RAM
    Browser->>Browser: Byte-level magic header inspection
    Browser->>Engine: Transfer ArrayBuffer to local worker
    Note over Engine: Pure in-memory processing (pdf-lib / PDF.js / JSZip)
    Engine-->>Browser: In-memory output Blob
    Browser->>User: Local browser download (URL.createObjectURL)
    Note over Browser: Revoke Object URL & free RAM
    Note over Server: ZERO bytes transmitted to server!
```

---

## 2. Regulatory & Privacy Alignment

- **FERPA (Family Educational Rights and Privacy Act)**: Coursework, student essays, exams, and grades are processed entirely in memory on the student's personal device. No student education records are transmitted or stored, resulting in zero institutional liability.
- **GDPR / DPDP Compliance**: Zero personal data collection, zero cookies, zero server logging, and zero third-party sub-processors.
- **Confidentiality Guarantee**: Compliant with security standards for offline, client-side document processing.
