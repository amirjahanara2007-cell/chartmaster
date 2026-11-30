import type { AnalystRank, HistoryItem } from './types';

export function normalizeDigits(str: string | number | null | undefined): string {
  return String(str ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function validatePersianName(name: string): boolean {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  const persianOnly = /^[\u0600-\u06FF\s\u200C]+$/;
  if (!trimmed || !persianOnly.test(trimmed)) return false;
  const parts = trimmed.split(' ').filter((p) => p.length >= 2);
  return parts.length >= 2;
}

export function validateStudentId(rawId: string): {
  valid: boolean;
  value?: string;
  message?: string;
} {
  const normalized = normalizeDigits(rawId).trim();
  if (!normalized) {
    return { valid: false, message: 'وارد کردن شماره دانشجویی الزامی است.' };
  }
  if (!/^\d+$/.test(normalized)) {
    return { valid: false, message: 'شماره دانشجویی فقط باید شامل اعداد باشد.' };
  }
  if (normalized.length !== 9) {
    return {
      valid: false,
      message: `شماره دانشجویی باید دقیقاً ۹ رقم باشد (شما ${normalized.length} رقم وارد کرده‌اید).`,
    };
  }
  return { valid: true, value: normalized };
}

export function normalizeTelegramHandle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return '-';
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
}

export function parseHistoryItemStats(item: HistoryItem): {
  correct: number;
  wrong: number;
  skipped: number;
} {
  let correct = typeof item.correct === 'number' ? item.correct : NaN;
  let wrong = typeof item.wrong === 'number' ? item.wrong : NaN;
  let skipped =
    item.skipped !== undefined && item.skipped !== null && !Number.isNaN(Number(item.skipped))
      ? Number(item.skipped)
      : NaN;

  const accStr = String(item.accuracy ?? '');
  if (Number.isNaN(skipped)) {
    const skipMatch = accStr.match(/skip\s*:\s*(\d+)/i);
    skipped = skipMatch ? parseInt(skipMatch[1], 10) : 0;
  }

  if (Number.isNaN(correct) || Number.isNaN(wrong)) {
    const match = accStr.match(/(\d+)\s*\/\s*(\d+)/);
    if (match) {
      correct = parseInt(match[1], 10);
      const total = parseInt(match[2], 10);
      wrong = Math.max(0, total - correct);
    } else {
      correct = 0;
      wrong = 0;
    }
  }

  return { correct, wrong, skipped };
}

export function getAnalystRankBadge(correctPct: number, totalDecided: number): AnalystRank {
  if (totalDecided === 0) {
    return {
      label: 'معامله‌گر تازه‌کار',
      tier: 'novice',
      accentClass: 'text-slate-300 border-slate-700 bg-slate-800/80',
    };
  }
  if (correctPct >= 55) {
    return {
      label: 'ابر تحلیل‌گر بازار',
      tier: 'master',
      accentClass: 'text-amber-300 border-amber-500/50 bg-amber-500/15',
    };
  }
  if (correctPct >= 44) {
    return {
      label: 'استراتژیست ارشد',
      tier: 'strategist',
      accentClass: 'text-violet-300 border-violet-500/50 bg-violet-500/15',
    };
  }
  if (correctPct >= 36) {
    return {
      label: 'تحلیل‌گر تکنیکال',
      tier: 'analyst',
      accentClass: 'text-emerald-300 border-emerald-500/50 bg-emerald-500/15',
    };
  }
  if (correctPct >= 26) {
    return {
      label: 'معامله‌گر فعال',
      tier: 'active',
      accentClass: 'text-sky-300 border-sky-500/50 bg-sky-500/15',
    };
  }
  return {
    label: 'کارآموز بازار',
    tier: 'apprentice',
    accentClass: 'text-slate-300 border-slate-700 bg-slate-800/80',
  };
}
