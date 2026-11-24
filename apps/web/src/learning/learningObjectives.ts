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

export type KidsActivityType = 'pictures' | 'letters' | 'numbers' | 'flip' | 'circuit' | 'rhymes';

export const LEARNING_OBJECTIVES: Record<KidsActivityType, Record<'3-4' | '5+', LearningObjective>> = {
  pictures: {
    '3-4': {
      title: 'Visual Logic & Object Association',
      pillar: 'Visual Logic',
      ageGroup: '3-4',
      description: 'Recognize familiar animals, foods, and everyday items and connect them to their natural partners.',
      tag: 'Visual Logic'
    },
    '5+': {
      title: 'Categorization & Functional Relationships',
      pillar: 'Visual Logic',
      ageGroup: '5+',
      description: 'Identify conceptual relationships (animals to habitats, foods to origins, tools to purpose).',
      tag: 'Logic & Reasoning'
    }
  },
  flip: {
    '3-4': {
      title: 'Working Memory & Visual Retention',
      pillar: 'Visual Logic',
      ageGroup: '3-4',
      description: 'Remember friendly animal positions across a tactile flip grid without move limits.',
      tag: 'Memory Fun'
    },
    '5+': {
      title: 'Spatial Recall & Pattern Mapping',
      pillar: 'Visual Logic',
      ageGroup: '5+',
      description: 'Form mental coordinate maps to match thematic pairs across larger grids.',
      tag: 'Memory Master'
    }
  },
  circuit: {
    '3-4': {
      title: 'Sequential Checkpoints & Hand-Eye Coordination',
      pillar: 'Number Sense',
      ageGroup: '3-4',
      description: 'Trace joyful trails connecting friendly animals from 1 to 3 with zero sudden death.',
      tag: 'Trail Runner'
    },
    '5+': {
      title: 'Spatial Pathfinding & Checkpoint Planning',
      pillar: 'Number Sense',
      ageGroup: '5+',
      description: 'Navigate robots and rockets through checkpoints 1 to 4 with forgiving 1-tap rewinds.',
      tag: 'Circuit Cadet'
    }
  },
  rhymes: {
    '3-4': {
      title: 'Auditory Rhyme Discovery',
      pillar: 'Early Phonics',
      ageGroup: '3-4',
      description: 'Discover word sounds that rhyme together (CAT ➔ HAT, STAR ➔ CAR).',
      tag: 'Rhyme Friends'
    },
    '5+': {
      title: 'Phonemic Awareness & Word Families',
      pillar: 'Early Phonics',
      ageGroup: '5+',
      description: 'Connect rhyming word families and spellings (CVC rhyming endings).',
      tag: 'Phonics Master'
    }
  },
  letters: {
    '3-4': {
      title: 'Letter Shape Discovery',
      pillar: 'Early Phonics',
      ageGroup: '3-4',
      description: 'Discover uppercase letters and their lowercase partners through friendly visual matching.',
      tag: 'Letter Friends'
    },
    '5+': {
      title: 'Phonetic Pairing & Case Mapping',
      pillar: 'Early Phonics',
      ageGroup: '5+',
      description: 'Master uppercase and lowercase correspondence across the alphabet.',
      tag: 'Early Phonics'
    }
  },
  numbers: {
    '3-4': {
      title: '1-to-1 Counting Discovery',
      pillar: 'Number Sense',
      ageGroup: '3-4',
      description: 'Connect numerals 1 through 4 with tangible groups of cheerful items.',
      tag: 'Counting Fun'
    },
    '5+': {
      title: 'Quantity Mapping & Number Sense',
      pillar: 'Number Sense',
      ageGroup: '5+',
      description: 'Quickly estimate and connect quantities up to 6 with their corresponding numeral.',
      tag: 'Number Sense'
    }
  }
};

export function getObjective(activity: KidsActivityType, age: number): LearningObjective {
  const ageGroup = age <= 4 ? '3-4' : '5+';
  return LEARNING_OBJECTIVES[activity]?.[ageGroup] ?? LEARNING_OBJECTIVES.pictures[ageGroup];
}
