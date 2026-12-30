const $ = s => document.querySelector(s);
const dlg = $('#dlg'); let urls = [], timer;
const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
function el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
const btn = (t, f) => el('button', {type:'button', textContent:t, onclick:f});
const toast = t => { $('#toast').textContent = t; setTimeout(() => $('#toast').textContent = '', 3000); };
function closeDlg() { clearInterval(timer); dlg.close(); dlg.replaceChildren(); }
dlg.addEventListener('cancel', e => { e.preventDefault(); closeDlg(); render(); });

function view(list, i) {
  clearInterval(timer); dlg.replaceChildren();
  const m = list[i]; let rot = 0, flip = 1, zoom = 1, start, dist;
  const src = url(m.blob), video = m.type === 'video';
  const node = el(video ? 'video' : 'img', {src, controls:video, playsInline:true, alt:m.name});
  if (video) node.onerror = () => toast('Format/codec video ini tidak didukung perangkat');
  const stage = el('div', {className:'stage'}, node);
  const draw = () => node.style.transform = `rotate(${rot}deg) scale(${zoom*flip},${zoom})`;
  const go = d => view(list, (i + d + list.length) % list.length);
  const pts = new Map();
  if (!video) {
    stage.onpointerdown = e => { pts.set(e.pointerId, e); start = e.clientX; };
    stage.onpointermove = e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e);
      if (pts.size === 2) { const [a,b] = [...pts.values()], d = Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY);
        if (dist) zoom = Math.min(5, Math.max(1, zoom*d/dist)); dist = d; start = null; draw(); }
    };
    stage.onpointerup = stage.onpointercancel = e => { pts.delete(e.pointerId); dist = 0;
      if (start != null && zoom === 1 && Math.abs(e.clientX-start) > 60) go(e.clientX < start ? 1 : -1); };
  }
  const bar = el('div', {className:'row'},
    btn('Tutup', () => { closeDlg(); render(); }), btn('Sebelumnya', () => go(-1)), btn('Berikutnya', () => go(1)),
    btn(m.fav ? 'Hapus favorit' : 'Favorit', async () => { m.fav = !m.fav; await put('media', m); view(list, i); }),
    btn('Info', () => alert(`${m.name}\n${m.mime}\n${(m.size/1048576).toFixed(2)} MB\n${m.w} × ${m.h}\n${new Date(m.date).toLocaleString('id-ID')}${video ? '\nDurasi ' + Math.round(m.dur) + ' dtk' : ''}`)),
    btn('Bagikan', async () => { const files = [new File([m.blob], m.name, {type:m.mime})];
      if (navigator.canShare?.({files})) await navigator.share({files}).catch(() => {}); else toast('Berbagi tidak didukung di sini'); }),
    btn('Unduh salinan', () => el('a', {href:src, download:m.name}).click()),
    btn('Hapus', async () => { if (!confirm('Hapus dari Kirana Gallery? File asli di perangkat tetap ada.')) return;
      await del('media', m.id); closeDlg(); render(); }));
  if (video) {
    const sp = el('select', {onchange:() => node.playbackRate = +sp.value}, ...[.5,.75,1,1.25,1.5,2].map(v => el('option', {value:v, textContent:v+'x', selected:v===1})));
    bar.append(btn('Mundur 10 dtk', () => node.currentTime -= 10), btn('Maju 10 dtk', () => node.currentTime += 10), sp);
  } else {
    bar.append(btn('Putar', () => { rot += 90; draw(); }), btn('Balik', () => { flip *= -1; draw(); }),
      btn('Zoom', () => { zoom = zoom >= 3 ? 1 : zoom+1; draw(); }), btn('Slideshow', () => { clearInterval(timer); timer = setInterval(() => { i = (i+1) % list.length; node.src = url((list[i].type === 'image' ? list[i] : m).blob); }, 3000); bar.replaceChildren(btn('Hentikan slideshow', () => view(list, i))); }),
      btn('Edit', () => edit(m)));
  }
  dlg.append(stage, bar); if (!dlg.open) dlg.showModal();
}

async function edit(m) {
  dlg.replaceChildren();
  const img = await createImageBitmap(m.blob), c = el('canvas');
  const base = {brightness:100, contrast:100, saturate:100, grayscale:0, sepia:0, blur:0, rot:0, flip:1};
  let s = {...base}, hist = [];
  const draw = () => {
    const side = s.rot % 180, k = Math.min(1, 2560 / Math.max(img.width, img.height)), w = img.width*k, h = img.height*k;
    c.width = side ? h : w; c.height = side ? w : h; const x = c.getContext('2d');
    x.filter = `brightness(${s.brightness}%) contrast(${s.contrast}%) saturate(${s.saturate}%) grayscale(${s.grayscale}%) sepia(${s.sepia}%) blur(${s.blur}px)`;
    x.translate(c.width/2, c.height/2); x.rotate(s.rot*Math.PI/180); x.scale(s.flip, 1); x.drawImage(img, -w/2, -h/2, w, h);
  };
  const names = {brightness:'Kecerahan', contrast:'Kontras', saturate:'Saturasi', grayscale:'Hitam putih', sepia:'Sepia', blur:'Blur'};
  const sliders = Object.entries(names).map(([k, label]) => el('label', {}, label, el('input', {type:'range', name:k, min:0, max:k==='blur'?10:k==='grayscale'||k==='sepia'?100:200, value:s[k],
    onpointerdown:() => hist.push({...s}), oninput:e => { s[k] = +e.target.value; draw(); }})));
  const sync = () => { sliders.forEach(l => { const r = l.querySelector('input'); r.value = s[r.name]; }); draw(); };
  const change = f => () => { hist.push({...s}); f(); sync(); };
  dlg.append(el('div', {className:'stage'}, c), el('div', {className:'row'},
    btn('Batal', () => { closeDlg(); render(); }), btn('Undo', () => { s = hist.pop() || s; sync(); }),
    btn('Reset', change(() => s = {...base})), btn('Putar', change(() => s.rot = (s.rot+90)%360)), btn('Balik', change(() => s.flip *= -1)),
    btn('Simpan salinan', () => c.toBlob(async b => { await addFile(new File([b], 'edit-' + m.name.replace(/\.\w+$/, '') + '.jpg', {type:'image/jpeg'})); closeDlg(); render(); toast('Salinan tersimpan'); }, 'image/jpeg', .92))), ...sliders);
  draw();
}
