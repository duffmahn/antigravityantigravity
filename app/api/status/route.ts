import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function GET() {
    try {
        const filePath = path.join(process.cwd(), 'data', 'system_status.json');

        // Check if file exists
        try {
            await fs.access(filePath);
        } catch {
            return NextResponse.json({
                status: "Offline",
                message: "System is not running.",
                step: 0,
                total_steps: 4
            });
        }

        const data = await fs.readFile(filePath, 'utf-8');
        return NextResponse.json(JSON.parse(data));
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch status' }, { status: 500 });
    }
}
