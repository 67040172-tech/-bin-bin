import type { WordCategory } from '../data/vocabulary';

export interface CategoryArtMeta {
  src: string;
  labelEn: string;
  labelTh: string;
  caption: string;
}

export const CATEGORY_ART: Record<WordCategory, CategoryArtMeta> = {
  actions: {
    src: '/src/assets/images/vocab_actions_1798194514319.jpg',
    labelEn: 'Motion & Action',
    labelTh: 'การกระทำและการเคลื่อนไหว',
    caption: 'Plate I · Actions & Direction',
  },
  people: {
    src: '/src/assets/images/vocab_people_1798194515267.jpg',
    labelEn: 'People & Expression',
    labelTh: 'ผู้คนและความรู้สึก',
    caption: 'Plate II · Society & Dialogue',
  },
  objects: {
    src: '/src/assets/images/vocab_objects_1798194516319.jpg',
    labelEn: 'Objects & Daily Life',
    labelTh: 'สิ่งของและชีวิตประจำวัน',
    caption: 'Plate III · Everyday Craft',
  },
  nature: {
    src: '/src/assets/images/vocab_nature_1798194518869.jpg',
    labelEn: 'Nature & Places',
    labelTh: 'ธรรมชาติและสถานที่',
    caption: 'Plate IV · World & Seasons',
  },
  concepts: {
    src: '/src/assets/images/vocab_concepts_1798194516546.jpg',
    labelEn: 'Ideas & Time',
    labelTh: 'แนวคิดและเวลา',
    caption: 'Plate V · Knowledge & Measure',
  },
};
