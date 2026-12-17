import { VI_CARDS } from './cards';
import { VI_ENGINE } from './engine';
import { VI_GM } from './gm';
import { VI_HOME } from './home';
import { VI_LOBBY } from './lobby';
import { VI_PLAYER } from './player';
import { VI_TABLE } from './table';

/**
 * Vietnamese phrases, keyed by the exact English text they replace.
 * Each area keeps its own file so translators never edit the same file at once.
 */
export const VI: Record<string, string> = {
  ...VI_ENGINE,
  ...VI_HOME,
  ...VI_LOBBY,
  ...VI_GM,
  ...VI_PLAYER,
  ...VI_CARDS,
  ...VI_TABLE,
};
