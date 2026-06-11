import express from 'express';
import cors from 'cors';
import syncRouter from './routes/sync';

const app = express();
const PORT = process.env.PORT || 3001;

// Enable CORS for frontend requests
app.use(cors({
  origin: '*', // Allow all origins for the demonstration panel / dual-device testing
}));

app.use(express.json());

// Routes
app.use('/api/sync', syncRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date() });
});

app.listen(PORT, () => {
  console.log(`Backend server is running on http://localhost:${PORT}`);
});
