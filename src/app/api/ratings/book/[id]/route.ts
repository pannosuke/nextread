import { NextRequest, NextResponse } from 'next/server';
import { setBookRating, removeBookRating, getBookById } from '@/lib/db';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { rating } = body;

    // Validate rating
    if (rating !== null && (rating < 1 || rating > 5)) {
      return NextResponse.json(
        { error: 'Rating must be between 1 and 5' },
        { status: 400 }
      );
    }

    // Check book exists
    const book = getBookById(id);
    if (!book) {
      return NextResponse.json(
        { error: 'Book not found' },
        { status: 404 }
      );
    }

    if (rating === null) {
      removeBookRating(id);
    } else {
      setBookRating(id, rating);
    }

    return NextResponse.json({ success: true, bookId: id, rating });
  } catch (error) {
    console.error('Error setting book rating:', error);
    return NextResponse.json(
      { error: 'Failed to set rating', details: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    removeBookRating(id);
    return NextResponse.json({ success: true, bookId: id });
  } catch (error) {
    console.error('Error removing book rating:', error);
    return NextResponse.json(
      { error: 'Failed to remove rating', details: String(error) },
      { status: 500 }
    );
  }
}
