'use client';

import { useAccount } from 'wagmi';
import { WalletBalance } from '@/components/dashboard/WalletBalance';
import { AavePosition } from '@/components/dashboard/AavePosition';
import { UniswapPositions } from '@/components/dashboard/UniswapPositions';
import { ChainMonitor } from '@/components/dashboard/ChainMonitor';
import { Watchlist } from '@/components/dashboard/Watchlist';
import { DeFiSaverWallet } from '@/components/dashboard/DeFiSaverWallet';
import { EigenPodView } from '@/components/dashboard/EigenPodView';
import { SystemStatus } from '@/components/dashboard/SystemStatus';
import ActiveStrategies from '@/components/dashboard/ActiveStrategies';
import RecipeBuilder from '@/components/dashboard/RecipeBuilder';
import { StatCard } from '@/components/ui/StatCard';
import { Activity, Wallet, Layers, AlertTriangle } from 'lucide-react';
import { useState } from 'react';

export default function Dashboard() {
    const { address: connectedAddress, isConnected } = useAccount();
    const [watchedAddress, setWatchedAddress] = useState<string | null>(null);

    // Use watched address if selected, otherwise use connected wallet
    // Default to a demo address if neither is present (for "Read Only" mode)
    const activeAddress = watchedAddress || connectedAddress || '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

    return (
        <div className="space-y-6">
            {/* ... existing header & stats ... */}

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column: Assets & Chain Info */}
                <div className="space-y-6">
                    <SystemStatus />
                    <WalletBalance address={activeAddress as `0x${string}`} />
                    <ChainMonitor />
                </div>

                {/* Middle & Right Columns: Positions & Builder */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        {/* Active Strategies */}
                        <ActiveStrategies />

                        {/* Recipe Builder (New) */}
                        <RecipeBuilder />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <AavePosition address={activeAddress as `0x${string}`} />
                        <EigenPodView />
                    </div>
                    <UniswapPositions address={activeAddress as `0x${string}`} />
                </div>
            </div>
        </div>
    );
}
