/**
 * Learning Objectives Taxonomy for GAMEPAD Play & Learn
 * Provides pedagogical context for parents, educators, and little learners.
 */

export interface LearningObjective {
  title: string;
  pillar: 'Visual Logic' | 'Early Phonics' | 'Number Sense';
  ageGroup: '3-4' | '5+';
  description: string;
  tag: string;
}

export const LEARNING_OBJECTIVES: Record<'pictures' | 'letters' | 'numbers', Record<'3-4' | '5+', LearningObjective>> = {
  pictures: {
    '3-4': {
      title: 'Visual Logic & Object Association',
      pillar: 'Visual Logic',
      ageGroup: '3-4',
      description: 'Recognize familiar animals, foods, and everyday items and connect them to their natural partners.',
      tag: '👀 Visual Logic'
    },
    '5+': {
      title: 'Categorization & Functional Relationships',
      pillar: 'Visual Logic',
      ageGroup: '5+',
      description: 'Identify conceptual relationships (animals to habitats, foods to origins, tools to purpose).',
      tag: '🧠 Logic & Reasoning'
    }
  },
  letters: {
    '3-4': {
      title: 'Letter Shape Discovery',
      pillar: 'Early Phonics',
      ageGroup: '3-4',
      description: 'Discover uppercase letters and their lowercase partners through friendly visual matching.',
      tag: '🔤 Letter Friends'
    },
    '5+': {
      title: 'Phonetic Pairing & Case Mapping',
      pillar: 'Early Phonics',
      ageGroup: '5+',
      description: 'Master uppercase and lowercase correspondence across the alphabet.',
      tag: '📖 Early Phonics'
    }
  },
  numbers: {
    '3-4': {
      title: '1-to-1 Counting Discovery',
      pillar: 'Number Sense',
      ageGroup: '3-4',
      description: 'Connect numerals 1 through 4 with tangible groups of cheerful items.',
      tag: '🔢 Counting Fun'
    },
    '5+': {
      title: 'Quantity Mapping & Number Sense',
      pillar: 'Number Sense',
      ageGroup: '5+',
      description: 'Quickly estimate and connect quantities up to 6 with their corresponding numeral.',
      tag: '📐 Number Sense'
    }
  }
};

export function getObjective(activity: 'pictures' | 'letters' | 'numbers', age: number): LearningObjective {
  const ageGroup = age <= 4 ? '3-4' : '5+';
  return LEARNING_OBJECTIVES[activity][ageGroup];
}
