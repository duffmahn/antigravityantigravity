import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Paths
const DATA_DIR = path.join(process.cwd(), 'data');
const JOURNAL_PATH = path.join(DATA_DIR, 'journal.json');

// Helper to read journal safely
function getJournal() {
    if (!fs.existsSync(JOURNAL_PATH)) return null;
    try {
        const data = fs.readFileSync(JOURNAL_PATH, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        console.error("Error reading journal:", e);
        return null;
    }
}

// Routes

// 1. Status
app.get('/api/status', (req, res) => {
    const journal = getJournal();
    const isLive = true; // We assume if server is running, bot is likely running or monitored

    res.json({
        status: 'ONLINE',
        uptime: process.uptime(),
        lastUpdate: journal && journal.trades.length > 0 ? journal.trades[journal.trades.length - 1].timestamp : null
    });
});

// 2. Journal / History
app.get('/api/journal', (req, res) => {
    const journal = getJournal();
    if (!journal) return res.status(404).json({ error: "Journal not found" });
    res.json(journal);
});

// 3. Market Snapshot (Latest State)
app.get('/api/market', (req, res) => {
    const journal = getJournal();
    if (!journal || journal.trades.length === 0) return res.status(404).json({ error: "No market data" });

    const lastTrade = journal.trades[journal.trades.length - 1];
    const positions = journal.positions;

    res.json({
        price: lastTrade.price,
        portfolioValue: lastTrade.portfolioValue,
        currentValueETH: journal.currentValueETH || 0, // Expose ETH Value
        pnl: journal.performance.pnl,
        pnlETH: lastTrade.pnlETH || 0, // Expose ETH PnL from last trade
        positions: positions
    });
});

// Start Server
app.get('/api/history', (req, res) => {
    const historyPath = path.join(process.cwd(), 'data', 'run_history.json');
    if (fs.existsSync(historyPath)) {
        res.json(JSON.parse(fs.readFileSync(historyPath, 'utf8')));
    } else {
        res.json([]);
    }
});

// 4. Learning DB
app.get('/api/learning', (req, res) => {
    const dbPath = path.join(process.cwd(), 'data', 'learning_db.json');
    if (fs.existsSync(dbPath)) {
        try {
            const content = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
            // Return history array regardless of structure
            if (Array.isArray(content)) res.json(content);
            else if (content.history) res.json(content.history);
            else res.json([]);
        } catch (e) {
            res.json([]);
        }
    } else {
        res.json([]);
    }
});

// 5. Theta/Gamma Analysis
app.get('/api/theta-gamma', (req, res) => {
    const dbPath = path.join(process.cwd(), 'data', 'theta_gamma_analysis.json');
    if (fs.existsSync(dbPath)) {
        try {
            const content = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
            res.json(content);
        } catch (e) {
            res.json([]);
        }
    } else {
        res.json([]);
    }
});

// 6. Enhanced Theta/Gamma Analysis
app.get('/api/theta-gamma-enhanced', (req, res) => {
    const dbPath = path.join(process.cwd(), 'data', 'theta_gamma_enhanced.json');
    if (fs.existsSync(dbPath)) {
        try {
            const content = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
            res.json(content);
        } catch (e) {
            res.json({ rawData: [], summary: {} });
        }
    } else {
        res.json({ rawData: [], summary: {} });
    }
});

// 7. MEV Protection Analysis
app.get('/api/mev-protection', (req, res) => {
    const dbPath = path.join(process.cwd(), 'data', 'mev_protection_analysis.json');
    if (fs.existsSync(dbPath)) {
        try {
            const content = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
            res.json(content);
        } catch (e) {
            res.json({ scenarios: [], summary: {} });
        }
    } else {
        res.json({ scenarios: [], summary: {} });
    }
});

// 8. Hook Statistics (Real-time)
app.get('/api/hook-stats', (req, res) => {
    const statsPath = path.join(process.cwd(), 'data', 'hook_stats.json');
    if (fs.existsSync(statsPath)) {
        try {
            const content = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
            res.json(content);
        } catch (e) {
            res.json(null);
        }
    } else {
        res.json(null);
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Dashboard API running on http://localhost:${PORT}`);
});
