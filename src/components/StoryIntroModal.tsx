import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, FastForward, Music, VolumeX } from 'lucide-react';
import {
  playSfx,
  startJapaneseStoryMusic,
  stopJapaneseStoryMusic,
} from '../utils/sound';

interface StoryIntroModalProps {
  open: boolean;
  startAfterFinish: boolean;
  variant?: 'page' | 'modal';
  muted?: boolean;
  onToggleMute?: () => void;
  onFinish: () => void;
}

interface StorySlide {
  title: string;
  kanji: string;
  text: string;
  renderArtwork: () => React.ReactNode;
}

/** Authentic notched Japanese cherry blossom petal SVG */
function SakuraPetalSvg({
  size,
  tone,
}: {
  size: number;
  tone: 'light' | 'blush' | 'rose';
}) {
  const fill =
    tone === 'light'
      ? '#ffe4e6'
      : tone === 'blush'
        ? '#fbcfe8'
        : '#fda4af';
  const accent =
    tone === 'light'
      ? '#fda4af'
      : tone === 'blush'
        ? '#f472b6'
        : '#fb7185';

  return (
    <svg
      width={size}
      height={Math.round(size * 0.85)}
      viewBox="0 0 24 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Classic cherry blossom petal with subtle V-notch at tip */}
      <path
        d="M12 19C6.4 17.5 1.8 12.6 2.2 6.8C2.5 2.8 5.6 0.8 8.6 1.6C10.2 2 11.2 3.4 12 4.9C12.8 3.4 13.8 2 15.4 1.6C18.4 0.8 21.5 2.8 21.8 6.8C22.2 12.6 17.6 17.5 12 19Z"
        fill={fill}
        fillOpacity="0.92"
      />
      <path
        d="M12 18.2C9.4 16 7.5 12.5 8.1 8.5C9.4 9.5 11 11.5 12 14.5C13 11.5 14.6 9.5 15.9 8.5C16.5 12.5 14.6 16 12 18.2Z"
        fill={accent}
        fillOpacity="0.45"
      />
    </svg>
  );
}

/** Flowering Japanese cherry blossom branch draping from stage corner */
function SakuraBranchCorner({ side }: { side: 'left' | 'right' }) {
  const isRight = side === 'right';
  return (
    <svg
      className={`pointer-events-none absolute top-0 ${
        isRight ? 'right-0 sakura-branch-right' : 'left-0 sakura-branch-left'
      } w-36 sm:w-44 h-24 sm:h-28 z-10 opacity-90`}
      viewBox="0 0 180 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <g transform={isRight ? 'translate(180, 0) scale(-1, 1)' : undefined}>
        {/* Dark Japanese cherry wood branch */}
        <path
          d="M-6 14 C30 22, 68 30, 114 50 C134 58, 152 60, 170 55"
          stroke="#472a2c"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M44 26 C60 44, 72 60, 92 72"
          stroke="#573235"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M84 37 C104 28, 122 24, 142 26"
          stroke="#573235"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Five-petal sakura blossom cluster 1 */}
        <g transform="translate(38, 25)">
          <circle cx="0" cy="-7" r="5.5" fill="#fbcfe8" />
          <circle cx="6.5" cy="-2" r="5.5" fill="#fecdd3" />
          <circle cx="4" cy="5.5" r="5.5" fill="#fbcfe8" />
          <circle cx="-4" cy="5.5" r="5.5" fill="#fda4af" />
          <circle cx="-6.5" cy="-2" r="5.5" fill="#ffe4e6" />
          <circle cx="0" cy="0" r="2.6" fill="#fbbf24" />
        </g>

        {/* Blossom cluster 2 */}
        <g transform="translate(96, 44) scale(0.86)">
          <circle cx="0" cy="-7" r="5.5" fill="#ffe4e6" />
          <circle cx="6.5" cy="-2" r="5.5" fill="#fbcfe8" />
          <circle cx="4" cy="5.5" r="5.5" fill="#fda4af" />
          <circle cx="-4" cy="5.5" r="5.5" fill="#fecdd3" />
          <circle cx="-6.5" cy="-2" r="5.5" fill="#fbcfe8" />
          <circle cx="0" cy="0" r="2.4" fill="#f59e0b" />
        </g>

        {/* Blossom cluster 3 */}
        <g transform="translate(136, 26) scale(0.7)">
          <circle cx="0" cy="-7" r="5.5" fill="#fecdd3" />
          <circle cx="6.5" cy="-2" r="5.5" fill="#ffe4e6" />
          <circle cx="4" cy="5.5" r="5.5" fill="#fbcfe8" />
          <circle cx="-4" cy="5.5" r="5.5" fill="#fda4af" />
          <circle cx="-6.5" cy="-2" r="5.5" fill="#fecdd3" />
          <circle cx="0" cy="0" r="2.2" fill="#fbbf24" />
        </g>

        {/* Blossom cluster 4 */}
        <g transform="translate(74, 62) scale(0.75)">
          <circle cx="0" cy="-7" r="5.5" fill="#fbcfe8" />
          <circle cx="6.5" cy="-2" r="5.5" fill="#fda4af" />
          <circle cx="4" cy="5.5" r="5.5" fill="#ffe4e6" />
          <circle cx="-4" cy="5.5" r="5.5" fill="#fecdd3" />
          <circle cx="-6.5" cy="-2" r="5.5" fill="#fbcfe8" />
          <circle cx="0" cy="0" r="2.2" fill="#fbbf24" />
        </g>

        {/* Small unopened sakura buds */}
        <ellipse cx="160" cy="56" rx="4.5" ry="3" fill="#fb7185" opacity="0.88" />
        <ellipse cx="94" cy="73" rx="4" ry="2.6" fill="#fda4af" opacity="0.85" />
        <ellipse cx="116" cy="52" rx="3.5" ry="2.4" fill="#fbcfe8" opacity="0.85" />
      </g>
    </svg>
  );
}

const SLIDES: StorySlide[] = [
  {
    title: 'ساکاتا، ژاپن (۱۷۵۵ میلادی) — تاجر جوان برنج',
    kanji: '本間 宗久 · تجارت برنج',
    text: 'در قرن هجدهم میلادی، جوانی باهوش به نام «مونهیسا هوما» (Munehisa Homma) در شهر بندری ساکاتا، کسب‌وکار خانوادگی تجارت برنج را به دست گرفت. او به سرعت متوجه شد که قیمت برنج فقط به آب‌وهوا وابسته نیست؛ بلکه ترس و طمع انسان‌ها بازار را تکان می‌دهد.',
    renderArtwork: () => (
      <svg className="w-full h-full" viewBox="0 0 400 220" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="sunJapan" cx="50%" cy="45%" r="48%">
            <stop offset="0%" stopColor="#fb7185" stopOpacity="0.72" />
            <stop offset="62%" stopColor="#f59e0b" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="fujiGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        <circle cx="200" cy="96" r="88" fill="url(#sunJapan)" />
        <circle cx="200" cy="92" r="44" fill="#f43f5e" opacity="0.34" />
        {/* Mount Fuji */}
        <polygon points="30,198 145,88 185,120 235,76 370,198" fill="url(#fujiGrad)" opacity="0.9" />
        <polygon points="145,88 128,105 140,103 148,110 156,102 165,105" fill="#fff1f2" opacity="0.86" />
        <polygon points="235,76 214,98 226,95 235,104 245,95 256,98" fill="#fff1f2" opacity="0.9" />
        {/* Soft Edo Horizon Mist */}
        <g className="japanese-mist">
          <rect x="28" y="156" width="130" height="8" rx="4" fill="#fbcfe8" opacity="0.2" />
          <rect x="242" y="144" width="128" height="7" rx="3.5" fill="#fde68a" opacity="0.18" />
        </g>
        {/* Traditional Vermilion Torii Gate */}
        <g opacity="0.82" stroke="#fb7185" strokeWidth="2.6" fill="none">
          <path d="M50 135 Q75 142 100 135" />
          <line x1="57" y1="143" x2="93" y2="143" />
          <line x1="64" y1="137" x2="62" y2="180" />
          <line x1="86" y1="137" x2="88" y2="180" />
        </g>
        {/* Rice Bales */}
        <g transform="translate(272, 146)">
          <ellipse cx="28" cy="34" rx="24" ry="12" fill="#d97706" stroke="#fbbf24" strokeWidth="1.5" />
          <ellipse cx="64" cy="34" rx="24" ry="12" fill="#b45309" stroke="#fbbf24" strokeWidth="1.5" />
          <ellipse cx="46" cy="21" rx="24" ry="12" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.5" />
          <line x1="20" y1="24" x2="20" y2="44" stroke="#78350f" strokeWidth="2" />
          <line x1="36" y1="24" x2="36" y2="44" stroke="#78350f" strokeWidth="2" />
          <line x1="46" y1="10" x2="46" y2="31" stroke="#78350f" strokeWidth="2" />
        </g>
        {/* Munehisa Homma */}
        <g transform="translate(152, 62)">
          <g className="homma-character">
            <circle cx="48" cy="70" r="54" fill="rgba(251,113,133,0.09)" />
            <path d="M16 138 L24 84 L48 76 L72 84 L80 138 Z" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
            <path d="M36 80 L48 106 L60 80" fill="none" stroke="#f59e0b" strokeWidth="2.5" />
            <circle cx="48" cy="54" r="18" fill="#fde68a" />
            <path d="M30 50 C30 34, 66 34, 66 50 C62 42, 34 42, 30 50 Z" fill="#0f172a" />
            <rect x="43" y="29" width="10" height="9" rx="4" fill="#0f172a" />
            <line x1="38" y1="53" x2="44" y2="54" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="58" y1="53" x2="52" y2="54" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M44 63 Q48 66 52 63" stroke="#92400e" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <rect x="26" y="96" width="44" height="14" rx="4" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.5" />
            <circle cx="26" cy="103" r="4" fill="#b45309" />
            <circle cx="70" cy="103" r="4" fill="#b45309" />
          </g>
        </g>
        {/* Glowing Chochin Paper Lantern */}
        <g transform="translate(328, 66)">
          <g className="lantern-float">
            <circle cx="16" cy="24" r="24" fill="rgba(244,63,94,0.22)" />
            <line x1="16" y1="0" x2="16" y2="10" stroke="#f59e0b" strokeWidth="1.5" />
            <rect x="6" y="10" width="20" height="28" rx="9" fill="#f43f5e" stroke="#fbbf24" strokeWidth="1.5" />
            <line x1="6" y1="19" x2="26" y2="19" stroke="#fde68a" strokeWidth="1" />
            <line x1="6" y1="29" x2="26" y2="29" stroke="#fde68a" strokeWidth="1" />
          </g>
        </g>
      </svg>
    ),
  },
  {
    title: 'بورس برنج دوجیما و شبکه پیام‌رسان‌های مخفی',
    kanji: '堂島米会所 · بازار دوجیما',
    text: 'هوما راهی شهر «اوساکا» و بزرگ‌ترین بورس معاملات آتی جهان یعنی «بازار برنج دوجیما» شد. او شبکه‌ای از دیده‌بان‌ها را در پشت‌بام‌ها مستقر کرد تا با پرچم و دود، تغییر قیمت‌ها را از ساکاتا به اوساکا در چند دقیقه مخابره کنند!',
    renderArtwork: () => (
      <svg className="w-full h-full" viewBox="0 0 400 220" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="35" r="1.5" fill="#fde68a" opacity="0.8" />
        <circle cx="130" cy="24" r="2" fill="#fbcfe8" opacity="0.85" />
        <circle cx="290" cy="30" r="1.5" fill="#fde68a" opacity="0.8" />
        <circle cx="350" cy="48" r="2" fill="#fda4af" opacity="0.75" />
        {/* Crescent Edo Moon */}
        <circle cx="200" cy="44" r="18" fill="#fef3c7" opacity="0.22" />
        <path d="M18 175 Q65 155 112 175 L102 185 L28 185 Z" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
        <path d="M285 170 Q335 148 385 170 L375 182 L295 182 Z" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.5" />
        <path
          d="M90 132 Q145 78 200 112 T315 122"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          className="brush-stroke-anim"
        />
        <g transform="translate(55, 118)">
          <circle cx="15" cy="14" r="7" fill="#fde68a" />
          <path d="M6 42 L10 22 L20 22 L24 42 Z" fill="#0ea5e9" />
          <line x1="22" y1="26" x2="38" y2="8" stroke="#f8fafc" strokeWidth="2" />
          <polygon points="38,8 54,13 38,19" fill="#10b981" />
        </g>
        <g transform="translate(158, 72)">
          <g className="homma-character">
            <circle cx="42" cy="58" r="46" fill="rgba(251,113,133,0.08)" />
            <path d="M14 125 L22 76 L42 68 L62 76 L70 125 Z" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
            <circle cx="42" cy="48" r="16" fill="#fde68a" />
            <path d="M26 44 C26 30, 58 30, 58 44 Z" fill="#0f172a" />
            <rect x="38" y="25" width="8" height="8" rx="3" fill="#0f172a" />
            <path d="M56 84 L82 66 A28 28 0 0 1 84 96 Z" fill="#f43f5e" stroke="#f59e0b" strokeWidth="1.5" />
          </g>
        </g>
        <g transform="translate(310, 112)">
          <circle cx="15" cy="14" r="7" fill="#fde68a" />
          <path d="M6 42 L10 22 L20 22 L24 42 Z" fill="#f59e0b" />
          <line x1="8" y1="26" x2="-8" y2="8" stroke="#f8fafc" strokeWidth="2" />
          <polygon points="-8,8 -24,13 -8,19" fill="#f43f5e" />
        </g>
      </svg>
    ),
  },
  {
    title: 'تولد کندل‌استیک ژاپنی؛ ثبت هیجان در یک شمع',
    kanji: 'ローソク足 · نمودار شمعی',
    text: 'هوما برای اینکه گذشته و احساسات معامله‌گران را روی کاغذ ببیند، ۴ قیمت کلیدی هر روز (باز شدن، بسته شدن، بالاترین و پایین‌ترین قیمت) را به شکل یک «شمع» با بدنه و فتیله نقاشی کرد: شمع صعودی (سبز) و شمع نزولی (قرمز)!',
    renderArtwork: () => (
      <svg className="w-full h-full" viewBox="0 0 400 220" xmlns="http://www.w3.org/2000/svg">
        <rect x="52" y="22" width="296" height="172" rx="14" fill="#0b1222" stroke="#f59e0b" strokeWidth="2" />
        <rect x="44" y="18" width="12" height="180" rx="5" fill="#b45309" stroke="#fde68a" strokeWidth="1.2" />
        <rect x="344" y="18" width="12" height="180" rx="5" fill="#b45309" stroke="#fde68a" strokeWidth="1.2" />
        <g stroke="#334155" strokeWidth="1" strokeDasharray="3 3">
          <line x1="75" y1="46" x2="325" y2="46" />
          <line x1="75" y1="74" x2="325" y2="74" />
          <line x1="75" y1="142" x2="325" y2="142" />
          <line x1="75" y1="170" x2="325" y2="170" />
        </g>
        <g className="candle-bar-anim">
          <line x1="138" y1="46" x2="138" y2="170" stroke="#10b981" strokeWidth="3" />
          <rect x="122" y="74" width="32" height="68" rx="4" fill="#10b981" fillOpacity="0.88" stroke="#a7f3d0" strokeWidth="1.5" />
          <text x="138" y="38" fill="#34d399" fontSize="10" fontWeight="bold" textAnchor="middle">
            صعودی (▲)
          </text>
        </g>
        <g className="candle-bar-anim" style={{ animationDelay: '0.2s' }}>
          <line x1="215" y1="52" x2="215" y2="168" stroke="#f43f5e" strokeWidth="3" />
          <rect x="199" y="78" width="32" height="64" rx="4" fill="#f43f5e" fillOpacity="0.88" stroke="#fecdd3" strokeWidth="1.5" />
          <text x="215" y="38" fill="#fb7185" fontSize="10" fontWeight="bold" textAnchor="middle">
            نزولی (▼)
          </text>
        </g>
        <g fontFamily="JetBrains Mono, monospace" fontSize="9" fontWeight="bold">
          <text x="255" y="49" fill="#fde68a">HIGH (سقف)</text>
          <text x="255" y="77" fill="#38bdf8">CLOSE / OPEN</text>
          <text x="255" y="145" fill="#38bdf8">OPEN / CLOSE</text>
          <text x="255" y="173" fill="#fde68a">LOW (کف)</text>
        </g>
        <g transform="translate(292, 95) rotate(-28)">
          <rect x="0" y="0" width="7" height="48" rx="3" fill="#d97706" />
          <path d="M0 48 L7 48 L3.5 64 Z" fill="#f8fafc" />
        </g>
      </svg>
    ),
  },
  {
    title: 'راز ۱۰۰ معامله موفق متوالی و چالش امروز تو',
    kanji: '酒田五法 · قوانین ساکاتا',
    text: 'مونهیسا هوما با همین نمودارهای شمعی و ابداع «قوانین پنج‌گانه ساکاتا» توانست ۱۰۰ معامله‌ی سوددهِ پی‌درپی ثبت کند! حالا ۲۷۰ سال بعد، نوبت توست که پشت چارت‌های واقعی بنشینی و قدرت تحلیل کندل‌ها را ثابت کنی.',
    renderArtwork: () => (
      <svg className="w-full h-full" viewBox="0 0 400 220" xmlns="http://www.w3.org/2000/svg">
        <circle cx="200" cy="110" r="88" fill="rgba(245,158,11,0.12)" />
        <g opacity="0.88">
          <line x1="70" y1="145" x2="70" y2="180" stroke="#f43f5e" strokeWidth="2" />
          <rect x="64" y="152" width="12" height="18" rx="2" fill="#f43f5e" />
          <line x1="100" y1="125" x2="100" y2="168" stroke="#10b981" strokeWidth="2" />
          <rect x="94" y="132" width="12" height="26" rx="2" fill="#10b981" />
          <line x1="130" y1="100" x2="130" y2="145" stroke="#10b981" strokeWidth="2" />
          <rect x="124" y="108" width="12" height="28" rx="2" fill="#10b981" />
          <line x1="270" y1="82" x2="270" y2="130" stroke="#10b981" strokeWidth="2" />
          <rect x="264" y="90" width="12" height="30" rx="2" fill="#10b981" />
          <line x1="300" y1="58" x2="300" y2="108" stroke="#10b981" strokeWidth="2" />
          <rect x="294" y="66" width="12" height="32" rx="2" fill="#10b981" />
          <line x1="330" y1="35" x2="330" y2="85" stroke="#f59e0b" strokeWidth="2.5" />
          <rect x="323" y="42" width="14" height="34" rx="2" fill="#f59e0b" />
        </g>
        <path
          d="M60 175 L135 120 L265 95 L342 36"
          fill="none"
          stroke="#10b981"
          strokeWidth="3"
          strokeLinecap="round"
          className="brush-stroke-anim"
        />
        <polygon points="348,31 333,34 343,45" fill="#10b981" />
        <g transform="translate(152, 54)">
          <g className="homma-character">
            <path d="M12 146 L22 86 L48 76 L74 86 L84 146 Z" fill="#1e293b" stroke="#f59e0b" strokeWidth="2.5" />
            <path d="M34 80 L48 112 L62 80" fill="none" stroke="#10b981" strokeWidth="2.8" />
            <circle cx="48" cy="54" r="19" fill="#fde68a" />
            <path d="M29 50 C29 33, 67 33, 67 50 Z" fill="#0f172a" />
            <rect x="43" y="27" width="10" height="9" rx="4" fill="#0f172a" />
            <path d="M38 52 Q41 49 44 52" stroke="#0f172a" strokeWidth="2" fill="none" />
            <path d="M52 52 Q55 49 58 52" stroke="#0f172a" strokeWidth="2" fill="none" />
            <path d="M42 62 Q48 68 54 62" stroke="#92400e" strokeWidth="2" fill="none" strokeLinecap="round" />
            <circle cx="48" cy="122" r="13" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1.5" />
            <text x="48" y="126" fill="#090d16" fontSize="10" fontWeight="900" textAnchor="middle" fontFamily="JetBrains Mono">
              100x
            </text>
          </g>
        </g>
      </svg>
    ),
  },
];

export function StoryIntroModal({
  open,
  startAfterFinish,
  variant = 'modal',
  muted = false,
  onToggleMute,
  onFinish,
}: StoryIntroModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [typedLength, setTypedLength] = useState(0);

  // Full-viewport layered sakura blossom shower (balanced for smooth 60fps on mobile)
  const backdropPetals = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const tones: Array<'light' | 'blush' | 'rose'> = ['light', 'blush', 'rose'];
        const layer = i % 3; // 0 = far, 1 = mid, 2 = near
        return {
          id: i,
          size: layer === 2 ? 17 + (i % 4) : layer === 1 ? 13 + (i % 4) : 10 + (i % 3),
          left: `${(i * 6.3 + (i % 3) * 1.9) % 100}%`,
          fallDuration: `${8.6 + (i % 5) * 1.6}s`,
          flutterDuration: `${3.2 + (i % 4) * 0.75}s`,
          delay: `${-(i * 0.85)}s`,
          drift: `${-65 - (i % 5) * 26}px`,
          opacity: layer === 2 ? 0.9 : layer === 1 ? 0.78 : 0.54,
          tone: tones[i % 3],
        };
      }),
    []
  );

  // Inner stage falling petals for parallax depth inside the Japanese illustration
  const stagePetals = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        size: 11 + (i % 3) * 2,
        left: `${12 + ((i * 15.5) % 78)}%`,
        fallDuration: `${5.8 + (i % 4) * 1.1}s`,
        flutterDuration: `${2.9 + (i % 3) * 0.6}s`,
        delay: `${-(i * 0.95)}s`,
        tone: (i % 2 === 0 ? 'light' : 'blush') as 'light' | 'blush',
      })),
    []
  );

  // Start calm Japanese Koto & Shakuhachi soundtrack while story is open
  useEffect(() => {
    if (!open) return;
    startJapaneseStoryMusic();
    return () => {
      stopJapaneseStoryMusic();
    };
  }, [open]);

  // Reset to slide 0 when story opens
  useEffect(() => {
    if (!open) return;
    setSlideIdx(0);
  }, [open]);

  // Typewriter & subtle harmonic koto transition note on slide change
  useEffect(() => {
    if (!open) return;
    if (slideIdx > 0) {
      playSfx('koto');
    }
    const fullText = SLIDES[slideIdx].text;
    setTypedLength(0);

    const timer = window.setInterval(() => {
      setTypedLength((prev) => {
        if (prev + 3 >= fullText.length) {
          window.clearInterval(timer);
          return fullText.length;
        }
        return prev + 3;
      });
    }, 18);

    return () => window.clearInterval(timer);
  }, [open, slideIdx]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onFinish();
      } else if (e.key === 'ArrowLeft' || e.key === 'Enter') {
        e.preventDefault();
        if (slideIdx < SLIDES.length - 1) setSlideIdx((s) => s + 1);
        else onFinish();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (slideIdx > 0) setSlideIdx((s) => s - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, slideIdx, onFinish]);

  if (!open) return null;

  const current = SLIDES[slideIdx];
  const isLast = slideIdx === SLIDES.length - 1;

  const renderSakuraRain = () => (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 japanese-story-backdrop"
      aria-hidden="true"
    >
      {backdropPetals.map((p) => {
        const wrapperStyle: CSSProperties & Record<string, string | number> = {
          left: p.left,
          animationDuration: p.fallDuration,
          animationDelay: p.delay,
          '--petal-drift': p.drift,
          '--petal-opacity': p.opacity,
        };
        return (
          <div key={p.id} className="sakura-fall-wrapper" style={wrapperStyle}>
            <div
              className="sakura-flutter"
              style={{
                animationDuration: p.flutterDuration,
                animationDelay: p.delay,
              }}
            >
              <SakuraPetalSvg size={p.size} tone={p.tone} />
            </div>
          </div>
        );
      })}
    </div>
  );

  const cardContent = (
    <div
      onClick={() => {
        // Ensure Web Audio unlocks smoothly if browser waited for a gesture
        if (!muted) startJapaneseStoryMusic();
      }}
      className="relative z-10 w-full max-w-2xl bg-[#0f1624]/95 border border-rose-400/30 rounded-2xl p-4 sm:p-6 flex flex-col gap-4 shadow-2xl shadow-rose-950/25"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-3">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-mono font-bold text-amber-400">OSAKA · 1755 AD</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-400">
            {slideIdx + 1} / {SLIDES.length}
          </span>

          {/* Calm Japanese Ambient Music Toggle */}
          {onToggleMute && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute();
              }}
              data-testid="story-music-toggle"
              aria-label={muted ? 'پخش موسیقی آرام ژاپنی' : 'قطع موسیقی آرام ژاپنی'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                muted
                  ? 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-slate-200'
                  : 'bg-rose-500/12 border-rose-400/35 text-rose-200 hover:bg-rose-500/20'
              }`}
            >
              {muted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  <span>موسیقی خاموش</span>
                </>
              ) : (
                <>
                  <Music className="w-3 h-3 text-rose-300" />
                  <span>موسیقی ژاپنی</span>
                  <span className="inline-flex items-end gap-0.5 h-3 mr-0.5" aria-hidden="true">
                    <span className="w-0.5 h-full bg-rose-300 rounded-full music-bar-1" />
                    <span className="w-0.5 h-full bg-amber-300 rounded-full music-bar-2" />
                    <span className="w-0.5 h-full bg-rose-300 rounded-full music-bar-3" />
                  </span>
                </>
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
        >
          <span>{startAfterFinish ? 'رد کردن داستان و ورود به بازی' : 'بستن داستان'}</span>
          <FastForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4-step progress strip */}
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {SLIDES.map((_, idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors ${
              idx <= slideIdx ? 'bg-gradient-to-l from-amber-400 to-rose-400' : 'bg-slate-800'
            }`}
          />
        ))}
      </div>

      {/* Japanese Edo Artwork Stage with Sakura Branches & Falling Petals */}
      <div className="relative w-full h-56 sm:h-64 rounded-xl bg-gradient-to-b from-[#171127] via-[#0e1526] to-[#090d16] border border-rose-500/20 overflow-hidden flex items-center justify-center">
        {/* Flowering Sakura Branches draping from top corners */}
        <SakuraBranchCorner side="left" />
        <SakuraBranchCorner side="right" />

        {/* Miniature falling sakura petals inside the scene */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10" aria-hidden="true">
          {stagePetals.map((p) => (
            <div
              key={p.id}
              className="sakura-stage-wrapper"
              style={{
                left: p.left,
                animationDuration: p.fallDuration,
                animationDelay: p.delay,
              }}
            >
              <div
                className="sakura-flutter"
                style={{
                  animationDuration: p.flutterDuration,
                  animationDelay: p.delay,
                }}
              >
                <SakuraPetalSvg size={p.size} tone={p.tone} />
              </div>
            </div>
          ))}
        </div>

        <div className="relative z-[5] w-full h-full flex items-center justify-center">
          {current.renderArtwork()}
        </div>
      </div>

      {/* Narrative Box */}
      <div className="bg-[#090d16]/90 border border-slate-800 rounded-xl p-4 min-h-[120px] flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="storySlideHeading" className="text-sm sm:text-base font-black text-amber-300">
            {current.title}
          </h2>
          <span className="text-[11px] font-semibold text-rose-300">{current.kanji}</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
          {current.text.slice(0, typedLength)}
        </p>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-between gap-2.5">
        <button
          type="button"
          disabled={slideIdx === 0}
          onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ArrowRight className="w-4 h-4" />
          <span>قبلی</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isLast) setSlideIdx((s) => s + 1);
            else onFinish();
          }}
          className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>
            {isLast
              ? startAfterFinish
                ? 'ورود به میدان و شروع بازی'
                : 'پایان داستان و بازگشت'
              : 'ادامه داستان'}
          </span>
          {!isLast && <ArrowLeft className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  if (variant === 'page') {
    return (
      <main className="relative w-full max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex-1 flex flex-col items-center justify-center gap-5 overflow-hidden">
        {renderSakuraRain()}

        {/* 3-Step Journey Indicator (Step 2 Active) */}
        <nav aria-label="مراحل ورود به چالش" className="relative z-10 w-full">
          <ol className="grid grid-cols-3 gap-2 sm:gap-4 text-xs">
            <li className="flex items-center gap-2 bg-[#0f1624] border border-emerald-500/30 rounded-xl px-3 py-2.5 text-emerald-300">
              <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono font-black text-xs flex items-center justify-center shrink-0">
                ✓
              </span>
              <span className="font-semibold truncate">ثبت‌نام و عضویت</span>
            </li>
            <li className="flex items-center gap-2 bg-[#0f1624] border border-amber-400/55 rounded-xl px-3 py-2.5">
              <span className="w-6 h-6 rounded-lg bg-amber-400 text-slate-950 font-mono font-black text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <span className="font-bold text-white truncate">داستان کندل‌استیک</span>
            </li>
            <li className="flex items-center gap-2 bg-[#0f1624]/60 border border-slate-800/90 rounded-xl px-3 py-2.5 text-slate-400">
              <span className="w-6 h-6 rounded-lg bg-slate-800 text-slate-400 font-mono font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <span className="font-semibold truncate">شروع چالش ۵۰ ثانیه‌ای</span>
            </li>
          </ol>
        </nav>

        {cardContent}
      </main>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="storySlideHeading"
      className="fixed inset-0 z-50 bg-[#050811]/95 flex items-center justify-center p-3 sm:p-5 overflow-hidden"
    >
      {renderSakuraRain()}
      <div className="relative z-10 w-full flex justify-center max-h-[92dvh] overflow-y-auto">
        {cardContent}
      </div>
    </div>
  );
}
