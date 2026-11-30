import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Manages chunked grid rendering and infinite-scroll loading for "Show All" views
 * so mobile devices do not mount or decode an entire catalog at once.
 */
export function useShowAllPagination({ itemCount, hasMore, onLoadMore, pageSize = 12 }) {
  const [showAll, setShowAllState] = useState(false);
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const loadMoreRef = useRef(null);

  const setShowAll = useCallback((nextValue) => {
    setShowAllState(nextValue);
    if (nextValue) {
      setVisibleCount(pageSize);
    }
  }, [pageSize]);

  useEffect(() => {
    if (!showAll) return;

    if (hasMore && onLoadMore) {
      onLoadMore();
    }

    const mainContainer = document.querySelector('.flex-1.overflow-y-auto');
    if (mainContainer) {
      mainContainer.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [showAll, hasMore, onLoadMore]);

  useEffect(() => {
    if (!showAll || !loadMoreRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => prev + pageSize);
          if (hasMore && onLoadMore) {
            onLoadMore();
          }
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [showAll, hasMore, onLoadMore, itemCount, pageSize]);

  const loadMore = () => {
    setVisibleCount((prev) => prev + pageSize);
    if (hasMore && onLoadMore) {
      onLoadMore();
    }
  };

  return {
    showAll,
    setShowAll,
    visibleCount,
    loadMoreRef,
    loadMore,
    canShowMore: visibleCount < itemCount || hasMore,
  };
}

