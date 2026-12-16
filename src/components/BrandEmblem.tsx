import { useState } from 'react';

interface BrandEmblemProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandEmblemProps['size']>, string> = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-14 h-14 rounded-2xl',
};

export function BrandEmblem({ size = 'md', className = '' }: BrandEmblemProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-teal-900/5 dark:bg-teal-400/10 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
    >
      {!imgFailed ? (
        <img
          src="/src/assets/images/baraya_avatar_emblem_1794828429463.jpg"
          alt="Lambang Baraya Basa Sunda"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className="w-3/4 h-3/4 text-teal-700 dark:text-teal-300"
        >
          <path
            d="M6 28C11 20 15 16 20 12C25 16 29 20 34 28"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11 31C15 24 18 22 20 20C22 22 25 24 29 31"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
          <circle cx="20" cy="9" r="2.2" fill="currentColor" />
        </svg>
      )}
    </div>
  );
}
