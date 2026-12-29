/** 拍照：把眼前的画面配上城名、年份、地名，做成一张能存的图；链接里带着位置，别人点开就站在同一处。 */
export type Shot = { place: string; city: string; year: string; note: string; link: string };
const SITE = '山河岁时';

/** 画面裁成合适的宽高比，下面一条纸边写字。 */
export function frameShot(source: HTMLCanvasElement, shot: Shot, font: string, /** 最扁能到多扁；山顶上拍长幅全景用。 */ widest = 16 / 9) {
  const [w, h] = [source.width, source.height]; const shape = Math.max(.8, Math.min(widest, w / h)); const [cw, ch] = w / h > shape ? [h * shape, h] : [w, w / shape];
  const wide = Math.round(Math.max(1080, Math.min(2400, cw))); const pad = wide * .02; const inner = wide - pad * 2; const tall = inner / shape; const small = shape < 1.2; const foot = wide * (small ? .15 : .085);
  const paper = document.createElement('canvas'); paper.width = wide; paper.height = Math.round(tall + pad + foot); const pen = paper.getContext('2d')!; pen.fillStyle = '#f7eed8'; pen.fillRect(0, 0, paper.width, paper.height); pen.imageSmoothingQuality = 'high'; pen.drawImage(source, (w - cw) / 2, (h - ch) / 2, cw, ch, pad, pad, inner, tall);
  const base = pad + tall; pen.textBaseline = 'middle'; pen.fillStyle = '#2f2a24'; const [big, tiny] = [wide * (small ? .05 : .032), wide * (small ? .032 : .02)]; const title = shot.place && shot.place !== shot.city ? `${shot.city} · ${shot.place}` : shot.city;
  pen.font = `${big}px ${font}`; pen.textAlign = 'left'; pen.fillText(title, pad * 1.4, base + foot * (small ? .32 : .5), inner * (small ? .94 : .5)); pen.font = `${tiny}px ${font}`; pen.fillStyle = '#6d6254';
  if (small) { pen.fillText(`${shot.year}　${shot.note}`, pad * 1.4, base + foot * .72, inner * .68); pen.textAlign = 'right'; pen.fillStyle = '#a8322a'; pen.fillText(SITE, wide - pad * 1.4, base + foot * .72); }
  else { pen.textAlign = 'right'; pen.fillStyle = '#a8322a'; pen.fillText(SITE, wide - pad * 1.4, base + foot * .5); const gap = pen.measureText(`${SITE}　`).width; pen.fillStyle = '#6d6254'; pen.fillText(`${shot.year}　${shot.note}`, wide - pad * 1.4 - gap, base + foot * .5, inner * .36); }
  return paper;
}

export function makeAlbum(done: () => void) {
  const box = document.createElement('section'); box.className = 'cw-shot'; box.hidden = true; box.setAttribute('aria-label', '拍好的照片');
  const image = document.createElement('img'); const tools = document.createElement('div'); tools.className = 'cw-acts'; const save = document.createElement('a'); save.className = 'is-main'; save.textContent = '存成图片'; const copy = document.createElement('button'); copy.type = 'button'; const shut = document.createElement('button'); shut.type = 'button'; shut.textContent = '关掉';
  const hint = document.createElement('p'); hint.setAttribute('role', 'status'); const field = document.createElement('input'); field.readOnly = true; field.hidden = true; field.setAttribute('aria-label', '这个位置的链接'); tools.append(save, copy, shut); box.append(image, tools, field, hint); let link = ''; let url = '';
  const NOTE = '链接点开，就站在你现在的位置';
  const close = () => { if (box.hidden) return; box.hidden = true; image.removeAttribute('src'); if (url) URL.revokeObjectURL(url); url = ''; done(); };
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(link); copy.textContent = '已复制'; hint.textContent = NOTE; } catch { field.hidden = false; field.value = link; field.focus(); field.select(); hint.textContent = '浏览器不让自动复制，长按或按 Ctrl+C 复制上面这行'; } });
  shut.addEventListener('click', close); box.addEventListener('click', (event) => { if (event.target === box) close(); });
  return {
    box, close, isOpen: () => !box.hidden,
    show(paper: HTMLCanvasElement, shot: Shot) {
      link = shot.link; copy.textContent = '复制链接'; field.hidden = true; hint.textContent = NOTE; save.download = `${[SITE, shot.city, shot.place, shot.year].filter(Boolean).join('-').replace(/[\\/:*?"<>|\s]+/g, '')}.jpg`; image.alt = `${shot.city}${shot.place ? `，${shot.place}` : ''}，${shot.year}`; box.hidden = false;
      paper.toBlob((blob) => { if (!blob || box.hidden) return; url = URL.createObjectURL(blob); image.src = url; save.href = url; save.focus(); }, 'image/jpeg', .9);
    },
  };
}
