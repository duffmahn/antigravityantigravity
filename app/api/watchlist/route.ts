import { NextResponse } from 'next/server';
import { getBotState, saveBotState } from '@/lib/store';

export async function GET() {
    const state = getBotState();
    return NextResponse.json({ addresses: state.watchedAddresses || [] });
}

export async function POST(request: Request) {
    const body = await request.json();
    const { action, address } = body;
    const state = getBotState();
    let newAddresses = state.watchedAddresses || [];

    if (action === 'add') {
        if (!newAddresses.includes(address)) {
            newAddresses.push(address);
        }
    } else if (action === 'remove') {
        newAddresses = newAddresses.filter(a => a !== address);
    }

    saveBotState({ ...state, watchedAddresses: newAddresses });
    return NextResponse.json({ addresses: newAddresses });
}
