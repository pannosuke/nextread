import { NextResponse } from 'next/server';
import { syncLibrary } from '@/lib/audiobookshelf';

export async function POST() {
  try {
    const result = await syncLibrary();
    return NextResponse.json(result);
  } catch (error) {
    console.error('Sync error:', error);
    return NextResponse.json(
      { error: 'Failed to sync library', details: String(error) },
      { status: 500 }
    );
  }
}

export async function GET() {
  // Allow GET for easy testing
  return POST();
}
