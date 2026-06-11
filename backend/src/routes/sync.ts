import { Router, Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';

const router = Router();

const STATE_FILE_PATH = path.join(__dirname, '../../data/state.json');
const PROCESSED_SESSIONS_FILE_PATH = path.join(__dirname, '../../data/processedSessions.json');

const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/focus-session';

interface SyncOperation {
  operationId: string;
  deviceId: string;
  entityId: string;
  type: 'UPDATE_TASK' | 'DELETE_TASK' | 'COMPLETE_SESSION';
  payload: any;
  version: number;
}

function loadState(): any {
  const rawData = fs.readFileSync(STATE_FILE_PATH, 'utf-8');
  return JSON.parse(rawData);
}

function saveState(state: any) {
  fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(state, null, 2), 'utf-8');
}

function loadProcessedSessions(): string[] {
  if (!fs.existsSync(PROCESSED_SESSIONS_FILE_PATH)) {
    return [];
  }
  const rawData = fs.readFileSync(PROCESSED_SESSIONS_FILE_PATH, 'utf-8');
  return JSON.parse(rawData);
}

function saveProcessedSessions(sessions: string[]) {
  fs.writeFileSync(PROCESSED_SESSIONS_FILE_PATH, JSON.stringify(sessions, null, 2), 'utf-8');
}

// POST /api/sync
router.post('/', async (req: Request, res: Response) => {
  try {
    const { operations } = req.body as { operations: SyncOperation[] };
    
    const state = loadState();
    const processedSessions = loadProcessedSessions();
    let stateChanged = false;
    let processedChanged = false;

    // Sort operations to ensure sequential replay if order matters (usually by version or client timestamp, but since version is client-defined we keep their raw order or sort by type/version)
    for (const op of operations) {
      if (op.type === 'UPDATE_TASK') {
        const task = state.tasks[op.entityId];
        if (task) {
          if (op.version > task.version) {
            task.status = op.payload.status;
            task.version = op.version;
            task.deleted = false;
            stateChanged = true;
          }
        }
      } else if (op.type === 'DELETE_TASK') {
        const task = state.tasks[op.entityId];
        if (task) {
          // Delete version 5 beats edit version 4, and delete beats edit on equal version
          if (op.version >= task.version) {
            task.deleted = true;
            task.version = op.version;
            stateChanged = true;
          }
        }
      } else if (op.type === 'COMPLETE_SESSION') {
        const sessionId = op.entityId;
        
        // Idempotency check
        if (!processedSessions.includes(sessionId)) {
          processedSessions.push(sessionId);
          processedChanged = true;

          const sessionData = op.payload;
          state.sessions[sessionId] = sessionData;
          
          if (sessionData.status === 'completed') {
            state.coins += 50;
            state.streak += 1;
            state.focusMinutes += sessionData.duration;
            stateChanged = true;

            // Trigger n8n webhook asynchronously
            console.log(`Triggering n8n webhook for successful session: ${sessionId}`);
            axios.post(N8N_WEBHOOK_URL, {
              sessionId: sessionId,
              streak: state.streak,
              coins: state.coins
            }).catch(err => {
              console.error(`[n8n Webhook Error] Failed to ping ${N8N_WEBHOOK_URL}: ${err.message}`);
            });
          } else {
            // Failed session just records the session metadata
            stateChanged = true;
          }
        } else {
          console.log(`Session ${sessionId} already processed, ignoring rewards.`);
        }
      }
    }

    if (stateChanged) {
      saveState(state);
    }
    if (processedChanged) {
      saveProcessedSessions(processedSessions);
    }

    res.json({
      success: true,
      state
    });
  } catch (error: any) {
    console.error('Sync error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// GET /api/state - Helper to inspect server state in Dev Panel
router.get('/state', (req: Request, res: Response) => {
  try {
    const state = loadState();
    res.json({ success: true, state });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
