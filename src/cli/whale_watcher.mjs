import { createPublicClient, http, parseAbiItem, formatUnits } from 'viem';
import { arbitrum } from 'viem/chains';

// Configuration
const WATCH_LIST = [
    { symbol: 'USDC', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6, threshold: 100000 }, // >$100k
    { symbol: 'WETH', address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18, threshold: 50 }    // >50 ETH
];

const client = createPublicClient({
    chain: arbitrum,
    transport: http('https://arb1.arbitrum.io/rpc') // Public RPC for reading
});

async function watchWhales() {
    console.log("🐋 Whale Watcher: Scanning for large movements on Arbitrum...");

    // Watch Transfer Events
    for (const token of WATCH_LIST) {
        console.log(`   👀 Watching ${token.symbol} (Threshold: ${token.threshold})...`);

        client.watchEvent({
            address: token.address,
            event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)'),
            onLogs: logs => {
                for (const log of logs) {
                    const value = parseFloat(formatUnits(log.args.value, token.decimals));

                    if (value >= token.threshold) {
                        console.log(`\n🚨 WHALE ALERT (${token.symbol}) 🚨`);
                        console.log(`   Amount: ${value.toLocaleString()} ${token.symbol}`);
                        console.log(`   From: ${log.args.from}`);
                        console.log(`   To:   ${log.args.to}`);
                        console.log(`   Tx:   ${log.transactionHash}`);

                        // TODO: Analyze "To" address (Is it a Uniswap Pool? Aave?)
                        // If "To" == Aave Pool -> Whale is supplying collateral?
                        // If "To" == Uniswap Pool -> Whale is dumping?
                    }
                }
            }
        });
    }
}

watchWhales();
