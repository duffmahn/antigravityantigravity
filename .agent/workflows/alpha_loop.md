---
description: Run the full Autonomous Alpha Loop (Research -> Analyze -> Backtest -> Trade)
---

This workflow executes the entire autonomous pipeline to find, validate, and execute DeFi strategies.

1. **Research**: Scrape DeFi Llama and news sources for raw data.
   ```bash
   npm run research
   ```

2. **Analyze**: Process data with Python to identify alpha opportunities.
   ```bash
   npm run analyze
   ```

3. **Backtest**: Simulate historical performance and calculate Greeks (Theta, Vega, Gamma).
   ```bash
   npm run backtest
   ```

4. **Execute**: Execute approved strategies on Sepolia Testnet.
   ```bash
   npm run trade:testnet
   ```
