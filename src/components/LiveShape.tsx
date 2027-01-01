import { Circle, Diamond, Square, Triangle } from 'lucide-react';

export interface LiveAnswerStyle {
  name: string;
  background: string;
  foreground: string;
}

export const LIVE_ANSWER_STYLES: LiveAnswerStyle[] = [
  { name: 'Triangle', background: '#D9294B', foreground: '#FFFFFF' },
  { name: 'Diamond', background: '#2563EB', foreground: '#FFFFFF' },
  { name: 'Circle', background: '#F2B705', foreground: '#1E2028' },
  { name: 'Square', background: '#1E9E5A', foreground: '#FFFFFF' },
];

export function getLiveAnswerStyle(index: number): LiveAnswerStyle {
  return LIVE_ANSWER_STYLES[((index % 4) + 4) % 4];
}

export function LiveAnswerShape({
  index,
  className = 'h-7 w-7',
}: {
  index: number;
  className?: string;
}) {
  const variant = ((index % 4) + 4) % 4;
  const shared = {
    className,
    strokeWidth: 2.4,
    fill: 'currentColor',
    'aria-hidden': true as const,
  };
  if (variant === 0) return <Triangle {...shared} />;
  if (variant === 1) return <Diamond {...shared} />;
  if (variant === 2) return <Circle {...shared} />;
  return <Square {...shared} />;
}
