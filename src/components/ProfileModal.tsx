import { useEffect, useState } from 'react';
import { Edit3, Save, User, X } from 'lucide-react';
import type { HistoryItem, LeaderboardEntry, PlayerProfile } from '../game/types';
import {
  getAnalystRankBadge,
  normalizeDigits,
  normalizeTelegramHandle,
  parseHistoryItemStats,
  validatePersianName,
  validateStudentId,
} from '../game/validation';
import { playSfx } from '../utils/sound';
import {
  fetchPlayerProfileAndHistory,
  getLocalHistory,
  getLocalLeaderboard,
  getLocalProfiles,
  migrateLocalPlayerData,
  saveLocalHistoryBatch,
  saveLocalProfile,
  updateProfileInCloud,
} from '../utils/storage';

interface ProfileModalProps {
  open: boolean;
  player: PlayerProfile | null;
  onClose: () => void;
  onProfileUpdated: (updated: PlayerProfile, updatedLeaderboard: LeaderboardEntry[]) => void;
}

export function ProfileModal({
  open,
  player,
  onClose,
  onProfileUpdated,
}: ProfileModalProps) {
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile | null>(player);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [bestScore, setBestScore] = useState(0);

  const [editing, setEditing] = useState(false);
  const [editSid, setEditSid] = useState('');
  const [editName, setEditName] = useState('');
  const [editDisplay, setEditDisplay] = useState('');
  const [editTg, setEditTg] = useState('');
  const [editMsg, setEditMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = async (sid: string) => {
    setLoading(true);
    let activeProfile: PlayerProfile | null = getLocalProfiles()[sid] || player;
    let activeHistory = getLocalHistory(sid);
    const lbEntry = getLocalLeaderboard().find((x) => String(x.studentId) === sid);
    let maxScore = lbEntry ? Number(lbEntry.bestScore || 0) : 0;

    const cloud = await fetchPlayerProfileAndHistory(sid);
    if (cloud?.found) {
      if (cloud.profile) {
        activeProfile = cloud.profile;
        maxScore = Math.max(maxScore, Number(cloud.profile.bestScore || 0));
        saveLocalProfile(cloud.profile);
      }
      if (Array.isArray(cloud.history) && cloud.history.length > 0) {
        activeHistory = cloud.history.map((ch, idx) => {
          const chStats = parseHistoryItemStats(ch);
          const reverseIdx = activeHistory.length - (cloud.history!.length - idx);
          const localMatch =
            reverseIdx >= 0 && reverseIdx < activeHistory.length
              ? activeHistory[reverseIdx]
              : activeHistory.find((h) => String(h.date || '') === String(ch.date || ''));

          if (localMatch) {
            const locStats = parseHistoryItemStats(localMatch);
            return {
              ...ch,
              correct: chStats.correct || locStats.correct,
              wrong: chStats.wrong || locStats.wrong,
              skipped: Math.max(chStats.skipped || 0, locStats.skipped || 0),
            };
          }
          return {
            ...ch,
            correct: chStats.correct,
            wrong: chStats.wrong,
            skipped: chStats.skipped,
          };
        });
        saveLocalHistoryBatch(sid, activeHistory);
      }
    }

    if (activeHistory.length > 0) {
      maxScore = Math.max(maxScore, ...activeHistory.map((h) => Number(h.score || 0)));
    }

    setProfile(activeProfile);
    setHistory(activeHistory);
    setBestScore(maxScore);
    setLoading(false);
  };

  useEffect(() => {
    if (!open || !player?.studentId) return;
    setEditing(false);
    setEditMsg(null);
    void loadData(player.studentId);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, player?.studentId]);

  if (!open || !player) return null;

  const openEditForm = () => {
    playSfx('click');
    const source = profile || player;
    setEditSid(source.studentId);
    setEditName(source.name);
    setEditDisplay(source.displayName !== source.name ? source.displayName : '');
    setEditTg(source.telegram !== '-' ? source.telegram : '');
    setEditMsg(null);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditMsg(null);

    const normalizedSid = normalizeDigits(editSid).trim();
    const sidCheck = validateStudentId(normalizedSid);
    if (!sidCheck.valid) {
      playSfx('lose');
      setEditMsg({ text: sidCheck.message || 'شماره دانشجویی نامعتبر است.', isError: true });
      return;
    }

    const cleanName = editName.trim().replace(/\s+/g, ' ');
    if (!validatePersianName(cleanName)) {
      playSfx('lose');
      setEditMsg({
        text: 'نام و نام خانوادگی را کامل و فقط با حروف فارسی وارد کنید.',
        isError: true,
      });
      return;
    }

    const finalDisplay = editDisplay.trim().replace(/\s+/g, ' ') || cleanName;
    const finalTg = normalizeTelegramHandle(editTg);
    const oldSid = String(player.studentId);
    const newSid = sidCheck.value!;

    setSaving(true);
    try {
      const { bestToSync, accToSync, updatedLeaderboard } = migrateLocalPlayerData({
        oldSid,
        newSid,
        name: cleanName,
        displayName: finalDisplay,
        telegram: finalTg,
      });

      const updatedProfile: PlayerProfile = {
        studentId: newSid,
        name: cleanName,
        displayName: finalDisplay,
        telegram: finalTg,
      };

      await updateProfileInCloud({
        oldStudentId: oldSid,
        studentId: newSid,
        name: cleanName,
        displayName: finalDisplay,
        telegram: finalTg,
        bestScore: bestToSync,
        lastScore: bestToSync,
        accuracy: accToSync,
      });

      playSfx('win');
      setProfile(updatedProfile);
      onProfileUpdated(updatedProfile, updatedLeaderboard);
      setEditMsg({ text: 'اطلاعات پروفایل با موفقیت ذخیره شد.', isError: false });
      await loadData(newSid);
      setTimeout(() => setEditing(false), 750);
    } finally {
      setSaving(false);
    }
  };

  // Cumulative stats
  let sumCorrect = 0;
  let sumWrong = 0;
  let sumSkipped = 0;
  history.forEach((h) => {
    const st = parseHistoryItemStats(h);
    sumCorrect += st.correct;
    sumWrong += st.wrong;
    sumSkipped += st.skipped;
  });

  const grandTotal = sumCorrect + sumWrong + sumSkipped;
  const decidedTotal = sumCorrect + sumWrong;
  const correctPct = grandTotal > 0 ? Math.round((sumCorrect / grandTotal) * 100) : 0;
  const wrongPct = grandTotal > 0 ? Math.round((sumWrong / grandTotal) * 100) : 0;
  const skippedPct = grandTotal > 0 ? Math.max(0, 100 - correctPct - wrongPct) : 0;
  const pureAccuracy = decidedTotal > 0 ? Math.round((sumCorrect / decidedTotal) * 100) : 0;
  const rank = getAnalystRankBadge(pureAccuracy, decidedTotal);

  const activeProfile = profile || player;
  const shownName = activeProfile.displayName || activeProfile.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profileModalTitle"
      className="fixed inset-0 z-50 bg-[#050811]/85 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-[#0f1624] border border-slate-700 rounded-2xl p-5 flex flex-col gap-3.5 max-h-[90dvh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-emerald-400" />
            <h2 id="profileModalTitle" className="text-base font-black text-white">
              پروفایل کاربری و سوابق من
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پروفایل"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Card */}
        <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3.5 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm sm:text-base font-black text-white truncate">
                  {shownName}
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${rank.accentClass}`}
                >
                  {rank.label}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {activeProfile.name !== shownName ? `${activeProfile.name} · ` : ''}
                شماره دانشجویی{' '}
                <span className="font-mono tabular-nums text-slate-300">
                  {activeProfile.studentId}
                </span>{' '}
                · {history.length} دست بازی
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!editing && (
                <button
                  type="button"
                  onClick={openEditForm}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>ویرایش</span>
                </button>
              )}
              <div className="text-left bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1">
                <div className="text-[10px] text-amber-300">بهترین رکورد</div>
                <div className="text-sm font-mono font-black text-amber-400 tabular-nums" dir="ltr">
                  {bestScore.toLocaleString('en-US')}
                </div>
              </div>
            </div>
          </div>

          {/* Profile Edit Form */}
          {editing && (
            <form
              onSubmit={handleSave}
              className="bg-[#0f1624] border border-slate-700 rounded-xl p-3 flex flex-col gap-2.5"
            >
              <div className="text-xs font-bold text-slate-200">ویرایش مشخصات حساب کاربری</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label htmlFor="profEditSid" className="block text-[11px] text-slate-400 mb-1">
                    شماره دانشجویی (۹ رقم)
                  </label>
                  <input
                    id="profEditSid"
                    type="text"
                    inputMode="numeric"
                    maxLength={9}
                    value={editSid}
                    onChange={(e) => setEditSid(normalizeDigits(e.target.value))}
                    dir="ltr"
                    className="w-full bg-[#090d16] border border-slate-700 focus:border-emerald-400 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none text-left"
                  />
                </div>
                <div>
                  <label htmlFor="profEditTg" className="block text-[11px] text-slate-400 mb-1">
                    آیدی تلگرام
                  </label>
                  <input
                    id="profEditTg"
                    type="text"
                    value={editTg}
                    onChange={(e) => setEditTg(e.target.value)}
                    placeholder="@username"
                    dir="ltr"
                    className="w-full bg-[#090d16] border border-slate-700 focus:border-emerald-400 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white outline-none text-left"
                  />
                </div>
                <div>
                  <label htmlFor="profEditName" className="block text-[11px] text-slate-400 mb-1">
                    نام و نام خانوادگی (فارسی)
                  </label>
                  <input
                    id="profEditName"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-[#090d16] border border-slate-700 focus:border-emerald-400 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="profEditDisp" className="block text-[11px] text-slate-400 mb-1">
                    نام نمایشی در جدول
                  </label>
                  <input
                    id="profEditDisp"
                    type="text"
                    maxLength={24}
                    value={editDisplay}
                    onChange={(e) => setEditDisplay(e.target.value)}
                    className="w-full bg-[#090d16] border border-slate-700 focus:border-emerald-400 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                  />
                </div>
              </div>

              {editMsg && (
                <div
                  role="alert"
                  className={`text-xs font-semibold rounded-lg px-2.5 py-1.5 text-center border ${
                    editMsg.isError
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  }`}
                >
                  {editMsg.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Cumulative Accuracy Progress Bar */}
          <div className="flex flex-col gap-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-semibold">نشانگر دقت کل پیش‌بینی‌ها</span>
              <span className="font-mono font-bold text-slate-200 tabular-nums" dir="ltr">
                دقت خالص: {pureAccuracy}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden flex">
              <div className="h-full bg-emerald-500" style={{ width: `${correctPct}%` }} />
              <div className="h-full bg-rose-500" style={{ width: `${wrongPct}%` }} />
              <div className="h-full bg-amber-400" style={{ width: `${skippedPct}%` }} />
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono tabular-nums">
              <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg py-1.5 text-emerald-300">
                درست: {sumCorrect} ({correctPct}%)
              </div>
              <div className="bg-rose-500/10 border border-rose-500/25 rounded-lg py-1.5 text-rose-300">
                غلط: {sumWrong} ({wrongPct}%)
              </div>
              <div className="bg-amber-500/10 border border-amber-500/25 rounded-lg py-1.5 text-amber-300">
                رد شده: {sumSkipped} ({skippedPct}%)
              </div>
            </div>
          </div>
        </div>

        {/* History List */}
        <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pl-1">
          {loading ? (
            <div className="text-center text-xs text-slate-400 py-6">
              در حال دریافت سوابق بازی...
            </div>
          ) : history.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-6">
              هنوز هیچ دست رسمی برای شما ثبت نشده است.
            </div>
          ) : (
            history.map((item, idx) => {
              const st = parseHistoryItemStats(item);
              const isBest = Number(item.score || 0) === bestScore && bestScore > 0;
              return (
                <div
                  key={`${item.date}-${idx}`}
                  className={`flex flex-col gap-1 px-3 py-2.5 rounded-xl border text-xs ${
                    isBest
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#090d16] border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        #{history.length - idx}
                      </span>
                      <span className="font-semibold text-slate-200 truncate">
                        {item.date || 'ثبت‌شده'}
                      </span>
                    </div>
                    <span className="font-mono font-extrabold text-emerald-400 tabular-nums" dir="ltr">
                      {Number(item.score || 0).toLocaleString('en-US')} PTS
                    </span>
                  </div>
                  <div
                    className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 pt-1 border-t border-slate-800/70"
                    dir="ltr"
                  >
                    <span className="text-emerald-400">Correct: {st.correct}</span>
                    <span className="text-rose-400">Wrong: {st.wrong}</span>
                    <span className="text-amber-400">Skip: {st.skipped}</span>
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
