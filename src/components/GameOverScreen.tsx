import { Flame, Home, RotateCcw, Trophy, User, Zap } from 'lucide-react';
import type { LeaderboardEntry, PlayerProfile, RoundLog } from '../game/types';

interface GameOverScreenProps {
  player: PlayerProfile;
  finalScore: number;
  bestScore: number;
  correctCount: number;
  totalAnswered: number;
  skippedCount: number;
  maxStreak: number;
  avgReactionSec: number | null;
  roundLogs: RoundLog[];
  leaderboard: LeaderboardEntry[];
  syncStatus: 'syncing' | 'synced' | 'saved';
  onRestart: () => void;
  onOpenProfile: () => void;
  onBackToTitle: () => void;
}

export function GameOverScreen({
  player,
  finalScore,
  bestScore,
  correctCount,
  totalAnswered,
  skippedCount,
  maxStreak,
  avgReactionSec,
  roundLogs,
  leaderboard,
  syncStatus,
  onRestart,
  onOpenProfile,
  onBackToTitle,
}: GameOverScreenProps) {
  const accuracyPct = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

  return (
    <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex-1 flex items-center">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Right Column: Session PnL Statement & Trade Execution History */}
        <section className="lg:col-span-7 bg-[#12161C] border border-[#2B3139] rounded-lg p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#22272F] pb-3.5">
              <div>
                <p className="text-xs font-bold text-[#F0B90B]">گزارش پایان سشن معاملاتی</p>
                <h2 className="text-xl sm:text-2xl font-black text-[#EAECEF] mt-0.5">
                  ترازنامه عملکرد تریدری
                </h2>
              </div>
              <div className="text-left">
                <div className="text-[11px] text-[#848E9C]">معامله‌گر</div>
                <div className="text-sm font-bold text-[#EAECEF] truncate max-w-[140px]">
                  {player.displayName || player.name}
                </div>
              </div>
            </div>

            {/* Key KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="bg-[#0B0E11] border border-[#22272F] rounded-md p-3">
                <div className="text-[11px] text-[#848E9C]">امتیاز این دست</div>
                <div
                  data-testid="final-score"
                  className="text-xl font-mono font-black text-[#0ECB81] tabular-nums mt-1"
                  dir="ltr"
                >
                  {finalScore.toLocaleString('en-US')}
                </div>
              </div>

              <div className="bg-[#0B0E11] border border-[#22272F] rounded-md p-3">
                <div className="text-[11px] text-[#848E9C]">بهترین رکورد</div>
                <div
                  className="text-xl font-mono font-black text-[#F0B90B] tabular-nums mt-1"
                  dir="ltr"
                >
                  {bestScore.toLocaleString('en-US')}
                </div>
              </div>

              <div className="bg-[#0B0E11] border border-[#22272F] rounded-md p-3">
                <div className="text-[11px] text-[#848E9C]">نرخ برد (Win Rate)</div>
                <div
                  className="text-base sm:text-lg font-mono font-black text-[#EAECEF] tabular-nums mt-1.5"
                  dir="ltr"
                >
                  {correctCount}/{totalAnswered} ({accuracyPct}%)
                </div>
              </div>

              <div className="bg-[#0B0E11] border border-[#22272F] rounded-md p-3">
                <div className="text-[11px] text-[#848E9C]">بیشترین زنجیره</div>
                <div className="flex items-center gap-1.5 mt-1">
                  <Flame className="w-4 h-4 text-[#F0B90B] shrink-0" />
                  <span className="text-xl font-mono font-black text-[#EAECEF] tabular-nums" dir="ltr">
                    {maxStreak}
                  </span>
                </div>
              </div>
            </div>

            {/* Secondary Metrics Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-[#0B0E11] border border-[#22272F] text-xs text-[#B7BDC6]">
              <div className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#F0B90B]" />
                <span>میانگین سرعت اجرای سفارش:</span>
                <span className="font-mono font-bold text-[#EAECEF] tabular-nums" dir="ltr">
                  {avgReactionSec !== null ? `${avgReactionSec.toFixed(2)}s` : '—'}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                <span className="text-[#0ECB81]">سود: {correctCount}</span>
                <span className="text-[#F6465D]">
                  ضرر: {Math.max(0, totalAnswered - correctCount)}
                </span>
                <span className="text-[#F0B90B]">رد شده: {skippedCount}</span>
              </div>
            </div>

            {/* Trade Execution Log Strip */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-[#848E9C]">
                <span className="font-semibold text-[#EAECEF]">تاریخچه پوزیشن‌های این سشن</span>
                <span className="font-mono tabular-nums">{roundLogs.length} معامله</span>
              </div>
              {roundLogs.length === 0 ? (
                <div className="text-xs text-[#5E6673] bg-[#0B0E11] border border-[#22272F] rounded-md px-3 py-4 text-center">
                  در این دست هنوز سفارشی ثبت نشده است.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 bg-[#0B0E11] border border-[#22272F] rounded-md p-3">
                  {roundLogs.map((log, idx) => (
                    <div
                      key={`${log.chartNumber}-${idx}`}
                      title={
                        log.outcome === 'skipped'
                          ? `نمودار #${idx + 1}: رد شده`
                          : `نمودار #${idx + 1}: ${
                              log.outcome === 'correct' ? 'درست' : 'غلط'
                            } (+${log.earnedPoints})`
                      }
                      className={`h-7 min-w-[28px] px-1.5 rounded font-mono text-[11px] font-bold flex items-center justify-center tabular-nums border ${
                        log.outcome === 'correct'
                          ? 'bg-[#0ECB81]/15 border-[#0ECB81]/45 text-[#0ECB81]'
                          : log.outcome === 'wrong'
                            ? 'bg-[#F6465D]/15 border-[#F6465D]/45 text-[#F6465D]'
                            : 'bg-[#F0B90B]/12 border-[#F0B90B]/35 text-[#F0B90B]'
                      }`}
                    >
                      {log.outcome === 'correct' ? '✓' : log.outcome === 'wrong' ? '✕' : '⏭'}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex-1 min-h-[46px] px-4 py-3 rounded-md bg-[#F0B90B] hover:bg-[#FCD535] text-[#0B0E11] font-black text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>سشن جدید و ارتقای رکورد</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[46px] px-4 py-3 rounded-md bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] text-[#EAECEF] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <User className="w-4 h-4 text-[#0ECB81]" />
              <span>پروفایل و سوابق</span>
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="min-h-[46px] px-3.5 py-3 rounded-md bg-transparent hover:bg-[#1E2329] border border-[#2B3139] text-[#848E9C] hover:text-[#EAECEF] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              <span>صفحه اصلی</span>
            </button>
          </div>
        </section>

        {/* Left Column: Exchange Top 10 Traders Leaderboard */}
        <section className="lg:col-span-5 bg-[#12161C] border border-[#2B3139] rounded-lg p-5 sm:p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#22272F] pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#F0B90B]" />
              <h3 className="text-sm sm:text-base font-black text-[#EAECEF]">۱۰ معامله‌گر برتر</h3>
            </div>
            <span className="text-[11px] font-medium text-[#848E9C]">
              {syncStatus === 'syncing'
                ? 'در حال همگام‌سازی...'
                : syncStatus === 'synced'
                  ? 'همگام با سرور'
                  : 'ذخیره‌شده'}
            </span>
          </div>

          <div className="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto pl-1">
            {leaderboard.length === 0 ? (
              <div className="text-center text-xs text-[#5E6673] py-8">
                هنوز رکوردی ثبت نشده است. اولین نفر باشید!
              </div>
            ) : (
              leaderboard.slice(0, 10).map((entry, idx) => {
                const isMe = String(entry.studentId) === String(player.studentId);
                const shownName = entry.displayName?.trim() || entry.name;
                return (
                  <div
                    key={`${entry.studentId}-${idx}`}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-xs ${
                      isMe
                        ? 'bg-[#0ECB81]/12 border-[#0ECB81]/45'
                        : 'bg-[#0B0E11] border-[#22272F]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono font-black w-6 text-center tabular-nums shrink-0 ${
                          idx === 0
                            ? 'text-[#F0B90B]'
                            : idx === 1
                              ? 'text-[#EAECEF]'
                              : idx === 2
                                ? 'text-[#d97706]'
                                : 'text-[#5E6673]'
                        }`}
                      >
                        {idx < 3 ? `#${idx + 1}` : idx + 1}
                      </span>
                      <span className="font-bold text-[#EAECEF] truncate">{shownName}</span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums" dir="ltr">
                      {entry.accuracy && (
                        <span className="text-[10px] text-[#848E9C] hidden sm:inline">
                          {entry.accuracy.split('|')[0].trim()}
                        </span>
                      )}
                      <span className="font-extrabold text-[#0ECB81]">
                        {Number(entry.bestScore || 0).toLocaleString('en-US')}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
