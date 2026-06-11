# Offline-First Study Application

This is a minimal but complete offline-first study tracker implementing operation-log sync, version-based conflict resolution, session reward idempotency, and n8n webhook automation.

## Project Structure

```
offline-study-app/
├── backend/
│   ├── src/
│   │   ├── app.ts            # Express server
│   │   └── routes/sync.ts    # Sync and conflict resolution API
│   ├── data/
│   │   ├── state.json        # Pre-seeded server state
│   │   └── processedSessions.json  # Session idempotency storage
│   ├── tsconfig.json
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── FocusPage.tsx # Focus sessions tab (with app-switch tab-blur detector)
│   │   │   ├── SyllabusPage.tsx # Syllabus progress tracker (dynamic client-side calculations)
│   │   │   └── DevPanel.tsx  # Interactive developer panel (A/B device simulation)
│   │   ├── services/
│   │   │   └── syncService.ts# HTTP requests to backend
│   │   ├── store/
│   │   │   └── appStore.tsx  # React Context store, localStorage prefixing, operation logging
│   │   ├── index.css
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── package.json
│
└── n8n/
    └── n8n-workflow.json     # Deduplicated workflow export
```

---

## Getting Started

Ensure you have Node.js 22+ installed.

### 1. Start the Sync Server (Backend)
Navigate to the `backend/` directory:
```bash
cd backend
npm run dev
```
The server will run on [http://localhost:3001](http://localhost:3001).

### 2. Start the React Application (Frontend)
Navigate to the `frontend/` directory:
```bash
cd frontend
npm run dev
```
The application will open on [http://localhost:5173](http://localhost:5173).

---

## How to Test and Demonstrate

### 1. Two-Device Simulation
You can simulate two devices side-by-side:
* **Device A**: Open [http://localhost:5173/?device=A](http://localhost:5173/?device=A)
* **Device B**: Open [http://localhost:5173/?device=B](http://localhost:5173/?device=B)

Both tabs run the exact same app but read/write from different local storage buckets (`app_A_*` and `app_B_*`) and maintain separate operation logs.

### 2. Offline Mode & Instant Updates
1. On **Device A**, navigate to the **Dev Panel** tab and click **Toggle Network (Mock Offline)**.
2. Go to the **Syllabus** tab. Change a task's status (e.g. "Review complex numbers notes" to **Done**).
3. Observe: The chapter and subject progress updates **instantly**.
4. Go back to the **Dev Panel** tab. You will see **Pending Operations: 1** and the operation log queued.

### 3. Sync & Conflict Resolution
1. Keep **Device A** offline.
2. Go to **Device B** (keep it online).
3. On **Device B**, go to the **Syllabus** and update "Review complex numbers notes" to **In Progress**. Click **Sync Now** in the Dev Panel.
4. On **Device B**, the task status is now synced on the server as **In Progress (v2)**.
5. On **Device A** (still offline), update the same task to **Done (v2)**.
6. Now, toggle **Device A** back to **Online**, and click **Sync Now**.
7. Observe the logs:
   * Device B synced first (v2, status `IN_PROGRESS`). The server accepted it.
   * Device A tries to sync its status (v2, status `DONE`). Since Device A's version is `2` and the server's version is already `2` (from B's sync), the server **rejects** Device A's operation due to a version tie (first-to-sync wins).
   * Device A's local state is overwritten by the server's state, rolling back Device A's change to **In Progress** to ensure consistency.

### 4. Delete-Wins Resolution
1. On **Device B** (online), delete "Coulomb's law calculations" (it will increment to version `2` and mark as deleted). Sync it. The task becomes deleted on the server.
2. On **Device A** (offline), change "Coulomb's law calculations" to **Done (v2)**.
3. Bring **Device A** online and click **Sync**.
4. The delete (v2) on the server wins over the edit (v2) from A, and the task remains deleted.

### 5. Focus Session & Idempotency
1. On the **Focus** tab, select **6 Seconds (Testing)** and click **Start Focus Session**.
2. Once the timer completes, click **Complete Session** (or let it finish).
3. Observe: You are rewarded with `+50 coins`, `+1 streak`, and `+1 focus minutes` instantly.
4. Go to the **Dev Panel** and click **Sync Now**.
5. The backend registers the session, rewards the coins, and adds the session ID to `processedSessions.json`.
6. To test idempotency, if you sync the same operation again (or resend the operation payload), the server checks `processedSessions.json` and skips the rewards, ensuring your coins/streak are not double-counted.

### 6. App Switch (Tab Blur) Detection
1. On the **Focus** tab, select **1 Minute** and click **Start**.
2. Switch tabs or minimize the browser window.
3. Return to the tab. You will see an alert that the session failed because of an **App Switch**.
4. A failed session is stored with the reason `app_switch`, and no rewards are given.
