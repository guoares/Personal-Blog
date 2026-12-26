'use client';

import React, { useEffect, useState } from 'react';
import type { TocItem } from '@/lib/types';

export function useActiveTocId(toc: TocItem[]): string {
  const [activeId, setActiveId] = useState<string>(toc[0]?.id || '');

  useEffect(() => {
    if (toc.length === 0) return;

    const elements = toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const updateActiveFromScroll = () => {
      const scrollY = window.scrollY + 120;
      let current = elements[0].id;
      for (const el of elements) {
        if (el.offsetTop <= scrollY) {
          current = el.id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visibleEntries.length > 0 && visibleEntries[0].target.id) {
          setActiveId(visibleEntries[0].target.id);
        } else {
          updateActiveFromScroll();
        }
      },
      {
        rootMargin: '-84px 0px -65% 0px',
        threshold: [0, 1],
      }
    );

    elements.forEach((el) => observer.observe(el));
    updateActiveFromScroll();
    window.addEventListener('scroll', updateActiveFromScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', updateActiveFromScroll);
    };
  }, [toc]);

  return activeId;
}

export function ArticleToc({ toc }: { toc: TocItem[] }) {
  const activeId = useActiveTocId(toc);

  if (toc.length === 0) return null;

  return (
    <aside className="toc-sidebar" aria-label="文章目录">
      <div className="toc-title">文章目录</div>
      <ul className="toc-list">
        {toc.map((item) => {
          const isActive = activeId === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className={`${item.level === 3 ? 'toc-level-3' : ''} ${isActive ? 'active' : ''}`.trim()}
                aria-current={isActive ? 'location' : undefined}
              >
                {item.text}
              </a>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
