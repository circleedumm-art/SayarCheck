interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtle?: boolean;
  showWordmark?: boolean;
}

export function Logo({
  size = 'md',
  subtle = false,
  showWordmark = true,
}: LogoProps) {
  // Inner rounded cream card in sayarcheck-logo.svg has ~1.163:1 aspect ratio
  // centered inside a 1500x1500 viewBox (x: 120.6..1379.4, y: 208.4..1291.6).
  // Scaling the <img> to 119.14% width crops transparent outer margins precisely.
  const frameClass =
    size === 'sm'
      ? 'h-7 w-[33px] rounded-md'
      : size === 'lg'
      ? 'h-12 w-[56px] rounded-xl'
      : 'h-9 w-[42px] rounded-lg';

  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`${frameClass} relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#F3EFE6] ring-1 ring-black/8 shadow-xs`}
      >
        <img
          src="/sayarcheck-logo.svg"
          alt="SayarCheck"
          className="pointer-events-none h-auto w-[119.2%] max-w-none shrink-0"
          draggable={false}
        />
      </span>
      {showWordmark && (
        <span className={`${textClass} font-bold tracking-tight text-slate-900`}>
          Sayar
          <span
            className={
              subtle
                ? 'text-slate-600'
                : 'bg-gradient-to-r from-[#6E2430] to-[#A8323E] bg-clip-text text-transparent'
            }
          >
            Check
          </span>
        </span>
      )}
    </span>
  );
}
