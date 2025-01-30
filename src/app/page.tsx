'use client';

import React from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import ComparisonCard from '@/components/ComparisonCard';

const comparisons = [
  {
    category: '이해도',
    level: '초급',
    question: '모세의 율법과 은혜의 복음 중 어느 것이 더 이해하기 쉬운가요?',
    answer: '은혜의 복음이 더 이해하기 쉽습니다.',
    bibleVerse: 'For the law was given by Moses, but grace and truth came by Jesus Christ.',
    reference: 'John 1:17',
    colorScheme: 'blue'
  },
  {
    category: '실행력',
    level: '중급',
    question: '율법과 은혜 중 어느 것이 실천하기 더 어려운가요?',
    answer: '율법이 더 어렵습니다.',
    bibleVerse: 'For what the law could not do, in that it was weak through the flesh, God sending his own Son in the likeness of sinful flesh, and for sin, condemned sin in the flesh',
    reference: 'Romans 8:3',
    colorScheme: 'green'
  },
  {
    category: '결과',
    level: '고급',
    question: '율법과 은혜의 최종 결과는 무엇인가요?',
    answer: '율법은 정죄를, 은혜는 구원을 가져옵니다.',
    bibleVerse: 'For the wages of sin is death; but the gift of God is eternal life through Jesus Christ our Lord.',
    reference: 'Romans 6:23',
    colorScheme: 'purple'
  },
  {
    category: '상벌',
    level: '초급',
    question: '율법과 은혜에서 상벌의 기준은 무엇인가요?',
    answer: '율법은 행위를, 은혜는 믿음을 기준으로 합니다.',
    bibleVerse: 'Therefore we conclude that a man is justified by faith without the deeds of the law.',
    reference: 'Romans 3:28',
    colorScheme: 'orange'
  },
  {
    category: '이해도',
    level: '고급',
    question: '율법과 은혜의 관계를 어떻게 이해해야 하나요?',
    answer: '율법은 은혜로 가는 길잡이입니다.',
    bibleVerse: 'Wherefore the law was our schoolmaster to bring us unto Christ, that we might be justified by faith.',
    reference: 'Galatians 3:24',
    colorScheme: 'blue'
  },
  {
    category: '실행력',
    level: '고급',
    question: '은혜 아래에서 어떻게 살아야 하나요?',
    answer: '성령의 인도하심을 따라 살아야 합니다.',
    bibleVerse: 'This I say then, Walk in the Spirit, and ye shall not fulfil the lust of the flesh.',
    reference: 'Galatians 5:16',
    colorScheme: 'green'
  },
  {
    category: '결과',
    level: '중급',
    question: '율법과 은혜가 우리의 양심에 미치는 영향은 무엇인가요?',
    answer: '율법은 죄를 깨닫게 하고, 은혜는 평안을 줍니다.',
    bibleVerse: 'Therefore being justified by faith, we have peace with God through our Lord Jesus Christ',
    reference: 'Romans 5:1',
    colorScheme: 'purple'
  },
  {
    category: '상벌',
    level: '고급',
    question: '은혜 아래에서 상벌의 의미는 무엇인가요?',
    answer: '은혜 아래에서 상벌은 성장의 기회입니다.',
    bibleVerse: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
    reference: 'Romans 8:28',
    colorScheme: 'orange'
  },
  {
    category: '이해도',
    level: '중급',
    question: '율법과 은혜의 목적은 무엇인가요?',
    answer: '둘 다 하나님과의 관계 회복이 목적입니다.',
    bibleVerse: 'For Christ is the end of the law for righteousness to every one that believeth.',
    reference: 'Romans 10:4',
    colorScheme: 'blue'
  },
  {
    category: '실행력',
    level: '초급',
    question: '은혜로 구원받은 우리는 어떻게 살아야 하나요?',
    answer: '사랑으로 행해야 합니다.',
    bibleVerse: 'For all the law is fulfilled in one word, even in this; Thou shalt love thy neighbour as thyself.',
    reference: 'Galatians 5:14',
    colorScheme: 'green'
  }
] as const;

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.3
    }
  }
};

const fadeUpVariant = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.4, 0, 0.2, 1]
    }
  }
};

export default function Home() {
  const { scrollYProgress } = useScroll();
  const headerOpacity = useTransform(scrollYProgress, [0, 0.2], [1, 0.2]);
  const headerScale = useTransform(scrollYProgress, [0, 0.2], [1, 0.95]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      {/* Header */}
      <motion.header 
        style={{ opacity: headerOpacity, scale: headerScale }}
        className="relative overflow-hidden bg-gradient-to-r from-blue-950 to-indigo-950 text-white py-24 sticky top-0 z-10"
      >
        <motion.div 
          className="absolute inset-0 bg-[url('/grid.svg')] opacity-5"
          animate={{ 
            backgroundPosition: ["0% 0%", "100% 100%"],
            opacity: [0.05, 0.08]
          }}
          transition={{ 
            duration: 20,
            ease: "linear",
            repeat: Infinity,
            repeatType: "reverse"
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
              이 연구는 성경에서 가장 중요한 두 가지 주제인 모세의 율법과 바울의 은혜복음을 
              깊이 있게 비교 분석합니다. 각각의 특성과 목적, 그리고 현대 신앙생활에서의 
              적용 방법을 KJV 성경 구절을 통해 이해해 봅니다.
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
            className="text-3xl font-bold text-center mb-12 text-gray-100"
          >
            주요 비교 카테고리
          </motion.h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {['이해도', '실행력', '결과', '상벌'].map((category, index) => (
              <motion.div
                key={category}
                variants={fadeUpVariant}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ 
                  scale: 1.02,
                  transition: { duration: 0.2 }
                }}
                className="bg-gray-800/50 backdrop-blur-sm p-6 rounded-xl border border-gray-700"
              >
                <h3 className="text-xl font-semibold mb-3 text-gray-100">{category}</h3>
                <p className="text-gray-400 text-sm">
                  {category === '이해도' && '율법과 은혜의 개념적 이해와 적용 방법을 탐구합니다.'}
                  {category === '실행력' && '실제 신앙생활에서의 적용과 실천 방법을 살펴봅니다.'}
                  {category === '결과' && '각각의 영향과 최종적인 결과를 비교 분석합니다.'}
                  {category === '상벌' && '하나님의 공의와 사랑의 관점에서 상벌을 이해합니다.'}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-16">
        <motion.h2 
          variants={fadeUpVariant}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="text-3xl font-bold text-center mb-12 text-gray-100"
        >
          상세 비교 분석
        </motion.h2>
        <motion.div 
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {comparisons.map((comparison, index) => (
            <ComparisonCard
              key={index}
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
              이 연구는 성경의 진리를 더 깊이 이해하고자 하는 모든 이들을 위해 제작되었습니다.
              각 비교는 KJV 성경 구절을 기반으로 하며, 현대 크리스천의 삶에 실제적인 통찰을 제공합니다.
            </motion.p>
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
