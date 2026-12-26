// A browser without a window that draws in software, so that a picture needs no screen and no graphics card. It is slow
// and always gives the same picture on the same computer. For looks and errors only, never for speed.
import path from 'node:path';
import { stopped } from './say.mjs';

export const CLI = path.join(import.meta.dirname, '..');
export const INSTALL = `npm ci --prefix "${CLI}" && "${path.join(CLI, 'node_modules/.bin/playwright-core')}" install chromium-headless-shell`;
const FLAGS = ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--force-color-profile=srgb', '--disable-lcd-text',
  // On Linux the page itself has to be put together in the same software Vulkan. Without this the browser's graphics
  // process dies as soon as a canvas shows what WebGPU drew.
  ...(process.platform === 'linux' ? ['--use-vulkan=swiftshader', '--enable-features=Vulkan', '--use-angle=vulkan', '--disable-vulkan-surface'] : [])];

export async function playwright() {
  try { return await import('playwright-core'); } catch (e) {
    if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
    throw stopped('Playwright is not here, and without it orc has no eyes', 'Run: orc doctor --install');
  }
}
export async function launch() {
  const { chromium } = await playwright();
  try { return await chromium.launch({ headless: true, args: FLAGS }); } catch (e) {
    if (/Executable doesn't exist/.test(e.message)) throw stopped('Playwright has no browser yet', 'Run: orc doctor --install');
    const library = /error while loading shared libraries: (\S+?):/.exec(e.message)?.[1];
    if (library) throw stopped(`the browser doesn't start: this computer has no ${library}`, `Run: sudo "${path.join(CLI, 'node_modules/.bin/playwright-core')}" install-deps chromium-headless-shell`);
    throw stopped(`the browser doesn't start: ${e.message.split('\n')[0]}`, 'Run: orc doctor');
  }
}
