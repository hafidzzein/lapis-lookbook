import { LOOKS } from './data.js';
import { createStore, createBag } from './state.js';
import { initStage } from './stage.js';
import { initLayers } from './layers.js';
import { initJumps } from './jump.js';
import { initCollection } from './collection.js';

const safeStorage = () => { try { return window.localStorage; } catch { return null; } };

const store = createStore(LOOKS.length);
const bag = createBag(safeStorage());
const bagCount = document.querySelector('[data-bag-count]');
const showBag = n => {
  bagCount.textContent = n;
  bagCount.parentElement.setAttribute('aria-label', `Isi tas: ${n} barang`);
};

initJumps();
showBag(bag.count());
initStage(document.getElementById('lookbook'), { looks: LOOKS, store, bag, onBagChange: showBag });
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
initCollection(document.getElementById('koleksi'), { looks: LOOKS, store, bag, onBagChange: showBag });
