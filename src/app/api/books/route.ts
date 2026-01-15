import { NextRequest, NextResponse } from 'next/server';
import { getAllBooks, getStats } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const filter = searchParams.get('filter'); // 'all', 'unread', 'finished'
    const search = searchParams.get('search');
    const sortBy = searchParams.get('sortBy') || 'title'; // 'title', 'author', 'rating', 'progress', 'date_added'
    const sortOrder = searchParams.get('sortOrder') || 'asc';

    let books = getAllBooks(filter !== 'unread');

    // Apply finished filter
    if (filter === 'finished') {
      books = books.filter(b => b.is_finished);
    } else if (filter === 'unread') {
      books = books.filter(b => !b.is_finished);
    }

    // Apply search
    if (search) {
      const searchLower = search.toLowerCase();
      books = books.filter(b =>
        b.title.toLowerCase().includes(searchLower) ||
        b.author_name?.toLowerCase().includes(searchLower) ||
        b.series?.toLowerCase().includes(searchLower)
      );
    }

    // Apply sorting
    books.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'title':
          comparison = a.title.localeCompare(b.title);
          break;
        case 'author':
          comparison = (a.author_name || '').localeCompare(b.author_name || '');
          break;
        case 'rating':
          comparison = (b.rating || 0) - (a.rating || 0);
          break;
        case 'progress':
          comparison = b.progress - a.progress;
          break;
        case 'date_added':
          comparison = new Date(b.date_added || 0).getTime() - new Date(a.date_added || 0).getTime();
          break;
        default:
          comparison = a.title.localeCompare(b.title);
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });

    const stats = getStats();

    return NextResponse.json({ books, stats });
  } catch (error) {
    console.error('Error fetching books:', error);
    return NextResponse.json(
      { error: 'Failed to fetch books', details: String(error) },
      { status: 500 }
    );
  }
}
