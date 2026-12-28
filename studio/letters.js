// The channel's lettering. document.fonts.check() also says yes when the list of fonts never arrived, so one of the
// twelve computers could draw its share in a plain font: ask for the letters themselves, and fetch the list again.
const wait = ms => new Promise(r => setTimeout(r, ms));
const got = async () => { const all = await Promise.all([700, 800].map(w => document.fonts.load(`${w} 60px "Baloo 2"`, 'AB').catch(() => []))); return all.every(faces => faces.length); };
export const letters = async (tries = 6, pause = 1500) => {
  for (let i = 0; i < tries; i++) {
    if (await got()) return i;
    await wait(pause * (i + 1));
    const old = document.querySelector('link[href*="Baloo"]'), link = document.createElement('link'); link.rel = 'stylesheet'; link.href = old.href;
    const over = new Promise(r => { link.onload = link.onerror = r; }); old.replaceWith(link); await Promise.race([over, wait(20000)]);
  }
  if (await got()) return tries;
  throw new Error('the lettering did not load');
};
