import { useState, useEffect } from 'react';
import api from '../utils/api';

/**
 * useFavorites — loads the user's favorited item IDs on mount
 * and provides a toggleFavorite() that calls POST /favorites/toggle.
 * The heart button turns red immediately (optimistic UI) and the
 * backend confirms the final state.
 */
export function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api.get('/favorites/ids')
      .then(res => {
        if (res.data.success) {
          setFavoriteIds(new Set(res.data.data));
        }
      })
      .catch(() => {
        // Not logged in or network error — just start with empty set
      })
      .finally(() => setLoaded(true));
  }, []);

  const toggleFavorite = async (e, item_id, item_type) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }

    // Optimistic update — flip locally right away for instant feedback
    setFavoriteIds(prev => {
      const next = new Set(prev);
      if (next.has(item_id)) next.delete(item_id);
      else next.add(item_id);
      return next;
    });

    try {
      const res = await api.post('/favorites/toggle', { item_id, item_type });
      if (res.data.success) {
        // Sync with server truth
        const favorited = res.data.data.favorited;
        setFavoriteIds(prev => {
          const next = new Set(prev);
          if (favorited) next.add(item_id);
          else next.delete(item_id);
          return next;
        });
        return favorited;
      }
    } catch (err) {
      // Revert optimistic update on error
      setFavoriteIds(prev => {
        const next = new Set(prev);
        if (next.has(item_id)) next.delete(item_id);
        else next.add(item_id);
        return next;
      });
      console.error('Failed to toggle favorite:', err);
    }
  };

  return { favoriteIds, toggleFavorite, loaded };
}
