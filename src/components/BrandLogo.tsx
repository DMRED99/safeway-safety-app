import React from 'react';

interface BrandLogoProps {
  onClick?: () => void;
  size?: 'sm' | 'md';
  inverted?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  onClick,
  size = 'md',
  inverted = false,
}) => {
  const iconDim = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textClass =
    size === 'sm'
      ? 'text-base font-bold tracking-tight'
      : 'text-lg font-extrabold tracking-tight';

  const content = (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        className={`${iconDim} shrink-0`}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={inverted ? '#FFFFFF' : '#111936'}
        />
        <path
          d="M18 7.5L26.5 11.2V17.4C26.5 22.8 22.9 27.3 18 29C13.1 27.3 9.5 22.8 9.5 17.4V11.2L18 7.5Z"
          stroke={inverted ? '#111936' : '#FFFFFF'}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M14 21.5C14.8 18.2 16.5 17.6 18.2 16.5C19.8 15.5 21.1 14.3 21.8 12.2"
          stroke="#A78BFA"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="21.9" cy="12" r="2" fill="#F43F5E" />
      </svg>
      <span
        className={`font-display ${textClass} ${
          inverted ? 'text-white' : 'text-[#111936]'
        }`}
      >
        SAFEWAY
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 rounded-lg cursor-pointer"
        aria-label="SAFEWAY Home"
      >
        {content}
      </button>
    );
  }

  return content;
};
