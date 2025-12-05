import React, { useState, useEffect } from 'react';
import axios from 'axios';
import MetricCard from './MetricCard';
import LearningChart from './LearningChart';
import ThetaGammaChart from './ThetaGammaChart';
import PnLChart from './PnLChart';
import HookMonitor from './HookMonitor';
import { Activity, DollarSign, TrendingUp, AlertTriangle, RefreshCw } from 'lucide-react';

const API_URL = 'http://localhost:3001/api';

export default function Dashboard() {
    const [status, setStatus] = useState(null);
    const [market, setMarket] = useState(null);
    const [journal, setJournal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [lastUpdate, setLastUpdate] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    const [history, setHistory] = useState([]);

    const fetchData = async () => {
        try {
            const [statusRes, marketRes, journalRes, historyRes] = await Promise.all([
                axios.get(`${API_URL}/status`),
                axios.get(`${API_URL}/market`),
                axios.get(`${API_URL}/journal`),
                axios.get(`${API_URL}/history`)
            ]);
            setStatus(statusRes.data);
            setMarket(marketRes.data);
            setJournal(journalRes.data);
            setHistory(historyRes.data.reverse()); // Newest first
            setLastUpdate(new Date());
        } catch (e) {
            console.error("Error fetching data:", e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        await fetchData();
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 10000); // Poll every 10s
        return () => clearInterval(interval);
    }, []);

    if (loading) return <div className="p-10 text-center">Loading Command Center...</div>;

    const lastTrade = journal?.trades[journal.trades.length - 1];
    const pnlColor = market?.pnl >= 0 ? 'text-green-400' : 'text-red-400';

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
                        DeFi Command Center
                    </h1>
                    {lastUpdate && (
                        <p className="text-xs text-gray-500 mt-1">
                            Last updated: {lastUpdate.toLocaleTimeString()}
                        </p>
                    )}
                </div>
                <div className="flex items-center space-x-4">
                    <button
                        onClick={handleRefresh}
                        disabled={refreshing}
                        className="p-2 rounded-lg bg-gray-800 border border-gray-700 hover:border-gray-600 transition-colors disabled:opacity-50"
                    >
                        <RefreshCw className={`w-5 h-5 text-gray-400 ${refreshing ? 'animate-spin' : ''}`} />
                    </button>
                    <div className="flex items-center space-x-2">
                        <div className={`w-3 h-3 rounded-full ${status?.status === 'ONLINE' ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
                        <span className="text-sm font-mono">{status?.status || 'OFFLINE'}</span>
                    </div>
                </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <MetricCard
                    title="Portfolio Value"
                    value={`$${market?.portfolioValue.toFixed(2)}`}
                    subValue={`Ξ${(market?.currentValueETH || 0).toFixed(4)}`}
                    icon={<DollarSign className="w-5 h-5 text-blue-400" />}
                />
                <MetricCard
                    title="PnL (Total)"
                    value={`${market?.pnl >= 0 ? '+' : ''}$${market?.pnl.toFixed(2)}`}
                    subValue={`Ξ${(market?.pnlETH || 0).toFixed(4)}`}
                    icon={<TrendingUp className={`w-5 h-5 ${pnlColor}`} />}
                    color={pnlColor}
                    trend={market?.pnl >= 0 ? 'up' : 'down'}
                />
                <MetricCard
                    title="Current Price"
                    value={`$${market?.price.toFixed(2)}`}
                    icon={<Activity className="w-5 h-5 text-purple-400" />}
                />
                <MetricCard
                    title="Total Trades"
                    value={journal?.performance.totalTrades}
                    subValue={`${journal?.trades ? journal.trades.length : 0} events`}
                    icon={<AlertTriangle className="w-5 h-5 text-yellow-400" />}
                />
                <MetricCard
                    title="Secured Reserve"
                    value={`$${(journal?.reserve || 0).toFixed(2)}`}
                    subValue="Profit Taken"
                    icon={<DollarSign className="w-5 h-5 text-green-400" />}
                />
            </div>

            {/* Main Content */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left: Charts & History */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Learning Curve */}
                    <LearningChart />

                    {/* Hook System Monitor */}
                    <HookMonitor />

                    {/* Theta/Gamma Analysis */}
                    <ThetaGammaChart />

                    <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700">
                        <h2 className="text-xl font-semibold mb-4">Equity Curve</h2>
                        <PnLChart trades={journal?.trades} />
                    </div>

                    {/* Run History Table */}
                    <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700">
                        <h2 className="text-xl font-semibold mb-4">Run History (Hall of Fame)</h2>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left text-gray-400">
                                <thead className="text-xs text-gray-500 uppercase bg-gray-700">
                                    <tr>
                                        <th className="px-4 py-2">Date</th>
                                        <th className="px-4 py-2">Strategy</th>
                                        <th className="px-4 py-2">Duration</th>
                                        <th className="px-4 py-2">Trades</th>
                                        <th className="px-4 py-2">PnL</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {history.length === 0 ? (
                                        <tr><td colSpan="5" className="px-4 py-4 text-center">No history recorded yet.</td></tr>
                                    ) : (
                                        history.map((run) => (
                                            <tr key={run.id} className="border-b border-gray-700 hover:bg-gray-700/50">
                                                <td className="px-4 py-2">{new Date(run.timestamp).toLocaleString()}</td>
                                                <td className="px-4 py-2 font-medium text-white">{run.strategy}</td>
                                                <td className="px-4 py-2">{run.duration}</td>
                                                <td className="px-4 py-2">{run.trades}</td>
                                                <td className={`px-4 py-2 font-bold ${run.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                                    {run.pnl >= 0 ? '+' : ''}${run.pnl.toFixed(2)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Right: Activity */}
                <div className="space-y-6">
                    <div className="bg-gray-800 p-4 rounded-xl shadow-lg border border-gray-700 h-96 overflow-y-auto">
                        <h2 className="text-xl font-semibold mb-4">Activity Log</h2>
                        <div className="space-y-2">
                            {journal?.trades.slice().reverse().map((trade, i) => (
                                <div key={i} className="text-sm border-b border-gray-700 pb-2">
                                    <div className="flex justify-between text-gray-400 text-xs">
                                        <span>{new Date(trade.timestamp).toLocaleTimeString()}</span>
                                        <span>${trade.price.toFixed(2)}</span>
                                    </div>
                                    <div className="font-medium text-white">
                                        {trade.action.replace('_', ' ')}
                                    </div>
                                    {trade.details && (
                                        <div className="text-xs text-gray-500 truncate">
                                            {JSON.stringify(trade.details)}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
