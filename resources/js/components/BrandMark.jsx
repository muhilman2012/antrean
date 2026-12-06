import React from 'react';

export default function BrandMark({ logoUrl, title, size = 'md', dark = false }) {
    const sizeMap = {
        sm: { cls: 'h-9 w-9', px: 36 },
        md: { cls: 'h-11 w-11', px: 44 },
        lg: { cls: 'h-14 w-14', px: 56 },
        xl: { cls: 'h-16 w-16', px: 64 },
    };
    const { cls: sizeClasses, px } = sizeMap[size] || sizeMap.md;

    if (logoUrl) {
        return (
            <div
                className={`${sizeClasses} shrink-0 overflow-hidden rounded-md border flex items-center justify-center p-1 ${
                    dark
                        ? 'border-[#2C3138] bg-[#181B20]'
                        : 'border-[#DEDBD3] bg-white'
                }`}
            >
                <img
                    src={logoUrl}
                    alt={title || 'Logo Antrian'}
                    width={px}
                    height={px}
                    decoding="async"
                    className="h-full w-full object-contain"
                />
            </div>
        );
    }

    // Default architectural civic emblem with valid ARIA role="img"
    return (
        <div
            role="img"
            aria-label={title || 'Logo Default Antrian'}
            className={`${sizeClasses} shrink-0 rounded-md border flex items-center justify-center ${
                dark
                    ? 'border-[#2E343C] bg-[#171A1F] text-[#F5F4F0]'
                    : 'border-[#141413] bg-[#141413] text-[#F5F4F0]'
            }`}
        >
            <svg
                aria-hidden="true"
                viewBox="0 0 36 36"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="h-[68%] w-[68%]"
            >
                <rect x="4" y="6" width="6" height="24" rx="1" fill="currentColor" fillOpacity="0.38" />
                <rect x="13" y="6" width="6" height="24" rx="1" fill="currentColor" fillOpacity="0.68" />
                <rect x="22" y="6" width="10" height="14" rx="1" fill="#D9480F" />
                <rect x="22" y="23" width="10" height="7" rx="1" fill="currentColor" />
            </svg>
        </div>
    );
}
