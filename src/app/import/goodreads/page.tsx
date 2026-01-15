'use client';

import { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, BookOpen, Users, Star, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

interface ImportResult {
  success: boolean;
  booksImported: number;
  ratingsImported: number;
  authorsImported: number;
  skippedExisting: number;
  errors: string[];
}

interface GoodreadsStats {
  totalBooks: number;
  booksWithRatings: number;
  uniqueAuthors: number;
}

export default function GoodreadsImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<GoodreadsStats | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch existing stats on mount
  useState(() => {
    fetch('/api/import/goodreads')
      .then(res => res.json())
      .then(data => {
        if (!data.error) {
          setStats(data);
        }
      })
      .catch(() => {});
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.csv')) {
        setError('Please select a CSV file');
        setFile(null);
        return;
      }
      setFile(selectedFile);
      setError(null);
      setResult(null);
    }
  };

  const handleImport = async () => {
    if (!file) return;

    setImporting(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/import/goodreads', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Import failed');
      }

      setResult(data);

      // Refresh stats after import
      const statsResponse = await fetch('/api/import/goodreads');
      const statsData = await statsResponse.json();
      if (!statsData.error) {
        setStats(statsData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      if (!droppedFile.name.endsWith('.csv')) {
        setError('Please select a CSV file');
        return;
      }
      setFile(droppedFile);
      setError(null);
      setResult(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/"
          className="p-2 rounded-md hover:bg-card-hover text-muted hover:text-foreground"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Import from Goodreads</h1>
          <p className="text-muted text-sm">
            Import your read books and ratings to improve recommendations
          </p>
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-card rounded-lg p-4 border border-border">
        <h2 className="font-semibold mb-2">How to export your Goodreads data:</h2>
        <ol className="list-decimal list-inside space-y-1 text-sm text-muted">
          <li>Go to <a href="https://www.goodreads.com/review/import" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">goodreads.com/review/import</a></li>
          <li>Click &quot;Export Library&quot; at the top of the page</li>
          <li>Wait for the export to complete (you&apos;ll receive an email)</li>
          <li>Download the CSV file and upload it here</li>
        </ol>
        <p className="mt-3 text-sm text-muted">
          Only books marked as &quot;read&quot; will be imported. Your ratings will be used to enhance recommendation scoring.
        </p>
      </div>

      {/* Current Stats */}
      {stats && stats.totalBooks > 0 && (
        <div className="bg-card rounded-lg p-4 border border-border">
          <h2 className="font-semibold mb-3">Currently Imported</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-accent" />
              <div>
                <div className="text-lg font-semibold">{stats.totalBooks}</div>
                <div className="text-xs text-muted">Books</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 text-yellow-500" />
              <div>
                <div className="text-lg font-semibold">{stats.booksWithRatings}</div>
                <div className="text-xs text-muted">Rated</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-500" />
              <div>
                <div className="text-lg font-semibold">{stats.uniqueAuthors}</div>
                <div className="text-xs text-muted">Authors</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload Area */}
      <div
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          file ? 'border-accent bg-accent/5' : 'border-border hover:border-muted'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          className="hidden"
        />

        {file ? (
          <div className="space-y-3">
            <FileText className="w-12 h-12 mx-auto text-accent" />
            <div>
              <p className="font-medium">{file.name}</p>
              <p className="text-sm text-muted">
                {(file.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              onClick={() => {
                setFile(null);
                setResult(null);
                if (fileInputRef.current) {
                  fileInputRef.current.value = '';
                }
              }}
              className="text-sm text-muted hover:text-foreground"
            >
              Choose different file
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <Upload className="w-12 h-12 mx-auto text-muted" />
            <div>
              <p className="font-medium">Drop your Goodreads CSV here</p>
              <p className="text-sm text-muted">or click to browse</p>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 bg-accent text-white rounded-md hover:bg-accent/90"
            >
              Select File
            </button>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-red-500">Import Error</p>
            <p className="text-sm text-muted">{error}</p>
          </div>
        </div>
      )}

      {/* Success Result */}
      {result && result.success && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium text-emerald-500">Import Complete</p>
              <div className="mt-2 grid grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-2xl font-bold">{result.booksImported}</span>
                  <p className="text-muted">Books imported</p>
                </div>
                <div>
                  <span className="text-2xl font-bold">{result.ratingsImported}</span>
                  <p className="text-muted">Ratings imported</p>
                </div>
                <div>
                  <span className="text-2xl font-bold">{result.authorsImported}</span>
                  <p className="text-muted">Authors added</p>
                </div>
                <div>
                  <span className="text-2xl font-bold">{result.skippedExisting}</span>
                  <p className="text-muted">Already in library</p>
                </div>
              </div>
              {result.errors.length > 0 && (
                <div className="mt-3 text-sm">
                  <p className="text-muted">
                    {result.errors.length} book(s) had issues during import
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Import Button */}
      {file && !result && (
        <button
          onClick={handleImport}
          disabled={importing}
          className="w-full py-3 bg-accent text-white rounded-lg font-medium hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {importing ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Importing...
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              Import Goodreads Data
            </>
          )}
        </button>
      )}

      {/* Import Another */}
      {result && (
        <button
          onClick={() => {
            setFile(null);
            setResult(null);
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
            }
          }}
          className="w-full py-3 border border-border rounded-lg font-medium hover:bg-card-hover"
        >
          Import Another File
        </button>
      )}
    </div>
  );
}
