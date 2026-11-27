# Smart Assignment: Privacy-Safe Beta Measurement Guide

> **Privacy Rule**:  
> No third-party tracking scripts, analytics SDKs, or background telemetry calls are injected into ParisarLekhan.  
> All beta metrics are collected via moderated observation logs or voluntary student feedback entries.

---

## 1. Metrics Framework

To measure the success and usability of the beta without collecting student document contents, use this manual measurement protocol:

| Metric | Source / Method | Privacy Safe? | Purpose |
| :--- | :--- | :--- | :--- |
| **Workflow Started** | Count of participants who open the tool and select Step 1. | Yes (Manual tally) | Measures onboarding intent. |
| **Workflow Completed** | Count of participants who reach Step 6 and trigger a download. | Yes (Feedback form Q2) | Primary completion conversion rate. |
| **Processing Failed** | Count of reported compilation or validation blocks. | Yes (Bug reports / Form) | Identifies parser or memory edge cases. |
| **User Returned to Edit** | Moderated sessions tallying when a user clicked "Back" from Step 4 or 5. | Yes (Moderator note) | Identifies steps where students noticed mistakes. |
| **Download Completed** | Participant confirmation of successful file save. | Yes (Feedback form Q2) | Validates client-side saving across mobile OS. |
| **Time to Complete** | Clock time recorded during moderated testing sessions (~10–15 min). | Yes (Aggregated average) | Measures workflow efficiency. |
| **User Feedback Rating** | 1 to 5 satisfaction rating from the feedback form. | Yes (Anonymous survey) | Quantitative satisfaction benchmark. |

---

## 2. Manual Moderation Log Sheet (Template)

| Tester ID | Device & OS | Browser | Started? | Steps Completed | Stuck At | Health Warnings? | Download OK? | Total Time | Ease (1-5) | Notes |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `BETA-01` | Pixel 7, Android 14 | Chrome | Yes | 1 → 6 | None | None | Yes | 7 min | 5 | Smooth reorder on mobile. |
| `BETA-02` | iPhone 14, iOS 17 | Safari | Yes | 1 → 6 | Step 3 | Rotated page | Yes | 11 min | 4 | Took a moment to find rotate. |
| `BETA-03` | Windows 11 Laptop | Edge | Yes | 1 → 6 | Step 4 | None | Yes | 6 min | 5 | Liked filename preview. |
