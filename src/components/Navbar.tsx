'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Users, Sparkles, Library, RefreshCw, Upload } from 'lucide-react';
import { useState } from 'react';

export function Navbar() {
  const pathname = usePathname();
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const response = await fetch('/api/sync', { method: 'POST' });
      const result = await response.json();
      if (result.error) {
        alert(`Sync failed: ${result.error}`);
      } else {
        const deletedMsg = result.deleted > 0 ? `, removed ${result.deleted} deleted` : '';
        alert(`Synced ${result.synced} books and ${result.authors} authors${deletedMsg}`);
        window.location.reload();
      }
    } catch (error) {
      alert(`Sync error: ${error}`);
    } finally {
      setSyncing(false);
    }
  };

  const navItems = [
    { href: '/', label: 'What\'s Next', icon: Sparkles },
    { href: '/library', label: 'Library', icon: Library },
    { href: '/authors', label: 'Authors', icon: Users },
  ];

  return (
    <nav className="bg-card border-b border-border sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 text-accent font-semibold">
            <BookOpen className="w-6 h-6" />
            <span className="hidden sm:inline">NextRead</span>
          </Link>

          {/* Navigation */}
          <div className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href ||
                (item.href !== '/' && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${
                    isActive
                      ? 'bg-accent/10 text-accent'
                      : 'text-muted hover:text-foreground hover:bg-card-hover'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <Link
              href="/import/goodreads"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm text-muted hover:text-foreground hover:bg-card-hover"
              title="Import from Goodreads"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden md:inline">Import</span>
            </Link>
            <button
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 px-3 py-2 rounded-md text-sm text-muted hover:text-foreground hover:bg-card-hover disabled:opacity-50"
              title="Sync with Audiobookshelf"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">{syncing ? 'Syncing...' : 'Sync'}</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
