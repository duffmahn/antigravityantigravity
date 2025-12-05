import { RecipeManager } from './recipes/RecipeManager.mjs';
import { registerChameleon } from './recipes/chameleon.mjs';
import { registerAccumulator } from './recipes/accumulator.mjs';
import { registerYieldFarmer } from './recipes/yield_farmer.mjs';

async function main() {
    console.log("🧪 Testing Recipe Manager (Simulation Mode)...");

    const manager = new RecipeManager();

    // Mock Client
    manager.client = {
        account: { address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' },
        sendTransaction: async (tx) => {
            console.log(`       [MOCK TX] To: ${tx.to}`);
            console.log(`       [MOCK TX] Data: ${tx.data ? tx.data.slice(0, 50) + '...' : 'N/A'}`);
            return '0xMockHash123';
        },
        readContract: async () => 0n // Mock Read
    };

    // Register Recipes
    registerChameleon(manager);
    registerAccumulator(manager);
    registerYieldFarmer(manager);

    // 1. Test Chameleon
    // await manager.executeRecipe('The Chameleon', { capital: 1000, ethAmount: 0.166 });

    // 2. Test Accumulator
    // Scenario: Supply 1 ETH ($3000), Borrow 0.5 ETH ($1500), Pair with $1500 USDC.
    // await manager.executeRecipe('The Accumulator', {
    //     ethCollateral: 1.0,
    //     ethBorrowAmount: 0.5,
    //     usdcWalletAmount: 1500
    // });

    // Test Yield Farmer
    // Scenario: Supply 1 ETH, Borrow 1000 USDC, Farm in Compound
    await manager.executeRecipe('The Yield Farmer', {
        ethCollateral: 1.0,
        usdcBorrowAmount: 1000
    });
}

main();
