// The cottage: look round it, make things for it, keep the cat company.
import { ROOMS, slotOf, nextThing, TOTAL } from '../logic/place.js';
import { el, icons, sheet, toast } from '../core/ui.js';
import { load, save } from '../core/store.js';
import { play, buzz } from '../core/sound.js';
import { yarnNow, made, spend, earn, bump, best } from '../core/wallet.js';
import { cat, saveCat, COATS, peek } from '../core/cat.js';
import { isEve } from '../core/theme.js';
import { yarnSvg } from '../art.js';
import { countAd, showBadges } from '../core/shell.js';

export function place(app, go, want = null) {
  let owned = made();
  const next = nextThing(owned);
  let room = want?.room.id || load('placeRoom', null) || next?.room.id || ROOMS[0].id;
  let open = want?.slot.id || null; // slot being looked at
  let trying = 0;
  let scene = null;
  let dead = false;
  let eve = isEve();
  let dirty = !load('placeShot', null);

  const view = el('div', { class: 'view3d' }, el('p', { class: 'wait' }, 'Opening the door...'));
  const tags = el('div', { class: 'tags' });
  const panel = el('div', { class: 'panel' });
  const count = el('span', {}, String(yarnNow()));
  const purse = el('button', { class: 'yarncount', 'aria-label': 'Yarn', onclick: () => gift() }, el('span', { html: yarnSvg('#e2557b') }), count);
  const lamp = el('button', { class: 'round', 'aria-label': 'Day or evening', html: eve ? icons.sun : icons.moon, onclick: () => { eve = !eve; lamp.innerHTML = eve ? icons.sun : icons.moon; screen.classList.toggle('dusk', eve); play('tap'); scene?.setEve(eve); } });
  const name = el('b', {}, `${cat().name}'s cottage`);
  const roomTabs = el('div', { class: 'rooms', role: 'tablist' });
  const screen = el('main', { class: 'place' + (eve ? ' dusk' : '') },
    el('header', { class: 'top' }, name, purse, lamp, el('button', { class: 'round', 'aria-label': 'The cat', html: icons.paw, onclick: () => catSheet() })),
    el('div', { class: 'frame3d' }, view, tags), roomTabs, panel);
  app.replaceChildren(screen);

  const ownedHere = () => Object.fromEntries(ROOMS.find(r => r.id === room).slots.filter(s => owned[room + '/' + s.id] !== undefined).map(s => [s.id, owned[room + '/' + s.id]]));
  const setCount = () => { count.textContent = String(yarnNow()); };

  function tabs() {
    roomTabs.replaceChildren(...ROOMS.map(r => {
      const n = r.slots.filter(s => owned[r.id + '/' + s.id] !== undefined).length;
      return el('button', { role: 'tab', 'aria-selected': String(r.id === room), onclick: () => { if (r.id === room) return; play('tap'); stopTrying(); room = r.id; save('placeRoom', room); open = null; dirty = true; scene?.show(room, ownedHere()); tabs(); list(); } }, el('b', {}, r.name), el('small', {}, n === r.slots.length ? 'All made' : `${n} of ${r.slots.length}`));
    }));
    roomTabs.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  // put back what was there before trying something on
  function stopTrying() {
    if (!open || !scene) return;
    const had = owned[room + '/' + open];
    if (had === undefined) scene.take(open);
    else if (had !== trying) scene.place(open, had, false);
  }

  function list() {
    open = null;
    const slots = ROOMS.find(r => r.id === room).slots;
    panel.replaceChildren(el('div', { class: 'things' }, ...slots.map(s => {
      const had = owned[room + '/' + s.id];
      const have = had !== undefined;
      return el('button', { class: 'thing' + (have ? ' made' : yarnNow() >= s.cost ? ' can' : ''), onclick: () => look(s.id) },
        el('i', { style: have ? `background:${s.looks[had].color}` : '' }, have ? '' : '+'), el('b', {}, s.name),
        have ? el('small', {}, s.looks[had].name) : el('small', { class: 'cost' }, el('span', { html: yarnSvg('#e2557b') }), String(s.cost)));
    })));
    tagUp();
  }

  function look(id) {
    stopTrying();
    open = id;
    play('tap');
    const s = slotOf(room, id);
    const had = owned[room + '/' + id];
    trying = had ?? 0;
    const go_ = el('button', { class: 'btn main', onclick: () => make() });
    const label = () => {
      if (owned[room + '/' + id] !== undefined) go_.textContent = 'Keep this one';
      else if (yarnNow() >= s.cost) go_.textContent = `Make it for ${s.cost} yarn`;
      else go_.textContent = `${s.cost - yarnNow()} more yarn needed`;
    };
    const swatches = s.looks.map((l, i) => el('button', { class: 'look', 'aria-pressed': String(i === trying), onclick: () => {
      trying = i;
      play('pick');
      swatches.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      scene?.place(id, i);
    } }, el('i', { style: `background:${l.color}` }), l.name));
    panel.replaceChildren(el('div', { class: 'choose' },
      el('div', { class: 'row1' }, el('button', { class: 'round', 'aria-label': 'Back to the list', html: icons.back, onclick: () => { stopTrying(); play('tap'); list(); } }), el('h2', {}, s.name)),
      el('div', { class: 'looks' }, ...swatches), go_));
    label();
    tagUp();
    scene?.place(id, trying, had === undefined);

    function make() {
      const k = room + '/' + id;
      if (owned[k] === undefined) {
        if (!spend(s.cost)) { gift(s.cost - yarnNow()); return; }
        bump('things');
        play('sew');
        play('big');
        buzz(20);
        setCount();
        owned = { ...owned, [k]: trying };
        const all = ROOMS.find(r => r.id === room).slots.every(q => owned[room + '/' + q.id] !== undefined);
        toast(Object.keys(owned).length === TOTAL ? 'That was the last thing. The whole cottage is done!' : all ? 'That room is finished. It looks lovely.' : `${s.looks[trying].name}. Good choice.`);
        showBadges(1200);
      } else { owned = { ...owned, [k]: trying }; play('drop'); }
      save('place', owned);
      dirty = true;
      open = null;
      tabs();
      list();
      snap();
    }
  }

  // the free yarn: this is where the ads would sell you a basket
  function gift(short = 0) {
    sheet({
      title: short ? `${short} more yarn to go` : 'Your yarn', text: 'Every finished level earns some. In the ads, a basket like this costs $4.99. Here you can just have it.',
      body: el('div', { class: 'giftball', html: ['#e2557b', '#f5b83d', '#4f9fdc', '#57b487', '#8a6bd1'].map(yarnSvg).join('') }),
      buttons: [{ label: 'Take 10 yarn', run: () => { countAd(); earn(10); setCount(); play('match'); const o = open; if (o) { const t = trying; look(o); trying = t; } else list(); } }, { label: 'I\'ll earn it', main: true }],
    });
  }

  function catSheet() {
    const c = cat();
    const input = el('input', { type: 'text', maxlength: '14', value: c.name, 'aria-label': 'Name', autocomplete: 'off', spellcheck: 'false' });
    const coats = Object.entries(COATS).map(([id, k]) => el('button', { class: 'coat', 'aria-pressed': String(id === c.coat), onclick: e => {
      saveCat({ coat: id });
      play('mew');
      coats.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      if (scene) { scene.cat.recoat(id); dirty = true; }
    } }, el('span', { html: peek({ coat: id, mood: 'open' }) }), k.name));
    sheet({
      title: 'The cat', text: 'Tap the cat in the room to pet it, or tap the floor to call it over.',
      body: el('div', {}, el('label', { class: 'field' }, 'Name', input), el('div', { class: 'coats' }, ...coats)),
      buttons: [{ label: 'Done', main: true }],
      onshut: () => { saveCat({ name: input.value.trim() || 'Bobbin' }); name.textContent = `${cat().name}'s cottage`; },
    });
  }

  // tags float over what is not made yet
  function tagUp() {
    if (!scene || open) { tags.replaceChildren(); return; }
    const slots = ROOMS.find(r => r.id === room).slots.filter(s => owned[room + '/' + s.id] === undefined);
    tags.replaceChildren(...slots.map(s => el('button', { class: 'tag' + (yarnNow() >= s.cost ? ' can' : ''), 'data-slot': s.id, 'aria-label': `${s.name}, ${s.cost} yarn`, onclick: () => look(s.id) }, '+')));
    follow();
  }
  function follow() {
    for (const t of tags.children) { const p = scene.tagAt(t.dataset.slot); t.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; }
  }

  function snap() {
    if (!scene || !dirty) return;
    dirty = false;
    const was = scene.eve;
    for (const v of [false, true]) { scene.setEve(v); save('placeShot' + (v ? 'Eve' : ''), scene.shot()); }
    scene.setEve(was);
  }

  tabs();
  list();
  (async () => {
    try {
      const m = await import('../place/home3d.js');
      await m.loadModels();
      if (dead) return;
      const art = Object.keys(localStorage).filter(k => k.startsWith('unwind:art:')).map(k => load(k.slice(7))).filter(Boolean).sort((a, b) => b.at - a.at).slice(0, 4);
      const pictures = await Promise.all(art.map(a => new Promise(res => { const im = new Image(); im.onload = () => res({ image: im }); im.onerror = () => res(null); im.src = a.url; })));
      if (dead) return;
      view.replaceChildren();
      scene = new m.Home3D(view, { eve, coat: cat().coat, art: pictures.filter(Boolean), onPet: () => { bump('pets'); play('purr'); buzz(30); showBadges(600); } });
      scene.show(room, ownedHere());
      scene.onframe = follow;
      window.__place = scene; // for the browser tests
      if (open) look(open); else tagUp();
      best('things', Object.keys(owned).length);
    } catch (e) {
      console.error(e);
      view.replaceChildren(el('p', { class: 'wait' }, 'The cottage did not load. It needs 3D graphics, and a connection the first time.'));
    }
  })();

  return { destroy() { if (scene) { stopTrying(); snap(); } dead = true; scene?.destroy(); scene = null; } };
}
