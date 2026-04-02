const EXPLORER = 'https://api.ergoplatform.com/api/v1';
const NANOERG = 1e9;

const AVATARS = ['🐉','🦊','💀','🦄','🤖','👾','🦁','🐙','🐺','🔮','👹','🎭','⚡','🔥','🌊','💎'];
const TITLES = [
  [0,   'Normie'],
  [10,  'Paper Hands'],
  [20,  'Hodler'],
  [35,  'Degen'],
  [50,  'Chad Degen'],
  [65,  'Whale Caller'],
  [80,  'Based Gigachad'],
  [90,  'Blockchain Deity'],
  [100, 'Satoshi\'s Ghost'],
];

function getTitle(score) {
  let title = TITLES[0][1];
  for (const [thresh, name] of TITLES) {
    if (score >= thresh) title = name;
  }
  return title;
}

function seedAvatar(addr) {
  let hash = 0;
  for (let i = 0; i < addr.length; i++) {
    hash = ((hash << 5) - hash) + addr.charCodeAt(i);
    hash |= 0;
  }
  return AVATARS[Math.abs(hash) % AVATARS.length];
}

function shortAddr(addr) {
  if (!addr || addr.length < 12) return addr;
  return addr.slice(0, 8) + '…' + addr.slice(-6);
}

async function fetchWalletData(addr) {
  const [balRes, txRes] = await Promise.all([
    fetch(`${EXPLORER}/addresses/${addr}/balance/confirmed`).then(r => r.ok ? r.json() : null),
    fetch(`${EXPLORER}/addresses/${addr}/transactions?limit=50&offset=0`).then(r => r.ok ? r.json() : null),
  ]);

  const ergBalance = balRes ? (balRes.nanoErgs || 0) / NANOERG : 0;
  const tokens = balRes?.tokens?.length || 0;

  let txCount = 0;
  let uniqueCounterparties = new Set();
  let maxSingleTx = 0;

  if (txRes && txRes.items) {
    txCount = txRes.total || txRes.items.length;
    for (const tx of txRes.items) {
      const outVal = tx.outputs?.reduce((s, o) => s + (o.value || 0), 0) || 0;
      if (outVal > maxSingleTx) maxSingleTx = outVal;

      for (const inp of tx.inputs || []) {
        if (inp.address && inp.address !== addr) uniqueCounterparties.add(inp.address);
      }
      for (const out of tx.outputs || []) {
        if (out.address && out.address !== addr) uniqueCounterparties.add(out.address);
      }
    }
  }

  maxSingleTx = maxSingleTx / NANOERG;

  // Degen scoring (0–100):
  // Balance (0-30): log scale up to 10k ERG
  const balScore = Math.min(30, Math.log10(1 + ergBalance) / Math.log10(10001) * 30);

  // Tx count (0-25): log scale up to 1000 txs
  const txScore = Math.min(25, Math.log10(1 + txCount) / Math.log10(1001) * 25);

  // Token diversity (0-20): up to 50 tokens
  const tokenScore = Math.min(20, (tokens / 50) * 20);

  // Network reach (0-15): unique counterparties out of 100
  const reachScore = Math.min(15, (uniqueCounterparties.size / 100) * 15);

  // Whale tx bonus (0-10): single tx > 1000 ERG
  const whaleScore = Math.min(10, Math.log10(1 + maxSingleTx) / Math.log10(10001) * 10);

  const total = Math.round(balScore + txScore + tokenScore + reachScore + whaleScore);

  return {
    addr,
    ergBalance,
    tokens,
    txCount,
    uniqueCounterparties: uniqueCounterparties.size,
    maxSingleTx,
    score: total,
    breakdown: {
      balScore: Math.round(balScore),
      txScore: Math.round(txScore),
      tokenScore: Math.round(tokenScore),
      reachScore: Math.round(reachScore),
      whaleScore: Math.round(whaleScore),
    },
  };
}

function setLoading(pct) {
  document.getElementById('loadingFill').style.width = pct + '%';
}

function addLog(text, cls = '') {
  const log = document.getElementById('battleLog');
  const div = document.createElement('div');
  div.className = 'log-line ' + cls;
  div.textContent = '> ' + text;
  log.appendChild(div);
}

function animateHP(id, score, color) {
  const fill = document.getElementById(id);
  const num = document.getElementById(id.replace('hp', 'hpNum'));
  setTimeout(() => {
    fill.style.width = score + '%';
    let current = 0;
    const step = score / 40;
    const interval = setInterval(() => {
      current = Math.min(current + step, score);
      num.textContent = Math.round(current);
      if (current >= score) clearInterval(interval);
    }, 25);
  }, 400);
}

async function startBattle() {
  const addr1 = document.getElementById('wallet1').value.trim();
  const addr2 = document.getElementById('wallet2').value.trim();

  if (!addr1 || !addr2) {
    alert('Enter both wallet addresses to battle!');
    return;
  }

  if (addr1 === addr2) {
    alert('A wallet cannot battle itself… or can it? Enter two different addresses.');
    return;
  }

  document.getElementById('inputArena').classList.add('hidden');
  document.getElementById('battleArena').classList.add('hidden');
  document.getElementById('loading').classList.remove('hidden');
  document.getElementById('battleLog').innerHTML = '';
  setLoading(10);

  let data1, data2;
  try {
    setLoading(30);
    data1 = await fetchWalletData(addr1);
    setLoading(60);
    data2 = await fetchWalletData(addr2);
    setLoading(90);
  } catch (e) {
    alert('Failed to fetch wallet data. Check the addresses and try again.\n' + e.message);
    document.getElementById('loading').classList.add('hidden');
    document.getElementById('inputArena').classList.remove('hidden');
    return;
  }

  setLoading(100);
  setTimeout(() => renderBattle(data1, data2), 400);
}

function renderBattle(d1, d2) {
  document.getElementById('loading').classList.add('hidden');
  document.getElementById('battleArena').classList.remove('hidden');

  // Names / avatars
  document.getElementById('name1').textContent = shortAddr(d1.addr);
  document.getElementById('name2').textContent = shortAddr(d2.addr);
  document.getElementById('avatar1').textContent = seedAvatar(d1.addr);
  document.getElementById('avatar2').textContent = seedAvatar(d2.addr);

  // Stats display
  function renderStats(el, d, opp) {
    const rows = [
      ['Balance', d.ergBalance.toLocaleString(undefined, {maximumFractionDigits: 2}) + ' ERG', d.ergBalance > opp.ergBalance],
      ['Transactions', d.txCount.toLocaleString(), d.txCount > opp.txCount],
      ['Tokens held', d.tokens, d.tokens > opp.tokens],
      ['Network reach', d.uniqueCounterparties, d.uniqueCounterparties > opp.uniqueCounterparties],
      ['Biggest tx', d.maxSingleTx.toLocaleString(undefined, {maximumFractionDigits: 0}) + ' ERG', d.maxSingleTx > opp.maxSingleTx],
      ['Title', getTitle(d.score), d.score > opp.score],
    ];
    el.innerHTML = rows.map(([label, val, won]) =>
      `<div class="stat-row">
        <span>${label}</span>
        <span class="stat-val${won ? ' stat-win' : ''}">${val}</span>
      </div>`
    ).join('');
  }

  renderStats(document.getElementById('stats1'), d1, d2);
  renderStats(document.getElementById('stats2'), d2, d1);

  // HP bars
  animateHP('hp1', d1.score, 'red');
  animateHP('hp2', d2.score, 'blue');

  // Battle log animation
  setTimeout(() => buildLog(d1, d2), 600);

  // Verdict
  setTimeout(() => {
    const verdict = document.getElementById('verdict');
    const card1 = document.getElementById('card1');
    const card2 = document.getElementById('card2');
    verdict.classList.remove('hidden');

    if (d1.score > d2.score) {
      verdict.textContent = '🔴 WINS';
      verdict.className = 'verdict red-wins';
      card1.classList.add('winner');
      card2.classList.add('loser');
    } else if (d2.score > d1.score) {
      verdict.textContent = '🔵 WINS';
      verdict.className = 'verdict blue-wins';
      card2.classList.add('winner');
      card1.classList.add('loser');
    } else {
      verdict.textContent = '🤝 DRAW';
      verdict.className = 'verdict tie';
    }

    renderBreakdown(d1, d2);
  }, 2200);
}

function buildLog(d1, d2) {
  const log = document.getElementById('battleLog');
  log.innerHTML = '';

  const lines = [
    [`⚔️  Battle begins: ${shortAddr(d1.addr)} vs ${shortAddr(d2.addr)}`, 'system'],
  ];

  // Balance round
  if (d1.ergBalance > d2.ergBalance) {
    lines.push([`💰 FIGHTER 1 outweighs with ${d1.ergBalance.toFixed(2)} ERG vs ${d2.ergBalance.toFixed(2)} ERG! (+${d1.breakdown.balScore} pts)`, 'red']);
  } else if (d2.ergBalance > d1.ergBalance) {
    lines.push([`💰 FIGHTER 2 flexes harder with ${d2.ergBalance.toFixed(2)} ERG! (+${d2.breakdown.balScore} pts)`, 'blue']);
  } else {
    lines.push([`💰 Balance round: DEAD HEAT`, 'system']);
  }

  // Tx round
  if (d1.txCount > d2.txCount) {
    lines.push([`🔁 FIGHTER 1 is more active: ${d1.txCount} txs vs ${d2.txCount}! (+${d1.breakdown.txScore} pts)`, 'red']);
  } else if (d2.txCount > d1.txCount) {
    lines.push([`🔁 FIGHTER 2 grinds harder: ${d2.txCount} transactions! (+${d2.breakdown.txScore} pts)`, 'blue']);
  }

  // Token round
  if (d1.tokens > d2.tokens) {
    lines.push([`🎰 FIGHTER 1 is a token collector: ${d1.tokens} tokens! (+${d1.breakdown.tokenScore} pts)`, 'red']);
  } else if (d2.tokens > d1.tokens) {
    lines.push([`🎰 FIGHTER 2 bags more tokens: ${d2.tokens}! (+${d2.breakdown.tokenScore} pts)`, 'blue']);
  }

  // Network reach
  if (d1.uniqueCounterparties > d2.uniqueCounterparties) {
    lines.push([`🌐 FIGHTER 1 knows more people: ${d1.uniqueCounterparties} unique wallets!`, 'red']);
  } else if (d2.uniqueCounterparties > d1.uniqueCounterparties) {
    lines.push([`🌐 FIGHTER 2 has broader network: ${d2.uniqueCounterparties} wallets!`, 'blue']);
  }

  // Whale bonus
  if (d1.maxSingleTx > 1000 || d2.maxSingleTx > 1000) {
    const who = d1.maxSingleTx >= d2.maxSingleTx ? '🔴 FIGHTER 1' : '🔵 FIGHTER 2';
    const val = Math.max(d1.maxSingleTx, d2.maxSingleTx);
    lines.push([`🐳 WHALE DETECTED! ${who} moved ${val.toFixed(0)} ERG in a single tx!`, d1.maxSingleTx >= d2.maxSingleTx ? 'red' : 'blue']);
  }

  // Final score
  if (d1.score > d2.score) {
    lines.push([`🏆 FIGHTER 1 wins with ${d1.score} degen pts vs ${d2.score}! Title: "${getTitle(d1.score)}"`, 'gold']);
  } else if (d2.score > d1.score) {
    lines.push([`🏆 FIGHTER 2 wins with ${d2.score} degen pts vs ${d1.score}! Title: "${getTitle(d2.score)}"`, 'gold']);
  } else {
    lines.push([`🤝 Both degens tied at ${d1.score} pts — a legendary draw!`, 'gold']);
  }

  lines.forEach(([text, cls], i) => {
    setTimeout(() => addLog(text, cls), i * 350);
  });
}

function renderBreakdown(d1, d2) {
  const bd = document.getElementById('scoreBreakdown');
  const cats = [
    ['BALANCE', d1.breakdown.balScore, d2.breakdown.balScore, 30],
    ['TX ACTIVITY', d1.breakdown.txScore, d2.breakdown.txScore, 25],
    ['TOKEN DIVERSITY', d1.breakdown.tokenScore, d2.breakdown.tokenScore, 20],
    ['NETWORK REACH', d1.breakdown.reachScore, d2.breakdown.reachScore, 15],
    ['WHALE BONUS', d1.breakdown.whaleScore, d2.breakdown.whaleScore, 10],
  ];

  bd.innerHTML = `<h3>Score Breakdown (max 100)</h3>` + cats.map(([label, v1, v2, max]) => {
    const w1 = v1 > v2;
    const w2 = v2 > v1;
    return `<div class="score-row">
      <div class="s-val1 ${w1 ? 'winner-val' : ''}">${v1}/${max}</div>
      <div class="s-label">${label}</div>
      <div class="s-val2 ${w2 ? 'winner-val' : ''}">${v2}/${max}</div>
    </div>`;
  }).join('') +
  `<div class="score-row" style="margin-top:0.7rem;border-top:1px solid var(--border);padding-top:0.7rem">
    <div class="s-val1 ${d1.score > d2.score ? 'winner-val' : ''}" style="font-size:1.1rem">${d1.score}</div>
    <div class="s-label">TOTAL</div>
    <div class="s-val2 ${d2.score > d1.score ? 'winner-val' : ''}" style="font-size:1.1rem">${d2.score}</div>
  </div>`;
}

function rematch() {
  document.getElementById('battleArena').classList.add('hidden');
  document.getElementById('inputArena').classList.remove('hidden');
  document.getElementById('card1').className = 'fighter-card';
  document.getElementById('card2').className = 'fighter-card';
  document.getElementById('verdict').className = 'verdict hidden';
  document.getElementById('hp1').style.width = '0%';
  document.getElementById('hp2').style.width = '0%';
  document.getElementById('hpNum1').textContent = '0';
  document.getElementById('hpNum2').textContent = '0';
}
