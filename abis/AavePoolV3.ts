export const AavePoolV3ABI = [
    {
        inputs: [{ internalType: "address", name: "user", type: "address" }],
        name: "getUserAccountData",
        outputs: [
            { internalType: "uint256", name: "totalCollateralBase", type: "uint256" },
            { internalType: "uint256", name: "totalDebtBase", type: "uint256" },
            { internalType: "uint256", name: "availableBorrowsBase", type: "uint256" },
            { internalType: "uint256", name: "currentLiquidationThreshold", type: "uint256" },
            { internalType: "uint256", name: "ltv", type: "uint256" },
            { internalType: "uint256", name: "healthFactor", type: "uint256" },
        ],
        stateMutability: "view",
        type: "function",
    },
] as const;

// Aave V3 Pool Addresses
export const AAVE_POOL_ADDRESSES: Record<number, `0x${string}`> = {
    1: "0x87870Bca3F3f63459e7b46051C97449060b75e73", // Mainnet
    137: "0x794a61358D6845594F94dc1DB02A252b5b4814aD", // Polygon
    10: "0x794a61358D6845594F94dc1DB02A252b5b4814aD", // Optimism
    42161: "0x794a61358D6845594F94dc1DB02A252b5b4814aD", // Arbitrum
    8453: "0xA238Dd80C259a72e81d7e4664a9801593F98d1c5", // Base
    11155111: "0x6Ae43d3271ff6888e7Fc43Fd7321a503ff738951", // Sepolia
}; 
