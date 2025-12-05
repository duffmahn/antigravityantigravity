import { createWalletClient, http, parseEther, getAddress } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });

// Arbitrum Sepolia Inbox Contract on Sepolia L1
// Arbitrum Sepolia Inbox Contract on Sepolia L1
const ARB_SEPOLIA_INBOX = '0x6BEbC4925716945D46F0Ec336D5C2564F419682C';

async function bridgeEth() {
    console.log('🌉 Bridging ETH to Arbitrum Sepolia...');

    const privateKey = process.env.TESTNET_PRIVATE_KEY;
    if (!privateKey) {
        console.error('❌ Error: TESTNET_PRIVATE_KEY not found in .env.local');
        process.exit(1);
    }

    const account = privateKeyToAccount(privateKey);
    const client = createWalletClient({
        account,
        chain: sepolia,
        transport: http()
    });

    const amount = '0.1'; // Bridge 0.1 ETH

    try {
        console.log(`   Sender: ${account.address}`);
        console.log(`   Amount: ${amount} ETH`);
        console.log(`   Target: Arbitrum Sepolia Inbox (${ARB_SEPOLIA_INBOX})`);

        const hash = await client.sendTransaction({
            to: ARB_SEPOLIA_INBOX,
            value: parseEther(amount)
        });

        console.log(`✅ Bridge Transaction Sent!`);
        console.log(`   Hash: ${hash}`);
        console.log(`   Etherscan: https://sepolia.etherscan.io/tx/${hash}`);
        console.log(`   ⏳ Wait ~10-15 mins for funds to arrive on Arbitrum Sepolia.`);

    } catch (error) {
        console.error('❌ Bridge Failed:', error);
    }
}

bridgeEth();
