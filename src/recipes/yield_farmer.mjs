import { supplyAave, borrowAave } from './actions/aave.mjs';
import { supplyCompound } from './actions/compound.mjs';
import { checkHealthFactor } from './checks/healthFactor.mjs';

// Arbitrum Addresses
const USDC = '0xaf88d065e77c8cC2239327C5EDb3A432268e5831';
const WETH = '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1';

export const registerYieldFarmer = (manager) => {
    manager.registerRecipe('The Yield Farmer', [
        {
            name: 'Supply Collateral (ETH)',
            action: async (client, params) => {
                await supplyAave(client, {
                    tokenAddress: WETH,
                    amount: params.ethCollateral,
                    decimals: 18
                });
            }
        },
        {
            name: 'Borrow Working Capital (USDC)',
            action: async (client, params) => {
                await borrowAave(client, {
                    tokenAddress: USDC,
                    amount: params.usdcBorrowAmount,
                    decimals: 6
                });
            }
        },
        {
            name: 'Safety Check (Health Factor)',
            action: async (client, params) => {
                const hf = await checkHealthFactor(client);
                if (hf < 1.3) { // Higher safety buffer for this strategy
                    throw new Error(`Health Factor too low (${hf}). Aborting Compound supply.`);
                }
            }
        },
        {
            name: 'Farm Yield (Supply Compound)',
            action: async (client, params) => {
                await supplyCompound(client, {
                    tokenAddress: USDC,
                    amount: params.usdcBorrowAmount,
                    decimals: 6
                });
            }
        }
    ]);
};
