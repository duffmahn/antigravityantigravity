import { NextResponse } from 'next/server';
import { getBotState, saveBotState, BotState } from '@/lib/store';

export async function GET() {
    const state = getBotState();
    const uptime = state.status === 'running' && state.startTime
        ? Math.floor((Date.now() - state.startTime) / 1000)
        : 0;

    return NextResponse.json({
        status: state.status,
        strategy: state.strategy,
        uptime,
    });
}

export async function POST(request: Request) {
    const body = await request.json();
    const { action, strategy } = body;
    const currentState = getBotState();

    if (action === 'start') {
        const newState: BotState = {
            status: 'running',
            strategy: strategy || 'pure_market_making', // Reverted to original logic for strategy, as the provided snippet was malformed.
            startTime: Date.now(),
            watchedAddresses: currentState.watchedAddresses, // Added this line to preserve watchedAddresses
        };
        saveBotState(newState);
        return NextResponse.json({ message: 'Bot started', status: newState.status });
    }

    if (action === 'stop') {
        const newState: BotState = {
            status: 'stopped',
            strategy: null,
            startTime: null,
            watchedAddresses: currentState.watchedAddresses
        };
        saveBotState(newState);
        return NextResponse.json({ message: 'Bot stopped', status: newState.status });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
