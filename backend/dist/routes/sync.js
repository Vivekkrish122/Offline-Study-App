"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const axios_1 = __importDefault(require("axios"));
const router = (0, express_1.Router)();
const STATE_FILE_PATH = path.join(__dirname, '../../data/state.json');
const PROCESSED_SESSIONS_FILE_PATH = path.join(__dirname, '../../data/processedSessions.json');
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/focus-session';
function loadState() {
    const rawData = fs.readFileSync(STATE_FILE_PATH, 'utf-8');
    return JSON.parse(rawData);
}
function saveState(state) {
    fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(state, null, 2), 'utf-8');
}
function loadProcessedSessions() {
    if (!fs.existsSync(PROCESSED_SESSIONS_FILE_PATH)) {
        return [];
    }
    const rawData = fs.readFileSync(PROCESSED_SESSIONS_FILE_PATH, 'utf-8');
    return JSON.parse(rawData);
}
function saveProcessedSessions(sessions) {
    fs.writeFileSync(PROCESSED_SESSIONS_FILE_PATH, JSON.stringify(sessions, null, 2), 'utf-8');
}
// POST /api/sync
router.post('/', async (req, res) => {
    try {
        const { operations } = req.body;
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
            }
            else if (op.type === 'DELETE_TASK') {
                const task = state.tasks[op.entityId];
                if (task) {
                    // Delete version 5 beats edit version 4, and delete beats edit on equal version
                    if (op.version >= task.version) {
                        task.deleted = true;
                        task.version = op.version;
                        stateChanged = true;
                    }
                }
            }
            else if (op.type === 'COMPLETE_SESSION') {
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
                        axios_1.default.post(N8N_WEBHOOK_URL, {
                            sessionId: sessionId,
                            streak: state.streak,
                            coins: state.coins
                        }).catch(err => {
                            console.error(`[n8n Webhook Error] Failed to ping ${N8N_WEBHOOK_URL}: ${err.message}`);
                        });
                    }
                    else {
                        // Failed session just records the session metadata
                        stateChanged = true;
                    }
                }
                else {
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
    }
    catch (error) {
        console.error('Sync error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});
// GET /api/state - Helper to inspect server state in Dev Panel
router.get('/state', (req, res) => {
    try {
        const state = loadState();
        res.json({ success: true, state });
    }
    catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
exports.default = router;
