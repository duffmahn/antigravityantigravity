import { parseAbiItem, formatUnits } from 'viem';

export class WhaleDetector {
    constructor(client, poolAddress) {
        this.client = client;
        this.poolAddress = poolAddress;
        this.signals = []; // { type: 'BUY'|'SELL', value, timestamp }
        this.WATCH_LIST = [
            { symbol: 'USDC', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6, threshold: 100000 }, // >$100k
            { symbol: 'WETH', address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18, threshold: 50 }    // >50 ETH
        ];
    }

    async start() {
        console.log("🐋 Whale Detector: Started monitoring...");

        for (const token of this.WATCH_LIST) {
            this.client.watchEvent({
                address: token.address,
                event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)'),
                args: { to: this.poolAddress }, // Only watch transfers TO the pool
                onLogs: logs => {
                    for (const log of logs) {
                        const value = parseFloat(formatUnits(log.args.value, token.decimals));

                        if (value >= token.threshold) {
                            const type = token.symbol === 'USDC' ? 'BUY' : 'SELL'; // USDC in = Buy ETH, WETH in = Sell ETH
                            const signal = {
                                type,
                                symbol: token.symbol,
                                value,
                                timestamp: Date.now(),
                                tx: log.transactionHash
                            };

                            console.log(`\n🚨 WHALE ALERT: ${type} ETH | $${value.toLocaleString()} ${token.symbol} -> Pool`);
                            this.signals.push(signal);

                            // Keep only last 10 signals
                            if (this.signals.length > 10) this.signals.shift();
                        }
                    }
                }
            });
        }
    }

    getLatestSignal(maxAgeMs = 60000) {
        const now = Date.now();
        // Return the most recent signal if it's within maxAge
        for (let i = this.signals.length - 1; i >= 0; i--) {
            if (now - this.signals[i].timestamp < maxAgeMs) {
                return this.signals[i];
            }
        }
        return null;
    }
}
