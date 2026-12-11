export const CATEGORIES = ['이해도', '실행력', '결과', '상벌'] as const;

export type Category = (typeof CATEGORIES)[number];
export type Level = '초급' | '중급' | '고급';
export type ColorScheme = 'blue' | 'green' | 'purple' | 'orange';

export interface Comparison {
  category: Category;
  level: Level;
  question: string;
  answer: string;
  bibleVerse: string;
  reference: string;
  colorScheme: ColorScheme;
}

export const CATEGORY_DESCRIPTIONS: Record<Category, string> = {
  이해도: '율법과 은혜의 개념적 이해와 적용 방법을 탐구합니다.',
  실행력: '실제 신앙생활에서의 적용과 실천 방법을 살펴봅니다.',
  결과: '각각의 영향과 최종적인 결과를 비교 분석합니다.',
  상벌: '하나님의 공의와 사랑의 관점에서 상벌을 이해합니다.',
};

export const comparisons: Comparison[] = [
  {
    category: '이해도',
    level: '초급',
    question: '모세의 율법과 은혜의 복음 중 어느 것이 더 이해하기 쉬운가요?',
    answer: '은혜의 복음이 더 이해하기 쉽습니다.',
    bibleVerse: 'For the law was given by Moses, but grace and truth came by Jesus Christ.',
    reference: 'John 1:17',
    colorScheme: 'blue',
  },
  {
    category: '실행력',
    level: '중급',
    question: '율법과 은혜 중 어느 것이 실천하기 더 어려운가요?',
    answer: '율법이 더 어렵습니다.',
    bibleVerse:
      'For what the law could not do, in that it was weak through the flesh, God sending his own Son in the likeness of sinful flesh, and for sin, condemned sin in the flesh',
    reference: 'Romans 8:3',
    colorScheme: 'green',
  },
  {
    category: '결과',
    level: '고급',
    question: '율법과 은혜의 최종 결과는 무엇인가요?',
    answer: '율법은 정죄를, 은혜는 구원을 가져옵니다.',
    bibleVerse:
      'For the wages of sin is death; but the gift of God is eternal life through Jesus Christ our Lord.',
    reference: 'Romans 6:23',
    colorScheme: 'purple',
  },
  {
    category: '상벌',
    level: '초급',
    question: '율법과 은혜에서 상벌의 기준은 무엇인가요?',
    answer: '율법은 행위를, 은혜는 믿음을 기준으로 합니다.',
    bibleVerse:
      'Therefore we conclude that a man is justified by faith without the deeds of the law.',
    reference: 'Romans 3:28',
    colorScheme: 'orange',
  },
  {
    category: '이해도',
    level: '고급',
    question: '율법과 은혜의 관계를 어떻게 이해해야 하나요?',
    answer: '율법은 은혜로 가는 길잡이입니다.',
    bibleVerse:
      'Wherefore the law was our schoolmaster to bring us unto Christ, that we might be justified by faith.',
    reference: 'Galatians 3:24',
    colorScheme: 'blue',
  },
  {
    category: '실행력',
    level: '고급',
    question: '은혜 아래에서 어떻게 살아야 하나요?',
    answer: '성령의 인도하심을 따라 살아야 합니다.',
    bibleVerse:
      'This I say then, Walk in the Spirit, and ye shall not fulfil the lust of the flesh.',
    reference: 'Galatians 5:16',
    colorScheme: 'green',
  },
  {
    category: '결과',
    level: '중급',
    question: '율법과 은혜가 우리의 양심에 미치는 영향은 무엇인가요?',
    answer: '율법은 죄를 깨닫게 하고, 은혜는 평안을 줍니다.',
    bibleVerse:
      'Therefore being justified by faith, we have peace with God through our Lord Jesus Christ',
    reference: 'Romans 5:1',
    colorScheme: 'purple',
  },
  {
    category: '상벌',
    level: '고급',
    question: '은혜 아래에서 상벌의 의미는 무엇인가요?',
    answer: '은혜 아래에서 상벌은 성장의 기회입니다.',
    bibleVerse:
      'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
    reference: 'Romans 8:28',
    colorScheme: 'orange',
  },
  {
    category: '이해도',
    level: '중급',
    question: '율법과 은혜의 목적은 무엇인가요?',
    answer: '둘 다 하나님과의 관계 회복이 목적입니다.',
    bibleVerse:
      'For Christ is the end of the law for righteousness to every one that believeth.',
    reference: 'Romans 10:4',
    colorScheme: 'blue',
  },
  {
    category: '실행력',
    level: '초급',
    question: '은혜로 구원받은 우리는 어떻게 살아야 하나요?',
    answer: '사랑으로 행해야 합니다.',
    bibleVerse:
      'For all the law is fulfilled in one word, even in this; Thou shalt love thy neighbour as thyself.',
    reference: 'Galatians 5:14',
    colorScheme: 'green',
  },
];
