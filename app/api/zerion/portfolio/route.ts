import { NextResponse } from 'next/server';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const address = searchParams.get('address');

    if (!address) {
        return NextResponse.json({ error: 'Address required' }, { status: 400 });
    }

    const apiKey = process.env.ZERION_API_KEY;
    if (!apiKey) {
        return NextResponse.json({ error: 'Zerion API Key not configured' }, { status: 500 });
    }

    try {
        const response = await fetch(`https://api.zerion.io/v1/wallets/${address}/positions?filter[chain_ids]=ethereum&currency=usd`, {
            headers: {
                'accept': 'application/json',
                'authorization': `Basic ${Buffer.from(apiKey + ':').toString('base64')}`
            }
        });

        if (!response.ok) {
            return NextResponse.json({ error: 'Zerion API error' }, { status: response.status });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
