import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'hummingbot_store.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

export interface BotState {
    status: 'running' | 'stopped' | 'error';
    strategy: string | null;
    startTime: number | null;
    watchedAddresses: string[];
}

const DEFAULT_STATE: BotState = {
    status: 'stopped',
    strategy: null,
    startTime: null,
    watchedAddresses: [],
};

export function getBotState(): BotState {
    try {
        if (!fs.existsSync(STORE_FILE)) {
            console.log('Store file not found, returning default state');
            return DEFAULT_STATE;
        }
        const data = fs.readFileSync(STORE_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Failed to read bot state:', error);
        return DEFAULT_STATE;
    }
}

export function saveBotState(state: BotState): void {
    try {
        console.log('Saving bot state:', JSON.stringify(state, null, 2));
        fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2));
    } catch (error) {
        console.error('Failed to save bot state:', error);
    }
}
