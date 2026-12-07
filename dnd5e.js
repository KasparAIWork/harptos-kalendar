/* dnd5e.js – čtení dat ve formátu 5etools z vlastní databáze a vykreslení statbloků, kouzel, stavů, předmětů a pravidel.
   Žádná herní data tu nejsou: všechno se načítá za běhu z repozitáře vlastníka (DnD zdroje) přes jeho token. */
(function (root) {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const norm = s => String(s || '').normalize('NFC').trim().toLowerCase();
  const srcKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const cap = s => String(s || '').replace(/(^|[\s(\-/])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const cap1 = s => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
  const fmtNum = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sgn = n => (n >= 0 ? '+' : '−') + Math.abs(n);
  const sgnAscii = n => (n >= 0 ? '+' : '-') + Math.abs(n);
  const mod = score => Math.floor((score - 10) / 2);

  const SIZE = { T: 'Tiny', S: 'Small', M: 'Medium', L: 'Large', H: 'Huge', G: 'Gargantuan', V: 'Varies' };
  const AL = { L: 'Lawful', N: 'Neutral', NX: 'Neutral', NY: 'Neutral', C: 'Chaotic', G: 'Good', E: 'Evil', U: 'Unaligned', A: 'Any Alignment' };
  const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const ABIL_NAME = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
  const SCHOOL = { A: 'Abjuration', C: 'Conjuration', D: 'Divination', E: 'Enchantment', V: 'Evocation', I: 'Illusion', N: 'Necromancy', T: 'Transmutation', P: 'Psionic' };
  const XP = { '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000, '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000, '24': 62000, '25': 75000, '26': 90000, '27': 105000, '28': 120000, '29': 135000, '30': 155000 };
  const crNum = c => { if (c == null) return 0; c = String(c); if (c.includes('/')) { const [a, b] = c.split('/'); return +a / +b; } return +c || 0; };
  const pbFor = c => { const n = crNum(c); return n < 5 ? 2 : Math.ceil(n / 4) + 1; };
  const ord = n => { n = +n; const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

  // ---------- typy odkazů a kde leží data ----------
  const TYPES = {
    creature: { keys: ['monster'], dir: 'Bestiary', pre: 'bestiary-', def: 'MM', fb: ['XMM', 'MM', 'MPMM', 'VGM', 'MTF'], page: 'bestiary', label: 'Tvor' },
    spell: { keys: ['spell'], dir: 'Spells', pre: 'spells-', def: 'PHB', fb: ['XPHB', 'PHB', 'XGE', 'TCE'], page: 'spells', label: 'Kouzlo' },
    item: { keys: ['item', 'baseitem'], files: ['Items/items.json', 'Items/items-base.json'], def: 'DMG', page: 'items', label: 'Předmět' },
    condition: { keys: ['condition', 'status', 'disease'], files: ['Rules/conditionsdiseases.json'], def: 'PHB', page: 'conditionsdiseases', label: 'Stav' },
    status: { keys: ['status', 'condition'], files: ['Rules/conditionsdiseases.json'], def: 'PHB', page: 'conditionsdiseases', label: 'Stav' },
    disease: { keys: ['disease'], files: ['Rules/conditionsdiseases.json'], def: 'DMG', page: 'conditionsdiseases', label: 'Nemoc' },
    action: { keys: ['action'], files: ['Rules/actions.json'], def: 'PHB', page: 'actions', label: 'Akce' },
    variantrule: { keys: ['variantrule'], files: ['Rules/variantrules.json'], def: 'DMG', page: 'variantrules', label: 'Pravidlo' },
    sense: { keys: ['sense'], files: ['Rules/senses.json'], def: 'PHB', page: 'senses', label: 'Smysl' },
    skill: { keys: ['skill'], files: ['Rules/skills.json'], def: 'PHB', page: 'skills', label: 'Dovednost' },
    hazard: { keys: ['hazard', 'trap'], files: ['DM/trapshazards.json'], def: 'DMG', page: 'trapshazards', label: 'Nebezpečí' },
  };
  TYPES.trap = TYPES.hazard;
  const PAGE_TYPE = { bestiary: 'creature', spells: 'spell', items: 'item', conditionsdiseases: 'condition', actions: 'action', variantrules: 'variantrule', senses: 'sense', skills: 'skill', trapshazards: 'hazard' };
  const NEW_SRC = new Set(['xphb', 'xdmg', 'xmm']);

  // odkaz na 5e.tools → {t, n, s}
  function refFromUrl(url) {
    const m = String(url).match(/^https?:\/\/[^/]*(?:5e\.tools|5etools)[^/]*\/(?:[^#?]*\/)?([a-z]+)\.html#([^,]+)/i);
    if (!m || !PAGE_TYPE[m[1].toLowerCase()]) return null;
    let h; try { h = decodeURIComponent(m[2]); } catch (e) { h = m[2]; }
    const us = h.lastIndexOf('_');
    return { t: PAGE_TYPE[m[1].toLowerCase()], n: us > 0 ? h.slice(0, us) : h, s: us > 0 ? h.slice(us + 1) : '' };
  }
  function urlFor(ref) {
    const T = TYPES[ref.t]; if (!T) return 'https://5e.tools/';
    const enc = x => encodeURIComponent(x).replace(/[()']/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    return `https://5e.tools/${T.page}.html#${enc(norm(ref.n))}_${enc(norm(ref.s || T.def))}`;
  }

  // ---------- značky {@…} ----------
  function tokens(str) {
    const out = []; let buf = '', i = 0; str = String(str);
    while (i < str.length) {
      if (str[i] === '{' && str[i + 1] === '@') {
        let depth = 0, j = i;
        for (; j < str.length; j++) { if (str[j] === '{') depth++; else if (str[j] === '}') { depth--; if (!depth) break; } }
        if (j >= str.length) { buf += str.slice(i); break; }
        if (buf) { out.push({ text: buf }); buf = ''; }
        const inner = str.slice(i + 2, j), sp = inner.search(/\s/);
        out.push({ tag: sp < 0 ? inner : inner.slice(0, sp), body: sp < 0 ? '' : inner.slice(sp + 1) });
        i = j + 1;
      } else buf += str[i++];
    }
    if (buf) out.push({ text: buf });
    return out;
  }
  function splitTop(body) {
    const parts = []; let cur = '', d = 0;
    for (const c of body) { if (c === '{') d++; if (c === '}') d--; if (c === '|' && !d) { parts.push(cur); cur = ''; } else cur += c; }
    parts.push(cur); return parts;
  }
  const ENTITY = new Set(['creature', 'spell', 'item', 'condition', 'status', 'disease', 'action', 'variantrule', 'sense', 'skill', 'hazard', 'trap', 'background', 'feat', 'race', 'class', 'deity', 'object', 'vehicle', 'reward', 'optfeature', 'psionic', 'cult', 'boon', 'language', 'table', 'classFeature', 'subclassFeature', 'subclass', 'itemMastery', 'card', 'deck', 'facility', 'legroup', 'recipe', 'charoption']);
  const ATK = { m: 'Melee', r: 'Ranged', mw: 'Melee Weapon', rw: 'Ranged Weapon', ms: 'Melee Spell', rs: 'Ranged Spell', mp: 'Melee Power', rp: 'Ranged Power', aw: 'Area Weapon', as: 'Area Spell' };
  function plain(str) { return tokens(str).map(t => t.text != null ? t.text : tagPlain(t.tag, t.body)).join(''); }
  function tagPlain(tag, body) {
    const p = splitTop(body);
    if (['b', 'bold', 'i', 'italic', 's', 'strike', 'u', 'underline', 'note', 'sup', 'sub', 'code'].includes(tag)) return plain(body);
    if (tag === 'recharge') { const n = parseInt(body, 10) || 6; return n < 6 ? `(Recharge ${n}–6)` : '(Recharge 6)'; }
    if (tag === 'hit' || tag === 'd20') return sgn(parseInt(p[0], 10) || 0);
    if (tag === 'dc') return 'DC ' + (p[1] || p[0]);
    if (ENTITY.has(tag)) return plain(p[2] || p[0]);
    if (tag === 'scaledamage' || tag === 'scaledice') return p[2] || p[0];
    return plain(p[1] && (tag === 'damage' || tag === 'dice') ? p[1] : p[0]);
  }
  function rollSpan(expr, disp, ctx, d20) {
    return `<span class="rl" data-r="${esc(String(expr).replace(/\s+/g, ''))}"${ctx && ctx.label ? ` data-l="${esc(ctx.label)}"` : ''}${d20 ? ' data-d20="1"' : ''} title="Klik hodí · Shift výhoda · Alt nevýhoda">${esc(disp)}</span>`;
  }
  function refLink(t, name, source, disp) {
    const T = TYPES[t];
    if (!T) return esc(disp);
    return `<a class="r5" data-t="${esc(t)}" data-n="${esc(name)}" data-s="${esc(source || T.def)}">${esc(disp)}</a>`;
  }
  function ri(str, ctx) { return tokens(str).map(t => t.text != null ? esc(t.text) : tagHtml(t.tag, t.body, ctx || {})).join(''); }
  function tagHtml(tag, body, ctx) {
    const p = splitTop(body);
    switch (tag) {
      case 'b': case 'bold': return `<b>${ri(body, ctx)}</b>`;
      case 'i': case 'italic': return `<i>${ri(body, ctx)}</i>`;
      case 's': case 'strike': return `<s>${ri(body, ctx)}</s>`;
      case 'u': case 'underline': return `<u>${ri(body, ctx)}</u>`;
      case 'sup': return `<sup>${ri(body, ctx)}</sup>`;
      case 'sub': return `<sub>${ri(body, ctx)}</sub>`;
      case 'code': return `<code>${esc(body)}</code>`;
      case 'note': return `<span class="nt5">${ri(body, ctx)}</span>`;
      case 'highlight': return `<mark>${ri(p[0], ctx)}</mark>`;
      case 'atk': return `<i>${p[0].split(',').map(x => ATK[x.trim()] || x).join(' or ')} Attack:</i>`;
      case 'atkr': return `<i>${p[0].split(',').map(x => ATK[x.trim()] || x).join(' or ')} Attack Roll:</i>`;
      case 'hit': case 'd20': { const n = parseInt(p[0], 10) || 0; return rollSpan('1d20' + sgnAscii(n), p[1] || sgn(n), ctx, true); }
      case 'h': return '<i>Hit:</i> ';
      case 'm': return '<i>Miss:</i> ';
      case 'hom': return '<i>Hit or Miss:</i> ';
      case 'damage': case 'dice': case 'autodice': return rollSpan(p[0], p[1] || p[0], ctx);
      case 'scaledamage': case 'scaledice': return rollSpan(p[2] || p[0], p[2] || p[0], ctx);
      case 'chance': return rollSpan('1d100', p[1] || `${p[0]} percent`, ctx);
      case 'recharge': {
        const n = parseInt(body, 10) || 6, disp = n < 6 ? `(Recharge ${n}–6)` : '(Recharge 6)';
        const lab = String(ctx.label || '').replace(/\s*\(Recharge[^)]*\)/i, '').trim();
        return `<span class="rl" data-r="1d6" data-rc="${n}" data-l="${esc((lab ? lab + ' – ' : '') + 'nabití')}" title="Klik hodí k6: nabije se při ${n < 6 ? n + '–6' : '6'}">${esc(disp)}</span>`;
      }
      case 'dc': return 'DC ' + esc(p[1] || p[0]);
      case 'dcYourSpellSave': return 'your spell save DC';
      case 'hitYourSpellAttack': return 'your spell attack modifier';
      case 'actSave': return `<i>${esc(ABIL_NAME[p[0]] || cap1(p[0]))} Saving Throw:</i>`;
      case 'actSaveFail': return p[0] ? `<i>Failure by ${esc(p[0])} or More:</i>` : '<i>Failure:</i>';
      case 'actSaveFailBy': return `<i>Failure by ${esc(p[0])} or More:</i>`;
      case 'actSaveSuccess': return '<i>Success:</i>';
      case 'actSaveSuccessOrFail': return '<i>Failure or Success:</i>';
      case 'actTrigger': return '<i>Trigger:</i>';
      case 'actResponse': return '<i>Response:</i>';
    }
    if (ENTITY.has(tag)) return refLink(tag, p[0], p[1], plain(p[2] || p[0]));
    return ri(p[0], ctx);
  }

  // ---------- obecné zápisy (entries) ----------
  function entriesHtml(list, ctx) { if (list == null) return ''; return (Array.isArray(list) ? list : [list]).map(e => entryHtml(e, ctx)).join(''); }
  function itemInner(it, ctx) {
    if (typeof it === 'string') return ri(it, ctx);
    if (it.type === 'list' || it.type === 'table') return entryHtml(it, ctx);
    const name = it.name ? `<b>${ri(it.name, ctx)}${/[.:!?]$/.test(it.name) ? '' : '.'}</b> ` : '';
    const body = it.entry != null ? ri(it.entry, ctx) : (it.entries || []).map(x => typeof x === 'string' ? ri(x, ctx) : entryHtml(x, ctx)).join(' ');
    return name + body;
  }
  function cellHtml(c, ctx) {
    if (c == null) return '';
    if (typeof c === 'object' && c.type === 'cell') {
      const r = c.roll || {};
      if (r.exact != null) return esc(r.exact);
      if (r.min != null) return esc(r.min + '–' + r.max);
      return entriesHtml(c.entry, ctx);
    }
    return typeof c === 'string' ? ri(c, ctx) : entryHtml(c, ctx);
  }
  function entryHtml(e, ctx) {
    ctx = ctx || {};
    if (e == null) return '';
    if (typeof e === 'string') return `<p>${ri(e, ctx)}</p>`;
    if (typeof e !== 'object') return `<p>${esc(e)}</p>`;
    switch (e.type) {
      case 'list': return `<ul class="l5">${(e.items || []).map(it => `<li>${itemInner(it, ctx)}</li>`).join('')}</ul>`;
      case 'item': case 'itemSub': case 'itemSpell': return `<p>${itemInner(e, ctx)}</p>`;
      case 'table': return `<table class="t5">${e.caption ? `<caption>${ri(e.caption, ctx)}</caption>` : ''}${e.colLabels ? `<thead><tr>${e.colLabels.map(c => `<th>${ri(c, ctx)}</th>`).join('')}</tr></thead>` : ''}<tbody>${(e.rows || []).map(r => `<tr>${(Array.isArray(r) ? r : (r.row || [])).map(c => `<td>${cellHtml(c, ctx)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      case 'inset': case 'insetReadaloud': case 'variant': case 'variantSub': case 'variantInner':
        return `<div class="i5">${e.name ? `<div class="i5h">${e.type === 'variant' ? 'Variant: ' : ''}${ri(e.name, ctx)}</div>` : ''}${entriesHtml(e.entries, ctx)}</div>`;
      case 'quote': return `<blockquote class="q5">${entriesHtml(e.entries, ctx)}${e.by ? `<div class="muted">— ${ri(e.by, ctx)}</div>` : ''}</blockquote>`;
      case 'spellcasting': return spellcastingHtml(e, ctx);
      case 'abilityDc': return `<p class="ctr5"><b>${ri(e.name, ctx)} save DC</b> = 8 + PB + ${(e.attributes || []).map(a => ABIL_NAME[a] || a).join('/')} mod</p>`;
      case 'abilityAttackMod': return `<p class="ctr5"><b>${ri(e.name, ctx)} attack modifier</b> = PB + ${(e.attributes || []).map(a => ABIL_NAME[a] || a).join('/')} mod</p>`;
      case 'image': case 'gallery': case 'statblock': case 'statblockInline': return '';
      case 'hr': return '<hr>';
    }
    if (e.entries) {
      if (e.name) {
        const first = e.entries[0];
        const c2 = Object.assign({}, ctx, { label: plain(e.name) });
        if (typeof first === 'string') return `<p><b><i>${ri(e.name, c2)}.</i></b> ${ri(first, c2)}</p>${entriesHtml(e.entries.slice(1), c2)}`;
        return `<p><b><i>${ri(e.name, c2)}.</i></b></p>${entriesHtml(e.entries, c2)}`;
      }
      return entriesHtml(e.entries, ctx);
    }
    if (e.entry != null) return entryHtml(e.entry, ctx);
    if (e.items) return entryHtml({ type: 'list', items: e.items }, ctx);
    return '';
  }

  // ---------- kouzlení u tvorů ----------
  function spellcastingHtml(sc, ctx) {
    const c2 = Object.assign({}, ctx, { label: plain(sc.name || 'Spellcasting') });
    const hidden = new Set(sc.hidden || []);
    const head = sc.headerEntries || [];
    let html = `<p class="b5"><b><i>${ri(sc.name || 'Spellcasting', c2)}.</i></b> ${typeof head[0] === 'string' ? ri(head[0], c2) : ''}</p>`;
    html += entriesHtml(typeof head[0] === 'string' ? head.slice(1) : head, c2);
    const rows = [];
    const per = { daily: 'Day', rest: 'Rest', restLong: 'Long Rest', weekly: 'Week', monthly: 'Month', yearly: 'Year', legendary: 'Legendary Action', charges: 'Charge' };
    if (sc.will && !hidden.has('will')) rows.push(['At Will', sc.will]);
    if (sc.ritual && !hidden.has('ritual')) rows.push(['Rituals', sc.ritual]);
    for (const kind of ['daily', 'rest', 'restLong', 'weekly', 'monthly', 'yearly', 'recharge', 'legendary', 'charges']) {
      if (!sc[kind] || hidden.has(kind)) continue;
      for (const k of Object.keys(sc[kind]).sort((a, b) => parseInt(b, 10) - parseInt(a, 10))) {
        const n = parseInt(k, 10), each = /e$/.test(k);
        rows.push([kind === 'recharge' ? { rc: n } : `${n}/${per[kind]}${each ? ' Each' : ''}`, sc[kind][k]]);
      }
    }
    if (sc.spells && !hidden.has('spells')) {
      for (const lvl of Object.keys(sc.spells).sort((a, b) => a - b)) {
        const L = sc.spells[lvl] || {};
        let label = lvl === '0' ? 'Cantrips (at will)' : (L.lower ? `${ord(L.lower)}–${ord(lvl)} level` : `${ord(lvl)} level`);
        if (lvl !== '0' && L.slots != null) label += L.lower ? ` (${L.slots} ${ord(lvl)}-level slot${L.slots === 1 ? '' : 's'})` : ` (${L.slots} slot${L.slots === 1 ? '' : 's'})`;
        if (L.slots == null && lvl !== '0' && L.lower == null) label += ' (at will)';
        rows.push([label, L.spells || []]);
      }
    }
    const vis = sp => (sp || []).filter(s => s != null && !(typeof s === 'object' && s.hidden)).map(s => typeof s === 'string' ? s : (s.entry || ''));
    const shown = rows.map(([l, sp]) => [l, vis(sp)]).filter(([, sp]) => sp.length);
    const lab = l => typeof l === 'object' ? tagHtml('recharge', String(l.rc), c2) : `<span class="muted">${esc(l)}</span>`;
    if (shown.length) html += `<div class="sl5">${shown.map(([l, sp]) => `<div>${lab(l)}: ${sp.map(s => ri(s, c2)).join(', ')}</div>`).join('')}</div>`;
    html += entriesHtml(sc.footerEntries, c2);
    return html;
  }

  // ---------- statblok tvora ----------
  function typeStr(t) {
    if (!t) return '';
    if (typeof t === 'string') return cap(t);
    let base = t.type;
    base = base && base.choose ? base.choose.map(cap).join(' or ') : cap(base);
    if (t.swarmSize) base = `Swarm of ${SIZE[t.swarmSize] || t.swarmSize} ${/^(Fey|Undead)$/.test(base) ? base : base.replace(/y$/, 'ie') + 's'}`;
    const tags = (t.tags || []).map(x => typeof x === 'string' ? cap(x) : cap(`${x.prefix || ''} ${x.tag || ''}`.trim()));
    return base + (tags.length ? ` (${tags.join(', ')})` : '') + (t.note ? ' ' + t.note : '');
  }
  function alignStr(a) {
    if (!a || !a.length) return '';
    if (typeof a[0] === 'object') return a.map(x => x.special ? x.special : alignStr(x.alignment) + (x.chance ? ` (${x.chance}%)` : '') + (x.note ? ` (${x.note})` : '')).join(' or ');
    const set = new Set(a);
    if (set.has('A')) return 'Any Alignment';
    if (a.length === 1) return AL[a[0]] || a[0];
    if (a.length === 2) return a.map(x => AL[x] || x).join(' ');
    const ETH = ['L', 'NX', 'C'], MOR = ['G', 'NY', 'E'];
    const e = ETH.filter(x => set.has(x)), m = MOR.filter(x => set.has(x));
    if (e.length === 3 && m.length === 1 && set.size === 4) return `Any ${AL[m[0]]} Alignment`;
    if (m.length === 3 && e.length === 1 && set.size === 4) return `Any ${AL[e[0]]} Alignment`;
    if (set.size === 5) { const miss = [...ETH, ...MOR].find(x => !set.has(x)); return `Any Non-${AL[miss]} Alignment`; }
    return a.map(x => AL[x] || x).join(' or ');
  }
  function acStr(ac, ctx) {
    return (ac || []).map(a => {
      if (typeof a === 'number') return String(a);
      if (a.special) return ri(a.special, ctx);
      let s = String(a.ac);
      if (a.from) s += ` (${a.from.map(f => ri(f, ctx)).join(', ')})`;
      if (a.condition) s += a.braces ? ` (${ri(a.condition, ctx)})` : ` ${ri(a.condition, ctx)}`;
      return s;
    }).join(', ');
  }
  function speedStr(sp, ctx) {
    if (sp == null) return '';
    if (typeof sp === 'number') return sp + ' ft.';
    const one = (k, v) => {
      let n;
      if (v === true) n = 'equal to Speed';
      else if (typeof v === 'object') n = (v.number != null ? v.number + ' ft.' : '') + (v.condition ? ' ' + ri(v.condition, ctx) : '');
      else n = v + ' ft.';
      return (k === 'walk' ? '' : cap1(k) + ' ') + n + (k === 'fly' && sp.canHover && !/hover/i.test(n) ? ' (hover)' : '');
    };
    const parts = ['walk', 'burrow', 'climb', 'fly', 'swim'].filter(k => sp[k] != null).map(k => one(k, sp[k]));
    if (sp.alternate) for (const k of Object.keys(sp.alternate)) for (const v of sp.alternate[k]) parts.push(one(k, v));
    if (sp.choose) parts.push(`${(sp.choose.from || []).map(cap1).join(' or ')} ${sp.choose.amount} ft.${sp.choose.note ? ' ' + sp.choose.note : ''}`);
    return parts.join(', ');
  }
  function dmgList(arr, key, ctx) {
    if (!arr || !arr.length) return '';
    const out = []; let run = [];
    const flush = () => { if (run.length) { out.push(run.join(', ')); run = []; } };
    for (const x of arr) {
      if (typeof x === 'string') { run.push(cap1(x)); continue; }
      flush();
      if (x.special) { out.push(ri(x.special, ctx)); continue; }
      out.push([x.preNote && ri(x.preNote, ctx), dmgList(x[key], key, ctx), x.note && ri(x.note, ctx)].filter(Boolean).join(' '));
    }
    flush();
    return out.join('; ');
  }
  function crStr(m) {
    const cr = m.cr; if (cr == null) return '';
    const c = typeof cr === 'object' ? cr.cr : cr;
    const xp = (typeof cr === 'object' && cr.xp) || XP[c];
    let s = `${esc(c)} (XP ${xp != null ? fmtNum(xp) : '—'}`;
    if (typeof cr === 'object' && cr.xpLair) s += `, or ${fmtNum(cr.xpLair)} in lair`;
    if (typeof cr === 'object' && cr.lair) s += `; CR ${esc(cr.lair)} in lair`;
    return s + `; PB ${esc(m.pbNote || '+' + pbFor(c))})`;
  }
  function namedBlock(it, ctx) {
    if (it == null) return '';
    if (typeof it === 'string') return `<p>${ri(it, ctx)}</p>`;
    if (it.type === 'spellcasting' || it.headerEntries) return spellcastingHtml(it, ctx);
    const c2 = Object.assign({}, ctx, { label: it.name ? plain(it.name) : ctx.label });
    const ents = it.entries || (it.entry != null ? [it.entry] : []);
    if (!it.name) return entriesHtml(ents, c2);
    if (typeof ents[0] === 'string') return `<p class="b5"><b><i>${ri(it.name, c2)}.</i></b> ${ri(ents[0], c2)}</p>${entriesHtml(ents.slice(1), c2)}`;
    return `<p class="b5"><b><i>${ri(it.name, c2)}.</i></b></p>${entriesHtml(ents, c2)}`;
  }
  function creatureHtml(m) {
    const ctx = { label: m.name };
    const line = (k, v) => v ? `<div class="ln5"><b>${k}</b> ${v}</div>` : '';
    const sizes = [...(m.size || [])].sort((a, b) => 'GHLMSTV'.indexOf(a) - 'GHLMSTV'.indexOf(b)).map(s => SIZE[s] || s).join(' or ');
    const sub = [sizes, typeStr(m.type)].filter(Boolean).join(' ') + (m.alignment ? ', ' + (m.alignmentPrefix ? m.alignmentPrefix : '') + alignStr(m.alignment) : '');
    const dex = m.dex != null ? mod(m.dex) : 0;
    const pb = pbFor(m.cr && typeof m.cr === 'object' ? m.cr.cr : m.cr);
    let init = dex;
    if (m.initiative) { if (typeof m.initiative === 'number') init = m.initiative; else if (m.initiative.initiative != null) init = m.initiative.initiative; else if (m.initiative.proficiency) init = dex + m.initiative.proficiency * pb; }
    const hp = m.hp ? (m.hp.special != null ? ri(String(m.hp.special), ctx) : `${m.hp.average} (${rollSpan(m.hp.formula, m.hp.formula, { label: m.name + ' – HP' })})`) : '';
    let html = `<div class="sb5"><h2 class="n5">${esc(m.name)}</h2><div class="sub5">${esc(sub)}</div>`;
    if (m._copyNote) html += `<div class="warn5">${esc(m._copyNote)}</div>`;
    html += '<div class="blk5">';
    html += `<div class="ln5"><b>AC</b> ${acStr(m.ac, ctx)}${m.ac ? `<span class="sp5"></span><b>Initiative</b> ${rollSpan('1d20' + sgnAscii(init), `${sgn(init)} (${10 + init})`, { label: m.name + ' – iniciativa' }, true)}` : ''}</div>`;
    html += line('HP', hp) + line('Speed', speedStr(m.speed, ctx));
    html += '</div>';
    if (ABIL.some(a => m[a] != null)) {
      const cell = a => {
        const sc = m[a], md = sc != null ? mod(sc) : 0;
        const sv = m.save && m.save[a] != null ? parseInt(String(m.save[a]).replace(/[^\d+-]/g, ''), 10) : md;
        return `<tr><th>${a.toUpperCase()}</th><td class="sc5">${sc != null ? sc : '—'}</td><td>${rollSpan('1d20' + sgnAscii(md), sgn(md), { label: `${m.name} – ${ABIL_NAME[a]}` }, true)}</td><td${m.save && m.save[a] != null ? ' class="pr5"' : ''}>${rollSpan('1d20' + sgnAscii(sv), sgn(sv), { label: `${m.name} – záchrana ${ABIL_NAME[a]}` }, true)}</td></tr>`;
      };
      const head = '<tr><th></th><th></th><th>MOD</th><th>SAVE</th></tr>';
      html += `<div class="ab5"><table>${head}${ABIL.slice(0, 3).map(cell).join('')}</table><table>${head}${ABIL.slice(3).map(cell).join('')}</table></div>`;
    }
    html += '<div class="blk5">';
    if (m.skill) {
      const sk = Object.keys(m.skill).filter(k => k !== 'other').map(k => `${esc(cap(k))} ${rollSpan('1d20' + sgnAscii(parseInt(m.skill[k], 10) || 0), m.skill[k], { label: `${m.name} – ${cap(k)}` }, true)}`);
      html += line('Skills', sk.join(', '));
    }
    html += line('Vulnerabilities', dmgList(m.vulnerable, 'vulnerable', ctx));
    html += line('Resistances', dmgList(m.resist, 'resist', ctx));
    const imm = [dmgList(m.immune, 'immune', ctx), dmgList(m.conditionImmune, 'conditionImmune', ctx)].filter(Boolean).join('; ');
    html += line('Immunities', imm);
    if (m.gear) html += line('Gear', m.gear.map(g => { const s = typeof g === 'string' ? g : g.item; const [n, src] = s.split('|'); return refLink('item', n, src, cap(n)) + (g.quantity ? ` (${g.quantity})` : ''); }).join(', '));
    const senses = (m.senses || []).map(s => cap1(ri(s, ctx))).join(', ');
    html += line('Senses', [senses, m.passive != null ? `Passive Perception ${esc(m.passive)}` : ''].filter(Boolean).join('; '));
    html += line('Languages', m.languages && m.languages.length ? m.languages.map(l => ri(l, ctx)).join(', ') : 'None');
    html += line('CR', crStr(m));
    html += '</div>';
    // oddíly
    const sc = { trait: [], action: [], bonus: [], reaction: [], legendary: [], mythic: [] };
    for (const s of m.spellcasting || []) { const k = s.displayAs && sc[s.displayAs] ? s.displayAs : 'trait'; sc[k].push(Object.assign({ type: 'spellcasting' }, s)); }
    const section = (title, list, header) => {
      if (!list.length && !header) return '';
      return `<h3 class="s5">${title}</h3>${header || ''}${list.map(it => namedBlock(it, ctx)).join('')}`;
    };
    html += section('Traits', [...(m.trait || []), ...sc.trait]);
    html += section('Actions', [...(m.action || []), ...sc.action], entriesHtml(m.actionHeader, ctx));
    html += section('Bonus Actions', [...(m.bonus || []), ...sc.bonus], entriesHtml(m.bonusHeader, ctx));
    html += section('Reactions', [...(m.reaction || []), ...sc.reaction], entriesHtml(m.reactionHeader, ctx));
    if ((m.legendary || []).length || sc.legendary.length) {
      const uses = m.legendaryActions || 3;
      const hdr = m.legendaryHeader ? entriesHtml(m.legendaryHeader, ctx) : `<p class="muted">Legendary Action Uses: ${uses}${m.legendaryActionsLair ? ` (${m.legendaryActionsLair} in Lair)` : ''}</p>`;
      html += section('Legendary Actions', [...(m.legendary || []), ...sc.legendary], hdr);
    }
    if ((m.mythic || []).length) html += section('Mythic Actions', m.mythic, entriesHtml(m.mythicHeader, ctx));
    if (m.variant) html += m.variant.map(v => entryHtml(Object.assign({ type: 'variant' }, v), ctx)).join('');
    if (m.legendaryGroup) html += `<p class="muted small5">Doupě a regionální efekty: ${esc(m.legendaryGroup.name)} (v tomhle panelu zatím nejsou).</p>`;
    return html + '</div>';
  }

  // ---------- kouzlo ----------
  function spellHtml(s) {
    const ctx = { label: s.name };
    const lvl = s.level === 0 ? `${SCHOOL[s.school] || s.school} Cantrip` : `Level ${s.level} ${SCHOOL[s.school] || s.school}`;
    const ritual = s.meta && s.meta.ritual;
    const time = (s.time || []).map(t => `${t.number} ${t.unit === 'bonus' ? 'bonus action' : t.unit}${t.number > 1 && t.unit !== 'bonus' ? 's' : ''}${t.condition ? ', ' + ri(t.condition, ctx) : ''}`).join(' or ') + (ritual ? ' or Ritual' : '');
    const rng = s.range ? (() => {
      const r = s.range, d = r.distance || {};
      const dist = d.amount != null ? `${d.amount} ${d.amount === 1 ? d.type.replace(/s$/, '') : d.type}` : cap1(d.type || '');
      if (r.type === 'point') return dist;
      if (r.type === 'special') return 'Special';
      return `Self (${d.amount}-${String(d.type).replace(/s$/, '').replace('feet', 'foot').replace('feet', 'foot')} ${r.type})`;
    })() : '';
    const comp = s.components ? [s.components.v && 'V', s.components.s && 'S', s.components.m && `M (${ri(typeof s.components.m === 'object' ? s.components.m.text : (s.components.m === true ? '' : s.components.m), ctx)})`, s.components.r && 'R'].filter(Boolean).join(', ') : '';
    const dur = (s.duration || []).map(d => {
      if (d.type === 'instant') return 'Instantaneous';
      if (d.type === 'permanent') return d.ends ? 'Until ' + d.ends.map(e => ({ dispel: 'dispelled', trigger: 'triggered', discharge: 'discharged' })[e] || e).join(' or ') : 'Permanent';
      if (d.type === 'special') return 'Special';
      if (d.type === 'timed') { const x = d.duration || {}; return `${d.concentration ? 'Concentration, up to ' : ''}${x.amount} ${x.type}${x.amount > 1 ? 's' : ''}`; }
      return d.type;
    }).join(' or ');
    const line = (k, v) => v ? `<div class="ln5"><b>${k}:</b> ${v}</div>` : '';
    return `<div class="sb5"><h2 class="n5">${esc(s.name)}</h2><div class="sub5">${esc(lvl)}</div><div class="blk5">${line('Casting Time', esc(time))}${line('Range', esc(rng))}${line('Components', comp)}${line('Duration', esc(dur))}</div>` +
      `<div class="tx5">${entriesHtml(s.entries, ctx)}${entriesHtml(s.entriesHigherLevel, ctx)}</div></div>`;
  }

  // ---------- předmět ----------
  const ITYPE = { P: 'Potion', M: 'Melee Weapon', R: 'Ranged Weapon', LA: 'Light Armor', MA: 'Medium Armor', HA: 'Heavy Armor', S: 'Shield', RG: 'Ring', WD: 'Wand', RD: 'Rod', SC: 'Scroll', ST: 'Staff', G: 'Adventuring Gear', A: 'Ammunition', AT: "Artisan's Tools", T: 'Tools', INS: 'Instrument', GS: 'Gaming Set', SCF: 'Spellcasting Focus', TAH: 'Tack and Harness', TG: 'Trade Good', FD: 'Food and Drink', $: 'Treasure', MNT: 'Mount', VEH: 'Vehicle', SHP: 'Ship', AIR: 'Airship', EXP: 'Explosive', OTH: 'Other', $C: 'Coins', $A: 'Art Object', $G: 'Gemstone' };
  const DMGT = { A: 'Acid', B: 'Bludgeoning', C: 'Cold', F: 'Fire', O: 'Force', L: 'Lightning', N: 'Necrotic', P: 'Piercing', I: 'Poison', Y: 'Psychic', R: 'Radiant', S: 'Slashing', T: 'Thunder' };
  const PROP = { V: 'Versatile', F: 'Finesse', L: 'Light', H: 'Heavy', T: 'Thrown', '2H': 'Two-Handed', A: 'Ammunition', LD: 'Loading', R: 'Reach', S: 'Special', RLD: 'Reload', BF: 'Burst Fire' };
  function itemHtml(it) {
    const ctx = { label: it.name };
    const ty = it.type ? (ITYPE[String(it.type).split('|')[0]] || it.type) : (it.wondrous ? 'Wondrous Item' : '');
    const bits = [it.wondrous && ty !== 'Wondrous Item' ? 'Wondrous Item' : ty, it.rarity && it.rarity !== 'none' ? it.rarity : ''].filter(Boolean).map(x => esc(cap1(x))).join(', ') +
      (it.reqAttune ? ` (requires attunement${it.reqAttune === true ? '' : ' ' + ri(String(it.reqAttune), ctx)})` : '');
    const line = (k, v) => v ? `<div class="ln5"><b>${k}</b> ${v}</div>` : '';
    let stats = '';
    if (it.dmg1) stats += line('Damage', `${rollSpan(it.dmg1, it.dmg1, ctx)} ${DMGT[it.dmgType] || ''}${it.dmg2 ? ` (versatile ${rollSpan(it.dmg2, it.dmg2, ctx)})` : ''}`);
    if (it.ac != null) stats += line('AC', esc(it.ac) + (it.type && /^S\b/.test(it.type) ? ' (bonus)' : ''));
    if (it.range) stats += line('Range', esc(it.range) + ' ft.');
    if (it.property) stats += line('Properties', it.property.map(p => { const k = typeof p === 'string' ? p : p.uid || p; return esc(PROP[String(k).split('|')[0]] || k); }).join(', '));
    if (it.mastery) stats += line('Mastery', it.mastery.map(x => esc(String(typeof x === 'string' ? x : x.uid).split('|')[0])).join(', '));
    if (it.weight) stats += line('Weight', esc(it.weight) + ' lb.');
    if (it.value) stats += line('Value', fmtNum(it.value >= 100 ? it.value / 100 + ' GP' : it.value >= 10 ? it.value / 10 + ' SP' : it.value + ' CP'));
    if (it.strength) stats += line('Strength', esc(it.strength));
    if (it.stealth) stats += line('Stealth', 'Disadvantage');
    return `<div class="sb5"><h2 class="n5">${esc(it.name)}</h2><div class="sub5">${bits}</div>${stats ? `<div class="blk5">${stats}</div>` : ''}<div class="tx5">${entriesHtml(it.entries, ctx)}</div></div>`;
  }

  function genericHtml(e, type) {
    const ctx = { label: e.name };
    const lab = TYPES[type] ? TYPES[type].label : '';
    let extra = '';
    if (type === 'action' && e.time) extra = `<div class="ln5"><b>Time:</b> ${(e.time || []).map(t => typeof t === 'string' ? esc(t) : `${t.number} ${esc(t.unit)}`).join(', ')}</div>`;
    return `<div class="sb5"><h2 class="n5">${esc(e.name)}</h2><div class="sub5">${esc(lab)}</div>${extra ? `<div class="blk5">${extra}</div>` : ''}<div class="tx5">${entriesHtml(e.entries || e.entry, ctx)}</div></div>`;
  }

  // ---------- _copy (tvor odvozený od jiného) ----------
  const TEXT_PROPS = ['trait', 'action', 'bonus', 'reaction', 'legendary', 'mythic', 'variant', 'spellcasting', 'legendaryHeader', 'reactionHeader', 'bonusHeader', 'actionHeader', 'mythicHeader'];
  const META = ['_versions', 'reprintedAs', 'isReprinted', 'srd', 'srd52', 'basicRules', 'basicRules2024', 'otherSources', 'referenceSources', 'hasToken', 'hasFluff', 'hasFluffImages', 'altArt', 'tokenCustom', 'tokenCredit', 'soundClip', 'page', 'alias'];
  const clone = x => JSON.parse(JSON.stringify(x));
  function replaceOutsideTags(str, re, w) {
    return tokens(str).map(t => t.text != null ? t.text.replace(re, w) : `{@${t.tag}${t.body ? ' ' + t.body : ''}}`).join('');
  }
  function replaceTxtDeep(v, re, w, key) {
    if (typeof v === 'string') return ['entries', 'headerEntries', 'footerEntries', 'items', 'entry', null, 'legendaryHeader', 'reactionHeader', 'bonusHeader', 'actionHeader', 'mythicHeader'].includes(key) ? replaceOutsideTags(v, re, w) : v;
    if (Array.isArray(v)) return v.map(x => replaceTxtDeep(x, re, w, key));
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = replaceTxtDeep(v[k], re, w, k); return o; }
    return v;
  }
  const nameOf = x => (x && typeof x === 'object' ? x.name : x);
  function applyMod(out, prop, mi) {
    if (mi === 'remove') { delete out[prop]; return; }
    if (!mi || typeof mi !== 'object') return;
    const items = mi.items == null ? [] : (Array.isArray(mi.items) ? mi.items : [mi.items]);
    switch (mi.mode) {
      case 'replaceTxt': {
        let re; try { re = new RegExp(mi.replace, 'g' + (mi.flags || '').replace(/g/g, '')); } catch (e) { return; }
        const props = prop === '*' ? TEXT_PROPS : [prop];
        for (const p of props) if (out[p] != null) out[p] = replaceTxtDeep(out[p], re, mi.with || '', Array.isArray(out[p]) && typeof out[p][0] === 'string' ? p : null);
        return;
      }
      case 'appendArr': out[prop] = [...(out[prop] || []), ...items]; return;
      case 'prependArr': out[prop] = [...items, ...(out[prop] || [])]; return;
      case 'insertArr': { const a = [...(out[prop] || [])]; a.splice(mi.index || 0, 0, ...items); out[prop] = a; return; }
      case 'appendIfNotExistsArr': { const a = [...(out[prop] || [])]; for (const it of items) if (!a.some(x => JSON.stringify(x) === JSON.stringify(it))) a.push(it); out[prop] = a; return; }
      case 'removeArr': {
        const names = mi.names == null ? null : (Array.isArray(mi.names) ? mi.names : [mi.names]);
        out[prop] = (out[prop] || []).filter(x => names ? !names.includes(nameOf(x)) : !items.some(it => JSON.stringify(it) === JSON.stringify(x)));
        return;
      }
      case 'replaceArr': {
        const a = [...(out[prop] || [])];
        let idx = -1;
        if (typeof mi.replace === 'string') idx = a.findIndex(x => nameOf(x) === mi.replace || x === mi.replace);
        else if (mi.replace && mi.replace.index != null) idx = mi.replace.index;
        else if (mi.replace && mi.replace.regex) { const re = new RegExp(mi.replace.regex, mi.replace.flags || ''); idx = a.findIndex(x => re.test(nameOf(x) || '')); }
        if (idx >= 0) a.splice(idx, 1, ...items);
        out[prop] = a; return;
      }
      case 'setProp': {
        const path = String(mi.prop).split('.'); let o = out;
        for (let i = 0; i < path.length - 1; i++) { o[path[i]] = o[path[i]] || {}; o = o[path[i]]; }
        if (mi.value == null) delete o[path[path.length - 1]]; else o[path[path.length - 1]] = mi.value;
        return;
      }
      case 'addSkills': {
        out.skill = Object.assign({}, out.skill);
        const pb = pbFor(out.cr && typeof out.cr === 'object' ? out.cr.cr : out.cr);
        const SK = { athletics: 'str', acrobatics: 'dex', 'sleight of hand': 'dex', stealth: 'dex', arcana: 'int', history: 'int', investigation: 'int', nature: 'int', religion: 'int', 'animal handling': 'wis', insight: 'wis', medicine: 'wis', perception: 'wis', survival: 'wis', deception: 'cha', intimidation: 'cha', performance: 'cha', persuasion: 'cha' };
        for (const [k, lv] of Object.entries(mi.skills || {})) { const ab = SK[k]; if (!ab || out[ab] == null) continue; out.skill[k] = sgnAscii(mod(out[ab]) + pb * lv); }
        return;
      }
      case 'replaceSpells': case 'addSpells': case 'removeSpells': {
        const scs = out.spellcasting = clone(out.spellcasting || []); const sc = scs[0]; if (!sc) return;
        if (mi.mode === 'addSpells') {
          if (mi.spells) { sc.spells = sc.spells || {}; for (const [l, v] of Object.entries(mi.spells)) { sc.spells[l] = sc.spells[l] || { spells: [] }; if (v.slots != null) sc.spells[l].slots = v.slots; sc.spells[l].spells = [...(sc.spells[l].spells || []), ...(v.spells || [])]; } }
          if (mi.will) sc.will = [...(sc.will || []), ...mi.will];
          if (mi.daily) { sc.daily = sc.daily || {}; for (const [k, v] of Object.entries(mi.daily)) sc.daily[k] = [...(sc.daily[k] || []), ...v]; }
          return;
        }
        const edit = (list, ops) => {
          if (!list) return list;
          let a = [...list];
          for (const op of ops) {
            if (mi.mode === 'removeSpells') a = a.filter(x => x !== op);
            else { const i = a.indexOf(op.replace); if (i >= 0) a.splice(i, 1, ...(Array.isArray(op.with) ? op.with : [op.with])); }
          }
          return a;
        };
        if (mi.spells && sc.spells) for (const [l, ops] of Object.entries(mi.spells)) if (sc.spells[l]) sc.spells[l].spells = edit(sc.spells[l].spells, ops);
        if (mi.daily && sc.daily) for (const [k, ops] of Object.entries(mi.daily)) sc.daily[k] = edit(sc.daily[k], ops);
        if (mi.will && sc.will) sc.will = edit(sc.will, mi.will);
        return;
      }
    }
  }

  // ---------- přístup k datům ----------
  /* opts.files(): [{path, sha}] – soubory databáze; opts.homebrew(): [{path, sha}] – vlastní soubory ve formátu 5etools;
     opts.fetchJson(file) → objekt; opts.root – složka s daty */
  function create(opts) {
    const hbFiles = () => (opts.homebrew ? opts.homebrew() : []) || [];
    const rootDir = () => (opts.root || 'DnD zdroje').replace(/^\/+|\/+$/g, '');
    const mem = new Map();
    let fmap = null, fcount = -1;
    function files() {
      const all = opts.files() || [];
      if (fmap && fcount === all.length) return fmap;
      const rd = rootDir() + '/';
      fmap = { byRel: new Map(), bySrc: {} };
      for (const f of all) {
        if (!f.path.startsWith(rd) || !/\.json$/i.test(f.path)) continue;
        const rel = f.path.slice(rd.length);
        fmap.byRel.set(rel.toLowerCase(), f);
        const m = rel.match(/^(Bestiary|Spells)\/(bestiary|spells)-(.+)\.json$/i);
        if (m) { const t = m[1].toLowerCase() === 'bestiary' ? 'creature' : 'spell'; (fmap.bySrc[t] = fmap.bySrc[t] || new Map()).set(srcKey(m[3]), f); }
      }
      fcount = all.length;
      return fmap;
    }
    function loadFile(f) {
      if (!mem.has(f.path)) mem.set(f.path, Promise.resolve(opts.fetchJson(f)).catch(e => { mem.delete(f.path); throw e; }));
      return mem.get(f.path);
    }
    function filesOf(type, source) {
      const T = TYPES[type]; if (!T) return [];
      const fm = files();
      if (T.files) return T.files.map(r => fm.byRel.get(r.toLowerCase())).filter(Boolean);
      const map = fm.bySrc[type] || new Map();
      if (source) { const f = map.get(srcKey(source)); return f ? [f] : []; }
      return [...map.values()];
    }
    function sourcesOf(type) { return [...((files().bySrc[type]) || new Map()).keys()]; }
    async function scan(type, list, name, wantSrc) {
      const n = norm(name), keys = TYPES[type].keys;
      let best = null, bestScore = -1;
      for (const f of list) {
        const json = await loadFile(f);
        for (const key of keys) for (const e of json[key] || []) {
          if (norm(e.name) !== n && !(e.alias || []).some(a => norm(a) === n)) continue;
          const sk = srcKey(e.source);
          const score = (wantSrc && sk === wantSrc ? 100 : 0) + (NEW_SRC.has(sk) ? 10 : 0) + (norm(e.name) === n ? 5 : 0) + (key === keys[0] ? 1 : 0);
          if (score > bestScore) { best = Object.assign({ __key: key }, e); bestScore = score; }
        }
        if (best && wantSrc && srcKey(best.source) === wantSrc) return best;
      }
      return best;
    }
    const markHb = e => (e ? Object.assign(e, { __hb: true }) : e);
    async function findRaw(type, name, source) {
      const T = TYPES[type]; if (!T) return null;
      const want = source ? srcKey(source) : '';
      const hb = hbFiles();
      // vlastní homebrew má přednost, když odkaz míří na jeho zdroj
      if (hb.length && want) { const h = await scan(type, hb, name, want); if (h && srcKey(h.source) === want) return markHb(h); }
      if (T.files) { const e = await scan(type, filesOf(type), name, want || srcKey(T.def)); if (e) return e; }
      else {
        if (want) { const e = await scan(type, filesOf(type, want), name, want); if (e) return e; }
        for (const s of T.fb || []) { const e = await scan(type, filesOf(type, s), name, ''); if (e) return e; }
      }
      if (hb.length) { const h = await scan(type, hb, name, ''); if (h) return markHb(h); }
      return null;
    }
    async function resolve(type, e, depth = 0) {
      if (!e || !e._copy || depth > 6) return e;
      const cp = e._copy;
      const baseRaw = await findRaw(type, cp.name, cp.source);
      if (!baseRaw) { const o = clone(e); delete o._copy; o._copyNote = `Vychází z „${cp.name}“ (${cp.source}), ten ale v databázi není – část údajů může chybět.`; return o; }
      const base = await resolve(type, baseRaw, depth + 1);
      const out = clone(base);
      for (const k of META) if (!(cp._preserve && cp._preserve[k])) delete out[k];
      delete out._copyNote;
      for (const k of Object.keys(e)) if (k !== '_copy') out[k] = clone(e[k]);
      const mods = cp._mod || {};
      for (const prop of Object.keys(mods)) {
        const list = Array.isArray(mods[prop]) ? mods[prop] : [mods[prop]];
        for (const mi of list) applyMod(out, prop === '_' ? (mi && mi.prop) || '_' : prop, mi);
      }
      if (cp._templates && cp._templates.length) out._copyNote = `Šablona ${cp._templates.map(t => t.name).join(', ')} se v panelu nepoužije (soubor šablon v databázi není) – ověř v knize.`;
      return out;
    }
    async function get(ref) {
      const type = ref.t === 'trap' ? 'hazard' : ref.t;
      const raw = await findRaw(type, ref.n, ref.s);
      if (!raw) return null;
      const e = await resolve(type, raw);
      e.__type = type === 'condition' && raw.__key && raw.__key !== 'condition' ? raw.__key : type;
      if (raw.__hb) e.__hb = true;
      return e;
    }
    function render(e) {
      const t = e.__type || 'creature';
      if (t === 'creature') return creatureHtml(e);
      if (t === 'spell') return spellHtml(e);
      if (t === 'item') return itemHtml(e);
      return genericHtml(e, t);
    }
    // index pro hledání: [{t, n, s}] z vybraných zdrojů
    async function index(spec, progress) {
      const out = [], seen = new Set();
      const jobs = [];
      for (const [type, srcs] of Object.entries(spec)) {
        const T = TYPES[type]; if (!T) continue;
        const list = T.files ? filesOf(type) : (srcs && srcs.length ? srcs.flatMap(s => filesOf(type, s)) : filesOf(type));
        for (const f of list) jobs.push([type, f, srcs]);
      }
      let i = 0;
      for (const [type, f, srcs] of jobs) {
        let json; try { json = await loadFile(f); } catch (e) { continue; } finally { if (progress) progress(++i, jobs.length); }
        const want = srcs && srcs.length ? new Set(srcs.map(srcKey)) : null;
        for (const key of TYPES[type].keys) for (const e of json[key] || []) {
          if (!e.name) continue;
          if (want && TYPES[type].files && !want.has(srcKey(e.source))) continue;
          const t = type === 'condition' ? key : type;
          const k = t + '|' + norm(e.name) + '|' + srcKey(e.source);
          if (seen.has(k)) continue; seen.add(k);
          out.push({ t, n: e.name, s: e.source, l: norm(e.name) });
        }
      }
      // vlastní homebrew – vždy celý
      for (const f of hbFiles()) {
        let json; try { json = await loadFile(f); } catch (e) { continue; }
        for (const [type, keys] of [['creature', ['monster']], ['spell', ['spell']], ['item', ['item', 'baseitem']], ['condition', ['condition', 'status', 'disease']], ['action', ['action']], ['variantrule', ['variantrule']]]) {
          for (const key of keys) for (const e of json[key] || []) {
            if (!e || !e.name) continue;
            const t = type === 'condition' ? key : type;
            const k = t + '|' + norm(e.name) + '|' + srcKey(e.source);
            if (seen.has(k)) continue; seen.add(k);
            out.push({ t, n: e.name, s: e.source || 'homebrew', l: norm(e.name), hb: true });
          }
        }
      }
      return out;
    }
    return { get, render, index, files: filesOf, sources: sourcesOf, loadFile };
  }

  // ---------- kostky ----------
  function rnd(d) { if (root.crypto && crypto.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return 1 + (a[0] % d); } return 1 + Math.floor(Math.random() * d); }
  function roll(expr, modeArg) {
    const s = String(expr).replace(/\s+/g, '').replace(/−/g, '-');
    const terms = s.match(/[+-]?[^+-]+/g) || [];
    let total = 0, crit = '';
    const parts = [];
    for (const t of terms) {
      const sign = t[0] === '-' ? -1 : 1, body = t.replace(/^[+-]/, '');
      const m = body.match(/^(\d*)d(\d+)$/i);
      if (m) {
        const n = +(m[1] || 1), d = +m[2];
        if (d === 20 && n === 1 && modeArg) {
          const a = rnd(20), b = rnd(20), keep = modeArg === 'adv' ? Math.max(a, b) : Math.min(a, b);
          total += sign * keep; parts.push(`[${a}, ${b}]`);
          if (keep === 20) crit = 'nat20'; if (keep === 1) crit = 'nat1';
        } else {
          const rs = []; for (let i = 0; i < n; i++) rs.push(rnd(d));
          const sum = rs.reduce((x, y) => x + y, 0); total += sign * sum;
          parts.push((sign < 0 ? '−' : (parts.length ? '+' : '')) + `[${rs.join(', ')}]`);
          if (d === 20 && n === 1) { if (rs[0] === 20) crit = 'nat20'; if (rs[0] === 1) crit = 'nat1'; }
        }
      } else { const k = parseFloat(body); if (!isNaN(k)) { total += sign * k; parts.push((sign < 0 ? '−' : '+') + k); } }
    }
    return { total, detail: parts.join(' '), crit };
  }

  // ---------- společné UI: hody, okno s odkazem ----------
  const CSS = `
  .sb5 { font-size: var(--fs, 15px); line-height: 1.5; }
  .sb5 .n5 { margin: 0; color: var(--gold, #d9b26f); font-size: 1.45em; font-family: Georgia, "Times New Roman", serif; }
  .sb5 .sub5 { font-style: italic; color: var(--muted, #9a9a9a); margin-bottom: .4em; }
  .sb5 .warn5 { font-size: .85em; color: var(--red, #e07b7b); margin: .3em 0; }
  .sb5 .blk5 { border-top: 2px solid #7a3b2e; padding: .35em 0; }
  .sb5 .ln5 { margin: .1em 0; }
  .sb5 .ln5 > b { color: #e8c9a0; }
  .sb5 .sp5 { display: inline-block; width: 1.6em; }
  .sb5 .ab5 { display: flex; gap: 10px; flex-wrap: wrap; border-top: 2px solid #7a3b2e; padding: .4em 0; }
  .sb5 .ab5 table { border-collapse: collapse; font-size: .92em; }
  .sb5 .ab5 th, .sb5 .ab5 td { padding: 1px 7px; text-align: center; }
  .sb5 .ab5 tr:first-child th { font-size: .75em; color: var(--muted, #9a9a9a); font-weight: 600; }
  .sb5 .ab5 tr th:first-child { text-align: left; color: #e8c9a0; }
  .sb5 .ab5 td.sc5 { color: var(--muted, #9a9a9a); }
  .sb5 .ab5 td.pr5 .rl { font-weight: 700; }
  .sb5 .s5 { color: var(--gold, #d9b26f); border-bottom: 1px solid #7a3b2e; font-size: 1.1em; margin: .8em 0 .3em; font-family: Georgia, "Times New Roman", serif; font-weight: 600; }
  .sb5 p { margin: .3em 0; }
  .sb5 .b5 b i, .sb5 p > b > i { color: #f0e2c6; }
  .sb5 .sl5 { margin: .2em 0 .4em .8em; }
  .sb5 .sl5 > div { margin: .1em 0; }
  .sb5 .i5 { border: 1px solid #444; border-left: 3px solid #7a3b2e; background: #262626; border-radius: 4px; padding: .3em .7em; margin: .6em 0; }
  .sb5 .i5h { font-weight: 600; color: #e8c9a0; }
  .sb5 .l5 { margin: .2em 0; padding-left: 1.3em; }
  .sb5 .t5 { border-collapse: collapse; margin: .5em 0; font-size: .92em; }
  .sb5 .t5 th, .sb5 .t5 td { border: 1px solid #444; padding: 2px 6px; vertical-align: top; }
  .sb5 .t5 caption { text-align: left; font-weight: 600; }
  .sb5 .q5 { margin: .5em 0; padding-left: .8em; border-left: 3px solid #555; font-style: italic; }
  .sb5 .nt5 { color: var(--muted, #9a9a9a); font-style: italic; }
  .sb5 .small5 { font-size: .8em; }
  .rl { color: #8fd18f; cursor: pointer; border-bottom: 1px dotted #5f9a5f; white-space: nowrap; }
  .rl:hover { color: #b6f0b6; }
  a.r5 { color: var(--blue, #6ea8dc); cursor: pointer; text-decoration: none; }
  a.r5:hover { text-decoration: underline; }
  #hk5Rolls { position: fixed; right: 8px; bottom: 8px; display: flex; flex-direction: column; gap: 6px; z-index: 20; pointer-events: none; max-width: min(320px, 80vw); }
  #hk5Rolls .t5r { pointer-events: auto; background: #1d1d1d; border: 1px solid #555; border-left: 4px solid #5f9a5f; border-radius: 6px; padding: 5px 9px; box-shadow: 0 3px 10px rgba(0,0,0,.5); cursor: pointer; font-size: 13px; }
  #hk5Rolls .t5r.nat20 { border-left-color: var(--gold, #d9b26f); } #hk5Rolls .t5r.nat1 { border-left-color: var(--red, #e07b7b); }
  #hk5Rolls .t5l { color: var(--muted, #9a9a9a); font-size: 12px; }
  #hk5Rolls .t5v { font-size: 22px; font-weight: 700; line-height: 1.1; color: #fff; }
  #hk5Rolls .t5d { font-size: 12px; color: #bbb; }
  .hk5pop { position: fixed; left: 0; right: 0; bottom: 0; height: 58%; background: #1f1f1f; border-top: 2px solid #7a3b2e; box-shadow: 0 -6px 18px rgba(0,0,0,.6); z-index: 15; display: flex; flex-direction: column; }
  .hk5pop .ph { display: flex; gap: 5px; align-items: center; padding: 5px 8px; border-bottom: 1px solid #3a3a3a; }
  .hk5pop .ph .pt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted, #9a9a9a); font-size: 12px; }
  .hk5pop .pb { flex: 1; overflow: auto; padding: 8px 14px 30px; }
  `;
  function injectCss() {
    if (!root.document || document.getElementById('hk5css')) return;
    const s = document.createElement('style'); s.id = 'hk5css'; s.textContent = CSS; document.head.append(s);
  }
  function toast(label, expr, mode, rc) {
    injectCss();
    let host = document.getElementById('hk5Rolls');
    if (!host) { host = document.createElement('div'); host.id = 'hk5Rolls'; document.body.append(host); }
    const r = roll(expr, mode);
    const t = document.createElement('div');
    if (rc) {
      const ok = r.total >= rc;
      t.className = 't5r ' + (ok ? 'nat20' : 'nat1');
      t.innerHTML = `<div class="t5l">${esc(label || 'Nabití')}</div><div class="t5v">${r.total} · ${ok ? 'nabito ✓' : 'nenabito'}</div><div class="t5d">k6, nabije se při ${rc < 6 ? rc + '–6' : '6'}</div>`;
    } else {
      t.className = 't5r' + (r.crit ? ' ' + r.crit : '');
      t.innerHTML = `<div class="t5l">${esc(label || 'Hod')}${mode === 'adv' ? ' · výhoda' : mode === 'dis' ? ' · nevýhoda' : ''}</div><div class="t5v">${r.total}${r.crit === 'nat20' ? ' ★' : r.crit === 'nat1' ? ' ✗' : ''}</div><div class="t5d">${esc(expr)}: ${esc(r.detail)}</div>`;
    }
    t.addEventListener('click', () => t.remove());
    host.prepend(t);
    while (host.children.length > 4) host.lastChild.remove();
    setTimeout(() => t.remove(), 12000);
    return r;
  }
  // klikání na hody a odkazy uvnitř kontejneru
  function attach(container, onRef) {
    injectCss();
    container.addEventListener('click', e => {
      const r = e.target.closest('.rl');
      if (r && container.contains(r)) { e.preventDefault(); toast(r.dataset.l, r.dataset.r, r.dataset.d20 ? (e.shiftKey ? 'adv' : e.altKey ? 'dis' : '') : '', r.dataset.rc ? +r.dataset.rc : 0); return; }
      const a = e.target.closest('a.r5');
      if (a && container.contains(a) && onRef) { e.preventDefault(); onRef({ t: a.dataset.t, n: a.dataset.n, s: a.dataset.s }, e); }
    });
  }
  // vyskakovací okno s odkazem (kouzlo, stav, tvor…) – api = create(...)
  function popup(api, o) {
    injectCss();
    o = o || {};
    const box = document.createElement('div'); box.className = 'hk5pop'; box.hidden = true;
    box.innerHTML = '<div class="ph"><button class="pb-back" title="Zpět">←</button><div class="pt"></div><button class="pb-full" hidden></button><a class="pb-ext" target="_blank" rel="noopener"><button title="Otevřít na 5e.tools">5e.tools ↗</button></a><button class="pb-close" title="Zavřít (Esc)">✕</button></div><div class="pb"></div>';
    (o.parent || document.body).append(box);
    const body = box.querySelector('.pb'), title = box.querySelector('.pt'), back = box.querySelector('.pb-back'), full = box.querySelector('.pb-full');
    let stack = [], cur = null;
    if (o.fullLabel) { full.hidden = false; full.textContent = o.fullLabel; full.title = o.fullTitle || ''; }
    full.addEventListener('click', () => { if (cur && o.onFull) { o.onFull(cur); close(); } });
    back.addEventListener('click', () => { const r = stack.pop(); if (r) show(r, false); });
    box.querySelector('.pb-close').addEventListener('click', close);
    document.addEventListener('keydown', e => { if (!box.hidden && e.key === 'Escape') close(); });
    attach(body, ref => show(ref, true));
    function close() { box.hidden = true; stack = []; cur = null; }
    async function show(ref, push = true) {
      if (push && cur && !box.hidden) stack.push(cur);
      cur = ref; box.hidden = false; back.disabled = !stack.length;
      title.textContent = (TYPES[ref.t] ? TYPES[ref.t].label + ': ' : '') + ref.n + (ref.s ? ' (' + ref.s + ')' : '');
      box.querySelector('.pb-ext').href = urlFor(ref);
      body.innerHTML = '<p class="muted">Načítám…</p>'; body.scrollTop = 0;
      try {
        const e = await api.get(ref);
        if (cur !== ref) return;
        if (e) title.textContent = (TYPES[e.__type] ? TYPES[e.__type].label + ': ' : '') + e.name + (e.source ? ' (' + e.source + (e.page ? ', s. ' + e.page : '') + ')' : '');
        body.innerHTML = e ? api.render(e) : `<p class="muted">„${esc(ref.n)}“ (${esc(ref.s || '?')}) v databázi není. Zkus odkaz na 5e.tools vpravo nahoře.</p>`;
      } catch (err) { if (cur === ref) body.innerHTML = `<p style="color:var(--red,#e07b7b)">Nepodařilo se načíst: ${esc(err.message)}</p>`; }
    }
    return { show, close, el: box };
  }

  // soubor s vlastním homebrew: JSON ve složce __Homebrew pod zadanou složkou (výchozí Kampaně)
  function isHomebrewPath(path, prefix) {
    prefix = String(prefix == null ? 'Kampaně' : prefix).replace(/^\/+|\/+$/g, '');
    return /\.json$/i.test(path) && (!prefix || path === prefix || path.startsWith(prefix + '/')) && /(^|\/)__Homebrew\//i.test(path);
  }
  const tagFor = ref => `{@${ref.t} ${ref.n}|${ref.s}}`;

  root.HK5e = { create, isHomebrewPath, tagFor, refFromUrl, urlFor, ri, plain, roll, toast, attach, popup, injectCss, TYPES, ENTITY_RE: /\{@(creature|spell|item|condition|status|disease|action|variantrule|sense|skill|hazard|trap)\s+([^}]+)\}/g, refLink };
})(typeof window !== 'undefined' ? window : globalThis);
