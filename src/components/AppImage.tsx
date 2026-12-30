import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface AppImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function AppImage({ src, alt, className = '' }: AppImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#E5F2F0] via-[#EEF1F0] to-[#D6E5E2] text-[#3E5C57] dark:from-[#162724] dark:via-[#131C1A] dark:to-[#1B2D2A] dark:text-[#7BA69F] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="h-6 w-6 opacity-70" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="eager"
      decoding="async"
    />
  );
}
