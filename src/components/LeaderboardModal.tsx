import { useEffect, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import type { LeaderboardEntry } from '../game/types';
import { fetchCloudLeaderboard, getLocalLeaderboard } from '../utils/storage';

interface LeaderboardModalProps {
  open: boolean;
  highlightStudentId?: string;
  onClose: () => void;
}

export function LeaderboardModal({
  open,
  highlightStudentId,
  onClose,
}: LeaderboardModalProps) {
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [source, setSource] = useState<'cloud' | 'local'>('local');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setEntries(getLocalLeaderboard().slice(0, 10));

    fetchCloudLeaderboard().then((cloud) => {
      if (!active) return;
      if (cloud && cloud.length > 0) {
        setEntries(cloud.slice(0, 10));
        setSource('cloud');
      } else {
        setEntries(getLocalLeaderboard().slice(0, 10));
        setSource('local');
      }
      setLoading(false);
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboardModalTitle"
      className="fixed inset-0 z-50 bg-[#050811]/85 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-[#0f1624] border border-slate-700 rounded-2xl p-5 flex flex-col gap-3.5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <h2 id="leaderboardModalTitle" className="text-base font-black text-white">
              ۱۰ نفر برتر چالش بازار
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جدول برترین‌ها"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>رتبه‌بندی بر اساس بالاترین امتیاز رسمی</span>
          <span>{loading ? 'در حال به‌روزرسانی...' : source === 'cloud' ? 'دیتای زنده سرور' : 'رکوردهای محلی'}</span>
        </div>

        <div className="flex flex-col gap-1.5 max-h-80 overflow-y-auto pl-1">
          {loading && entries.length === 0 ? (
            <div className="space-y-2 py-2">
              {[0, 1, 2, 3].map((s) => (
                <div key={s} className="h-10 rounded-xl bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-8">
              هنوز رکوردی ثبت نشده است. اولین نفر باشید!
            </div>
          ) : (
            entries.map((item, idx) => {
              const isMe =
                highlightStudentId && String(item.studentId) === String(highlightStudentId);
              const shownName = item.displayName?.trim() || item.name;
              return (
                <div
                  key={`${item.studentId}-${idx}`}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs ${
                    isMe
                      ? 'bg-emerald-500/12 border-emerald-500/45'
                      : 'bg-[#090d16] border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-mono font-black w-6 text-center tabular-nums shrink-0 ${
                        idx === 0
                          ? 'text-amber-400'
                          : idx === 1
                            ? 'text-slate-300'
                            : idx === 2
                              ? 'text-amber-600'
                              : 'text-slate-500'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-slate-100 truncate">{shownName}</span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums" dir="ltr">
                    {item.accuracy && (
                      <span className="text-[10px] text-slate-400">
                        {item.accuracy.split('|')[0].trim()}
                      </span>
                    )}
                    <span className="font-extrabold text-emerald-400">
                      {Number(item.bestScore || 0).toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
