import { supplyAave, borrowAave } from './actions/aave.mjs';
import { addLiquidityUniswap } from './actions/uniswap.mjs';

// Arbitrum Addresses
const USDC = '0xaf88d065e77c8cC2239327C5EDb3A432268e5831';
const WETH = '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1';

import { checkHealthFactor } from './checks/healthFactor.mjs';

export const registerAccumulator = (manager) => {
    manager.registerRecipe('The Accumulator', [
        {
            name: 'Supply Collateral (ETH)',
            action: async (client, params) => {
                // Supply ETH (Wrapped)
                await supplyAave(client, {
                    tokenAddress: WETH,
                    amount: params.ethCollateral,
                    decimals: 18
                });
            }
        },
        {
            name: 'Borrow Accumulation Asset (ETH)',
            action: async (client, params) => {
                // Borrow ETH against ETH.
                // Safety: Ensure LTV is low (e.g., 40%) to avoid liquidation if rates spike (prices cancel out).
                await borrowAave(client, {
                    tokenAddress: WETH,
                    amount: params.ethBorrowAmount,
                    decimals: 18
                });
            }
        },
        {
            name: 'Safety Check (Health Factor)',
            action: async (client, params) => {
                const hf = await checkHealthFactor(client);
                if (hf < 1.2) {
                    throw new Error(`Health Factor too low (${hf}). Aborting LP add to prevent liquidation.`);
                }
            }
        },
        {
            name: 'Add Liquidity (Borrowed ETH + Wallet USDC)',
            action: async (client, params) => {
                // LP the Borrowed ETH + Wallet USDC
                await addLiquidityUniswap(client, {
                    token0: WETH,
                    token1: USDC,
                    amount0: params.ethBorrowAmount,
                    amount1: params.usdcWalletAmount
                });
            }
        }
    ]);
};
