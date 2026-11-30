import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Trophy, User, Volume2, VolumeX } from 'lucide-react';
import { INITIAL_TIME_SECONDS, SKIP_TIME_PENALTY } from './data/paxgData';
import { buildDynamicChartDeck, evaluatePrediction } from './game/engine';
import type {
  ChartItem,
  Direction,
  GamePhase,
  LeaderboardEntry,
  PlayerProfile,
  PredictionOutcome,
  RoundLog,
} from './game/types';
import { isSoundMuted, playSfx, setSoundMuted } from './utils/sound';
import {
  appendLocalHistory,
  fetchCloudLeaderboard,
  getLocalLeaderboard,
  markStorySeen,
  saveLocalLeaderboard,
  saveLocalProfile,
  submitScoreToCloud,
} from './utils/storage';
import { AssociationLogo } from './components/AssociationLogo';
import { StartScreen } from './components/StartScreen';
import { GameplayScreen } from './components/GameplayScreen';
import { GameOverScreen } from './components/GameOverScreen';
import { StoryIntroModal } from './components/StoryIntroModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ProfileModal } from './components/ProfileModal';
import { GuideModal } from './components/GuideModal';

const AUTO_NEXT_DURATION_MS = 1800;

interface FloatingToast {
  id: number;
  text: string;
  tone: 'emerald' | 'rose' | 'amber';
}

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('register');
  const [muted, setMuted] = useState(isSoundMuted());

  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [deck, setDeck] = useState<ChartItem[]>(() => buildDynamicChartDeck());
  const [chartIdx, setChartIdx] = useState(0);

  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(INITIAL_TIME_SECONDS);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [correctAnswered, setCorrectAnswered] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [reactionSumSec, setReactionSumSec] = useState(0);
  const [roundLogs, setRoundLogs] = useState<RoundLog[]>([]);
  const [outcome, setOutcome] = useState<PredictionOutcome | null>(null);

  const [autoNextRemainingMs, setAutoNextRemainingMs] = useState(AUTO_NEXT_DURATION_MS);
  const [floatingToast, setFloatingToast] = useState<FloatingToast | null>(null);

  // Game Over snapshot & leaderboard
  const [bestScore, setBestScore] = useState(0);
  const [endLeaderboard, setEndLeaderboard] = useState<LeaderboardEntry[]>(() =>
    getLocalLeaderboard()
  );
  const [syncStatus, setSyncStatus] = useState<'syncing' | 'synced' | 'saved'>('saved');

  // Modals (Story rewatch modal, Leaderboard, Profile, Guide)
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const chartShownAtRef = useRef<number>(0);
  const lastWholeTickRef = useRef<number>(11);
  const toastIdRef = useRef<number>(0);
  const endTriggeredRef = useRef<boolean>(false);

  // Mirror game state machine on document.body.dataset.state & mobile scroll lock
  useEffect(() => {
    document.body.dataset.state = phase;
    if (phase === 'ready' || phase === 'playing' || phase === 'paused') {
      document.body.classList.add('in-game-lock');
    } else {
      document.body.classList.remove('in-game-lock');
    }
    return () => {
      document.body.classList.remove('in-game-lock');
    };
  }, [phase]);

  const triggerToast = useCallback((text: string, tone: 'emerald' | 'rose' | 'amber') => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setFloatingToast({ id, text, tone });
    window.setTimeout(() => {
      setFloatingToast((cur) => (cur?.id === id ? null : cur));
    }, 1400);
  }, []);

  const launchRound = useCallback((activeProfile: PlayerProfile, skipReadyOverlay = false) => {
    endTriggeredRef.current = false;
    const freshDeck = buildDynamicChartDeck();
    setPlayer(activeProfile);
    setDeck(freshDeck);
    setChartIdx(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setTimeLeft(INITIAL_TIME_SECONDS);
    setTotalAnswered(0);
    setCorrectAnswered(0);
    setSkippedCount(0);
    setReactionSumSec(0);
    setRoundLogs([]);
    setOutcome(null);
    setFloatingToast(null);
    setAutoNextRemainingMs(AUTO_NEXT_DURATION_MS);
    lastWholeTickRef.current = 11;

    if (skipReadyOverlay) {
      chartShownAtRef.current = performance.now();
      setPhase('playing');
    } else {
      setPhase('ready');
    }
  }, []);

  // Support ?autostart=1 for automated testability only
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const demoProfile: PlayerProfile = {
        studentId: '401123456',
        name: 'علی محمدی',
        displayName: 'علی محمدی',
        telegram: '-',
      };
      launchRound(demoProfile, true);
    }
  }, [launchRound]);

  const finalizeGame = useCallback(
    async (finalSnapshot: {
      score: number;
      correct: number;
      total: number;
      skipped: number;
    }) => {
      if (endTriggeredRef.current) return;
      endTriggeredRef.current = true;
      playSfx('gameover');
      setPhase('gameover');

      const activePlayer: PlayerProfile = player ?? {
        studentId: '401123456',
        name: 'شرکت‌کننده',
        displayName: 'شرکت‌کننده',
        telegram: '-',
      };

      const accuracyPct =
        finalSnapshot.total > 0
          ? Math.round((finalSnapshot.correct / finalSnapshot.total) * 100)
          : 0;
      const wrongCount = Math.max(0, finalSnapshot.total - finalSnapshot.correct);
      const accuracyLabel = `${finalSnapshot.correct}/${finalSnapshot.total} (${accuracyPct}%)`;

      saveLocalProfile(activePlayer);
      appendLocalHistory(activePlayer.studentId, {
        score: finalSnapshot.score,
        correct: finalSnapshot.correct,
        wrong: wrongCount,
        skipped: finalSnapshot.skipped,
        accuracy: accuracyLabel,
        date: new Date().toLocaleString('fa-IR'),
      });

      const localList = saveLocalLeaderboard({
        name: activePlayer.name,
        displayName: activePlayer.displayName,
        studentId: activePlayer.studentId,
        telegram: activePlayer.telegram,
        bestScore: finalSnapshot.score,
        accuracy: accuracyLabel,
      });

      const myLocal = localList.find(
        (x) => String(x.studentId) === String(activePlayer.studentId)
      );
      const myBest = myLocal ? myLocal.bestScore : finalSnapshot.score;
      setBestScore(myBest);
      setEndLeaderboard(localList);
      setSyncStatus('syncing');

      const detailedPayload = `${accuracyLabel} | skip:${finalSnapshot.skipped}`;
      await submitScoreToCloud({
        name: activePlayer.name,
        displayName: activePlayer.displayName,
        studentId: activePlayer.studentId,
        telegram: activePlayer.telegram,
        bestScore: myBest,
        lastScore: finalSnapshot.score,
        correctAnswered: finalSnapshot.correct,
        wrongAnswered: wrongCount,
        skippedCount: finalSnapshot.skipped,
        totalAnswered: finalSnapshot.total,
        accuracy: detailedPayload,
      });

      await new Promise((r) => setTimeout(r, 850));
      const cloudList = await fetchCloudLeaderboard();
      if (cloudList && cloudList.length > 0) {
        const myCloud = cloudList.find(
          (x) => String(x.studentId) === String(activePlayer.studentId)
        );
        if (myCloud && Number(myCloud.bestScore) > myBest) {
          setBestScore(Number(myCloud.bestScore));
        }
        setEndLeaderboard(cloudList);
        setSyncStatus('synced');
      } else {
        setSyncStatus('saved');
      }
    },
    [player]
  );

  // Clamped dt main countdown loop (100ms HUD sync)
  useEffect(() => {
    if (phase !== 'playing' || outcome !== null) return;

    let lastNow = performance.now();
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.12, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      setTimeLeft((prev) => {
        const next = Math.max(0, prev - dt);
        if (next <= 10 && next > 0) {
          const whole = Math.ceil(next);
          if (whole < lastWholeTickRef.current) {
            lastWholeTickRef.current = whole;
            playSfx('tick');
          }
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [phase, outcome]);

  // Detect timer expiry cleanly
  useEffect(() => {
    if (phase === 'playing' && timeLeft <= 0 && !endTriggeredRef.current) {
      void finalizeGame({
        score,
        correct: correctAnswered,
        total: totalAnswered,
        skipped: skippedCount,
      });
    }
  }, [phase, timeLeft, score, correctAnswered, totalAnswered, skippedCount, finalizeGame]);

  const handleNextChart = useCallback(() => {
    if (phase !== 'playing') return;
    if (timeLeft <= 0) {
      void finalizeGame({
        score,
        correct: correctAnswered,
        total: totalAnswered,
        skipped: skippedCount,
      });
      return;
    }

    setOutcome(null);
    setAutoNextRemainingMs(AUTO_NEXT_DURATION_MS);
    setChartIdx((prev) => {
      const next = prev + 1;
      if (next >= deck.length) {
        setDeck(buildDynamicChartDeck());
        return 0;
      }
      return next;
    });
    chartShownAtRef.current = performance.now();
  }, [
    phase,
    timeLeft,
    deck.length,
    score,
    correctAnswered,
    totalAnswered,
    skippedCount,
    finalizeGame,
  ]);

  // Auto-advance countdown after reveal (100ms interval)
  useEffect(() => {
    if (phase !== 'playing' || !outcome) return;
    if (timeLeft <= 0) return;

    const start = performance.now();
    setAutoNextRemainingMs(AUTO_NEXT_DURATION_MS);

    const intervalId = window.setInterval(() => {
      const remain = Math.max(0, AUTO_NEXT_DURATION_MS - (performance.now() - start));
      setAutoNextRemainingMs(remain);
      if (remain <= 0) {
        window.clearInterval(intervalId);
        handleNextChart();
      }
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [phase, outcome, timeLeft, handleNextChart]);

  const handleBeginRound = useCallback(() => {
    if (phase !== 'ready') return;
    playSfx('play');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    chartShownAtRef.current = performance.now();
    setPhase('playing');
  }, [phase]);

  const handleSubmitPrediction = useCallback(
    (choice: Direction) => {
      if (phase !== 'playing' || outcome !== null) return;
      const item = deck[chartIdx];
      if (!item) return;

      const reactionSec = Math.max(0.1, (performance.now() - chartShownAtRef.current) / 1000);
      const result = evaluatePrediction({
        item,
        userChoice: choice,
        reactionSec,
        currentScore: score,
        currentStreak: streak,
        currentTimeLeft: timeLeft,
      });

      setOutcome(result);
      setScore(result.newScore);
      setStreak(result.newStreak);
      setMaxStreak((m) => Math.max(m, result.newStreak));
      setTimeLeft(result.newTimeLeft);
      setTotalAnswered((t) => t + 1);
      setReactionSumSec((s) => s + reactionSec);
      if (result.isCorrect) {
        setCorrectAnswered((c) => c + 1);
      }

      setRoundLogs((logs) => [
        ...logs,
        {
          chartNumber: logs.length + 1,
          outcome: result.isCorrect ? 'correct' : 'wrong',
          pctChange: result.pctChange,
          earnedPoints: result.earnedPoints,
          reactionSec,
        },
      ]);

      if (result.isCorrect) {
        playSfx(result.multiplier > 1 ? 'fever' : 'win');
        triggerToast(`+${result.earnedPoints} PTS · +4.0s`, 'emerald');
      } else {
        playSfx('lose');
        triggerToast('اشتباه! · -5.0s', 'rose');
      }

      if (result.newTimeLeft <= 0) {
        window.setTimeout(() => {
          void finalizeGame({
            score: result.newScore,
            correct: correctAnswered + (result.isCorrect ? 1 : 0),
            total: totalAnswered + 1,
            skipped: skippedCount,
          });
        }, 900);
      }
    },
    [
      phase,
      outcome,
      deck,
      chartIdx,
      score,
      streak,
      timeLeft,
      correctAnswered,
      totalAnswered,
      skippedCount,
      triggerToast,
      finalizeGame,
    ]
  );

  const handleSkipChart = useCallback(() => {
    if (phase !== 'playing' || outcome !== null) return;
    playSfx('skip');

    const nextSkipped = skippedCount + 1;
    setSkippedCount(nextSkipped);
    setRoundLogs((logs) => [
      ...logs,
      { chartNumber: logs.length + 1, outcome: 'skipped', earnedPoints: 0 },
    ]);

    const nextTime = Math.max(0, timeLeft - SKIP_TIME_PENALTY);
    setTimeLeft(nextTime);
    triggerToast('-2.0s · رد شد (زنجیره حفظ شد)', 'amber');

    if (nextTime <= 0) {
      void finalizeGame({
        score,
        correct: correctAnswered,
        total: totalAnswered,
        skipped: nextSkipped,
      });
      return;
    }

    setChartIdx((prev) => {
      const next = prev + 1;
      if (next >= deck.length) {
        setDeck(buildDynamicChartDeck());
        return 0;
      }
      return next;
    });
    chartShownAtRef.current = performance.now();
  }, [
    phase,
    outcome,
    skippedCount,
    timeLeft,
    score,
    correctAnswered,
    totalAnswered,
    deck.length,
    triggerToast,
    finalizeGame,
  ]);

  const handleTogglePause = useCallback(() => {
    playSfx('click');
    setPhase((cur) => {
      if (cur === 'playing') return 'paused';
      if (cur === 'paused') {
        chartShownAtRef.current = performance.now();
        return 'playing';
      }
      return cur;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playSfx('click');
  }, [muted]);

  // Global keyboard shortcuts during gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (phase === 'story' || storyModalOpen || leaderboardOpen || profileOpen || guideOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleSound();
        return;
      }

      if (phase === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleBeginRound();
        return;
      }

      if (phase === 'playing' || phase === 'paused') {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          handleTogglePause();
          return;
        }
      }

      if (phase !== 'playing') return;

      if (outcome !== null) {
        if (
          e.key === 'Enter' ||
          e.key === ' ' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown'
        ) {
          e.preventDefault();
          handleNextChart();
        }
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === '1') {
        e.preventDefault();
        handleSubmitPrediction('UP');
      } else if (e.key === 'ArrowRight' || e.key === 's' || e.key === 'S' || e.key === '2') {
        e.preventDefault();
        handleSubmitPrediction('FLAT');
      } else if (e.key === 'ArrowDown' || e.key === 'd' || e.key === 'D' || e.key === '3') {
        e.preventDefault();
        handleSubmitPrediction('DOWN');
      } else if (e.key === ' ' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        handleSkipChart();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    outcome,
    storyModalOpen,
    leaderboardOpen,
    profileOpen,
    guideOpen,
    handleToggleSound,
    handleBeginRound,
    handleTogglePause,
    handleNextChart,
    handleSubmitPrediction,
    handleSkipChart,
  ]);

  // Step 1 -> Step 2: Registration & Telegram Join completed -> Go to dedicated Story screen
  const handleCompleteRegistration = (profile: PlayerProfile, editedExisting: boolean) => {
    saveLocalProfile(profile);
    if (editedExisting) {
      const existing = getLocalLeaderboard().find(
        (x) => String(x.studentId) === String(profile.studentId)
      );
      if (existing) {
        saveLocalLeaderboard({
          ...existing,
          name: profile.name,
          displayName: profile.displayName,
          telegram: profile.telegram,
        });
      }
    }
    setPlayer(profile);
    playSfx('play');
    setPhase('story');
  };

  // Step 2 -> Step 3: Story finished or skipped -> Enter Gameplay Ready screen
  const handleFinishStoryStep = () => {
    markStorySeen();
    if (player) {
      launchRound(player, false);
    } else {
      setPhase('register');
    }
  };

  const currentChart = deck[chartIdx] ?? deck[0];
  const avgReactionSec = totalAnswered > 0 ? reactionSumSec / totalAnswered : null;

  return (
    <div className="terminal-bg min-h-[100dvh] flex flex-col justify-between text-[#EAECEF] select-none">
      {/* Pro Exchange Top Navigation Bar */}
      <header className="w-full bg-[#12161C] border-b border-[#2B3139] shrink-0 mb-2.5">
        <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (phase === 'playing') {
                  handleTogglePause();
                } else if (phase !== 'register') {
                  playSfx('click');
                  setPhase('register');
                }
              }}
              className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer"
            >
              <AssociationLogo className="w-7 h-7 shrink-0" />
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs sm:text-sm font-black text-[#EAECEF] truncate whitespace-nowrap">
                  چارت مستر
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#F0B90B]/15 border border-[#F0B90B]/40 text-[#F0B90B] font-mono text-[10px] font-extrabold shrink-0">
                  EXCHANGE
                </span>
              </div>
            </button>

            <div className="hidden md:flex items-center gap-2 pr-3 border-r border-[#2B3139] text-[11px] text-[#848E9C] whitespace-nowrap">
              <span>انجمن علمی بازارهای مالی</span>
              <span className="text-[#2B3139]">|</span>
              <span className="font-mono text-[#0ECB81] font-semibold" dir="ltr">
                PAXG/USDT · 15m
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={muted ? 'وصل صدای بازی' : 'قطع صدای بازی'}
              title="قطع/وصل صدا (M)"
              className="w-8 h-8 rounded-md bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] text-[#EAECEF] flex items-center justify-center transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#5E6673]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#0ECB81]" />
              )}
            </button>

            {phase !== 'story' && (
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setStoryModalOpen(true);
                }}
                className="h-8 px-2.5 rounded-md bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] text-[#EAECEF] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#F0B90B] shrink-0" />
                <span className="hidden sm:inline">داستان کندل</span>
              </button>
            )}

            {player?.studentId && (
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setProfileOpen(true);
                }}
                className="h-8 px-2.5 rounded-md bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] text-[#EAECEF] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <User className="w-3.5 h-3.5 text-[#0ECB81] shrink-0" />
                <span className="hidden sm:inline">پروفایل من</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playSfx('click');
                setLeaderboardOpen(true);
              }}
              className="h-8 px-2.5 sm:px-3 rounded-md bg-[#F0B90B] hover:bg-[#FCD535] text-[#0B0E11] text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">برترین‌ها</span>
            </button>
          </div>
        </div>
      </header>

      {/* Step 1: Mandatory Registration & Telegram Join Page */}
      {phase === 'register' && (
        <StartScreen
          initialProfile={player}
          onCompleteRegistration={handleCompleteRegistration}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {/* Step 2: Dedicated Homma 1755 Candlestick Origin Story Page */}
      {phase === 'story' && (
        <StoryIntroModal
          open={true}
          variant="page"
          startAfterFinish={true}
          muted={muted}
          onToggleMute={handleToggleSound}
          onFinish={handleFinishStoryStep}
        />
      )}

      {/* Step 3: Gameplay Screen (Ready -> Playing -> Paused) */}
      {(phase === 'ready' || phase === 'playing' || phase === 'paused') && currentChart && (
        <GameplayScreen
          phase={phase}
          chartItem={currentChart}
          chartNumber={totalAnswered + 1}
          score={score}
          streak={streak}
          timeLeft={timeLeft}
          outcome={outcome}
          autoNextRemainingMs={autoNextRemainingMs}
          autoNextTotalMs={AUTO_NEXT_DURATION_MS}
          floatingToast={floatingToast}
          onBeginRound={handleBeginRound}
          onSubmitPrediction={handleSubmitPrediction}
          onSkipChart={handleSkipChart}
          onNextChart={handleNextChart}
          onTogglePause={handleTogglePause}
          onRestart={() => player && launchRound(player, false)}
          onExitToTitle={() => {
            playSfx('click');
            setPhase('register');
          }}
        />
      )}

      {/* Step 4: Game Over Screen */}
      {phase === 'gameover' && player && (
        <GameOverScreen
          player={player}
          finalScore={score}
          bestScore={bestScore}
          correctCount={correctAnswered}
          totalAnswered={totalAnswered}
          skippedCount={skippedCount}
          maxStreak={maxStreak}
          avgReactionSec={avgReactionSec}
          roundLogs={roundLogs}
          leaderboard={endLeaderboard}
          syncStatus={syncStatus}
          onRestart={() => launchRound(player, false)}
          onOpenProfile={() => setProfileOpen(true)}
          onBackToTitle={() => {
            playSfx('click');
            setPhase('register');
          }}
        />
      )}

      {/* Utility Modals */}
      <StoryIntroModal
        open={storyModalOpen}
        variant="modal"
        startAfterFinish={false}
        muted={muted}
        onToggleMute={handleToggleSound}
        onFinish={() => setStoryModalOpen(false)}
      />
      <LeaderboardModal
        open={leaderboardOpen}
        highlightStudentId={player?.studentId}
        onClose={() => setLeaderboardOpen(false)}
      />
      <ProfileModal
        open={profileOpen}
        player={player}
        onClose={() => setProfileOpen(false)}
        onProfileUpdated={(updated, updatedLb) => {
          setPlayer(updated);
          setEndLeaderboard(updatedLb);
        }}
      />
      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
