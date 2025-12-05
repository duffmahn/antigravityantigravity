import { createPublicClient, http } from 'viem';

export class MempoolWatcher {
    constructor(client, poolAddress) {
        this.client = client;
        this.poolAddress = poolAddress;
        this.pendingTxs = [];
        this.isWatching = false;
    }

    async start() {
        if (this.isWatching) return;
        this.isWatching = true;
        console.log("🔮 Mempool Watcher: Started gazing into the future...");

        this.unwatch = this.client.watchPendingTransactions({
            onTransactions: async (hashes) => {
                for (const hash of hashes) {
                    try {
                        const tx = await this.client.getTransaction({ hash });
                        if (tx && tx.to && tx.to.toLowerCase() === this.poolAddress.toLowerCase()) {
                            console.log(`\n🔮 PENDING INTERACTION: ${hash}`);
                            console.log(`   From: ${tx.from}`);
                            console.log(`   Value: ${tx.value}`);

                            this.pendingTxs.push({
                                hash,
                                timestamp: Date.now(),
                                value: tx.value
                            });

                            // Keep only recent
                            if (this.pendingTxs.length > 50) this.pendingTxs.shift();
                        }
                    } catch (e) {
                        // Tx might be mined already or not found
                    }
                }
            }
        });
    }

    stop() {
        if (this.unwatch) {
            this.unwatch();
            this.isWatching = false;
            console.log("🔮 Mempool Watcher: Stopped.");
        }
    }

    getPendingCount(windowMs = 10000) {
        const now = Date.now();
        return this.pendingTxs.filter(tx => now - tx.timestamp < windowMs).length;
    }
}
