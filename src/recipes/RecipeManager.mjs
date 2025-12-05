import { createWalletClient, http, parseEther, publicActions } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { arbitrum, arbitrumSepolia, sepolia } from 'viem/chains';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

export class RecipeManager {
    constructor(mode = 'SIMULATION') {
        console.log(`🔧 RecipeManager Constructed with Mode: ${mode}`);
        this.recipes = {};
        this.client = null;
        this.account = null;
        this.mode = mode;
        this.publicClient = null;
    }

    async initialize() {
        if (this.mode === 'SIMULATION' || this.mode === 'BACKTEST') {
            console.log(`🧪 RecipeManager: Running in ${this.mode} Mode.`);
            this.client = {
                account: { address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' },
                sendTransaction: async (tx) => {
                    console.log(`       [MOCK TX] To: ${tx.to}`);
                    console.log(`       [MOCK TX] Data: ${tx.data ? tx.data.slice(0, 50) + '...' : 'N/A'}`);
                    return '0xMockHash123';
                },
                readContract: async () => {
                    // Default Mock Response for Reads
                    return 0n;
                }
            };
            return;
        }

        // REAL MODE (LIVE or TESTNET)
        const privateKey = process.env.ARBITRUM_PRIVATE_KEY || process.env.TESTNET_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error("❌ RecipeManager: No Private Key found for REAL execution.");
        }

        this.account = privateKeyToAccount(privateKey);

        // Determine Chain
        let chain = arbitrum;
        let rpcUrl = process.env.ARBITRUM_RPC_URL;

        if (process.env.CHAIN === 'arbitrum-sepolia') {
            chain = arbitrumSepolia;
            rpcUrl = process.env.ARBITRUM_SEPOLIA_RPC_URL;
        } else if (process.env.CHAIN === 'sepolia') {
            chain = sepolia;
            rpcUrl = process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
        }

        this.client = createWalletClient({
            account: this.account,
            chain: chain,
            transport: http(rpcUrl)
        }).extend(publicActions); // Extend with public actions for reading

        console.log(`🚀 RecipeManager: Initialized for ${this.mode} EXECUTION on ${chain.name} (${this.account.address})`);
    }

    registerRecipe(name, steps) {
        this.recipes[name] = steps;
        console.log(`📝 Recipe Registered: ${name} (${steps.length} steps)`);
    }

    // New Method: Build Transactions without Sending
    async buildRecipe(recipeName, params) {
        const recipe = this.recipes[recipeName];
        if (!recipe) throw new Error(`Recipe '${recipeName}' not found.`);

        console.log(`🏗️  Building Recipe: ${recipeName}`);
        const transactions = [];

        // Mock Client that captures transactions instead of sending
        const buildClient = {
            account: { address: params.userAddress || '0x0000000000000000000000000000000000000000' },
            sendTransaction: async (tx) => {
                transactions.push({
                    to: tx.to,
                    data: tx.data,
                    value: tx.value ? tx.value.toString() : '0',
                    description: 'Transaction Step' // We could enhance this with the step name
                });
                return '0x0000000000000000000000000000000000000000'; // Return dummy hash
            },
            readContract: async () => 0n // Mock reads for safety checks
        };

        for (const step of recipe) {
            console.log(`   - Building Step: ${step.name}`);
            try {
                // We pass the buildClient to capture the txs
                await step.action(buildClient, params);
                // Update the last added tx with the step name
                if (transactions.length > 0) {
                    transactions[transactions.length - 1].description = step.name;
                }
            } catch (error) {
                console.warn(`   ⚠️  Step '${step.name}' simulation warning: ${error.message}`);
            }
        }

        return transactions;
    }

    async executeRecipe(recipeName, params = {}) {
        console.log(`\n🍳 COOKING: ${recipeName}`);
        const steps = this.recipes[recipeName];

        if (!steps) {
            console.error(`❌ Recipe '${recipeName}' not found.`);
            return;
        }

        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            console.log(`   Step ${i + 1}/${steps.length}: ${step.name}`);

            try {
                await step.action(this.client, params);
                console.log(`     ✅ Success`);
            } catch (error) {
                console.error(`     ❌ Failed: ${error.message}`);
                return; // Stop execution on failure
            }
        }

        console.log(`🍽️  Served: ${recipeName} Complete!`);
    }
}
