// Contests from several platforms and the Platforms menu (run with a fixed list: see run-tests.js).
(async () => {
  const fails = [];
  let count = 0;
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const check = (name, ok, info) => { count++; if (!ok) fails.push(`${name} -> ${JSON.stringify(info)}`); };
  const rows = () => $$('#cf-list .cf-row');
  const plats = () => [...new Set(rows().map((r) => r.dataset.platform))].sort().join(',');

  // An old saved list (before 1.1.1) had Codeforces contests only, with no platform field.
  check('an old saved contest counts as Codeforces', platformOf({ id: 5, name: 'x' }) === 'cf' && contestUrl({ id: 5 }) === 'https://codeforces.com/contests/5', null);

  settings.contestOff = []; settings.cfRemind = true; settings.cfInCalendar = true; cf.filter = 'all';
  cal.contests = [{ platform: 'gfg', id: 'gfg:old', name: 'GfG Weekly 200', start: Date.now() + 3 * 864e5, duration: 5400000, url: 'https://practice.geeksforgeeks.org/contest/old' }];
  cf.loading = false;
  await loadContests();
  showView('contests');
  check('the tab is called Contests', $('#v-contests h1').textContent === 'Contests', $('#v-contests h1').textContent);
  check('contests from every platform that answered', plats() === 'ac,cc,cf,gfg,lc', plats());
  check('a platform that could not be reached keeps its saved contests', cal.contests.some((c) => c.id === 'gfg:old'), cal.contests.map((c) => c.id));
  check('and says so', /GeeksforGeeks offline/.test($('#cf-status').textContent), $('#cf-status').textContent);
  check('sorted by start time', rows().map((r) => r.querySelector('.info b').textContent)[0] === 'Starters 270', rows().map((r) => r.querySelector('.info b').textContent));
  const cc = rows().find((r) => r.dataset.platform === 'cc');
  check('a contest that already started shows Running now', /Running now/.test(cc.textContent), cc.textContent);
  check('each row is labelled with its platform', rows().every((r) => r.querySelector('.ct-tag').textContent === PLATFORMS[r.dataset.platform].name), null);

  // ----- the Platforms menu, top right
  const btn = $('#ct-platforms');
  check('the button sits in the top right', btn.getBoundingClientRect().left > innerWidth / 2 && btn.getBoundingClientRect().top < 160, btn.getBoundingClientRect());
  btn.click();
  check('it opens a list of every platform', !$('#ct-menu').hidden && $$('#ct-menu .ct-opt').length === 5, $$('#ct-menu .ct-opt').length);
  const opt = (p) => $(`#ct-menu input[data-p=${p}]`);
  check('all ticked to start with', Object.keys(PLATFORMS).every((p) => opt(p).checked), null);
  check('with how many each has coming up', $$('#ct-menu .ct-opt')[0].querySelector('small').textContent === '2', $$('#ct-menu .ct-opt')[0].textContent);
  check('the one that failed is marked offline', $('#ct-menu .ct-opt.err') && /offline/.test($('#ct-menu .ct-opt.err').textContent), $('#ct-menu').textContent);
  opt('lc').checked = false; opt('lc').dispatchEvent(new Event('change'));
  check('unticking LeetCode hides its contests', !plats().includes('lc') && plats().includes('cf'), plats());
  check('the choice is saved', (store.get('settings', {}).contestOff || []).includes('lc'), store.get('settings', {}).contestOff);
  check('the button says how many are on', /4 platforms/.test(btn.textContent), btn.textContent);
  check('switched-off platforms leave the calendar', !allEvents().some((e) => e.src === 'cf' && e.platform === 'LeetCode') && allEvents().some((e) => e.platform === 'AtCoder'), allEvents().filter((e) => e.src === 'cf').map((e) => e.platform));
  const ac = allEvents().find((e) => e.platform === 'AtCoder');
  check('calendar entries link to the right site', ac && ac.url === 'https://atcoder.jp/contests/abc489' && ac.color === PLATFORMS.ac.color, ac);
  cf.reminded = cf.reminded.filter((id) => !String(id).startsWith('lc:'));
  contestReminders();
  check('no reminder for a platform that is switched off', !cf.reminded.includes('lc:weekly-contest-533'), cf.reminded);
  opt('lc').checked = true; opt('lc').dispatchEvent(new Event('change'));
  check('ticking it again brings them back', plats().includes('lc'), plats());
  contestReminders();
  check('LeetCode in 15 minutes: you are reminded', cf.reminded.includes('lc:weekly-contest-533') && /LeetCode contest soon|Weekly Contest 533/.test($('#buddy-say').textContent), { r: cf.reminded, say: $('#buddy-say').textContent });

  // ----- the Codeforces Div filter only filters Codeforces
  [...$$('#cf-filters .chip-btn')].find((b) => b.textContent === 'Div. 2').click();
  const names = rows().map((r) => r.querySelector('.info b').textContent);
  check('Div. 2 hides Div. 1 but keeps other platforms', !names.includes('Codeforces Round 1142 (Div. 1)') && names.includes('Codeforces Round 1142 (Div. 2)') && names.includes('Starters 270'), names);
  [...$$('#cf-filters .chip-btn')].find((b) => b.textContent === 'All').click();
  opt('cf').checked = false; opt('cf').dispatchEvent(new Event('change'));
  check('with Codeforces off its Div filter is hidden', $('#cf-filters').hidden && !plats().includes('cf'), plats());
  for (const p of Object.keys(PLATFORMS)) { opt(p).checked = false; opt(p).dispatchEvent(new Event('change')); }
  check('everything off: a clear message', rows().length === 0 && /switched off/.test($('#cf-list').textContent), $('#cf-list').textContent);
  for (const p of Object.keys(PLATFORMS)) { opt(p).checked = true; opt(p).dispatchEvent(new Event('change')); }
  await wait(300);
  check('all back on', plats() === 'ac,cc,cf,gfg,lc', plats());
  document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  check('clicking elsewhere closes the menu', $('#ct-menu').hidden, null);
  check('the list fits the tab', $('#cf-list').getBoundingClientRect().bottom <= innerHeight, $('#cf-list').getBoundingClientRect());

  return JSON.stringify({ checks: count, failed: fails }, null, 1);
})();
