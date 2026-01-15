import { NextRequest, NextResponse } from 'next/server';
import { getAllAuthors } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search');
    const sortBy = searchParams.get('sortBy') || 'name'; // 'name', 'rating', 'book_count', 'finished_count'
    const sortOrder = searchParams.get('sortOrder') || 'asc';

    let authors = getAllAuthors();

    // Apply search
    if (search) {
      const searchLower = search.toLowerCase();
      authors = authors.filter(a => a.name.toLowerCase().includes(searchLower));
    }

    // Apply sorting
    authors.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'rating':
          comparison = (b.rating || 0) - (a.rating || 0);
          break;
        case 'book_count':
          comparison = b.book_count - a.book_count;
          break;
        case 'finished_count':
          comparison = (b.finished_count || 0) - (a.finished_count || 0);
          break;
        default:
          comparison = a.name.localeCompare(b.name);
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });

    return NextResponse.json({ authors });
  } catch (error) {
    console.error('Error fetching authors:', error);
    return NextResponse.json(
      { error: 'Failed to fetch authors', details: String(error) },
      { status: 500 }
    );
  }
}
