interface AssociationLogoProps {
  className?: string;
}

export function AssociationLogo({ className = 'w-9 h-9' }: AssociationLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 200 200"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        fill="#cbd5e1"
        d="M100 32c-4.5 0-8.9.4-13.1 1.2l-3.2-13.5-15.4 3.7 1.4 13.8c-7.6 3.1-14.5 7.5-20.4 13l-11.5-8-9.1 13 10.3 9.4c-4.3 6.9-7.4 14.6-9.1 22.8l-13.8 1.4v15.8l13.8 1.4c1.7 8.2 4.8 15.9 9.1 22.8l-10.3 9.4 9.1 13 11.5-8c5.9 5.5 12.8 9.9 20.4 13l-1.4 13.8 15.4 3.7 3.2-13.5c4.2.8 8.6 1.2 13.1 1.2s8.9-.4 13.1-1.2l3.2 13.5 15.4-3.7-1.4-13.8c7.6-3.1 14.5-7.5 20.4-13l11.5 8 9.1-13-10.3-9.4c4.3-6.9 7.4-14.6 9.1-22.8l13.8-1.4V88.2l-13.8-1.4c-1.7-8.2-4.8-15.9-9.1-22.8l10.3-9.4-9.1-13-11.5 8c-5.9-5.5-12.8-9.9-20.4-13l1.4-13.8-15.4-3.7-3.2 13.5c-4.2-.8-8.6-1.2-13.1-1.2zm0 22c24.3 0 44 19.7 44 44s-19.7 44-44 44-44-19.7-44-44 19.7-44 44-44z"
      />
      <path fill="#f8fafc" d="M93 52h14l-3 44h-8z" />
      <rect x="88" y="48" width="24" height="5" rx="2" fill="#f8fafc" />
      <path
        fill="#f59e0b"
        d="M100 12c-9 11-14 20-9 30 2 4 6 6 9 6s7-2 9-6c5-10 0-19-9-30zm0 14c3 4 4 8 2 12-1 2-3 2-4 0-2-4-1-8 2-12z"
      />
      <rect x="68" y="114" width="11" height="24" rx="2" fill="#059669" />
      <rect x="84" y="102" width="11" height="36" rx="2" fill="#10b981" />
      <rect x="100" y="108" width="11" height="30" rx="2" fill="#059669" />
      <rect x="116" y="92" width="11" height="46" rx="2" fill="#10b981" />
      <path
        d="M26 154 L76 102 L104 114 L158 58"
        fill="none"
        stroke="#090d16"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M26 154 L76 102 L104 114 L158 58"
        fill="none"
        stroke="#10b981"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon points="174,42 142,50 164,72" fill="#10b981" />
    </svg>
  );
}
