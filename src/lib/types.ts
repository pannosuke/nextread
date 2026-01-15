export interface Book {
  id: string;
  abs_id: string;
  title: string;
  subtitle?: string;
  author_name?: string;
  narrator?: string;
  series?: string;
  series_sequence?: number;
  genres: string[];
  tags: string[];
  description?: string;
  cover_path?: string;
  duration: number;
  is_finished: boolean;
  progress: number;
  date_added?: string;
  finished_at?: string;
  has_audio: boolean;
  ebook_format?: string;
  last_update?: number;
  rating?: number;
}

export interface Author {
  id: string;
  abs_id?: string;
  name: string;
  description?: string;
  image_path?: string;
  book_count: number;
  rating?: number;
  finished_count?: number;
  last_read_title?: string;
  last_read_date?: string;
}

export interface Stats {
  totalBooks: number;
  finishedBooks: number;
  unfinishedBooks: number;
  ratedBooks: number;
  totalAuthors: number;
  ratedAuthors: number;
}

export interface Recommendation {
  book: Book;
  score: number;
  reasons: string[];
}

export interface RecommendationResponse {
  recommendation: Recommendation | null;
  alternatives: Recommendation[];
  message?: string;
}
