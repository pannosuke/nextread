import { NextRequest, NextResponse } from 'next/server';
import { setAuthorRating, removeAuthorRating, getAuthorById, getAuthorByName } from '@/lib/db';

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

    // Check author exists (by ID or name)
    let author = getAuthorById(id);
    if (!author) {
      const decodedName = decodeURIComponent(id);
      author = getAuthorByName(decodedName);
    }

    if (!author) {
      return NextResponse.json(
        { error: 'Author not found' },
        { status: 404 }
      );
    }

    if (rating === null) {
      removeAuthorRating(author.id);
    } else {
      setAuthorRating(author.id, rating);
    }

    return NextResponse.json({ success: true, authorId: author.id, rating });
  } catch (error) {
    console.error('Error setting author rating:', error);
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

    // Check author exists (by ID or name)
    let author = getAuthorById(id);
    if (!author) {
      const decodedName = decodeURIComponent(id);
      author = getAuthorByName(decodedName);
    }

    if (author) {
      removeAuthorRating(author.id);
    }

    return NextResponse.json({ success: true, authorId: id });
  } catch (error) {
    console.error('Error removing author rating:', error);
    return NextResponse.json(
      { error: 'Failed to remove rating', details: String(error) },
      { status: 500 }
    );
  }
}
