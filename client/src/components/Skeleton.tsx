import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface PageSkeletonProps {
  cards?: number;
  rows?: number;
  className?: string;
}

export const PageSkeleton: React.FC<PageSkeletonProps> = ({ cards = 4, rows = 6, className = '' }) => {
  const isEss = typeof window !== 'undefined' && window.location.pathname.startsWith('/app');
  if (isEss) {
    return (
      <div className={`space-y-3 ${className}`}>
        {Array.from({ length: Math.min(rows, 5) }).map((_, idx) => (
          <div key={idx} className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2.5 animate-pulse">
            <div className="flex items-center justify-between gap-3">
              <div className="h-3.5 w-36 rounded bg-slate-200" />
              <div className="h-5 w-16 rounded-full bg-slate-100" />
            </div>
            <div className="h-2.5 w-3/4 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`space-y-6 ${className}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56 max-w-[70%]" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>

      {cards > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: cards }).map((_, index) => (
            <Card key={index}>
              <CardContent className="p-4 space-y-2.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-6 w-14" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-9 w-full sm:w-64 rounded-lg" />
            <Skeleton className="h-9 w-44 rounded-lg" />
          </div>
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="border-b border-border bg-muted/40 px-4 py-3 flex items-center gap-4">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-24 hidden sm:block" />
              <Skeleton className="h-3 w-16 ml-auto" />
            </div>
            <div className="divide-y divide-border">
              {Array.from({ length: rows }).map((_, index) => (
                <div key={index} className="px-4 py-3.5 flex items-center gap-4">
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="h-2.5 w-24" />
                  </div>
                  <Skeleton className="h-3.5 w-28 hidden sm:block" />
                  <Skeleton className="h-5 w-16 rounded-md" />
                  <Skeleton className="h-8 w-8 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

/** In-table loading placeholder: keeps the real header visible. */
export const TableSkeleton: React.FC<TableSkeletonProps> = ({ rows = 6, columns = 6, className = '' }) => (
  <tbody className={className}>
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <tr key={rowIndex} className="border-b border-border last:border-0">
        {Array.from({ length: columns }).map((__, colIndex) => (
          <td key={colIndex} className="px-4 py-3.5">
            <Skeleton className={`h-3 ${colIndex === 0 ? 'w-32' : 'w-20'}`} />
          </td>
        ))}
      </tr>
    ))}
  </tbody>
);

interface CardsSkeletonProps {
  cards?: number;
  className?: string;
}

/** Placeholder for metric/stat card grids. */
export const CardsSkeleton: React.FC<CardsSkeletonProps> = ({ cards = 4, className = '' }) => (
  <div className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${className}`}>
    {Array.from({ length: cards }).map((_, index) => (
      <Card key={index}>
        <CardContent className="p-4 space-y-2.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-2.5 w-16" />
        </CardContent>
      </Card>
    ))}
  </div>
);

interface ListSkeletonProps {
  rows?: number;
  className?: string;
}

/** Placeholder for stacked card/list rows. */
export const ListSkeleton: React.FC<ListSkeletonProps> = ({ rows = 5, className = '' }) => (
  <div className={`space-y-2.5 ${className}`}>
    {Array.from({ length: rows }).map((_, index) => (
      <Card key={index}>
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-5 w-16 rounded-md" />
          </div>
          <Skeleton className="h-2.5 w-56 max-w-full" />
        </CardContent>
      </Card>
    ))}
  </div>
);
