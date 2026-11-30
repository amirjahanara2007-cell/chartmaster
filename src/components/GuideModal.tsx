import { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import { THRESHOLD_PCT } from '../data/paxgData';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function GuideModal({ open, onClose }: GuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guideModalTitle"
      className="fixed inset-0 z-50 bg-[#050811]/85 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-[#0f1624] border border-slate-700 rounded-2xl p-5 flex flex-col gap-3.5 max-h-[88dvh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <h2 id="guideModalTitle" className="text-base font-black text-white">
              راهنمای کامل بازی چارت مستر
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن راهنما"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3 text-xs text-slate-300 leading-relaxed">
          <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3.5">
            <h3 className="font-black text-white mb-1.5">۱. هدف بازی و آستانه پیش‌بینی</h3>
            <p>
              در هر مرحله <span className="text-white font-semibold">۲۰ کندل گذشته</span> همراه با
              نمودار <span className="text-emerald-400 font-semibold">حجم معاملات (Volume)</span> و
              اندیکاتور <span className="text-amber-300 font-semibold">EMA 7</span> نمایش داده
              می‌شود. باید حدس بزنید قیمت بسته شدن پس از ۲۰ کندل آینده در کدام ناحیه قرار می‌گیرد:
            </p>
            <ul className="mt-2 space-y-1 text-[11px]">
              <li>
                <span className="text-emerald-400 font-bold">▲ افزایش:</span> رشد قیمت بیشتر از{' '}
                <span className="font-mono tabular-nums" dir="ltr">
                  +{THRESHOLD_PCT}%
                </span>
              </li>
              <li>
                <span className="text-amber-400 font-bold">■ ثابت:</span> نوسان قیمت بین{' '}
                <span className="font-mono tabular-nums" dir="ltr">
                  -{THRESHOLD_PCT}%
                </span>{' '}
                تا{' '}
                <span className="font-mono tabular-nums" dir="ltr">
                  +{THRESHOLD_PCT}%
                </span>
              </li>
              <li>
                <span className="text-rose-400 font-bold">▼ کاهش:</span> افت قیمت کمتر از{' '}
                <span className="font-mono tabular-nums" dir="ltr">
                  -{THRESHOLD_PCT}%
                </span>
              </li>
            </ul>
          </div>

          <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3.5">
            <h3 className="font-black text-white mb-1.5">۲. سیستم امتیازدهی و پاداش سرعت</h3>
            <p>هر پاسخ درست ۱۰۰ امتیاز پایه دارد و بر اساس سرعت تصمیم شما پاداش سرعت می‌گیرید:</p>
            <div className="grid grid-cols-2 gap-1.5 mt-2 text-[11px] font-mono tabular-nums" dir="ltr">
              <div className="bg-[#0f1624] px-2.5 py-1.5 rounded-lg border border-slate-800 text-emerald-300">
                ≤ 2.0s → +100 Bonus
              </div>
              <div className="bg-[#0f1624] px-2.5 py-1.5 rounded-lg border border-slate-800 text-sky-300">
                ≤ 4.0s → +60 Bonus
              </div>
              <div className="bg-[#0f1624] px-2.5 py-1.5 rounded-lg border border-slate-800 text-slate-300">
                ≤ 7.0s → +30 Bonus
              </div>
              <div className="bg-[#0f1624] px-2.5 py-1.5 rounded-lg border border-slate-800 text-slate-400">
                &gt; 7.0s → +10 Bonus
              </div>
            </div>
          </div>

          <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3.5">
            <h3 className="font-black text-amber-400 mb-1.5">
              ۳. تب طلایی (x2 Fever)، زمان و رد کردن چارت
            </h3>
            <ul className="space-y-1 text-[11px]">
              <li>
                با <span className="text-amber-300 font-bold">۳ پاسخ درست متوالی</span>، حالت Fever
                فعال می‌شود و امتیاز تمام پاسخ‌های درست بعدی{' '}
                <span className="text-amber-300 font-bold">۲ برابر</span> محاسبه می‌گردد.
              </li>
              <li>
                هر پاسخ درست <span className="font-mono text-emerald-400 font-bold">+4.0s</span> به
                زمان شما اضافه می‌کند و هر پاسخ غلط{' '}
                <span className="font-mono text-rose-400 font-bold">-5.0s</span> کسر می‌کند.
              </li>
              <li>
                با دکمه <span className="text-white font-semibold">رد کردن چارت</span> می‌توانید
                نمودارهای مبهم را با کسر{' '}
                <span className="font-mono text-rose-400 font-bold">-2.0s</span> بدون شکستن زنجیره
                رد کنید.
              </li>
            </ul>
          </div>

          <div className="bg-[#090d16] border border-slate-800 rounded-xl p-3.5">
            <h3 className="font-black text-white mb-1.5">۴. کلیدهای میانبر صفحه‌کلید</h3>
            <p className="text-[11px] text-slate-400">
              <span className="text-slate-200 font-mono">↑ / W</span> افزایش ·{' '}
              <span className="text-slate-200 font-mono">→ / S</span> ثابت ·{' '}
              <span className="text-slate-200 font-mono">↓ / D</span> کاهش ·{' '}
              <span className="text-slate-200 font-mono">Space</span> رد کردن چارت ·{' '}
              <span className="text-slate-200 font-mono">Enter</span> چارت بعدی ·{' '}
              <span className="text-slate-200 font-mono">Esc / P</span> توقف موقت ·{' '}
              <span className="text-slate-200 font-mono">M</span> قطع/وصل صدا
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm transition-colors cursor-pointer"
        >
          متوجه شدم، بزن بریم!
        </button>
      </div>
    </div>
  );
}
