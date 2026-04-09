import { useState, useCallback } from 'react';

const STORAGE_KEY = 'snb_player';

export default function usePlayer() {
  const [player, setPlayer] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const savePlayer = useCallback((playerData) => {
    setPlayer(playerData);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(playerData));
  }, []);

  const clearPlayer = useCallback(() => {
    setPlayer(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return { player, savePlayer, clearPlayer };
}
