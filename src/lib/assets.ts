import heroBanner from '../assets/images/hero_negm_gaming_banner_1796405785550.jpg';
import catAction from '../assets/images/cat_action_games_1796405783992.jpg';
import catRacing from '../assets/images/cat_racing_games_1796405784840.jpg';
import catSports from '../assets/images/cat_sports_esports_1796405785003.jpg';
import tutorialCover from '../assets/images/tutorial_guide_cover_1796405785684.jpg';
import storeEmblem from '../assets/images/negm_store_emblem_1796405785695.jpg';

export const STORE_ASSETS = {
  heroBanner,
  catAction,
  catRacing,
  catSports,
  tutorialCover,
  storeEmblem,
};

export function getCategoryBanner(categoryId?: string): string {
  if (!categoryId) return heroBanner;
  if (categoryId.includes('action') || categoryId.includes('adventure') || categoryId.includes('online')) {
    return catAction;
  }
  if (categoryId.includes('racing')) {
    return catRacing;
  }
  if (categoryId.includes('sport')) {
    return catSports;
  }
  return tutorialCover;
}
