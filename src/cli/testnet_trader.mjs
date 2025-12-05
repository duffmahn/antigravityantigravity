import { runBot } from '../core/rebalance_bot.mjs';
import config from '../core/ConfigManager.mjs';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

async function main() {
    console.log("🚀 Starting Testnet Trader on Arbitrum Sepolia...");

    // Ensure Private Key is present
    if (!process.env.TESTNET_PRIVATE_KEY && !process.env.ARBITRUM_PRIVATE_KEY) {
        console.error("❌ Error: TESTNET_PRIVATE_KEY or ARBITRUM_PRIVATE_KEY not found in .env.local");
        process.exit(1);
    }

    // Force Chain to Sepolia
    process.env.CHAIN = 'arbitrum-sepolia';

    // Get chain and strategy config from ConfigManager
    const chain = config.getChain('arbitrum-sepolia');
    const strategyParams = config.getStrategy('Hybrid', {
        volatilityMultiplier: 1.5  // Runtime override
    });

    try {
        await runBot({
            mode: 'LIVE',
            strategyName: 'Hybrid',
            strategyConfig: {
                ...strategyParams,
                poolAddress: chain?.pools?.WETH_USDC_005 || '0x3289680dd4d6c10bb19b899729cda5eef58aeff1'
            }
        });
    } catch (error) {
        console.error("❌ Bot crashed:", error);
        process.exit(1);
    }
}

main();
