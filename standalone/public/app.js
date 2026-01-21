let manifest = null;
let searchText = '';

const state = {
  red: new Set(),
  blue: new Set(),
};

const el = {
  grid: document.getElementById('grid'),
  search: document.getElementById('search'),
  countRed: document.getElementById('count_red'),
  countBlue: document.getElementById('count_blue'),
  selectVisible: document.getElementById('select_visible'),
  clear: document.getElementById('clear'),
  dashboardLaunch: document.getElementById('dashboard_launch'),
  downloadSelected: document.getElementById('download_selected'),
  modal: document.getElementById('modal'),
  modalTitle: document.getElementById('modal_title'),
  modalBody: document.getElementById('modal_body'),
  modalClose: document.getElementById('modal_close'),
};

function norm(s){
  return String(s || '').toLowerCase();
}

function updateCounts(){
  el.countRed.textContent = String(state.red.size);
  el.countBlue.textContent = String(state.blue.size);
}

function groupApps(apps){
  const groups = new Map();
  for (const a of apps){
    const key = a.category || 'other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  }
  // sort group names, then apps
  const ordered = [...groups.entries()].sort(([a],[b]) => a.localeCompare(b));
  for (const [, list] of ordered){
    list.sort((x,y) => (x.name||'').localeCompare(y.name||''));
  }
  return ordered;
}

function filteredApps(){
  const apps = (manifest?.apps || []).slice();
  if (!searchText.trim()) return apps;
  const q = norm(searchText.trim());
  return apps.filter(a => {
    const hay = `${a.name} ${a.category} ${a.id}`;
    return norm(hay).includes(q);
  });
}

function render(){
  const apps = filteredApps();
  const groups = groupApps(apps);
  el.grid.innerHTML = '';

  for (const [group, list] of groups){
    const col = document.createElement('div');

    const title = document.createElement('div');
    title.className = 'group_title';
    title.textContent = group;
    col.appendChild(title);

    for (const a of list){
      const row = document.createElement('div');
      row.className = 'app_row';

      const selector = document.createElement('div');
      selector.className = 'selector';

      // red checkbox
      const redId = `r_${a.id}`;
      const red = document.createElement('input');
      red.type = 'checkbox';
      red.id = redId;
      red.className = 'chk chk_red';
      red.checked = state.red.has(a.id);
      red.addEventListener('change', () => {
        if (red.checked) state.red.add(a.id); else state.red.delete(a.id);
        updateCounts();
      });
      const redLbl = document.createElement('label');
      redLbl.className = 'lbl';
      redLbl.setAttribute('for', redId);
      const redBox = document.createElement('span');
      redBox.className = 'box';
      redLbl.appendChild(redBox);

      // blue checkbox
      const blueId = `b_${a.id}`;
      const blue = document.createElement('input');
      blue.type = 'checkbox';
      blue.id = blueId;
      blue.className = 'chk chk_blue';
      blue.checked = state.blue.has(a.id);
      blue.addEventListener('change', () => {
        if (blue.checked) state.blue.add(a.id); else state.blue.delete(a.id);
        updateCounts();
      });
      const blueLbl = document.createElement('label');
      blueLbl.className = 'lbl';
      blueLbl.setAttribute('for', blueId);
      const blueBox = document.createElement('span');
      blueBox.className = 'box';
      blueLbl.appendChild(blueBox);

      selector.appendChild(red);
      selector.appendChild(redLbl);
      selector.appendChild(blue);
      selector.appendChild(blueLbl);

      const meta = document.createElement('div');
      meta.className = 'meta_stack';
      const name = document.createElement('div');
      name.className = 'app_name';
      name.textContent = a.name || a.id;
      const sub = document.createElement('div');
      sub.className = 'app_meta';
      sub.textContent = a.version ? `v ${a.version}` : '';
      meta.appendChild(name);
      if (sub.textContent) meta.appendChild(sub);

      row.appendChild(selector);
      row.appendChild(meta);
      col.appendChild(row);
    }

    el.grid.appendChild(col);
  }

  updateCounts();
}

function showModal(title, ids){
  const appsById = new Map((manifest?.apps || []).map(a => [a.id, a]));
  el.modalTitle.textContent = title;
  el.modalBody.innerHTML = '';

  const list = ids.map(id => appsById.get(id)).filter(Boolean);
  if (!list.length){
    const p = document.createElement('div');
    p.className = 'small';
    p.textContent = 'nothing selected.';
    el.modalBody.appendChild(p);
  } else {
    for (const a of list){
      const item = document.createElement('div');
      item.className = 'item';

      const left = document.createElement('div');
      const t = document.createElement('div');
      t.textContent = a.name || a.id;
      const s = document.createElement('div');
      s.className = 'small';
      s.textContent = a.link || '';
      left.appendChild(t);
      left.appendChild(s);

      const right = document.createElement('div');
      const link = document.createElement('a');
      link.href = a.link || '#';
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'open';
      right.appendChild(link);

      item.appendChild(left);
      item.appendChild(right);
      el.modalBody.appendChild(item);
    }
  }

  el.modal.classList.remove('hidden');
}

async function init(){
  const res = await fetch('/manifest.json', { cache: 'no-store' });
  manifest = await res.json();

  el.search.addEventListener('input', (e) => {
    searchText = e.target.value || '';
    render();
  });

  el.selectVisible.addEventListener('click', () => {
    for (const a of filteredApps()){
      state.blue.add(a.id);
    }
    render();
  });

  el.clear.addEventListener('click', () => {
    state.red.clear();
    state.blue.clear();
    render();
  });

  el.dashboardLaunch.addEventListener('click', () => {
    showModal('dashboard selection', [...state.red]);
  });

  el.downloadSelected.addEventListener('click', () => {
    const ids = [...state.blue];
    showModal('download selection', ids);
    // attempt to open each link (browser may block multiple popups)
    for (const id of ids){
      const a = (manifest?.apps || []).find(x => x.id === id);
      if (a?.link) {
        window.open(a.link, '_blank', 'noopener');
      }
    }
  });

  el.modalClose.addEventListener('click', () => {
    el.modal.classList.add('hidden');
  });

  el.modal.addEventListener('click', (e) => {
    if (e.target === el.modal) el.modal.classList.add('hidden');
  });

  render();
}

init().catch(() => {
  document.getElementById('grid').innerHTML = '<div class="small">failed to load manifest.json</div>';
});
