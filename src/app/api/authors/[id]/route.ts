import { NextRequest, NextResponse } from 'next/server';
import { getAuthorById, getAuthorByName, getBooksByAuthor } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Try to find by ID first, then by name (URL-decoded)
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

    // Get all books by this author
    const books = getBooksByAuthor(author.name);

    return NextResponse.json({ author, books });
  } catch (error) {
    console.error('Error fetching author:', error);
    return NextResponse.json(
      { error: 'Failed to fetch author', details: String(error) },
      { status: 500 }
    );
  }
}
