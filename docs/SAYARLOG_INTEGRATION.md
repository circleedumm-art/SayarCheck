# SayarLog Integration (Phase 4)

SayarCheck can optionally connect to **SayarLog** so teachers can link exams and push
student scores into their SayarLog workspace. The integration is opt-in and works in
both local Demo Mode and Firebase/Firestore mode.

## How teachers connect

Open **Settings → Connected Apps → SayarLog**:

1. Turn on **Enable Sync**. A sync key is generated automatically if one does not exist.
2. Reveal, copy, or regenerate the **Sync Key** as needed.
3. Optionally add a **Webhook URL** for SayarLog to receive score payloads.
4. Choose whether **Auto-Sync New Scores** should push newly graded submissions.
5. Use **Preview JSON Payload** to inspect the exact export generated from your latest
   test and submissions.

Integration settings are stored in `localStorage` in Demo Mode and at the Firestore
document `integrations/{ownerId}` when Firebase is connected.

## Sync Key concept

A sync key is an opaque bearer token that authorizes SayarCheck data for one teacher's
SayarLog workspace.

```text
sck_live_<32 lowercase hex characters>
```

- Format example: `sck_live_4f9c2a7d8e1b3a6c5f0d9e8b7a6c5d4e`
- Generated from cryptographically strong random bytes (`crypto.getRandomValues`) with a
  non-cryptographic fallback for environments without Web Crypto.
- Treat it like a password: reveal only when needed, copy directly into SayarLog, and
  regenerate immediately if it is exposed.
- Regenerating replaces the previous key and updates `syncKeyCreatedAt`.

The `IntegrationConfig` persisted for a teacher has this shape:

```ts
interface IntegrationConfig {
  enabled: boolean;
  syncKey: string;
  syncKeyCreatedAt: string;
  lastSyncedAt?: string;
  webhookUrl?: string;
  autoSyncScores: boolean;
}
```

## Student reference links

Append `studentRef` to a student portal link to associate an attempt with the matching
student record in SayarLog:

```text
https://<your-sayarcheck-host>/t/EXM509?studentRef=stu_123
```

- The `studentRef` query parameter is read when the student opens the test link.
- It is saved automatically on the `Submission` object (`submission.studentRef`) and is
  also included in the student draft while the test is in progress.
- URL-provided references take precedence over a restored draft reference.
- If the link has no `studentRef`, students can still enter one manually on the join
  screen; otherwise the exported field is `null`.
- Preview links (`?preview=1`) ignore `studentRef` and do not save submissions.

## Export JSON schema

`buildSayarLogExportPayload(test, submissions)` in
`src/services/sayarlogSync.ts` returns a clean snapshot object:

```json
{
  "examId": "test-midterm-exam",
  "shareCode": "EXM509",
  "shareUrl": "https://sayarcheck.example.com/t/EXM509",
  "title": "Midterm English Exam",
  "mode": "exam",
  "results": [
    {
      "studentRef": "stu_123",
      "studentName": "Aung Min",
      "score": 35,
      "totalPossibleScore": 38,
      "percentage": 92,
      "skillBreakdown": {
        "reading": { "earned": 10, "total": 10 },
        "listening": { "earned": 8, "total": 8 },
        "grammar": { "earned": 7, "total": 8 },
        "vocabulary": { "earned": 4, "total": 4 },
        "speaking": { "earned": 4, "total": 5 },
        "writing": { "earned": 2, "total": 3 }
      },
      "status": "graded",
      "submittedAt": "2026-12-30T10:15:00.000Z"
    }
  ]
}
```

### Field reference

| Field | Type | Description |
| --- | --- | --- |
| `examId` | `string` | SayarCheck test ID. |
| `shareCode` | `string` | Uppercase student share code (e.g. `EXM509`). |
| `shareUrl` | `string` | Public student portal URL (`/t/{shareCode}`). |
| `title` | `string` | Test title. |
| `mode` | `"quiz" \| "assessment" \| "exam"` | Test mode preset. |
| `results` | `Result[]` | One record per student submission. |
| `results[].studentRef` | `string \| null` | SayarLog student identifier, trimmed; `null` if absent. |
| `results[].studentName` | `string` | Student display name. |
| `results[].score` | `number` | `autoScore + manualScore`. |
| `results[].totalPossibleScore` | `number` | Maximum points available on the test. |
| `results[].percentage` | `number` | Rounded overall percentage. |
| `results[].skillBreakdown` | `Record<SkillTag, { earned, total }>` | Per-skill earned and total points for all six skills. |
| `results[].status` | `"auto_graded" \| "pending_review" \| "graded"` | Submission grading status. |
| `results[].submittedAt` | `string` | ISO timestamp of submission. |

## Ways to export

- **Results page → Copy for SayarLog**: copies the payload above as formatted JSON to
  the clipboard.
- **Results page → Export JSON**: downloads
  `sayarcheck-{shareCode}-results.json` via `exportResultsAsJson(test, submissions)`.
  Both buttons work in Demo Mode without any SayarLog account.
- **Settings → Preview JSON Payload**: opens a drawer showing the payload for the latest
  saved test and its submissions.

## Notes for SayarLog receivers

- Match students first by `studentRef`; fall back to `studentName` only when `studentRef`
  is `null` (and ideally prompt for manual confirmation).
- Treat `examId` as stable across re-exports; `shareCode` is the human-friendly join code.
- Results are a point-in-time snapshot. Use `submittedAt` plus submission status to
  avoid regressing a manually graded result back to `pending_review`.
- Webhook delivery and server-side signature verification are intentionally left to the
  SayarLog side; this Phase 4 client stores the webhook URL and sync key but only
  performs JSON copy/download previews locally.
