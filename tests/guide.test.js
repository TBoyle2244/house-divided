import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GUIDE, FAQ, UPDATED, WHATS_NEW, guideHTML } from '../js/ui/guide.js';
import { RULES } from '../js/engine/rules.js';
import { POLICIES } from '../js/engine/actions.js';
import { VERSION, CHANGELOG } from '../js/version.js';

const text = JSON.stringify(GUIDE) + JSON.stringify(FAQ);

test('guide numbers match the rules', () => {
  for (const s of [`$${RULES.recruit.cost} million`, `${RULES.recruit.men}k`, `$${RULES.raise.cost} million`, `${RULES.maxMen}k`, `${RULES.maxArmies} armies`,
    `${RULES.orders} government orders`, `$${RULES.upkeep.USA} million`, `$${RULES.upkeep.CSA} million`, `${Math.round(RULES.regionMen.CSA * 100)}%`, `${RULES.garrison.north}k`, `${RULES.garrison.capital}k`, `${RULES.occupy.normal}k`, `under ${RULES.election.need}`,
    `${RULES.keysToWin} of the 7`, `${Math.round(RULES.winterAttack * 100)}%`, `+${Math.round((RULES.dugIn - 1) * 100)}%`, `${RULES.generals.politicalIdle} will`, `${Math.round(RULES.generals.wound * 100)}% chance`, `${Math.round(RULES.routed.power * 100)}%`, `$${RULES.runners.base} million`, `${Math.round(RULES.raid.chance * 100)}% chance`, `will drops ${RULES.unpaid.will}`, `loses ${RULES.unpaid.morale} spirit`, `${RULES.orders} government orders`, `${Math.round(RULES.second.bonus * 100)}% stronger`,
    `${Math.round((RULES.xp.power.veteran - 1) * 100)}% harder`, `${Math.round((RULES.xp.power.crack - 1) * 100)}% harder`, `adds ${RULES.xp.win} experience`, `${Math.round(RULES.slow * 100)}% chance an army`, `$${RULES.river.income} million and ${RULES.river.men}k men`, `${RULES.river.will} will once`,
    `$${RULES.veterans.pay} million per 1,000 men`, `loses ${Math.round(RULES.veterans.leave * 100)}% of its men`, `${RULES.veterans.xp} experience`]) {
    assert.ok(text.includes(s), `guide should mention ${s}`);
  }
});

test('every policy and feature is in the guide', () => {
  for (const p of Object.values(POLICIES)) assert.ok(text.includes(p.name), p.name);
  for (const w of ['Supply', 'Mountains', 'Garrisons', 'Holding ground', 'Kentucky', 'Spirit', 'Digging in', 'Home ground', 'Raiders', 'Blockade', 'Europe', 'The 1864 election', 'fates', 'Winter', 'Difficulty', 'Battle plans', 'Railroads', 'Undo', 'Replay', 'Frontal assault', 'Flank march', 'Siege', 'Fog of war', 'Cavalry', 'Political generals', 'Wounds', 'learn', 'Decisions', 'King Cotton', 'Impressment', 'Frémont', 'contraband', 'Later starts', '1862', '1863', '1864', 'Scorecard', 'Achievements', 'Van Dorn', 'Buford died', 'Pine Mountain', 'Quick start', 'Next ready army', 'Where do new troops come from', 'garrison number', 'attack together', 'Playing the South', 'Check for updates', 'firing McClellan', 'Ten Percent Plan', 'Cleburne', 'Hood', 'Conscription Act', 'Advisors', 'Consequence', 'Routed', 'Blockade runners', 'Cavalry raid', 'Invade the North', 'Missions', 'Vicksburg, 1863', 'Gettysburg, 1863', 'Atlanta, 1864', 'Hold the line', 'newspaper', 'public mood', 'Tutorial', 'The Plan tab', 'keys to victory', 'Money line', 'How you win', 'What you can still do', 'Why you won or lost', 'How many moves', 'Second-in-command', 'Where he fits', 'generals with no army', 'Empty cities', 'printing money', 'Veteran armies', 'Cautious generals', 'The Mississippi', 'Suggest moves']) {
    assert.ok(text.includes(w) || GUIDE.some(s => s.title.includes(w)), w);
  }
});

test('guide renders, with What\'s new for this version', () => {
  const html = guideHTML();
  for (const s of GUIDE) assert.ok(html.includes(`id="g-${s.id}"`));
  assert.ok(FAQ.length >= 6);
  assert.ok(WHATS_NEW[0].startsWith(VERSION));
  assert.equal(CHANGELOG[0].v, VERSION);
  assert.match(UPDATED, /^\d{4}-\d{2}-\d{2}$/);
});

test('every ? button points at a real guide section', () => {
  const ui = fs.readFileSync('js/ui/app.js', 'utf8');
  const ids = new Set(GUIDE.map(s => s.id));
  for (const m of ui.matchAll(/data-sec="([a-z]+)"/g)) assert.ok(ids.has(m[1]) || m[1] === 'faq', m[1]);
});

test('index.html loads this version', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const vs = [...html.matchAll(/\?v=([\d.]+)/g)];
  assert.ok(vs.length >= 2, 'index.html must load its files with ?v=');
  for (const m of vs) assert.equal(m[1], VERSION);
});

test('version.json matches the game version (Check for updates reads it)', () => {
  assert.equal(JSON.parse(fs.readFileSync('version.json', 'utf8')).version, VERSION);
});

test('Easy note matches its numbers', async () => {
  const { DIFFICULTY } = await import('../js/engine/rules.js');
  const e = DIFFICULTY.easy;
  assert.ok(e.note.includes(`${Math.round((1 - e.aiMen) * 100)}% fewer new soldiers`));
  assert.ok(e.note.includes(`+${e.spirit} spirit`));
  assert.ok(e.note.includes(`+${Math.round((e.player - 1) * 100)}%`));
});
