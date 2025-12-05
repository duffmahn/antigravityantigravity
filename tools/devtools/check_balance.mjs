import { createPublicClient, http, formatEther } from 'viem';
import { sepolia } from 'viem/chains';

async function checkBalance() {
    const client = createPublicClient({
        chain: sepolia,
        transport: http()
    });

    const address = '0xC13Df2FDe831305bF6CD7F4243C6117715c157f7';
    const balance = await client.getBalance({ address });
    console.log(`Wallet: ${address}`);
    console.log(`Balance: ${formatEther(balance)} ETH`);
}

checkBalance();
