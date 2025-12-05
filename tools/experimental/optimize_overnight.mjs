import fs from 'fs';
import path from 'path';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { fileURLToPath } from 'url';
import { runBot } from './rebalance_bot.mjs';

const __filename = fileURLToPath(import.meta.url);

if (isMainThread) {
    // MAIN THREAD
    const OUTPUT_FILE = path.join(process.cwd(), 'data', 'optimization_results_overnight.csv');
    const NUM_WORKERS = 6; // Use more workers for overnight job

    async function runOptimizer() {
        const strategies = ['BollingerBand', 'VolatilityAdaptive', 'InventoryManagement', 'RSI_MACD_Strategy'];

        // Expanded Search Space
        const params = {
            BollingerBand: {
                baseWidth: [0.005, 0.01, 0.02, 0.03, 0.04, 0.05, 0.075, 0.10, 0.15, 0.20]
            },
            VolatilityAdaptive: {
                minWidth: [0.005, 0.01, 0.02],
                maxWidth: [0.05, 0.10, 0.15, 0.20],
                volatilityMultiplier: [1.0, 1.25, 1.5, 1.75, 2.0]
            },
            InventoryManagement: {
                baseWidth: [0.05, 0.10, 0.15],
                riskAversion: [0.1, 0.3, 0.5, 0.7, 1.0],
                targetRatio: [0.4, 0.5, 0.6]
            },
            RSI_MACD_Strategy: {
                rsiPeriod: [10, 14, 21],
                rsiOverbought: [70, 75, 80, 85],
                rsiOversold: [15, 20, 25, 30],
                baseWidth: [0.05, 0.10, 0.15]
            }
        };

        const allCombinations = [];
        for (const strategy of strategies) {
            const strategyParams = params[strategy];
            const keys = Object.keys(strategyParams);
            const combinations = generateCombinations(keys, strategyParams);
            combinations.forEach(config => allCombinations.push({ strategy, config }));
        }

        console.log(`🚀 Starting OVERNIGHT optimization for ${allCombinations.length} configurations...`);
        console.log(`💾 Results will be saved to ${OUTPUT_FILE}`);

        // Prepare CSV header
        const csvHeader = "Rank,Strategy,PnL,Trades,Config\n";
        fs.writeFileSync(OUTPUT_FILE, csvHeader);
        const results = [];
        let completedTasks = 0;
        let workerQueue = [];

        const processTask = (task) => {
            return new Promise((resolve, reject) => {
                const worker = new Worker(__filename, {
                    workerData: task
                });

                worker.on('message', (result) => {
                    results.push(result);
                    completedTasks++;

                    // Stream to CSV
                    const csvLine = `${results.length},${result.strategy},${result.pnl.toFixed(2)},${result.trades},"${JSON.stringify(result.config).replace(/"/g, '""')}"\n`;
                    fs.appendFileSync(OUTPUT_FILE, csvLine);

                    if (completedTasks % 10 === 0) {
                        console.log(`✅ Completed ${completedTasks}/${allCombinations.length} tasks.`);
                    }
                    resolve();
                });

                worker.on('error', (err) => {
                    console.error(`Worker error for task ${JSON.stringify(task)}:`, err);
                    reject(err);
                });

                worker.on('exit', (code) => {
                    if (code !== 0) {
                        reject(new Error(`Worker exited with code ${code}`));
                    }
                });
            });
        };

        for (const task of allCombinations) {
            if (workerQueue.length >= NUM_WORKERS) {
                await Promise.race(workerQueue);
            }
            const promise = processTask(task);
            workerQueue.push(promise);
            promise.finally(() => {
                workerQueue = workerQueue.filter(p => p !== promise);
            });
        }

        await Promise.all(workerQueue);

        // Sort Results for Console Display
        results.sort((a, b) => b.pnl - a.pnl);

        // CSV already written via streaming
        console.log(`💾 Results saved to ${OUTPUT_FILE}`);

        // Top 10
        console.log("\n🏆 Top 10 Configurations:");
        results.slice(0, 10).forEach((r, i) => {
            console.log(`${i + 1}. ${r.strategy} | PnL: $${r.pnl.toFixed(2)} | Trades: ${r.trades} | Config: ${JSON.stringify(r.config)}`);
        });

    }

    function generateCombinations(keys, params, index = 0) {
        if (index === keys.length) return [{}];

        const key = keys[index];
        const values = params[key];
        const subCombinations = generateCombinations(keys, params, index + 1);
        const result = [];

        for (const val of values) {
            for (const sub of subCombinations) {
                result.push({ [key]: val, ...sub });
            }
        }

        return result;
    }

    runOptimizer();

} else {
    // WORKER THREAD
    (async () => {
        const { strategy, config } = workerData;
        try {
            const result = await runBot({
                mode: 'BACKTEST',
                strategyName: strategy,
                strategyConfig: config,
                silent: true
            });

            parentPort.postMessage({
                strategy,
                config,
                pnl: result.pnl,
                trades: result.totalTrades
            });

        } catch (error) {
            console.error("Worker Error:", error);
            process.exit(1);
        }
    })();
}
