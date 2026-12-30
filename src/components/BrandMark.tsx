import { Send } from 'lucide-react';

interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#229ED9]/35 bg-[#229ED9]/12 text-[#229ED9]">
        <Send className="h-3.5 w-3.5" strokeWidth={2.2} />
      </div>
      {!compact && (
        <span className="font-display text-[15px] font-bold tracking-tight text-zinc-50">
          LinkHost
        </span>
      )}
    </div>
  );
}
