import React, { useState } from 'react';
import { Star } from 'lucide-react';
import confetti from 'canvas-confetti';

interface RatingCardProps {
  onRate?: (stars: number) => void;
}

export const RatingCard: React.FC<RatingCardProps> = ({ onRate }) => {
  const [rating, setRating] = useState<number>(0);
  const [hovered, setHovered] = useState<number>(0);
  const [hasRated, setHasRated] = useState(false);

  const handleRate = (starCount: number) => {
    setRating(starCount);
    setHasRated(true);
    onRate?.(starCount);

    // Trigger lovely confetti for positive feedback
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.3 }
      });
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 flex flex-col items-center gap-2">
      <h3 className="font-bold text-slate-800 text-[17px] text-center">
        How do you like Teachback?
      </h3>

      <div className="flex items-center gap-3 mt-1">
        {/* Smiley Emoji with soft circular background */}
        <div className="w-12 h-12 rounded-full bg-purple-50 flex items-center justify-center text-3xl select-none shadow-xs transition-transform hover:scale-105">
          {rating >= 4 ? '🤩' : rating > 0 ? '😊' : '🙂'}
        </div>

        {/* 5 Stars */}
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((starIndex) => {
            const isFilled = (hovered || rating) >= starIndex;
            return (
              <button
                key={starIndex}
                type="button"
                onMouseEnter={() => setHovered(starIndex)}
                onMouseLeave={() => setHovered(0)}
                onClick={() => handleRate(starIndex)}
                className="p-1 text-slate-300 hover:text-amber-400 focus:outline-none transition-colors transform active:scale-90"
                aria-label={`Rate ${starIndex} stars`}
              >
                <Star
                  className={`w-7 h-7 transition-all ${
                    isFilled
                      ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                      : 'text-slate-300 stroke-[1.6]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs font-semibold text-purple-700/80 mt-0.5">
        {hasRated ? 'Thank you for your rating! 🎉' : 'Tap a star'}
      </p>
    </div>
  );
};
