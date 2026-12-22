'use client';

import { useState } from 'react';
import Cover from './Cover';

/** Product photos: the main one large, the rest as thumbnails to switch between. */
export default function Gallery({ name, photos }: { name: string; photos: string[] }) {
  const [at, setAt] = useState(0);
  if (!photos.length) return <div className="aspect-square overflow-hidden rounded-xl bg-bg"><Cover name={name} size="lg" /></div>;
  const go = (n: number) => setAt((n + photos.length) % photos.length);
  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden rounded-xl bg-bg">
        <img src={photos[at]} alt={at === 0 ? name : `${name}, photo ${at + 1}`} className="aspect-square h-full w-full object-cover" />
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => go(at - 1)} aria-label="Previous photo" className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-lg shadow hover:bg-white">‹</button>
            <button type="button" onClick={() => go(at + 1)} aria-label="Next photo" className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-lg shadow hover:bg-white">›</button>
            <span className="absolute bottom-2 right-2 rounded-full bg-ink/75 px-2.5 py-0.5 text-xs font-semibold text-white">{at + 1} / {photos.length}</span>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Photos">
          {photos.map((p, k) => (
            <li key={p + k}>
              <button type="button" onClick={() => setAt(k)} aria-label={`Show photo ${k + 1}`} aria-current={k === at}
                className={`block h-16 w-16 overflow-hidden rounded-lg border-2 ${k === at ? 'border-brand' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                <img src={p} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
