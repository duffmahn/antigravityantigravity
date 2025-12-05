import { supplyAave, borrowAave } from './actions/aave.mjs';
import { addLiquidityUniswap } from './actions/uniswap.mjs';

// Arbitrum Addresses
const USDC = '0xaf88d065e77c8cC2239327C5EDb3A432268e5831';
const WETH = '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1';

export const registerChameleon = (manager) => {
    manager.registerRecipe('The Chameleon', [
        {
            name: 'Supply Collateral (USDC)',
            action: async (client, params) => {
                // Supply 50% of capital
                await supplyAave(client, {
                    tokenAddress: USDC,
                    amount: params.capital / 2,
                    decimals: 6
                });
            }
        },
        {
            name: 'Borrow Hedge (ETH)',
            action: async (client, params) => {
                // Borrow ETH worth 50% of capital (approx)
                // In real app, fetch price first. Here we assume params.ethAmount is calculated.
                await borrowAave(client, {
                    tokenAddress: WETH,
                    amount: params.ethAmount,
                    decimals: 18
                });
            }
        },
        {
            name: 'Add Liquidity (ETH + USDC)',
            action: async (client, params) => {
                // LP the Borrowed ETH + Remaining USDC
                await addLiquidityUniswap(client, {
                    token0: WETH, // Order matters (address sort)
                    token1: USDC,
                    amount0: params.ethAmount,
                    amount1: params.capital / 2
                });
            }
        }
    ]);
};
