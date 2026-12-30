import travelCover from '../assets/images/cover_travel.webp';
import buildingCover from '../assets/images/cover_building.webp';
import dormCover from '../assets/images/cover_dorm.webp';
import abstractBanner from '../assets/images/cover_abstract.webp';
import type { CoverVariant } from '../types/app';

export const COVER_ASSETS: Record<CoverVariant, string> = {
  travel: travelCover,
  building: buildingCover,
  dorm: dormCover,
  abstract: abstractBanner,
};

export const COVER_LABELS: Record<CoverVariant, string> = {
  travel: 'طبیعت و سفر',
  building: 'ساختمان و مسکن',
  dorm: 'مطالعه و خوابگاه',
  abstract: 'هندسی مینیمال',
};
