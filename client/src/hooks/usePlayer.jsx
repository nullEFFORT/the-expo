import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { api } from '../utils/api.js';

const STORAGE_KEY = 'snb_player';
const SESSION_KEY = 'snb_session';

function loadPlayerFromStorage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const [player, setPlayer] = useState(loadPlayerFromStorage);
  const [sessionToken, setSessionToken] = useState(() => localStorage.getItem(SESSION_KEY));

  const savePlayer = useCallback((playerData) => {
    setPlayer(playerData);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(playerData));
  }, []);

  const clearPlayer = useCallback(() => {
    setPlayer(null);
    setSessionToken(null);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SESSION_KEY);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await api.getMe();
      const playerData = {
        id: data.player.id,
        displayName: data.player.alias || data.player.display_name,
        vehicleType: data.player.vehicle_type,
        colorScheme: data.player.color_scheme,
        characterConfig: data.player.character_config,
      };
      savePlayer(playerData);
      return playerData;
    } catch {
      clearPlayer();
      return null;
    }
  }, [savePlayer, clearPlayer]);

  const login = useCallback(async (alias, pin) => {
    const data = await api.login(alias, pin);
    const token = data.sessionToken;
    localStorage.setItem(SESSION_KEY, token);
    setSessionToken(token);
    const playerData = {
      id: data.player.id,
      displayName: data.player.alias || data.player.display_name,
      vehicleType: data.player.vehicle_type,
      colorScheme: data.player.color_scheme,
      characterConfig: data.player.character_config,
    };
    savePlayer(playerData);
    return data;
  }, [savePlayer]);

  const createAccount = useCallback(async (accountData) => {
    const data = await api.createAccount(accountData);
    const token = data.sessionToken;
    localStorage.setItem(SESSION_KEY, token);
    setSessionToken(token);
    const playerData = {
      id: data.player.id,
      displayName: data.player.alias || data.player.display_name,
      vehicleType: data.player.vehicle_type,
      colorScheme: data.player.color_scheme,
      characterConfig: data.player.character_config,
    };
    savePlayer(playerData);
    return data;
  }, [savePlayer]);

  const logout = useCallback(async () => {
    try {
      await api.logoutPlayer();
    } catch {
      // Best effort
    }
    clearPlayer();
  }, [clearPlayer]);

  // On mount, if we have a session token, validate it
  useEffect(() => {
    if (sessionToken) {
      refreshMe();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const value = {
    player,
    sessionToken,
    login,
    createAccount,
    logout,
    savePlayer,
    clearPlayer,
    refreshMe,
    isLoggedIn: !!sessionToken,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export default function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return ctx;
}
