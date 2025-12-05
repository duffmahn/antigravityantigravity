'use client';

import { Bot, Play, Settings, Terminal, Square } from 'lucide-react';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';

export default function StrategiesPage() {
    const [status, setStatus] = useState('stopped');
    const [loading, setLoading] = useState(false);

    const fetchStatus = async () => {
        try {
            const res = await fetch('/api/hummingbot');
            const data = await res.json();
            setStatus(data.status);
        } catch (error) {
            console.error('Failed to fetch bot status', error);
        }
    };

    useEffect(() => {
        fetchStatus();
        const interval = setInterval(fetchStatus, 5000);
        return () => clearInterval(interval);
    }, []);

    const toggleBot = async () => {
        setLoading(true);
        const action = status === 'running' ? 'stop' : 'start';
        try {
            const res = await fetch('/api/hummingbot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action }),
            });

            if (!res.ok) throw new Error('Failed to toggle bot');

            const data = await res.json();
            toast.success(data.message);
            await fetchStatus();
        } catch (error) {
            console.error('Failed to toggle bot', error);
            toast.error('Failed to update bot status');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex flex-col gap-8">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Strategies</h1>
                    <p className="text-gray-400 mb-6">
                        Hummingbot is an open-source framework for building high-frequency trading bots.
                        This integration allows you to control a local instance directly from this dashboard.
                        <br /><br />
                        To get started, ensure your local Hummingbot instance is running with the API enabled.
                        Then, use the controls above to start or stop your &quot;pure_market_making&quot; strategy.
                    </p>
                </div>
                <button
                    onClick={toggleBot}
                    disabled={loading}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${status === 'running'
                        ? 'bg-red-500/10 text-red-500 hover:bg-red-500/20'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                >
                    {status === 'running' ? <Square size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                    {loading ? 'Processing...' : status === 'running' ? 'Stop Instance' : 'Start Instance'}
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Bots */}
                <div className="lg:col-span-2 flex flex-col gap-6">
                    <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
                        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                            <ActivityIcon active={status === 'running'} /> Active Instances
                        </h3>

                        {status === 'running' ? (
                            <div className="flex flex-col gap-4">
                                <div className="p-4 bg-gray-950 rounded-lg border border-gray-800 flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-green-500/10 text-green-500 rounded-lg">
                                            <Bot size={24} />
                                        </div>
                                        <div>
                                            <div className="font-bold">Pure Market Making</div>
                                            <div className="text-xs text-green-400">Running • Uptime: 1h 2m</div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="font-mono text-sm">ETH-USDC</div>
                                        <div className="text-xs text-gray-500">Uniswap v3</div>
                                    </div>
                                </div>

                                {/* Mock Logs */}
                                <div className="bg-black rounded-lg p-4 font-mono text-xs text-gray-400 h-48 overflow-y-auto border border-gray-800">
                                    <div className="text-green-500">[INFO] Market initialized. Ready to trade.</div>
                                    <div className="text-blue-400">[INFO] Placing bid order: 1.5 ETH @ 1850.00 USDC</div>
                                    <div className="text-red-400">[INFO] Placing ask order: 1.5 ETH @ 1855.00 USDC</div>
                                    <div>[INFO] Waiting for order fills...</div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-12 text-gray-500 gap-4 border-2 border-dashed border-gray-800 rounded-lg">
                                <Bot size={48} className="opacity-50" />
                                <p>No Hummingbot instances running.</p>
                                <p className="text-sm">Click &quot;Start Instance&quot; to launch a demo strategy.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-col gap-6">
                    <div className="p-6 rounded-xl bg-gray-900 border border-gray-800">
                        <h3 className="text-xl font-semibold mb-4">Quick Actions</h3>
                        <div className="flex flex-col gap-3">
                            <button className="flex items-center gap-3 p-3 rounded-lg bg-gray-950 hover:bg-gray-800 transition-colors text-left">
                                <div className="p-2 bg-green-500/10 text-green-500 rounded-lg">
                                    <Play size={20} />
                                </div>
                                <div>
                                    <div className="font-medium">New Strategy</div>
                                    <div className="text-xs text-gray-500">Create a new config</div>
                                </div>
                            </button>
                            <button className="flex items-center gap-3 p-3 rounded-lg bg-gray-950 hover:bg-gray-800 transition-colors text-left">
                                <div className="p-2 bg-purple-500/10 text-purple-500 rounded-lg">
                                    <Terminal size={20} />
                                </div>
                                <div>
                                    <div className="font-medium">Terminal</div>
                                    <div className="text-xs text-gray-500">View logs & output</div>
                                </div>
                            </button>
                            <button className="flex items-center gap-3 p-3 rounded-lg bg-gray-950 hover:bg-gray-800 transition-colors text-left">
                                <div className="p-2 bg-gray-500/10 text-gray-500 rounded-lg">
                                    <Settings size={20} />
                                </div>
                                <div>
                                    <div className="font-medium">Settings</div>
                                    <div className="text-xs text-gray-500">Global config</div>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function ActivityIcon({ active }: { active: boolean }) {
    return (
        <div className="relative flex h-3 w-3">
            {active && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>}
            <span className={`relative inline-flex rounded-full h-3 w-3 ${active ? 'bg-green-500' : 'bg-gray-500'}`}></span>
        </div>
    );
}
