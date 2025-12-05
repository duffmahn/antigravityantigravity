import { ethers } from 'ethers';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

// Ethereum Sepolia Addresses
const FACTORY_ADDRESS = '0x1F98431c8aD98523631AE4a59f267346ea31F984';
const USDC_ADDRESS = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';
const WETH_ADDRESS = '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14';

const RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com';

async function main() {
    const provider = new ethers.providers.JsonRpcProvider(RPC_URL);

    const factoryAbi = [
        'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)'
    ];

    const factory = new ethers.Contract(FACTORY_ADDRESS, factoryAbi, provider);

    const fees = [500, 3000, 10000];

    for (const fee of fees) {
        console.log(`🔍 Checking pool for fee tier: ${fee}...`);
        try {
            const poolAddress = await factory.getPool(USDC_ADDRESS, WETH_ADDRESS, fee);
            if (poolAddress !== ethers.constants.AddressZero) {
                console.log(`✅ FOUND POOL! Fee: ${fee} -> Address: ${poolAddress} `);
                return;
            }
        } catch (e) {
            console.error(`   ❌ Error: ${e.message} `);
        }
    }
    console.log("❌ No pool found.");
}

main();
