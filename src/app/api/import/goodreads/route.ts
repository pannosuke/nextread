import { NextRequest, NextResponse } from 'next/server';
import { parseGoodreadsCSV, importGoodreadsBooks } from '@/lib/goodreads';
import { getGoodreadsStats } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // Read the CSV content
    const csvContent = await file.text();

    // Parse the CSV
    const books = parseGoodreadsCSV(csvContent);

    if (books.length === 0) {
      return NextResponse.json(
        { error: 'No valid books found in CSV file' },
        { status: 400 }
      );
    }

    // Import the books
    const result = await importGoodreadsBooks(books);

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error('Error importing Goodreads data:', error);
    return NextResponse.json(
      { error: 'Failed to import Goodreads data', details: String(error) },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const stats = getGoodreadsStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error('Error fetching Goodreads stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch Goodreads stats', details: String(error) },
      { status: 500 }
    );
  }
}
