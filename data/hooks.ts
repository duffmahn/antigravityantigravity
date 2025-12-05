export interface Hook {
    name: string;
    description: string;
    category: 'Yield' | 'Risk Management' | 'Trading' | 'Compliance' | 'Other';
    status: 'Experimental' | 'Audited' | 'Production';
    githubUrl: string;
    riskLevel: 'Low' | 'Medium' | 'High';
}

export const featuredHooks: Hook[] = [
    {
        name: "Dynamic Fee Hook",
        description: "Adjusts swap fees based on market volatility to reduce impermanent loss for LPs.",
        category: "Yield",
        status: "Experimental",
        githubUrl: "https://github.com/ArrakisFinance/uni-v4-playground",
        riskLevel: "Medium"
    },
    {
        name: "Limit Order Hook",
        description: "Enables on-chain limit orders that fill at specific tick prices.",
        category: "Trading",
        status: "Experimental",
        githubUrl: "https://github.com/Uniswap/v4-periphery/tree/example-contracts/contracts/hooks/examples/LimitOrder.sol",
        riskLevel: "Low"
    },
    {
        name: "TWAMM",
        description: "Time-Weighted Average Market Maker for executing large orders over time efficiently.",
        category: "Trading",
        status: "Experimental",
        githubUrl: "https://github.com/Uniswap/v4-periphery/tree/example-contracts/contracts/hooks/examples/TWAMM.sol",
        riskLevel: "Medium"
    },
    {
        name: "Geomean Oracle",
        description: "Turns a pool into an on-chain oracle using geometric mean prices.",
        category: "Other",
        status: "Experimental",
        githubUrl: "https://github.com/Uniswap/v4-periphery/tree/example-contracts/contracts/hooks/examples/GeomeanOracle.sol",
        riskLevel: "Low"
    },
    {
        name: "Stop Loss Order",
        description: "Automatically closes positions when price reaches a certain threshold.",
        category: "Risk Management",
        status: "Experimental",
        githubUrl: "https://github.com/saucepoint/v4-stoploss",
        riskLevel: "High"
    },
    {
        name: "LVR Minimization",
        description: "Reduces Loss-Versus-Rebalancing by capturing arbitrage profits for LPs.",
        category: "Yield",
        status: "Experimental",
        githubUrl: "https://github.com/ArrakisFinance/minimize-lvr-hook-poc",
        riskLevel: "High"
    }
];
