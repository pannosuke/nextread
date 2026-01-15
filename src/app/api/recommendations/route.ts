import { NextRequest, NextResponse } from 'next/server';
import { skipBook, clearSkippedBooks, getAllBooks } from '@/lib/db';
import { getRecommendations } from '@/lib/recommendations';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '10');

    // Get all unfinished books to check if we have any
    const allBooks = getAllBooks(true);
    const unfinishedBooks = allBooks.filter(b => !b.is_finished);

    // Get scored recommendations using shared algorithm
    const scoredBooks = getRecommendations({ limit });

    if (scoredBooks.length === 0) {
      return NextResponse.json({
        recommendation: null,
        alternatives: [],
        message: unfinishedBooks.length === 0
          ? 'No unread books in your library'
          : 'All unread books have been skipped. Clear skipped books to see recommendations.',
      });
    }

    // Get top recommendation and alternatives
    const topRecommendation = scoredBooks[0];
    const alternatives = scoredBooks.slice(1, limit);

    // Add a default reason if none
    if (topRecommendation.reasons.length === 0) {
      topRecommendation.reasons.push('From your unread backlog');
    }

    return NextResponse.json({
      recommendation: {
        book: topRecommendation.book,
        score: Math.round(topRecommendation.score * 100) / 100,
        reasons: topRecommendation.reasons,
      },
      alternatives: alternatives.map(a => ({
        book: a.book,
        score: Math.round(a.score * 100) / 100,
        reasons: a.reasons.length > 0 ? a.reasons : ['From your unread backlog'],
      })),
    });
  } catch (error) {
    console.error('Error getting recommendations:', error);
    return NextResponse.json(
      { error: 'Failed to get recommendations', details: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, bookId } = body;

    if (action === 'skip' && bookId) {
      skipBook(bookId);
      return NextResponse.json({ success: true, action: 'skipped', bookId });
    }

    if (action === 'clearSkipped') {
      clearSkippedBooks();
      return NextResponse.json({ success: true, action: 'cleared' });
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error processing recommendation action:', error);
    return NextResponse.json(
      { error: 'Failed to process action', details: String(error) },
      { status: 500 }
    );
  }
}
