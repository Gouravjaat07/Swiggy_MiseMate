import React, { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { MenuItem } from '../domain/types';
import dalRiceBowlImg from '../assets/images/dish_dal_rice_bowl_1796455058205.jpg';
import masalaDosaImg from '../assets/images/dish_masala_dosa_1796455059868.jpg';
import phulkaThaliImg from '../assets/images/dish_phulka_thali_1796455060027.jpg';
import vegBiryaniImg from '../assets/images/dish_veg_biryani_1796455060354.jpg';
import idliSambarImg from '../assets/images/dish_idli_sambar_1796455060303.jpg';
import chanaWrapImg from '../assets/images/dish_chana_wrap_1796455061617.jpg';

export function SwiggyMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#FC8019" />
      <path
        d="M16 6.5C11.8 6.5 8.5 9.8 8.5 13.9C8.5 19.3 15.2 25.1 15.5 25.4C15.8 25.6 16.2 25.6 16.5 25.4C16.8 25.1 23.5 19.3 23.5 13.9C23.5 9.8 20.2 6.5 16 6.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M13 13.4C13 11.9 14.3 11 16 11C17.6 11 18.7 11.7 18.8 12.9H16.9C16.8 12.4 16.5 12.1 15.9 12.1C15.3 12.1 14.9 12.4 14.9 12.9C14.9 13.4 15.4 13.6 16.4 13.8C17.9 14.1 19 14.7 19 16.1C19 17.6 17.7 18.6 15.9 18.6C14.1 18.6 12.9 17.7 12.8 16.3H14.7C14.8 17 15.3 17.4 16 17.4C16.7 17.4 17.1 17 17.1 16.5C17.1 16 16.6 15.7 15.6 15.5C14.1 15.2 13 14.7 13 13.4Z"
        fill="#FC8019"
      />
    </svg>
  );
}

export function VegMark({ veg }: { veg: boolean }) {
  return (
    <span
      className={`inline-flex items-center justify-center w-4 h-4 rounded-[3px] border shrink-0 ${
        veg ? 'border-[#1BA672]' : 'border-[#D92D20]'
      }`}
      title={veg ? 'Veg' : 'Non-Veg / Egg'}
      aria-label={veg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      {veg ? (
        <span className="w-2 h-2 rounded-full bg-[#1BA672]" />
      ) : (
        <span
          className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[7px] border-b-[#D92D20]"
        />
      )}
    </span>
  );
}

export function SimulatedRibbon({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border border-[#FC8019]/30 bg-[#FFF4EB] text-[#9A4204] ${
        compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs sm:text-sm'
      }`}
      role="status"
    >
      <span className="font-mono text-[11px] font-semibold tracking-wide text-[#C25305]">
        SIMULATED
      </span>
      <span aria-hidden="true" className="text-[#FC8019]">
        ·
      </span>
      <span>Demo mode — no real orders or charges</span>
    </div>
  );
}

const DISH_IMAGE_MAP: Record<MenuItem['dishKind'], string> = {
  bowl: dalRiceBowlImg,
  dosa: masalaDosaImg,
  roti: phulkaThaliImg,
  thali: phulkaThaliImg,
  biryani: vegBiryaniImg,
  idli: idliSambarImg,
  wrap: chanaWrapImg,
  sandwich: chanaWrapImg,
  wok: vegBiryaniImg,
};

export function DishThumb({
  kind,
  alt = 'Prepared Indian dish',
  className = 'w-14 h-14',
}: {
  kind: MenuItem['dishKind'];
  alt?: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = DISH_IMAGE_MAP[kind];

  return (
    <div
      className={`rounded-xl shrink-0 overflow-hidden bg-[#FFF4EB] border border-black/5 flex items-center justify-center ${className}`}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <UtensilsCrossed className="w-5 h-5 text-[#FC8019]" aria-hidden="true" />
      )}
    </div>
  );
}
