import type { ScreenTemplate } from '../types';
import { PRINT_FORMATS } from '../data/themes';

export type Paper = NonNullable<ScreenTemplate['paper']>;
export function paperFor(t: ScreenTemplate): Paper {
  const fmt = PRINT_FORMATS[t.printFormat];
  return t.paper ?? { width:fmt.widthMm, height:fmt.heightMm, margin:6, folds:0, mono:false };
}

export function printPages(sheets: ScreenTemplate[], ids: string[], sides: 'master'|'players'|'both') {
  return sheets.filter(t => ids.includes(t.id)).flatMap(sheet =>
    (sides === 'both' ? [false,true] : [sides === 'players']).map(player => ({sheet,player})));
}

export async function renderPage(node: HTMLElement, fonts: string, ratio = 2) {
  const { toCanvas } = await import('html-to-image');
  await Promise.all([...node.querySelectorAll('img')].map(img => img.decode()));
  if (node.querySelector('.rc-image-missing')) throw new Error('В блоке нет изображения');
  const scale = Math.min(ratio, 4096 / Math.max(node.offsetWidth, node.offsetHeight));
  return toCanvas(node, { pixelRatio:scale, fontEmbedCSS:fonts, backgroundColor:'#ffffff', style:{transform:'none'} });
}

export async function saveBook(nodes: HTMLElement[], sizes: Paper[], fonts: string) {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  for (const [i,node] of nodes.entries()) {
    const canvas = await renderPage(node, fonts);
    const image = await doc.embedPng(canvas.toDataURL('image/png'));
    const width = sizes[i].width * 72 / 25.4;
    const height = sizes[i].height * 72 / 25.4;
    doc.addPage([width,height]).drawImage(image, {x:0, y:0, width, height});
    canvas.width = canvas.height = 0;
  }
  return new Blob([new Uint8Array(await doc.save())], { type:'application/pdf' });
}
