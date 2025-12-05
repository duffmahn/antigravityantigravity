import { createPublicClient, createWalletClient, http, parseAbi, toHex } from 'viem';
import { arbitrum } from 'viem/chains';

const RPC_URL = 'http://127.0.0.1:8545';
const POOL_ADDRESS = '0xC6962004f452bE9203591991D15f6b388e09E8D0'; // WETH/USDC 0.05%

const client = createPublicClient({
    chain: arbitrum,
    transport: http(RPC_URL)
});

const walletClient = createWalletClient({
    chain: arbitrum,
    transport: http(RPC_URL)
});

async function crash() {
    console.log("🔥 Initiating Flash Crash Simulation...");

    // 1. Get Current State
    const slot0 = await client.readContract({
        address: POOL_ADDRESS,
        abi: parseAbi(['function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)']),
        functionName: 'slot0'
    });

    const currentSqrtPrice = BigInt(slot0[0]);
    console.log(`   Current SqrtPrice: ${currentSqrtPrice}`);

    // 2. Calculate New Price (-50%)
    // Price = SqrtPrice^2 / 2^192
    // NewPrice = Price * 0.5
    // NewSqrtPrice = Sqrt(NewPrice * 2^192) = Sqrt(Price * 0.5 * 2^192)
    // = Sqrt( (SqrtPrice^2 / 2^192) * 0.5 * 2^192 )
    // = Sqrt( SqrtPrice^2 * 0.5 )
    // = SqrtPrice * Sqrt(0.5)
    // Sqrt(0.5) approx 0.70710678

    const crashFactor = 7071067811865475244n; // 0.7071... * 1e19
    const newSqrtPrice = (currentSqrtPrice * crashFactor) / 10000000000000000000n;

    console.log(`   Target SqrtPrice:  ${newSqrtPrice} (-50% Value)`);

    // 3. Pack Slot0
    // slot0 is packed:
    // sqrtPriceX96 (160 bits)
    // tick (24 bits)
    // observationIndex (16 bits)
    // ...
    // We only want to change sqrtPriceX96.
    // BUT, changing sqrtPrice without changing Tick will cause inconsistencies.
    // However, for a "glitch" or manipulation, this is enough to trigger the bot.
    // To be proper, we should calculate the new tick too.

    // Let's just write the sqrtPriceX96 and leave the rest (it might be messy but effective).
    // Wait, slot0 is a single 256-bit word?
    // struct Slot0 {
    //    uint160 sqrtPriceX96;
    //    int24 tick;
    //    uint16 observationIndex;
    //    uint16 observationCardinality;
    //    uint16 observationCardinalityNext;
    //    uint8 feeProtocol;
    //    bool unlocked;
    // }
    // 160 + 24 + 16 + 16 + 16 + 8 + 8 = 248 bits. Fits in one slot (Slot 0).

    // We need to read the raw storage slot 0 to preserve the other bits.
    const rawSlot0 = await client.getStorageAt({
        address: POOL_ADDRESS,
        slot: toHex(0)
    });

    console.log(`   Raw Slot 0: ${rawSlot0}`);

    // Replace the first 160 bits (technically the lowest bits in little-endian, but EVM storage is big-endian word? No, wait.)
    // EVM storage is 32 bytes.
    // Packed variables:
    // sqrtPriceX96 is at offset 0.
    // tick is at offset 160.

    // In hex string (0x...):
    // The LAST characters are the lowest offset (if we consider it a number).
    // Let's use BigInt to manipulate.

    const rawVal = BigInt(rawSlot0);

    // Mask out the old sqrtPrice (lowest 160 bits)
    const mask = (1n << 160n) - 1n;
    const cleared = rawVal & (~mask);

    // Or in the new sqrtPrice
    const newVal = cleared | newSqrtPrice;

    const newHex = toHex(newVal, { size: 32 });
    console.log(`   New Slot 0: ${newHex}`);

    // 4. Write to Storage (Requires Hardhat/Anvil RPC method)
    // 'hardhat_setStorageAt' or 'anvil_setStorageAt'

    try {
        await walletClient.request({
            method: 'hardhat_setStorageAt',
            params: [POOL_ADDRESS, toHex(0), newHex]
        });
        console.log("✅ CRASH EXECUTED. Price should be -50%.");
    } catch (e) {
        console.error("Failed to set storage (Hardhat):", e.message);
        try {
            await walletClient.request({
                method: 'anvil_setStorageAt',
                params: [POOL_ADDRESS, toHex(0), newHex]
            });
            console.log("✅ CRASH EXECUTED (Anvil).");
        } catch (e2) {
            console.error("Failed to set storage (Anvil):", e2.message);
        }
    }
}

crash();
