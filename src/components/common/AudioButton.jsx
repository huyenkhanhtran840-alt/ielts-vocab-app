import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { speakWord } from '../../utils/ttsHandler';

export default function AudioButton({
  text,
  rate,
  lang,
  size = 'md',
  variant = 'soft',
  className = '',
  title = 'Phát âm',
}) {
  const [speaking, setSpeaking] = useState(false);

  const handleClick = async (e) => {
    e.stopPropagation();
    if (!text) return;
    setSpeaking(true);
    try {
      await speakWord(text, { rate, lang });
    } finally {
      setSpeaking(false);
    }
  };

  const sizeMap = {
    sm: 'h-8 w-8',
    md: 'h-9 w-9',
    lg: 'h-12 w-12',
    xl: 'h-20 w-20',
  };

  const iconSizeMap = {
    sm: 15,
    md: 17,
    lg: 22,
    xl: 34,
  };

  const variantMap = {
    soft: 'bg-violet-50 text-violet-600 hover:bg-violet-100 border border-violet-100',
    solid: 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-200',
    ghost: 'bg-white/20 text-white hover:bg-white/30 backdrop-blur-sm',
    neutral: 'bg-slate-100 text-slate-700 hover:bg-slate-200',
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={title}
      title={title}
      className={`inline-flex items-center justify-center rounded-full transition-all active:scale-95 shrink-0 ${
        sizeMap[size] || sizeMap.md
      } ${variantMap[variant] || variantMap.soft} ${
        speaking ? 'ring-4 ring-violet-200/70 scale-105' : ''
      } ${className}`}
    >
      <Volume2 size={iconSizeMap[size] || 17} className={speaking ? 'animate-pulse' : ''} />
    </button>
  );
}
