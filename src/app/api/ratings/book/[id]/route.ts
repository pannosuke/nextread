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

    // Validate rating (0.5 increments from 0.5 to 5)
    if (rating !== null) {
      const isValidHalfStar = rating >= 0.5 && rating <= 5 && (rating * 2) === Math.round(rating * 2);
      if (!isValidHalfStar) {
        return NextResponse.json(
          { error: 'Rating must be between 0.5 and 5 in 0.5 increments' },
          { status: 400 }
        );
      }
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
