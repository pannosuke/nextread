import { NextRequest, NextResponse } from 'next/server';
import { getCurrentlyReading, markBookAsFinished, getAuthorByName, getNextInSeries } from '@/lib/db';
import { getSomethingDifferent, getSimilarBook, getRecommendations } from '@/lib/recommendations';

export async function GET() {
  try {
    const book = getCurrentlyReading();

    if (!book) {
      return NextResponse.json({
        book: null,
        author: null,
        nextInSeries: null,
        upNext: null,
        orTryThis: null
      });
    }

    // Fetch author info if book has an author
    let author = null;
    if (book.author_name) {
      author = getAuthorByName(book.author_name);
    }

    // Get next book in series if applicable
    let nextInSeries = null;
    if (book.series && book.series_sequence) {
      nextInSeries = getNextInSeries(book.series, book.series_sequence);
    }

    // Get the main "What's Next?" recommendation to exclude from sidebar
    const mainRecommendations = getRecommendations({
      excludeBookIds: [book.id],
      currentlyReadingSeries: book.series,
      limit: 1,
    });
    const mainRec = mainRecommendations[0]?.book || null;

    // Up Next: Either next in series, or a similar book (same author/genre)
    let upNext = nextInSeries;
    if (!upNext) {
      // Find a book similar to what they're currently reading
      const similar = getSimilarBook(book, null, mainRec);
      upNext = similar?.book || null;
    }

    // Or Try This: Something different from current book AND different from Up Next
    const excludeIds = [book.id];
    if (upNext) excludeIds.push(upNext.id);
    if (mainRec) excludeIds.push(mainRec.id);

    const differentRecs = getSomethingDifferent(book, upNext, 1);
    let orTryThis = differentRecs[0]?.book || null;

    // If orTryThis is same as mainRec, try to get another one
    if (orTryThis && mainRec && orTryThis.id === mainRec.id) {
      const moreRecs = getSomethingDifferent(book, upNext, 2);
      orTryThis = moreRecs[1]?.book || null;
    }

    return NextResponse.json({
      book,
      author,
      nextInSeries,
      upNext,
      orTryThis
    });
  } catch (error) {
    console.error('Error fetching currently reading:', error);
    return NextResponse.json(
      { error: 'Failed to fetch currently reading', details: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, bookId } = body;

    if (action === 'markFinished' && bookId) {
      markBookAsFinished(bookId);
      return NextResponse.json({ success: true, bookId });
    }

    return NextResponse.json(
      { error: 'Invalid action' },
      { status: 400 }
    );
  } catch (error) {
    console.error('Error updating currently reading:', error);
    return NextResponse.json(
      { error: 'Failed to update', details: String(error) },
      { status: 500 }
    );
  }
}
