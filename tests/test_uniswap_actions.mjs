import { addLiquidityUniswap } from '../scripts/recipes/actions/uniswap.mjs';
import { removeLiquidityUniswap } from '../scripts/recipes/actions/uniswap_remove.mjs';
import { swapUniswap } from '../scripts/recipes/actions/uniswap_swap.mjs';
import { parseUnits } from 'viem';

// Mock Client
const mockClient = {
    account: { address: '0xTestUser' },
    sendTransaction: async (tx) => {
        console.log(`   [MOCK TX] To: ${tx.to}`);
        console.log(`   [MOCK TX] Data: ${tx.data.slice(0, 50)}...`);
        return '0xMockHash';
    }
};

async function runTests() {
    console.log("🧪 Running QA Suite: Uniswap Actions");

    let passed = 0;
    let failed = 0;

    // Test 1: Add Liquidity
    try {
        console.log("\nTest 1: Add Liquidity");
        await addLiquidityUniswap(mockClient, {
            token0: '0xTokenA',
            token1: '0xTokenB',
            amount0: 10,
            amount1: 10,
            fee: 3000
        });
        console.log("✅ Passed");
        passed++;
    } catch (e) {
        console.error("❌ Failed:", e);
        failed++;
    }

    // Test 2: Remove Liquidity
    try {
        console.log("\nTest 2: Remove Liquidity");
        await removeLiquidityUniswap(mockClient, {
            tokenId: 123,
            liquidity: 1000n
        });
        console.log("✅ Passed");
        passed++;
    } catch (e) {
        console.error("❌ Failed:", e);
        failed++;
    }

    // Test 3: Swap
    try {
        console.log("\nTest 3: Swap");
        await swapUniswap(mockClient, {
            tokenIn: '0xTokenA',
            tokenOut: '0xTokenB',
            amountIn: 1.5,
            fee: 3000
        });
        console.log("✅ Passed");
        passed++;
    } catch (e) {
        console.error("❌ Failed:", e);
        failed++;
    }

    console.log(`\n🏁 Summary: ${passed} Passed, ${failed} Failed`);
}

runTests();
