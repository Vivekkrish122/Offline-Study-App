"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const sync_1 = __importDefault(require("./routes/sync"));
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3001;
// Enable CORS for frontend requests
app.use((0, cors_1.default)({
    origin: '*', // Allow all origins for the demonstration panel / dual-device testing
}));
app.use(express_1.default.json());
// Routes
app.use('/api/sync', sync_1.default);
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date() });
});
app.listen(PORT, () => {
    console.log(`Backend server is running on http://localhost:${PORT}`);
});
