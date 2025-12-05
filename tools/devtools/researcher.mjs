import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const OUTPUT_FILE = path.join(DATA_DIR, 'market_data.json');

async function fetchJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.statusText}`);
    return res.json();
}

async function runResearch() {
    console.log('🕵️  Researcher: Scanning DeFi markets...');

    try {
        // 1. Fetch Top Yields (DeFi Llama)
        console.log('   Fetching yield data...');
        const yieldsData = await fetchJson('https://yields.llama.fi/pools');

        // 2. Fetch Global Protocol TVL (DeFi Llama)
        console.log('   Fetching global TVL...');
        const protocolsData = await fetchJson('https://api.llama.fi/protocols');

        // 3. Fetch Market News (CryptoCompare)
        console.log('   Fetching crypto news...');
        const newsData = await fetchJson('https://min-api.cryptocompare.com/data/v2/news/?lang=EN');

        // 4. Fetch ETH Price & Volatility (DeFi Llama Coins API)
        // We need this to understand "Market Trend" context for our learning loop.
        console.log('   Fetching ETH price data...');
        const ethData = await fetchJson('https://coins.llama.fi/prices/current/coingecko:ethereum?searchWidth=4h');
        const ethPrice = ethData.coins['coingecko:ethereum'].price;
        // We don't have 24h change directly in this endpoint, so we'll rely on news sentiment + price level for now.
        // Or we can fetch historical price to calc change. For simplicity, let's just store the current price 
        // to track trends over time in our own DB.

        // Process & Structure Data
        const researchData = {
            timestamp: new Date().toISOString(),
            market_summary: {
                total_protocols: protocolsData.length,
                top_tvl_protocol: protocolsData.sort((a, b) => b.tvl - a.tvl)[0].name,
                eth_price: ethPrice, // New Data Point
            },
            news: newsData.Data.slice(0, 10).map(n => ({
                title: n.title,
                source: n.source,
                url: n.url,
                body: n.body
            })),
            pools: yieldsData.data.map(p => ({
                chain: p.chain,
                project: p.project,
                symbol: p.symbol,
                tvlUsd: p.tvlUsd,
                apy: p.apy,
                apyBase: p.apyBase,
                apyReward: p.apyReward,
                poolId: p.pool,
                stablecoin: p.stablecoin,
                // New fields for filtering
                apyPct1D: p.apyPct1D,
                apyPct7D: p.apyPct7D,
                apyPct30D: p.apyPct30D,
                volumeUsd1d: p.volumeUsd1d,
                volumeUsd7d: p.volumeUsd7d,
                // Leverage & Risk Flags
                exposure: p.exposure, // 'multi' = looping/leverage, 'single' = lending
                ilRisk: p.ilRisk // 'yes'/'no' for Impermanent Loss
            }))
        };

        // Ensure data dir exists
        await fs.mkdir(DATA_DIR, { recursive: true });

        // Save Report (Overwrite latest)
        await fs.writeFile(OUTPUT_FILE, JSON.stringify(researchData, null, 2));
        console.log(`✅ Researcher: Data saved to ${OUTPUT_FILE}`);

        // Save History (Append for Intelligence)
        const HISTORY_FILE = path.join(DATA_DIR, 'market_history.json');
        let history = [];
        try {
            const historyData = await fs.readFile(HISTORY_FILE, 'utf-8');
            history = JSON.parse(historyData);
        } catch (e) {
            // File doesn't exist yet, start fresh
        }

        // Keep last 1000 entries to prevent infinite growth
        if (history.length > 1000) history.shift();

        history.push({
            timestamp: researchData.timestamp,
            eth_price: ethPrice,
            top_tvl_protocol: researchData.market_summary.top_tvl_protocol,
            total_protocols: researchData.market_summary.total_protocols
        });

        await fs.writeFile(HISTORY_FILE, JSON.stringify(history, null, 2));
        console.log(`📚 Researcher: History updated (${history.length} records)`);

    } catch (error) {
        console.error('❌ Researcher: Failed to gather data', error);
        process.exit(1);
    }
}

runResearch();
