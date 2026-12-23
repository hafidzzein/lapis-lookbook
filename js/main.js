import { LOOKS } from './data.js';
import { createStore, createBag } from './state.js';
import { initStage } from './stage.js';
import { initBuilder } from './builder.js';
import { initLayers } from './layers.js';
import { initJumps } from './jump.js';
import { initCollection } from './collection.js';
import { createLikes } from './shop.js';
import { showBag } from './bag-ui.js';

const safeStorage = () => { try { return window.localStorage; } catch { return null; } };

const store = createStore(LOOKS.length);
const bag = createBag(safeStorage());

initJumps();
showBag(bag.count());
addEventListener('pageshow', () => showBag(bag.count()));
initStage(document.getElementById('lookbook'), { looks: LOOKS, store, bag });
const builder = initBuilder(document.getElementById('susun'), { bag });
initLayers(document.getElementById('lapisan'), { looks: LOOKS, store });
// Header ikut gelap hanya selama bagian lapisan ada tepat di bawahnya
const header = document.querySelector('.site-header'), layers = document.getElementById('lapisan');
const tintHeader = () => {
  const { top, bottom } = layers.getBoundingClientRect(), h = header.offsetHeight;
  header.classList.toggle('is-dark', top <= h / 2 && bottom > h + 1);
};
addEventListener('scroll', tintHeader, { passive: true });
addEventListener('resize', tintHeader);
tintHeader();
initCollection(document.getElementById('koleksi'), { looks: LOOKS, store, bag, likes: createLikes(safeStorage()), wear: builder.wear });
