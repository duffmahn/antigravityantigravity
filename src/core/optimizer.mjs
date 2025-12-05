import fs from 'fs';
import path from 'path';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { fileURLToPath } from 'url';
import { runBot } from './rebalance_bot.mjs';

const __filename = fileURLToPath(import.meta.url);

if (isMainThread) {
    // MAIN THREAD
    const OUTPUT_FILE = path.join(process.cwd(), 'data', 'optimization_results.csv');
    const NUM_WORKERS = 4; // Number of worker threads to use

    async function runOptimizer() {
        const strategies = ['BollingerBand', 'VolatilityAdaptive', 'InventoryManagement', 'RSI_MACD_Strategy'];
        const params = {
            BollingerBand: {
                baseWidth: [0.005, 0.01, 0.02, 0.05, 0.10]
            },
            VolatilityAdaptive: {
                minWidth: [0.005, 0.01],
                maxWidth: [0.05, 0.10],
                volatilityMultiplier: [1.0, 1.5]
            },
            InventoryManagement: {
                baseWidth: [0.05, 0.10],
                riskAversion: [0.1, 0.5, 1.0],
                targetRatio: [0.5]
            },
            RSI_MACD_Strategy: {
                rsiPeriod: [14],
                rsiOverbought: [70, 80],
                rsiOversold: [30, 20],
                baseWidth: [0.05, 0.10]
            }
        };

        const allCombinations = [];
        for (const strategy of strategies) {
            const strategyParams = params[strategy];
            const keys = Object.keys(strategyParams);
            const combinations = generateCombinations(keys, strategyParams);
            combinations.forEach(config => allCombinations.push({ strategy, config }));
        }

        console.log(`🚀 Starting optimization for ${allCombinations.length} configurations...`);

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
                    console.log(`✅ Completed ${completedTasks}/${allCombinations.length} tasks.`);
                    resolve();
                });

                worker.on('error', (err) => {
                    console.error(`Worker error for task ${JSON.stringify(task)}:`, err);
                    reject(err);
                });

                worker.on('exit', (code) => {
                    if (code !== 0) {
                        console.error(`Worker stopped with exit code ${code} for task ${JSON.stringify(task)}`);
                        reject(new Error(`Worker exited with code ${code}`));
                    }
                });
            });
        };

        for (const task of allCombinations) {
            if (workerQueue.length >= NUM_WORKERS) {
                await Promise.race(workerQueue); // Wait for one worker to finish
            }
            const promise = processTask(task);
            workerQueue.push(promise);
            promise.finally(() => {
                workerQueue = workerQueue.filter(p => p !== promise); // Remove finished promise
            });
        }

        await Promise.all(workerQueue); // Wait for all remaining workers to finish

        // Sort Results
        results.sort((a, b) => b.pnl - a.pnl);

        // Save to CSV
        const csvContent = results.map((r, i) => {
            return `${i + 1},${r.strategy},${r.pnl.toFixed(2)},${r.trades},"${JSON.stringify(r.config).replace(/"/g, '""')}"`;
        }).join("\n");

        fs.appendFileSync(OUTPUT_FILE, csvContent);
        console.log(`💾 Results saved to ${OUTPUT_FILE}`);

        // Top 5
        console.log("\n🏆 Top 5 Configurations:");
        results.slice(0, 5).forEach((r, i) => {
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
