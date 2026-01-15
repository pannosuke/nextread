import { NextRequest, NextResponse } from 'next/server';
import { markBookAsFinished, setBookRating, getBookById } from '@/lib/db';
import { markBookFinishedInABS } from '@/lib/audiobookshelf';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { bookId, rating } = body;

    if (!bookId) {
      return NextResponse.json(
        { error: 'Book ID is required' },
        { status: 400 }
      );
    }

    // Rating is required - validate it's a valid half-star rating
    if (rating === undefined || rating === null) {
      return NextResponse.json(
        { error: 'Rating is required when marking a book as read' },
        { status: 400 }
      );
    }

    if (typeof rating !== 'number' || rating < 0.5 || rating > 5 || (rating * 2) !== Math.round(rating * 2)) {
      return NextResponse.json(
        { error: 'Rating must be between 0.5 and 5 in 0.5 increments' },
        { status: 400 }
      );
    }

    // Get the book to verify it exists and get the ABS ID
    const book = getBookById(bookId);
    if (!book) {
      return NextResponse.json(
        { error: 'Book not found' },
        { status: 404 }
      );
    }

    // Mark as finished in Audiobookshelf first (reverse sync)
    try {
      await markBookFinishedInABS(book.abs_id);
    } catch (absError) {
      console.error('Failed to sync to Audiobookshelf:', absError);
      // Continue anyway - we'll still update locally
      // User can re-sync later if needed
    }

    // Mark as finished locally
    markBookAsFinished(bookId);

    // Set the rating
    setBookRating(bookId, rating);

    return NextResponse.json({
      success: true,
      bookId,
      rating,
      message: 'Book marked as read and rated'
    });
  } catch (error) {
    console.error('Error marking book as read:', error);
    return NextResponse.json(
      { error: 'Failed to mark book as read', details: String(error) },
      { status: 500 }
    );
  }
}
