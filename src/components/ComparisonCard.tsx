'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface ComparisonCardProps {
  category: string;
  level: string;
  question: string;
  answer: string;
  bibleVerse: string;
  reference: string;
  colorScheme: 'blue' | 'green' | 'purple' | 'orange';
}

const colorSchemes = {
  blue: {
    bg: 'bg-blue-500/5',
    text: 'text-blue-300',
    border: 'border-blue-800',
    shadow: 'shadow-blue-500/5',
    hover: 'hover:border-blue-700',
    gradient: 'from-blue-900/20 to-blue-800/10'
  },
  green: {
    bg: 'bg-green-500/5',
    text: 'text-green-300',
    border: 'border-green-800',
    shadow: 'shadow-green-500/5',
    hover: 'hover:border-green-700',
    gradient: 'from-green-900/20 to-green-800/10'
  },
  purple: {
    bg: 'bg-purple-500/5',
    text: 'text-purple-300',
    border: 'border-purple-800',
    shadow: 'shadow-purple-500/5',
    hover: 'hover:border-purple-700',
    gradient: 'from-purple-900/20 to-purple-800/10'
  },
  orange: {
    bg: 'bg-orange-500/5',
    text: 'text-orange-300',
    border: 'border-orange-800',
    shadow: 'shadow-orange-500/5',
    hover: 'hover:border-orange-700',
    gradient: 'from-orange-900/20 to-orange-800/10'
  }
};

export default function ComparisonCard({
  category,
  level,
  question,
  answer,
  bibleVerse,
  reference,
  colorScheme
}: ComparisonCardProps) {
  const colors = colorSchemes[colorScheme];
  const [isExpanded, setIsExpanded] = React.useState(false);

  React.useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  const CardContent = ({ isFullScreen = false }: { isFullScreen?: boolean }) => (
    <div className="relative">
      <motion.div 
        className="flex items-center mb-4 sm:mb-6"
        whileHover={{ scale: 1.05 }}
        transition={{ duration: 0.2 }}
      >
        <motion.span 
          className={`${colors.bg} ${colors.text} text-xs sm:text-sm font-medium px-3 sm:px-4 py-1 sm:py-1.5 rounded-full
            backdrop-blur-sm border border-gray-800`}
          whileHover={{ y: -2 }}
          transition={{ duration: 0.2 }}
        >
          {category} ({level})
        </motion.span>
      </motion.div>

      <motion.h3 
        className={`font-semibold mb-2 sm:mb-3 text-gray-100 
          ${isFullScreen 
            ? 'text-xl sm:text-2xl md:text-3xl' 
            : 'text-lg sm:text-xl'}`}
        initial={{ opacity: 0.9 }}
        animate={{ opacity: 1 }}
      >
        <span className="text-gray-500 font-normal">Q: </span>
        {question}
      </motion.h3>

      <motion.p 
        className={`text-gray-300 mb-4 sm:mb-6 leading-relaxed 
          ${isFullScreen 
            ? 'text-base sm:text-lg md:text-xl' 
            : 'text-sm sm:text-base'}`}
        initial={{ opacity: 0.8 }}
        animate={{ opacity: 1 }}
      >
        <span className="text-gray-500 font-medium">A: </span>
        {answer}
      </motion.p>

      <motion.blockquote 
        className={`relative border-l-2 ${colors.border} pl-3 sm:pl-4 italic text-gray-300`}
      >
        <motion.div 
          className={`absolute -left-[1px] top-0 bottom-0 w-[2px] ${colors.bg}`}
          animate={{
            width: isFullScreen ? "4px" : "2px",
            opacity: isFullScreen ? 0.8 : 0.5
          }}
        />
        <motion.p 
          className={`leading-relaxed 
            ${isFullScreen 
              ? 'text-lg sm:text-xl md:text-2xl' 
              : 'text-sm sm:text-base'}`}
          initial={{ opacity: 0.8 }}
          animate={{ opacity: 1 }}
        >
          &quot;{bibleVerse}&quot;
        </motion.p>
        <motion.footer 
          className={`text-gray-500 mt-2 font-medium 
            ${isFullScreen 
              ? 'text-base sm:text-lg' 
              : 'text-xs sm:text-sm'}`}
        >
          - {reference}
        </motion.footer>
      </motion.blockquote>
    </div>
  );

  const openCard = () => setIsExpanded(true);
  const closeCard = () => setIsExpanded(false);

  return (
    <>
      <motion.article
        role="button"
        tabIndex={0}
        aria-label={`${category} ${level} 비교 크게 보기`}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ 
          duration: 0.4,
          ease: [0.4, 0, 0.2, 1]
        }}
        onClick={openCard}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openCard();
          }
        }}
        className={`relative overflow-hidden backdrop-blur-xl bg-gray-900/80 rounded-xl sm:rounded-2xl p-4 sm:p-6 
          border border-gray-800 ${colors.hover} transition-all duration-300
          shadow-lg ${colors.shadow} hover:shadow-xl cursor-pointer
          focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400`}
      >
        <motion.div 
          className={`absolute inset-0 bg-gradient-to-br ${colors.gradient} opacity-30`}
          animate={{
            opacity: isExpanded ? 0.4 : 0.3,
            scale: isExpanded ? 1.1 : 1
          }}
          transition={{ duration: 0.3 }}
        />
        <CardContent />
      </motion.article>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${category} ${level} 상세 비교`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCard}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                closeCard();
              }
            }}
            className="fixed inset-0 bg-black/80 backdrop-blur-lg z-50 flex items-center justify-center cursor-pointer p-4 sm:p-6 md:p-8"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", duration: 0.5 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full max-h-[90vh] overflow-y-auto overflow-x-hidden backdrop-blur-xl 
                bg-gray-900/90 rounded-2xl sm:rounded-3xl p-6 sm:p-8 md:p-12 
                border border-gray-800 shadow-2xl cursor-default
                sm:max-w-2xl md:max-w-3xl lg:max-w-4xl mx-auto`}
              style={{
                overscrollBehavior: 'contain',
                WebkitOverflowScrolling: 'touch'
              }}
            >
              <motion.div 
                className={`absolute inset-0 bg-gradient-to-br ${colors.gradient} opacity-30`}
              />
              <CardContent isFullScreen />
              <button
                type="button"
                aria-label="닫기"
                onClick={closeCard}
                className="absolute top-4 right-4 sm:top-6 sm:right-6 text-gray-400 hover:text-white transition-colors
                  p-2 rounded-full hover:bg-gray-800/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-6 sm:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
} 