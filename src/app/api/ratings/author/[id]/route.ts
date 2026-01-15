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

    // Validate rating
    if (rating !== null && (rating < 1 || rating > 5)) {
      return NextResponse.json(
        { error: 'Rating must be between 1 and 5' },
        { status: 400 }
      );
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
