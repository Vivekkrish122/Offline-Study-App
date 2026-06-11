# Technical Decisions & Architectural Choices

This document explains the design, sync mechanics, conflict resolution strategy, idempotency guarantees, and tradeoffs of the offline-first study application.

---

## 1. Operation Log Sync Model
Instead of syncing the entire state database (state-based sync) or individual fields directly, the application utilizes an **operation-log-based sync model**.

### Flow:
1. **Local Mutation**: When offline or online, any state change on a client device (e.g., updating a task status, deleting a task, completing a focus session) is performed instantly on the client's local state.
2. **Operations Queue**: Simultaneously, the action is logged as a `SyncOperation` object and appended to a local pending operations log in `localStorage` (prefixed by device ID: `app_A_pending_ops` or `app_B_pending_ops`).
3. **Transmission**: When the user clicks the "Sync Now" button (or when online auto-sync is triggered), the pending operations log is sent to the backend `/api/sync` endpoint in a single HTTP POST request.
4. **Replay & Merge**: The server replays these operations sequentially in the order received, applying conflict resolution and idempotency rules.
5. **Convergence**: The server saves the updated state and returns the absolute, authoritative state to the client. The client overwrites its local state with the server's response and clears the synced operations from its pending queue.

---

## 2. Version-Based Conflict Resolution
To avoid clock skew issues (differences in device system times), **no timestamps are used** to determine which update wins. Instead, we use version numbers and entity types:

* **Task Status Updates**:
  * Every task has a `version` counter (initially `1`).
  * When a client modifies a task, it increments the local task version (`version += 1`) and creates an operation with that new version.
  * The server compares: `if (operation.version > serverTask.version)`. If true, the update is applied and the server version is updated. Otherwise, the operation is outdated or concurrent (version tie) and is ignored.
* **Task Deletes**:
  * Deletes increment the version.
  * A delete operation beats edits on the same version. We check: `if (operation.version >= serverTask.version)` to mark it deleted. If Device A deletes a task (v2) and Device B edits it (v2), the delete wins.

---

## 3. Convergence Strategy
The system follows a **Single Source of Truth (SSOT)** model where the server is the master authority.
* Once a client receives the server response post-sync, it clears its pending operations and does a complete overwrite of its local state using the server state.
* This ensures that no matter what concurrent or divergent changes occurred on Device A and Device B while offline, they will converge to the exact same state as soon as both have synced.

---

## 4. Session Idempotency
Completing a focus session yields valuable rewards (`+50 coins`, `+1 streak`, `+focus minutes`). To prevent double-counting due to network retries:
* The backend maintains `processedSessions.json` as a list of completed session IDs.
* When a `COMPLETE_SESSION` operation is processed, the backend checks if the `sessionId` exists in `processedSessions.json`.
* If it does, the operation is treated as a duplicate and ignored (no extra coins or streak are awarded).
* If it is not, rewards are added to the server state, and the `sessionId` is appended to the JSON array.

---

## 5. Notification Idempotency (n8n Webhook)
When a successful focus session is processed on the server, a POST request is sent to the n8n webhook. If a sync is retried, we must prevent duplicate chat or log notifications:
* The n8n workflow uses **workflow static data** (`this.getWorkflowStaticData('global')`) to maintain a list of already-notified session IDs (`notifiedSessions`).
* In the **Check Duplicate** Code node, we check if the incoming `sessionId` is already in the list.
* If it is, we set `alreadyNotified = true`.
* The subsequent **If Not Notified** node checks this flag and routes duplicate sessions to a dead-end, while fresh sessions proceed to the **Log Notification** node.

---

## 6. Tradeoffs
1. **First-to-Sync Wins on Ties**: If Device A and Device B update the same task from version 1 to 2 offline, whichever device syncs first with the server wins. The second device's update is discarded because its version (2) is not greater than the new server version (2). This is a simple, deterministic tradeoff that avoids CRDT complexity.
2. **Rollbacks on Sync**: When a dropped or overridden operation is synced, the local device state gets overwritten by the server state, causing the discarded change to revert in the UI. For our syllabus progress and focus session goals, this provides clear consistency over "silent divergence".
