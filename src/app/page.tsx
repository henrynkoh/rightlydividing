'use client';

import React, { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import Link from 'next/link';
import ComparisonCard from '@/components/ComparisonCard';
import {
  CATEGORIES,
  CATEGORY_DESCRIPTIONS,
  Category,
  comparisons,
} from '@/data/comparisons';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.3,
    },
  },
};

const fadeUpVariant = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.4, 0, 0.2, 1],
    },
  },
};

export default function Home() {
  const { scrollYProgress } = useScroll();
  const headerOpacity = useTransform(scrollYProgress, [0, 0.2], [1, 0.2]);
  const headerScale = useTransform(scrollYProgress, [0, 0.2], [1, 0.95]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(
    null
  );
  const resultsRef = useRef<HTMLDivElement>(null);

  const filteredComparisons = selectedCategory
    ? comparisons.filter((item) => item.category === selectedCategory)
    : comparisons;

  const selectCategory = (category: Category) => {
    setSelectedCategory((current) =>
      current === category ? null : category
    );
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      {/* Header */}
      <motion.header
        style={{ opacity: headerOpacity, scale: headerScale }}
        className="relative overflow-hidden bg-gradient-to-r from-blue-950 to-indigo-950 text-white py-24 pointer-events-none"
      >
        <motion.div
          className="absolute inset-0 bg-[url('/grid.svg')] opacity-5"
          animate={{
            backgroundPosition: ['0% 0%', '100% 100%'],
            opacity: [0.05, 0.08],
          }}
          transition={{
            duration: 20,
            ease: 'linear',
            repeat: Infinity,
            repeatType: 'reverse',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-blue-950/10 to-blue-950/50" />
        <div className="container relative mx-auto px-4">
          <motion.h1
            variants={fadeUpVariant}
            initial="hidden"
            animate="visible"
            className="text-6xl font-bold text-center mb-6 bg-clip-text text-transparent bg-gradient-to-r from-blue-100 to-indigo-200"
          >
            율법과 은혜의 비교
          </motion.h1>
          <motion.p
            variants={fadeUpVariant}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.2 }}
            className="text-2xl text-center text-blue-200 mb-8"
          >
            모세의 율법과 바울의 은혜복음 분석
          </motion.p>
          <motion.div
            variants={fadeUpVariant}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.3 }}
            className="max-w-3xl mx-auto text-center text-blue-300/80 leading-relaxed"
          >
            <p className="mb-4">
              이 연구는 성경에서 가장 중요한 두 가지 주제인 모세의 율법과 바울의
              은혜복음을 깊이 있게 비교 분석합니다. 각각의 특성과 목적, 그리고
              현대 신앙생활에서의 적용 방법을 KJV 성경 구절을 통해 이해해 봅니다.
            </p>
            <p>
              이해도, 실행력, 결과, 상벌의 네 가지 관점에서 초급부터 고급까지
              단계별로 살펴보며, 각 주제에 대한 깊이 있는 통찰을 제공합니다.
            </p>
          </motion.div>
        </div>
      </motion.header>

      {/* Categories Section */}
      <section className="py-16 bg-gradient-to-b from-gray-950 to-gray-900">
        <div className="container mx-auto px-4">
          <motion.h2
            variants={fadeUpVariant}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-3xl font-bold text-center mb-4 text-gray-100"
          >
            주요 비교 카테고리
          </motion.h2>
          <p className="text-center text-gray-400 text-sm mb-12">
            카테고리를 선택하면 해당 비교만 표시됩니다. 다시 클릭하면 전체 보기로
            돌아갑니다.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {CATEGORIES.map((category, index) => {
              const isSelected = selectedCategory === category;
              return (
                <motion.button
                  key={category}
                  type="button"
                  variants={fadeUpVariant}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{
                    scale: 1.02,
                    transition: { duration: 0.2 },
                  }}
                  whileTap={{ scale: 0.98 }}
                  aria-pressed={isSelected}
                  onClick={() => selectCategory(category)}
                  className={`text-left bg-gray-800/50 backdrop-blur-sm p-6 rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    isSelected
                      ? 'border-blue-500 bg-blue-950/40 ring-1 ring-blue-500/40'
                      : 'border-gray-700 hover:border-gray-500'
                  }`}
                >
                  <h3 className="text-xl font-semibold mb-3 text-gray-100">
                    {category}
                  </h3>
                  <p className="text-gray-400 text-sm">
                    {CATEGORY_DESCRIPTIONS[category]}
                  </p>
                  <span
                    className={`mt-4 inline-block text-xs font-medium ${
                      isSelected ? 'text-blue-300' : 'text-gray-500'
                    }`}
                  >
                    {isSelected ? '선택됨 · 클릭하여 전체 보기' : '클릭하여 필터'}
                  </span>
                </motion.button>
              );
            })}
          </div>
          {selectedCategory && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="text-sm text-blue-300 hover:text-blue-200 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded px-2 py-1"
              >
                전체 비교 보기
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <div ref={resultsRef} className="container mx-auto px-4 py-16 scroll-mt-8">
        <motion.h2
          variants={fadeUpVariant}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="text-3xl font-bold text-center mb-4 text-gray-100"
        >
          상세 비교 분석
        </motion.h2>
        <p className="text-center text-gray-400 text-sm mb-12" aria-live="polite">
          {selectedCategory
            ? `${selectedCategory} · ${filteredComparisons.length}개 비교`
            : `전체 · ${filteredComparisons.length}개 비교`}
          {' · '}카드를 클릭하면 크게 볼 수 있습니다.
        </p>
        <motion.div
          key={selectedCategory ?? 'all'}
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {filteredComparisons.map((comparison) => (
            <ComparisonCard
              key={`${comparison.category}-${comparison.level}-${comparison.reference}`}
              {...comparison}
            />
          ))}
        </motion.div>
      </div>

      {/* Footer */}
      <motion.footer
        variants={fadeUpVariant}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        className="bg-gradient-to-r from-gray-950 to-gray-900 text-white py-16 border-t border-gray-800"
      >
        <div className="container mx-auto px-4">
          <div className="flex flex-col items-center justify-center space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-lg text-blue-300/80"
            >
              성경 구절로 보는
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-2xl font-medium text-gray-100"
            >
              율법과 은혜의 비교 연구
            </motion.div>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="max-w-2xl text-center text-gray-400 text-sm leading-relaxed"
            >
              이 연구는 성경의 진리를 더 깊이 이해하고자 하는 모든 이들을 위해
              제작되었습니다. 각 비교는 KJV 성경 구절을 기반으로 하며, 현대
              크리스천의 삶에 실제적인 통찰을 제공합니다.
            </motion.p>
            <Link href="/soundcare" className="text-sm text-blue-300 underline underline-offset-4">
              SoundCare workspace
            </Link>
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-sm text-gray-500"
            >
              © 2024 All rights reserved.
            </motion.div>
          </div>
        </div>
      </motion.footer>
    </main>
  );
}
