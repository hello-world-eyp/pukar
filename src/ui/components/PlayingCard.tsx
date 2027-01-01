import React from 'react';
import { Card, Rank, Suit, isWildcard as checkIsWildcard } from '../../engine/types';

export interface PlayingCardProps {
  card: Card;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isSelected?: boolean;
  isNew?: boolean;
  isHighlighted?: boolean;
  isWild?: boolean;
  representedRank?: number;
  representedSuit?: Suit;
  wildcardLabel?: string;
  faceDown?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  showNewBadge?: boolean;
}

export function getRankLabel(rank: Rank | number, isNaturalJoker?: boolean): string {
  if (rank === 0 || isNaturalJoker) return 'JK';
  if (rank === 14 || rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export function getSuitSymbol(suit: Suit | null | undefined): string {
  switch (suit) {
    case 'SPADES':
      return '♠';
    case 'HEARTS':
      return '♥';
    case 'DIAMONDS':
      return '♦';
    case 'CLUBS':
      return '♣';
    default:
      return '★';
  }
}

export function isRedSuit(suit: Suit | null | undefined): boolean {
  return suit === 'HEARTS' || suit === 'DIAMONDS';
}

export const CARD_BACK_KEY = 'card_back';

const CANONICAL_SUITS = ['Spades', 'Hearts', 'Diamonds', 'Clubs'] as const;
const CANONICAL_RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;

const loadedCardKeys = new Set<string>();
const failedWebpKeys = new Set<string>();
let preloadStarted = false;

export function getAllCanonicalCardKeys(): string[] {
  const keys: string[] = [CARD_BACK_KEY, 'joker'];
  for (const suit of CANONICAL_SUITS) {
    for (const rank of CANONICAL_RANKS) {
      keys.push(`${suit}/${rank}`);
    }
  }
  return keys;
}

export function isCardImageLoaded(key: string): boolean {
  return loadedCardKeys.has(key);
}

/**
 * Eagerly preloads and decodes all canonical playing card assets into the browser
 * cache and records them in `loadedCardKeys` so `<PlayingCard>` renders artwork on
 * its very first paint without flashing the HTML/CSS fallback.
 */
export function preloadCardImages(): void {
  if (preloadStarted) return;
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  preloadStarted = true;

  const preloadKey = (key: string, useWebp: boolean) => {
    if (loadedCardKeys.has(key)) return;
    const ext = useWebp ? 'webp' : 'png';
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loadedCardKeys.add(key);
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    };
    img.onerror = () => {
      if (useWebp) {
        failedWebpKeys.add(key);
        preloadKey(key, false);
      }
    };
    img.src = `/cards/${key}.${ext}`;
  };

  for (const key of getAllCanonicalCardKeys()) {
    preloadKey(key, true);
  }
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  size = 'md',
  isSelected = false,
  isNew,
  isHighlighted,
  isWild,
  representedRank,
  representedSuit,
  wildcardLabel,
  faceDown = false,
  disabled = false,
  onClick,
  className = '',
  showNewBadge = true,
}) => {
  const isCardNew = Boolean(isNew || isHighlighted);
  const isJoker = card.isNaturalJoker || card.rank === 0;
  const naturallyWild = checkIsWildcard(card);
  const actingAsWild = isWild !== undefined ? isWild : naturallyWild;

  // Determine Wildcard Badge text
  let wildBadgeText: string | null = null;
  if (actingAsWild) {
    if (wildcardLabel) {
      wildBadgeText = wildcardLabel;
    } else if (representedRank !== undefined) {
      const repRankStr = getRankLabel(representedRank);
      const repSuitStr = getSuitSymbol(representedSuit ?? card.suit);
      wildBadgeText = `Wild (${repRankStr}${repSuitStr})`;
    } else {
      wildBadgeText = 'Wild';
    }
  }

  const rankStr = getRankLabel(card.rank, isJoker);
  const suitSymbol = getSuitSymbol(card.suit);
  const isRed = isRedSuit(card.suit);

  const suitCapitalized = card.suit
    ? card.suit.charAt(0).toUpperCase() + card.suit.slice(1).toLowerCase()
    : '';
  const suitLower = card.suit ? card.suit.toLowerCase() : '';

  const canonicalKey = faceDown
    ? CARD_BACK_KEY
    : isJoker
    ? 'joker'
    : card.suit
    ? `${suitCapitalized}/${rankStr}`
    : null;

  const [imgLoaded, setImgLoaded] = React.useState<boolean>(() =>
    canonicalKey ? loadedCardKeys.has(canonicalKey) : false
  );
  const [imgError, setImgError] = React.useState(false);
  const [srcIndex, setSrcIndex] = React.useState(0);
  const [disableWebp, setDisableWebp] = React.useState<boolean>(() =>
    canonicalKey ? failedWebpKeys.has(canonicalKey) : false
  );
  const prevCanonicalKeyRef = React.useRef<string | null>(canonicalKey);

  const candidateSources = React.useMemo(() => {
    if (isJoker) {
      return [
        '/cards/joker.png',
        '/cards/joker.svg',
        '/cards/natural_joker.png',
        '/cards/natural_joker.svg',
        '/cards/joker.jpg',
      ];
    }
    if (!card.suit) return [];
    return [
      `/cards/${suitCapitalized}/${rankStr}.png`,
      `/cards/${suitCapitalized}/${suitLower}_${rankStr}.png`,
      `/cards/${suitLower}_${rankStr}.png`,
      `/cards/${suitCapitalized}/${rankStr}.svg`,
      `/cards/${suitCapitalized}/${suitLower}_${rankStr}.svg`,
      `/cards/${suitLower}_${rankStr}.svg`,
      `/cards/${suitCapitalized}/${suitLower}_${rankStr}.jpg`,
      `/cards/${suitCapitalized}/${rankStr}.jpg`,
    ];
  }, [isJoker, card.suit, suitCapitalized, suitLower, rankStr]);

  React.useEffect(() => {
    if (prevCanonicalKeyRef.current === canonicalKey) return;
    prevCanonicalKeyRef.current = canonicalKey;
    setSrcIndex(0);
    setImgLoaded(canonicalKey ? loadedCardKeys.has(canonicalKey) : false);
    setImgError(false);
    setDisableWebp(canonicalKey ? failedWebpKeys.has(canonicalKey) : false);
  }, [canonicalKey]);

  const currentSrc = candidateSources[srcIndex] ?? null;
  const webpSrc =
    canonicalKey && srcIndex === 0 && !disableWebp
      ? `/cards/${canonicalKey}.webp`
      : null;

  const handleImageError = () => {
    try {
      if (srcIndex === 0 && !disableWebp && canonicalKey) {
        failedWebpKeys.add(canonicalKey);
        setDisableWebp(true);
        return;
      }
      if (srcIndex + 1 < candidateSources.length) {
        setSrcIndex((prev) => prev + 1);
      } else {
        setImgError(true);
      }
    } catch {
      setImgError(true);
    }
  };

  const handleImageLoad = () => {
    try {
      if (canonicalKey) {
        loadedCardKeys.add(canonicalKey);
      }
      setImgLoaded(true);
    } catch {
      // ignore
    }
  };

  const handleImageRef = (imgElement: HTMLImageElement | null) => {
    if (imgElement && imgElement.complete && imgElement.naturalWidth > 0) {
      if (canonicalKey) {
        loadedCardKeys.add(canonicalKey);
      }
      if (!imgLoaded) {
        setImgLoaded(true);
      }
    }
  };


  // Size specific styles with precise 2:3 aspect ratio and enlarged high-legibility fonts (min 10pt / 14px)
  const sizeStyles = {
    sm: {
      card: 'w-12 h-[72px] sm:w-16 sm:h-[96px] text-sm font-black rounded-lg card-elevation-shadow',
      cornerRank: 'text-sm font-black tracking-tight',
      cornerSuit: 'text-sm font-bold leading-none',
      centerSuit: 'text-2xl font-bold',
      badge: 'text-xs font-black px-0.5 py-0 leading-none tracking-tighter',
      paddings: 'p-1',
    },
    md: {
      card: 'w-20 h-[120px] sm:w-24 sm:h-[144px] text-sm font-black rounded-xl card-elevation-shadow',
      cornerRank: 'text-base sm:text-lg font-black tracking-tight',
      cornerSuit: 'text-sm sm:text-base font-bold leading-none',
      centerSuit: 'text-4xl font-bold',
      badge: 'text-xs sm:text-xs font-black px-1.5 sm:px-2 py-0.5 tracking-tight',
      paddings: 'p-1.5',
    },
    lg: {
      card: 'w-28 h-[168px] sm:w-32 sm:h-[192px] text-base font-black rounded-xl card-elevation-shadow',
      cornerRank: 'text-xl sm:text-2xl font-black tracking-tight',
      cornerSuit: 'text-base sm:text-lg font-bold leading-none',
      centerSuit: 'text-5xl sm:text-6xl font-bold',
      badge: 'text-xs font-black px-2.5 py-0.5 tracking-wide',
      paddings: 'p-2',
    },
    xl: {
      card: 'w-36 h-[216px] sm:w-40 sm:h-[240px] text-lg font-black rounded-2xl card-elevation-shadow',
      cornerRank: 'text-2xl sm:text-3xl font-black tracking-tight',
      cornerSuit: 'text-lg sm:text-xl font-bold leading-none',
      centerSuit: 'text-6xl sm:text-7xl font-bold',
      badge: 'text-sm font-black px-3 py-1 tracking-wider',
      paddings: 'p-2.5',
    },
  }[size];


  // Suit / Rank Color - high contrast for accessibility
  const colorClass = isJoker
    ? 'text-amber-600'
    : isRed
    ? 'text-red-600 font-black'
    : 'text-slate-900 font-black';

  const isClickable = Boolean(onClick) && !disabled;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      try {
        onClick?.();
      } catch (err) {
        console.error('Error invoking PlayingCard onClick via keyboard:', err);
      }
    }
  };

  const handleCardClick = () => {
    if (!isClickable) return;
    try {
      onClick?.();
    } catch (err) {
      console.error('Error invoking PlayingCard onClick:', err);
    }
  };

  const ariaLabel = faceDown
    ? 'Face-down card'
    : isJoker
    ? `Natural Joker${actingAsWild ? ' (Wild)' : ''}${isCardNew ? ' (New)' : ''}`
    : `${rankStr} of ${card.suit ?? 'Unknown'}${actingAsWild ? ' (Wild)' : ''}${isCardNew ? ' (New)' : ''}`;

  if (faceDown) {
    const isBackImageActive = imgLoaded && !imgError;

    const handleBackError = () => {
      try {
        if (!disableWebp) {
          failedWebpKeys.add(CARD_BACK_KEY);
          setDisableWebp(true);
        } else {
          setImgError(true);
        }
      } catch {
        setImgError(true);
      }
    };

    return (
      <div
        role={isClickable ? 'button' : undefined}
        tabIndex={isClickable ? 0 : undefined}
        onClick={isClickable ? handleCardClick : undefined}
        onKeyDown={isClickable ? handleKeyDown : undefined}
        aria-label={ariaLabel}
        data-new-card={isCardNew ? 'true' : undefined}
        data-is-new={isCardNew ? 'true' : undefined}
        className={`relative select-none flex-shrink-0 transition-transform duration-150 card-elevation-shadow ${sizeStyles.card} ${
          isClickable ? 'cursor-pointer hover:-translate-y-1.5 hover:shadow-xl' : ''
        } ${isSelected ? 'ring-4 ring-amber-400 border-2 border-yellow-400 -translate-y-2.5 card-selected-glow' : ''} ${className}`}
      >
        {!imgError && (
          <picture
            key={disableWebp ? 'card-back-png' : 'card-back-webp'}
            className="absolute inset-0 w-full h-full rounded-[inherit] pointer-events-none select-none z-10"
          >
            {!disableWebp && (
              <source srcSet="/cards/card_back.webp" type="image/webp" />
            )}
            <img
              ref={handleImageRef}
              src="/cards/card_back.png"
              alt=""
              aria-hidden="true"
              loading="eager"
              onLoad={handleImageLoad}
              onError={handleBackError}
              className={`w-full h-full object-cover rounded-[inherit] pointer-events-none select-none ${
                imgLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </picture>
        )}
        <div
          className={`w-full h-full rounded-[inherit] bg-gradient-to-br from-blue-900 via-indigo-950 to-blue-950 p-1 border-2 border-amber-500/40 flex items-center justify-center overflow-hidden shadow-inner ${
            isBackImageActive ? 'opacity-0' : ''
          }`}
        >
          <div className="w-full h-full rounded-[inherit] border border-blue-400/40 border-dashed flex items-center justify-center bg-blue-900/40">
            <span className="text-amber-200/90 font-sans text-sm font-black tracking-widest select-none drop-shadow">
              PUKAR
            </span>
          </div>
        </div>
      </div>
    );
  }

  const isImageActive = imgLoaded && !imgError;

  const borderAndEffectClasses = isSelected
    ? isCardNew
      ? 'border-2 border-emerald-400 ring-4 ring-amber-400 border-amber-500 -translate-y-2.5 shadow-xl shadow-emerald-500/30 card-selected-glow'
      : 'border-2 border-yellow-400 ring-4 ring-amber-400 -translate-y-2.5 shadow-xl shadow-yellow-400/50 card-selected-glow'
    : isCardNew
    ? 'border-2 border-emerald-400 ring-2 ring-emerald-400/80 shadow-lg shadow-emerald-500/30'
    : actingAsWild
    ? 'border-2 border-amber-400 ring-1 ring-amber-300/80 bg-amber-50/40'
    : 'border border-stone-300';

  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={isClickable ? handleCardClick : undefined}
      onKeyDown={isClickable ? handleKeyDown : undefined}
      aria-label={ariaLabel}
      data-new-card={isCardNew ? 'true' : undefined}
      data-is-new={isCardNew ? 'true' : undefined}
      className={`relative select-none flex-shrink-0 bg-gradient-to-b from-white via-[#FCFAF5] to-[#F7F4EB] transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-150 flex flex-col justify-between ${
        sizeStyles.card
      } ${sizeStyles.paddings} ${
        isClickable ? 'cursor-pointer hover:-translate-y-1.5 hover:shadow-xl' : ''
      } ${borderAndEffectClasses} ${
        disabled ? 'opacity-60 cursor-not-allowed' : ''
      } ${className}`}
    >
      {/* Card Illustration Asset */}
      {currentSrc && !imgError && (
        <picture
          key={webpSrc ?? currentSrc}
          className="absolute inset-0 w-full h-full rounded-[inherit] pointer-events-none select-none z-0"
        >
          {webpSrc && <source srcSet={webpSrc} type="image/webp" />}
          <img
            ref={handleImageRef}
            src={currentSrc}
            alt=""
            aria-hidden="true"
            loading="eager"
            onLoad={handleImageLoad}
            onError={handleImageError}
            className={`w-full h-full object-cover rounded-[inherit] pointer-events-none select-none ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </picture>
      )}

      {/* Wildcard Badge */}
      {wildBadgeText && (
        <span
          className={`absolute -top-2.5 left-1/2 -translate-x-1/2 font-bold uppercase rounded-full tracking-wider bg-amber-400 text-amber-950 border border-amber-300 shadow-md whitespace-nowrap z-30 max-w-[95%] truncate ${sizeStyles.badge}`}
        >
          {wildBadgeText}
        </span>
      )}

      {/* Newly Picked Up Badge */}
      {isCardNew && showNewBadge && !wildBadgeText && (
        <span
          data-testid="new-card-badge"
          className={`absolute -top-2.5 left-1/2 -translate-x-1/2 font-extrabold uppercase rounded-full tracking-wider bg-emerald-500 text-slate-950 border border-emerald-300 shadow-md whitespace-nowrap z-30 max-w-[95%] truncate ${sizeStyles.badge}`}
        >
          New
        </span>
      )}

      {/* Fallback Card Face (clipped strictly inside the card frame so corners can never overflow) */}
      <div
        className={`absolute inset-0 rounded-[inherit] overflow-hidden pointer-events-none select-none z-10 flex flex-col justify-between ${sizeStyles.paddings} ${
          isImageActive ? 'opacity-0' : ''
        }`}
      >
        {/* Top-Left Corner Index */}
        <div
          className={`relative z-10 self-start flex flex-col items-center leading-none pl-0.5 pt-0.5 ${colorClass}`}
        >
          <span className={sizeStyles.cornerRank}>{rankStr}</span>
          <span className={sizeStyles.cornerSuit}>{suitSymbol}</span>
        </div>

        {/* Center Symbol (absolutely centered so it never pushes corners outside the card) */}
        <div
          className={`absolute inset-0 flex items-center justify-center leading-none ${colorClass}`}
        >
          {isJoker ? (
            <div className="flex flex-col items-center justify-center">
              <span className={sizeStyles.centerSuit}>★</span>
              {size !== 'sm' && (
                <span className="text-xs tracking-wider font-black uppercase text-amber-700">
                  Joker
                </span>
              )}
            </div>
          ) : card.rank === 13 ? (
            <div className="flex flex-col items-center justify-center">
              <span className={`${size === 'sm' ? 'text-sm leading-none' : 'text-xl sm:text-2xl leading-none'} opacity-90 select-none`}>♔</span>
              <span className={`${size === 'sm' ? 'text-lg font-bold leading-none' : sizeStyles.centerSuit} -mt-0.5 sm:-mt-1`}>{suitSymbol}</span>
            </div>
          ) : card.rank === 12 ? (
            <div className="flex flex-col items-center justify-center">
              <span className={`${size === 'sm' ? 'text-sm leading-none' : 'text-xl sm:text-2xl leading-none'} opacity-90 select-none`}>♕</span>
              <span className={`${size === 'sm' ? 'text-lg font-bold leading-none' : sizeStyles.centerSuit} -mt-0.5 sm:-mt-1`}>{suitSymbol}</span>
            </div>
          ) : card.rank === 11 ? (
            <div className="flex flex-col items-center justify-center">
              <span className={`${size === 'sm' ? 'text-sm leading-none' : 'text-xl sm:text-2xl leading-none'} opacity-90 select-none`}>⚔</span>
              <span className={`${size === 'sm' ? 'text-lg font-bold leading-none' : sizeStyles.centerSuit} -mt-0.5 sm:-mt-1`}>{suitSymbol}</span>
            </div>
          ) : (
            <span className={sizeStyles.centerSuit}>{suitSymbol}</span>
          )}
        </div>

        {/* Bottom-Right Corner Index (Inverted) */}
        <div
          className={`relative z-10 self-end flex flex-col items-center leading-none rotate-180 pr-0.5 pb-0.5 ${colorClass}`}
        >
          <span className={sizeStyles.cornerRank}>{rankStr}</span>
          <span className={sizeStyles.cornerSuit}>{suitSymbol}</span>
        </div>
      </div>
    </div>
  );
};
