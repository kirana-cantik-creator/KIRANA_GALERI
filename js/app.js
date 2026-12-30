let page = 'Beranda', q = '', filter = 'semua', sort = 'baru', album = null, picked = new Set(), picking = false;
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
function theme() { document.documentElement.dataset.theme = pref('theme') || 'pink'; document.documentElement.style.setProperty('--cols', pref('cols') || 3); }

async function addFile(f) {
  const type = f.type.startsWith('video') ? 'video' : 'image', src = URL.createObjectURL(f);
  const n = el(type === 'video' ? 'video' : 'img', {muted:true, preload:'auto'});
  try {
    await new Promise((ok, no) => { n[type === 'video' ? 'onloadeddata' : 'onload'] = ok; n.onerror = no; setTimeout(no, 15000); n.src = src; });
  } catch { toast('Tidak bisa dibuka: ' + f.name); URL.revokeObjectURL(src); return; }
  const w = n.videoWidth || n.naturalWidth, h = n.videoHeight || n.naturalHeight, c = el('canvas', {width:320, height:320}), side = Math.min(w, h);
  c.getContext('2d').drawImage(n, (w-side)/2, (h-side)/2, side, side, 0, 0, 320, 320);
  const thumb = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .75));
  await put('media', {id:crypto.randomUUID(), name:f.name, type, mime:f.type, size:f.size, date:f.lastModified, blob:f, thumb, w, h, dur:n.duration || 0, fav:false});
  URL.revokeObjectURL(src);
}
$('#add').onclick = () => $('#file').click();
$('#file').onchange = async e => {
  const files = [...e.target.files];
  for (const [i, f] of files.entries()) { toast(`Menambahkan ${i+1}/${files.length}`); try { await addFile(f); } catch { toast('Gagal menyimpan. Penyimpanan mungkin penuh.'); break; } }
  e.target.value = ''; render();
};

function grid(list) {
  if (!list.length) return el('p', {textContent:'Belum ada media. Tekan “Tambah media”.'});
  return el('div', {className:'grid'}, ...list.map((m, i) => {
    const b = el('button', {className:'tile' + (picked.has(m.id) ? ' sel' : ''), title:m.name,
      onclick:() => { if (!picking) return view(list, i); picked.has(m.id) ? picked.delete(m.id) : picked.add(m.id); b.classList.toggle('sel'); }},
      el('img', {src:url(m.thumb), loading:'lazy', alt:m.name}));
    if (m.type === 'video' || m.fav) b.append(el('span', {textContent:(m.fav ? '♥ ' : '') + (m.type === 'video' ? Math.floor(m.dur/60) + ':' + String(Math.floor(m.dur%60)).padStart(2,'0') : '')}));
    return b;
  }));
}
const select = (opts, val, f) => { const s = el('select', {onchange:() => f(s.value)}, ...Object.entries(opts).map(([v, t]) => el('option', {value:v, textContent:t}))); s.value = val; return s; };
const sorters = {baru:(a,b) => b.date-a.date, lama:(a,b) => a.date-b.date, nama:(a,b) => a.name.localeCompare(b.name), besar:(a,b) => b.size-a.size};

function months(list) {
  if (!['baru','lama'].includes(sort)) return [grid(list)];
  const g = new Map();
  list.forEach(m => { const k = new Date(m.date).toLocaleDateString('id-ID', {month:'long', year:'numeric'}); g.has(k) || g.set(k, []); g.get(k).push(m); });
  return g.size ? [...g].flatMap(([k, l]) => [el('h2', {textContent:k}), grid(l)]) : [grid([])];
}

async function render() {
  urls.forEach(URL.revokeObjectURL); urls = [];
  const media = (await all('media')).sort(sorters[sort]), albums = await all('albums'), main = $('#main');
  const out = [];
  if (page === 'Beranda') {
    const recent = [...media].sort(sorters.baru);
    out.push(el('h2', {textContent:`${media.filter(m => m.type==='image').length} foto, ${media.filter(m => m.type==='video').length} video, ${albums.length} album`}));
    for (const [t, l] of [['Foto terbaru', recent.filter(m => m.type==='image')], ['Video terbaru', recent.filter(m => m.type==='video')], ['Favorit', recent.filter(m => m.fav)]])
      out.push(el('h2', {textContent:t}), grid(l.slice(0, 6)));
  } else if (page === 'Galeri' || page === 'Cari') {
    const results = el('div');
    const draw = () => {
      const a = albums.find(x => x.id === album);
      const list = media.filter(m => (!a || a.ids.includes(m.id)) && (filter === 'semua' || (filter === 'fav' ? m.fav : m.type === filter)) &&
        (page !== 'Cari' || `${m.name} ${m.mime} ${new Date(m.date).toLocaleDateString('id-ID', {day:'numeric', month:'long', year:'numeric'})}`.toLowerCase().includes(q)));
      results.replaceChildren(...months(list));
    };
    let wait;
    if (page === 'Cari') out.push(el('input', {type:'search', placeholder:'Nama, format, bulan, atau tahun', value:q, oninput:e => { clearTimeout(wait); wait = setTimeout(() => { q = e.target.value.toLowerCase(); draw(); }, 250); }}));
    const bar = el('div', {className:'row'},
      select({semua:'Semua', image:'Foto', video:'Video', fav:'Favorit'}, filter, v => { filter = v; draw(); }),
      select({baru:'Terbaru', lama:'Terlama', nama:'Nama', besar:'Ukuran'}, sort, v => { sort = v; render(); }),
      btn(picking ? 'Selesai memilih' : 'Pilih', () => { picking = !picking; picked.clear(); render(); }));
    if (picking) {
      bar.append(select({'':'Masukkan ke album…', ...Object.fromEntries(albums.map(a => [a.id, a.name]))}, '', async id => {
        const a = albums.find(x => x.id === id); if (!a) return; a.ids = [...new Set([...a.ids, ...picked])]; await put('albums', a); toast('Ditambahkan ke ' + a.name); }),
        btn('Hapus terpilih', async () => { if (!picked.size || !confirm(`Hapus ${picked.size} media dari aplikasi?`)) return; for (const id of picked) await del('media', id); picked.clear(); render(); }));
      if (album) bar.append(btn('Keluarkan dari album', async () => { const a = albums.find(x => x.id === album); a.ids = a.ids.filter(id => !picked.has(id)); await put('albums', a); picked.clear(); render(); }));
    }
    const a = albums.find(x => x.id === album); if (a) out.push(el('h2', {textContent:'Album: ' + a.name}));
    out.push(bar, results); draw();
  } else if (page === 'Album') {
    out.push(btn('Buat album', async () => { const name = prompt('Nama album (misalnya Keluarga atau Liburan)')?.trim(); if (name) { await put('albums', {id:crypto.randomUUID(), name, ids:[], created:Date.now()}); render(); } }));
    albums.forEach(a => {
      const items = media.filter(m => a.ids.includes(m.id));
      out.push(el('h2', {textContent:`${a.name}: ${items.length} media, dibuat ${new Date(a.created).toLocaleDateString('id-ID')}`}), el('div', {className:'row'},
        btn('Buka', () => { album = a.id; page = 'Galeri'; filter = 'semua'; render(); nav(); }),
        btn('Ubah nama', async () => { const n = prompt('Nama baru', a.name)?.trim(); if (n) { a.name = n; await put('albums', a); render(); } }),
        btn('Hapus album', async () => { if (confirm('Hapus album? Medianya tetap ada.')) { await del('albums', a.id); render(); } })));
      if (items[0]) out.push(el('img', {src:url(items[0].thumb), width:96, alt:'Sampul ' + a.name}));
    });
  } else {
    const file = el('input', {type:'file', accept:'.json', onchange:async () => {
      try {
        const d = JSON.parse(await file.files[0].text()); if (!Array.isArray(d.albums) || !Array.isArray(d.media)) throw 0;
        if (!confirm('Pulihkan album dan favorit dari cadangan ini?')) return;
        const key = m => m.name + '|' + m.size, mine = new Map(media.map(m => [key(m), m]));
        for (const x of d.media) { const m = mine.get(key(x)); if (m && x.fav) { m.fav = true; await put('media', m); } }
        for (const a of d.albums) await put('albums', {id:a.id, name:String(a.name), created:a.created, ids:a.keys.map(k => mine.get(k)?.id).filter(Boolean)});
        if (d.theme) pref('theme', d.theme); theme(); render(); toast('Data dipulihkan');
      } catch { toast('File cadangan tidak valid'); }
    }});
    out.push(el('h2', {textContent:'Tampilan'}), el('div', {className:'row'},
      select({pink:'Colorful pink', ungu:'Ungu', biru:'Biru', hijau:'Hijau', gelap:'Gelap'}, pref('theme') || 'pink', v => { pref('theme', v); theme(); }),
      select({2:'2 kolom', 3:'3 kolom', 4:'4 kolom', 5:'5 kolom'}, pref('cols') || '3', v => { pref('cols', v); theme(); })),
      el('h2', {textContent:'Cadangan metadata (tanpa file foto/video)'}), btn('Ekspor JSON', () => {
        const data = {theme:pref('theme'), media:media.map(({name,size,fav}) => ({name,size,fav})),
          albums:albums.map(a => ({...a, ids:undefined, keys:media.filter(m => a.ids.includes(m.id)).map(m => m.name + '|' + m.size)}))};
        el('a', {href:url(new Blob([JSON.stringify(data)], {type:'application/json'})), download:'kirana-cadangan.json'}).click(); }),
      el('p', {textContent:'Impor cadangan:'}), file,
      el('h2', {textContent:'Tentang'}), el('p', {textContent:'Kirana Gallery 1.0.0, aplikasi galeri foto dan video. Dibuat oleh KIRANA CANTIK.'}),
      el('p', {textContent:`Ukuran media di aplikasi: ${(media.reduce((t,m) => t+m.size, 0)/1048576).toFixed(1)} MB. Media disalin ke penyimpanan aplikasi; menghapus data browser akan menghapusnya, jadi simpan file aslinya.`}));
  }
  main.replaceChildren(...out);
}
function nav() { $('#nav').replaceChildren(...['Beranda','Galeri','Album','Cari','Pengaturan'].map(p => { const b = btn(p, () => { page = p; album = null; picking = false; picked.clear(); nav(); render(); }); b.className = p === page ? 'on' : ''; return b; })); }
addEventListener('unhandledrejection', () => toast('Terjadi kesalahan. Coba lagi.'));
theme(); nav(); render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
