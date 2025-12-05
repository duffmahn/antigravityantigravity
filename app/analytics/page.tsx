'use client';

import { MarketOverview } from '@/components/analytics/MarketOverview';
import { HookList } from '@/components/analytics/HookList';
import { StablecoinOverview } from '@/components/analytics/StablecoinOverview';
import { VolatilityDisplay } from '@/components/analytics/VolatilityDisplay';
import { LVREstimator } from '@/components/analytics/LVREstimator';
import { ProfitablePools } from '@/components/analytics/ProfitablePools';
import { YieldForecaster } from '@/components/analytics/YieldForecaster';

export default function AnalyticsPage() {
    return (
        <div className="flex flex-col gap-8">
            <h1 className="text-3xl font-bold">Analytics</h1>
            <p className="text-gray-400">
                Market data powered by DeFi Llama.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <MarketOverview />
                <StablecoinOverview />
                <VolatilityDisplay />
                <LVREstimator />
                <ProfitablePools />
                <YieldForecaster />
            </div>

            <div className="flex flex-col gap-4">
                <h2 className="text-2xl font-bold">Uniswap v4 Hook Explorer</h2>
                <p className="text-gray-400">
                    Discover experimental hooks for yield generation and risk management.
                </p>
                <HookList />
            </div>
        </div>
    );
}
