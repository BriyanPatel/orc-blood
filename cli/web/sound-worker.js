// Makes a game's sounds beside the page, one after the other, and is ended then: a module's memory never shrinks again.
import { Instance, makeSound } from './game.js';
onmessage = ({ data: { module, count } }) => {
  const instance = new Instance(module);
  for (let i = 0; i < count; i++) {
    // One that can't be made is missing, and the others are there.
    let samples = null;
    try { samples = makeSound(instance, i); } catch { /* silence */ }
    postMessage({ i, samples }, samples ? [samples.buffer] : []);
  }
  postMessage({ done: true });
};
