import { useEffect, useRef, useCallback } from 'react';

export default function useSSE(clientType, playerId, handlers) {
  const eventSourceRef = useRef(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const connect = useCallback(() => {
    const params = new URLSearchParams({ type: clientType });
    if (playerId) params.set('playerId', playerId);

    const es = new EventSource(`/api/events?${params}`);
    eventSourceRef.current = es;

    es.addEventListener('race_update', (e) => {
      handlersRef.current.onRaceUpdate?.(JSON.parse(e.data));
    });

    es.addEventListener('power_up', (e) => {
      handlersRef.current.onPowerUp?.(JSON.parse(e.data));
    });

    es.addEventListener('spinout', (e) => {
      handlersRef.current.onSpinout?.(JSON.parse(e.data));
    });

    es.addEventListener('trash_talk', (e) => {
      handlersRef.current.onTrashTalk?.(JSON.parse(e.data));
    });

    es.addEventListener('trash_talk_received', (e) => {
      handlersRef.current.onTrashTalkReceived?.(JSON.parse(e.data));
    });

    es.addEventListener('player_joined', (e) => {
      handlersRef.current.onPlayerJoined?.(JSON.parse(e.data));
    });

    es.addEventListener('race_started', (e) => {
      handlersRef.current.onRaceStarted?.(JSON.parse(e.data));
    });

    es.addEventListener('race_finished', (e) => {
      handlersRef.current.onRaceFinished?.(JSON.parse(e.data));
    });

    es.addEventListener('announcer', (e) => {
      handlersRef.current.onAnnouncer?.(JSON.parse(e.data));
    });

    es.addEventListener('vote_update', (e) => {
      handlersRef.current.onVoteUpdate?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_state', (e) => {
      handlersRef.current.onBossRaidState?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_narration', (e) => {
      handlersRef.current.onBossRaidNarration?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_hero_update', (e) => {
      handlersRef.current.onBossRaidHeroUpdate?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_damage', (e) => {
      handlersRef.current.onBossRaidDamage?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_encounter', (e) => {
      handlersRef.current.onBossRaidEncounter?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_area_change', (e) => {
      handlersRef.current.onBossRaidAreaChange?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_victory', (e) => {
      handlersRef.current.onBossRaidVictory?.(JSON.parse(e.data));
    });

    es.addEventListener('boss_raid_defeat', (e) => {
      handlersRef.current.onBossRaidDefeat?.(JSON.parse(e.data));
    });

    es.addEventListener('battle_royale_state', (e) => {
      handlersRef.current.onBattleRoyaleState?.(JSON.parse(e.data));
    });

    es.addEventListener('battle_royale_hp_change', (e) => {
      handlersRef.current.onBattleRoyaleHpChange?.(JSON.parse(e.data));
    });

    es.addEventListener('battle_royale_elimination', (e) => {
      handlersRef.current.onBattleRoyaleElimination?.(JSON.parse(e.data));
    });

    es.addEventListener('battle_royale_damage_tick', (e) => {
      handlersRef.current.onBattleRoyaleDamageTick?.(JSON.parse(e.data));
    });

    es.addEventListener('battle_royale_winner', (e) => {
      handlersRef.current.onBattleRoyaleWinner?.(JSON.parse(e.data));
    });

    es.onerror = () => {
      es.close();
      // Reconnect after 3 seconds
      setTimeout(connect, 3000);
    };
  }, [clientType, playerId]);

  useEffect(() => {
    connect();
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [connect]);

  return eventSourceRef;
}
