import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Lock,
  Minus,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { TELEGRAM_CHANNEL_URL, THRESHOLD_PCT } from '../data/paxgData';
import type { PlayerProfile } from '../game/types';
import {
  normalizeDigits,
  normalizeTelegramHandle,
  validatePersianName,
  validateStudentId,
} from '../game/validation';
import { playSfx } from '../utils/sound';
import {
  fetchPlayerProfileAndHistory,
  getLocalProfiles,
  saveLocalHistoryBatch,
  saveLocalProfile,
} from '../utils/storage';

interface StartScreenProps {
  initialProfile: PlayerProfile | null;
  onCompleteRegistration: (profile: PlayerProfile, editedExisting: boolean) => void;
  onOpenGuide: () => void;
}

export function StartScreen({
  initialProfile,
  onCompleteRegistration,
  onOpenGuide,
}: StartScreenProps) {
  const [studentId, setStudentId] = useState(initialProfile?.studentId ?? '');
  const [fullName, setFullName] = useState(initialProfile?.name ?? '');
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName && initialProfile.displayName !== initialProfile.name
      ? initialProfile.displayName
      : ''
  );
  const [telegram, setTelegram] = useState(
    initialProfile?.telegram && initialProfile.telegram !== '-' ? initialProfile.telegram : ''
  );

  const [idError, setIdError] = useState('');
  const [nameError, setNameError] = useState('');
  const [formError, setFormError] = useState('');
  const [autofillStatus, setAutofillStatus] = useState('');

  const [isProfileLocked, setIsProfileLocked] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [lockedData, setLockedData] = useState<PlayerProfile | null>(null);
  const [telegramJoined, setTelegramJoined] = useState(Boolean(initialProfile?.studentId));

  const lastCheckedSidRef = useRef('');
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialProfile?.studentId) {
      setStudentId(initialProfile.studentId);
      setFullName(initialProfile.name);
      setDisplayName(
        initialProfile.displayName !== initialProfile.name ? initialProfile.displayName : ''
      );
      setTelegram(initialProfile.telegram !== '-' ? initialProfile.telegram : '');
      setTelegramJoined(true);
    }
  }, [initialProfile]);

  const lockWithProfile = (profile: PlayerProfile) => {
    const clean: PlayerProfile = {
      studentId: String(profile.studentId || ''),
      name: String(profile.name || '').trim(),
      displayName: String(profile.displayName || profile.name || '').trim(),
      telegram: String(profile.telegram || '-').trim(),
    };
    setLockedData(clean);
    setIsProfileLocked(true);
    setIsEditingExisting(false);
    setFullName(clean.name);
    setDisplayName(clean.displayName !== clean.name ? clean.displayName : '');
    setTelegram(clean.telegram !== '-' ? clean.telegram : '');
    setNameError('');
    setTelegramJoined(true);
  };

  const unlockFields = (clearValues: boolean) => {
    setIsProfileLocked(false);
    setIsEditingExisting(false);
    setLockedData(null);
    if (clearValues) {
      setFullName('');
      setDisplayName('');
      setTelegram('');
      setTelegramJoined(false);
    }
    setNameError('');
  };

  const lookupProfile = async (sid: string) => {
    if (sid === lastCheckedSidRef.current) return;
    lastCheckedSidRef.current = sid;

    const localProfiles = getLocalProfiles();
    if (localProfiles[sid]) {
      lockWithProfile(localProfiles[sid]);
      setAutofillStatus('پروفایل شما بازیابی و قفل شد.');
    } else {
      setAutofillStatus('در حال بررسی شماره دانشجویی در دیتابیس...');
    }

    const cloud = await fetchPlayerProfileAndHistory(sid);
    if (lastCheckedSidRef.current !== sid) return;

    if (cloud?.found && cloud.profile) {
      saveLocalProfile(cloud.profile);
      if (Array.isArray(cloud.history) && cloud.history.length > 0) {
        saveLocalHistoryBatch(sid, cloud.history);
      }
      lockWithProfile(cloud.profile);
      setAutofillStatus('پروفایل از سرور بازیابی شد.');
    } else if (!localProfiles[sid]) {
      unlockFields(false);
      setAutofillStatus('شماره جدید است؛ لطفاً مشخصات را تکمیل کنید.');
    }
  };

  const handleStudentIdChange = (raw: string) => {
    const normalized = normalizeDigits(raw).trim();
    setStudentId(normalized);
    setFormError('');

    if (normalized !== lastCheckedSidRef.current && (isProfileLocked || isEditingExisting)) {
      unlockFields(true);
    }

    if (!normalized) {
      setIdError('');
      setAutofillStatus('');
      lastCheckedSidRef.current = '';
      return;
    }

    const res = validateStudentId(normalized);
    if (!res.valid) {
      setIdError(res.message || '');
      setAutofillStatus('');
      lastCheckedSidRef.current = '';
      return;
    }

    setIdError('');
    void lookupProfile(res.value!);
  };

  const handleNameChange = (raw: string) => {
    setFullName(raw);
    setFormError('');
    if (!raw.trim()) {
      setNameError('');
      return;
    }
    if (!validatePersianName(raw)) {
      setNameError('نام و نام خانوادگی را کامل و فقط با حروف فارسی وارد کنید.');
    } else {
      setNameError('');
    }
  };

  const handleEnableEdit = () => {
    playSfx('click');
    setIsProfileLocked(false);
    setIsEditingExisting(true);
    setTimeout(() => nameInputRef.current?.focus(), 20);
  };

  const handleTelegramClick = () => {
    playSfx('click');
    setTelegramJoined(true);
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!telegramJoined) {
      playSfx('lose');
      setFormError('برای ورود به مسابقه، ابتدا عضویت در کانال تلگرام انجمن الزامی است.');
      return;
    }

    const sidCheck = validateStudentId(studentId);
    if (!sidCheck.valid) {
      playSfx('lose');
      setIdError(sidCheck.message || '');
      setFormError('شماره دانشجویی باید دقیقاً ۹ رقم باشد.');
      return;
    }

    if (!isProfileLocked && !validatePersianName(fullName)) {
      playSfx('lose');
      setNameError('نام و نام خانوادگی را کامل و فقط با حروف فارسی وارد کنید.');
      setFormError('لطفاً نام و نام خانوادگی فارسی خود را کامل وارد کنید.');
      return;
    }

    const profile: PlayerProfile =
      isProfileLocked && lockedData
        ? {
            studentId: sidCheck.value!,
            name: lockedData.name,
            displayName: lockedData.displayName || lockedData.name,
            telegram: lockedData.telegram || '-',
          }
        : {
            studentId: sidCheck.value!,
            name: fullName.trim().replace(/\s+/g, ' '),
            displayName:
              displayName.trim().replace(/\s+/g, ' ') || fullName.trim().replace(/\s+/g, ' '),
            telegram: normalizeTelegramHandle(telegram),
          };

    onCompleteRegistration(profile, isEditingExisting);
  };

  return (
    <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex-1 flex flex-col justify-center gap-4">
      {/* 3-Step Exchange Onboarding Stepper */}
      <nav aria-label="مراحل ورود به چالش" className="w-full">
        <ol className="grid grid-cols-3 gap-2 sm:gap-3 text-xs">
          <li className="flex items-center gap-2 bg-[#12161C] border border-[#F0B90B]/60 rounded-lg px-3 py-2.5">
            <span className="w-6 h-6 rounded bg-[#F0B90B] text-[#0B0E11] font-mono font-black text-xs flex items-center justify-center shrink-0">
              1
            </span>
            <span className="font-bold text-[#EAECEF] truncate">ثبت‌نام و عضویت</span>
          </li>
          <li className="flex items-center gap-2 bg-[#12161C]/70 border border-[#2B3139] rounded-lg px-3 py-2.5 text-[#848E9C]">
            <span className="w-6 h-6 rounded bg-[#1E2329] text-[#848E9C] font-mono font-bold text-xs flex items-center justify-center shrink-0">
              2
            </span>
            <span className="font-semibold truncate">داستان کندل‌استیک</span>
          </li>
          <li className="flex items-center gap-2 bg-[#12161C]/70 border border-[#2B3139] rounded-lg px-3 py-2.5 text-[#848E9C]">
            <span className="w-6 h-6 rounded bg-[#1E2329] text-[#848E9C] font-mono font-bold text-xs flex items-center justify-center shrink-0">
              3
            </span>
            <span className="font-semibold truncate">شروع چالش ۵۰ ثانیه‌ای</span>
          </li>
        </ol>
      </nav>

      {/* Exchange Trader Access Terminal (No gameplay chart on this screen) */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Right Column (RTL): Trader Registration & Mandatory Channel Verification */}
        <section className="lg:col-span-7 bg-[#12161C] border border-[#2B3139] rounded-lg p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1.5 border-b border-[#22272F] pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-[#F0B90B] font-bold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>مرحله اول · احراز هویت معامله‌گر</span>
              </div>
              <span className="font-mono text-[10px] text-[#848E9C] bg-[#1E2329] border border-[#2B3139] px-2 py-0.5 rounded" dir="ltr">
                TRADER KYC
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-[#EAECEF] tracking-tight [text-wrap:balance]">
              ورود به ترمینال معاملاتی چارت مستر
            </h1>
            <p className="text-xs sm:text-sm text-[#848E9C] leading-relaxed">
              برای ثبت رسمی امتیاز در رده‌بندی انجمن علمی، مشخصات دانشجویی خود را تکمیل کرده و عضو
              کانال تلگرام انجمن شوید.
            </p>
          </div>

          <form id="playerForm" onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inputStudentId"
                  className="block text-xs font-medium text-[#B7BDC6] mb-1.5"
                >
                  شماره دانشجویی (دقیقاً ۹ رقم) <span className="text-[#F6465D]">*</span>
                </label>
                <input
                  id="inputStudentId"
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={9}
                  autoComplete="off"
                  placeholder="401123456"
                  value={studentId}
                  onChange={(e) => handleStudentIdChange(e.target.value)}
                  dir="ltr"
                  className={`w-full bg-[#0B0E11] border rounded-md px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#EAECEF] placeholder:text-[#474D57] outline-none transition-colors text-left focus:border-[#F0B90B] ${
                    idError ? 'border-[#F6465D]' : 'border-[#2B3139]'
                  }`}
                />
                {idError && (
                  <p role="alert" className="text-[11px] text-[#F6465D] mt-1 font-medium">
                    {idError}
                  </p>
                )}
                {!idError && autofillStatus && (
                  <p className="text-[11px] text-[#0ECB81] mt-1 font-medium">{autofillStatus}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="inputTelegram"
                  className="block text-xs font-medium text-[#B7BDC6] mb-1.5"
                >
                  آیدی تلگرام (اختیاری)
                </label>
                <input
                  id="inputTelegram"
                  type="text"
                  placeholder="@username"
                  value={telegram}
                  disabled={isProfileLocked}
                  onChange={(e) => setTelegram(e.target.value)}
                  dir="ltr"
                  className="w-full bg-[#0B0E11] border border-[#2B3139] focus:border-[#F0B90B] rounded-md px-3.5 py-2.5 text-sm font-mono text-[#EAECEF] placeholder:text-[#474D57] outline-none transition-colors text-left disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inputName"
                  className="block text-xs font-medium text-[#B7BDC6] mb-1.5"
                >
                  نام و نام خانوادگی (فارسی) <span className="text-[#F6465D]">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="inputName"
                  type="text"
                  required
                  placeholder="مثلاً: علی محمدی"
                  value={fullName}
                  disabled={isProfileLocked}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className={`w-full bg-[#0B0E11] border rounded-md px-3.5 py-2.5 text-sm text-[#EAECEF] placeholder:text-[#474D57] outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus:border-[#F0B90B] ${
                    nameError ? 'border-[#F6465D]' : 'border-[#2B3139]'
                  }`}
                />
                {nameError && (
                  <p role="alert" className="text-[11px] text-[#F6465D] mt-1 font-medium">
                    {nameError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="inputDisplayName"
                  className="block text-xs font-medium text-[#B7BDC6] mb-1.5"
                >
                  نام نمایشی در جدول (اختیاری)
                </label>
                <input
                  id="inputDisplayName"
                  type="text"
                  maxLength={24}
                  placeholder="مثلاً: گرگ وال‌استریت"
                  value={displayName}
                  disabled={isProfileLocked}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[#0B0E11] border border-[#2B3139] focus:border-[#F0B90B] rounded-md px-3.5 py-2.5 text-sm text-[#EAECEF] placeholder:text-[#474D57] outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            {(isProfileLocked || isEditingExisting) && (
              <div className="flex items-center justify-between gap-2 rounded-md bg-[#F0B90B]/10 border border-[#F0B90B]/35 px-3 py-2 text-xs text-[#FCD535]">
                <span>
                  {isProfileLocked
                    ? 'این شماره دانشجویی قبلاً ثبت شده و پروفایل قفل است.'
                    : 'حالت ویرایش فعال است؛ اطلاعات جدید در دیتابیس ذخیره می‌شود.'}
                </span>
                {isProfileLocked && (
                  <button
                    type="button"
                    onClick={handleEnableEdit}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#F0B90B]/20 hover:bg-[#F0B90B]/30 border border-[#F0B90B]/45 text-[#FCD535] text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>ویرایش</span>
                  </button>
                )}
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="text-xs text-[#F6465D] bg-[#F6465D]/12 border border-[#F6465D]/40 rounded-md px-3 py-2.5 text-center font-semibold"
              >
                {formError}
              </div>
            )}

            {/* Mandatory Channel Join + Proceed CTA */}
            <div className="flex flex-col gap-2.5 pt-2">
              <a
                href={TELEGRAM_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleTelegramClick}
                className={`w-full min-h-[44px] py-2.5 px-4 rounded-md border font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors ${
                  telegramJoined
                    ? 'bg-[#0ECB81]/12 border-[#0ECB81]/45 text-[#0ECB81] hover:bg-[#0ECB81]/20'
                    : 'bg-[#1E2329] border-[#F0B90B]/55 text-[#F0B90B] hover:bg-[#2B3139]'
                }`}
              >
                {telegramJoined ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <Send className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {telegramJoined
                    ? isProfileLocked
                      ? 'عضویت شما قبلاً در سیستم تایید شده است'
                      : 'عضویت در کانال تلگرام انجمن تایید شد'
                    : '۱. عضویت در کانال تلگرام انجمن (الزامی)'}
                </span>
              </a>

              <button
                type="submit"
                data-start="true"
                className={`w-full min-h-[48px] py-3 px-4 rounded-md font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  telegramJoined
                    ? 'bg-[#F0B90B] hover:bg-[#FCD535] text-[#0B0E11] active:scale-[0.99]'
                    : 'bg-[#1E2329] text-[#5E6673] border border-[#2B3139] hover:bg-[#22272F]'
                }`}
              >
                {telegramJoined ? (
                  <>
                    <span>۲. تایید ثبت‌نام و ادامه به داستان کندل</span>
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>ابتدا عضو کانال تلگرام انجمن شوید</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Left Column (RTL): Contract Specifications & Market Rules Card */}
        <aside className="lg:col-span-5 bg-[#12161C] border border-[#2B3139] rounded-lg p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#22272F] pb-3.5">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#EAECEF]">مشخصات بازار و قوانین</h2>
                <p className="text-[11px] font-mono text-[#848E9C] mt-0.5" dir="ltr">
                  PAXG/USDT · 15m Real Spot Data
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onOpenGuide();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-[#EAECEF] bg-[#1E2329] hover:bg-[#2B3139] border border-[#2B3139] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#F0B90B]" />
                <span>راهنما</span>
              </button>
            </div>

            <p className="text-xs text-[#B7BDC6] leading-relaxed">
              پس از تکمیل احراز هویت و مشاهده داستان کندل‌استیک، وارد ترمینال معاملاتی می‌شوید. با
              تحلیل <span className="text-[#EAECEF] font-bold">۲۰ کندل گذشته و حجم معاملات</span>،
              پوزیشن ۲۰ کندل آینده را ثبت کنید:
            </p>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-md bg-[#0ECB81]/[0.09] border border-[#0ECB81]/30 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-[#0ECB81] font-bold text-xs">
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  <span>خرید / صعودی</span>
                </div>
                <div className="font-mono text-[11px] font-bold text-[#EAECEF] mt-1 tabular-nums" dir="ltr">
                  &gt; +{THRESHOLD_PCT}%
                </div>
              </div>

              <div className="rounded-md bg-[#F0B90B]/[0.09] border border-[#F0B90B]/35 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-[#F0B90B] font-bold text-xs">
                  <Minus className="w-3.5 h-3.5 shrink-0" />
                  <span>رنج / ثابت</span>
                </div>
                <div className="font-mono text-[11px] font-bold text-[#EAECEF] mt-1 tabular-nums" dir="ltr">
                  ±{THRESHOLD_PCT}%
                </div>
              </div>

              <div className="rounded-md bg-[#F6465D]/[0.09] border border-[#F6465D]/30 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-[#F6465D] font-bold text-xs">
                  <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
                  <span>فروش / نزولی</span>
                </div>
                <div className="font-mono text-[11px] font-bold text-[#EAECEF] mt-1 tabular-nums" dir="ltr">
                  &lt; -{THRESHOLD_PCT}%
                </div>
              </div>
            </div>
          </div>

          {/* Exchange Contract Specs Table */}
          <div className="space-y-1.5 pt-3 border-t border-[#22272F] text-xs">
            <div className="flex items-center justify-between bg-[#0B0E11] border border-[#22272F] rounded-md px-3 py-2">
              <span className="text-[#848E9C]">سود هر پیش‌بینی موفق</span>
              <span className="font-mono font-bold text-[#0ECB81] tabular-nums" dir="ltr">
                100 ~ 200 PTS
              </span>
            </div>
            <div className="flex items-center justify-between bg-[#0B0E11] border border-[#22272F] rounded-md px-3 py-2">
              <span className="text-[#848E9C]">۳ سود پیاپی (اهرم تب طلایی)</span>
              <span className="font-mono font-bold text-[#F0B90B] tabular-nums" dir="ltr">
                2x Leverage
              </span>
            </div>
            <div className="flex items-center justify-between bg-[#0B0E11] border border-[#22272F] rounded-md px-3 py-2">
              <span className="text-[#848E9C]">جایزه / جریمه / رد چارت</span>
              <span className="font-mono font-bold tabular-nums" dir="ltr">
                <span className="text-[#0ECB81]">+4s</span>
                <span className="text-[#474D57]"> / </span>
                <span className="text-[#F6465D]">-5s</span>
                <span className="text-[#474D57]"> / </span>
                <span className="text-[#F0B90B]">-2s</span>
              </span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
