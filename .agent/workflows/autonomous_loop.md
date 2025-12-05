---
description: Run the Autonomous Optimization Loop (Trade -> Analyze -> Optimize)
---

1. Start the Trading Bot (Run for 30 seconds to gather data)
// turbo
timeout 30s npm run trade:testnet || true

2. Run the Optimizer (Parallel Genetic Algorithm)
// turbo
node scripts/train_parallel.mjs

3. Restart the Trading Bot (Run with new Config)
// turbo
npm run trade:testnet
