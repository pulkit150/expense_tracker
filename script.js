/* ============================================================
   FlowFinance — script.js
   Modular Vanilla JS Expense Tracker
   ============================================================ */

'use strict';

/* ── Constants ──────────────────────────────────────────────── */
const CATEGORY_EMOJI = {
  Food: '🍔', Travel: '✈️', Shopping: '🛍️',
  Entertainment: '🎬', Bills: '💡', Health: '🏥', Other: '📦'
};

const CATEGORY_COLORS = [
  '#6c63ff','#a78bfa','#22d3a0','#f59e0b',
  '#f43f5e','#38bdf8','#fb923c'
];

/* ── State ──────────────────────────────────────────────────── */
const State = {
  expenses: [],
  goals: [],
  budget: 0,
  income: 0,
  theme: 'dark',
  editingId: null,
  selectedCategory: '',
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),

  load() {
    this.expenses = JSON.parse(localStorage.getItem('ff_expenses') || '[]');
    this.goals    = JSON.parse(localStorage.getItem('ff_goals')    || '[]');
    this.budget   = parseFloat(localStorage.getItem('ff_budget') || '0');
    this.income   = parseFloat(localStorage.getItem('ff_income') || '0');
    this.theme    = localStorage.getItem('ff_theme') || 'dark';
  },
  save() {
    localStorage.setItem('ff_expenses', JSON.stringify(this.expenses));
    localStorage.setItem('ff_goals',    JSON.stringify(this.goals));
    localStorage.setItem('ff_budget',   this.budget);
    localStorage.setItem('ff_income',   this.income);
    localStorage.setItem('ff_theme',    this.theme);
  }
};

/* ── Utility ────────────────────────────────────────────────── */
const fmt = n => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const uid = () => '_' + Math.random().toString(36).substr(2,9);
const now = () => new Date();

function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
function currentMonthKey() { return monthKey(new Date()); }
function prevMonthKey() {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return monthKey(d);
}

function expensesByMonth(key) {
  return State.expenses.filter(e => monthKey(e.date) === key);
}
function totalOf(arr) { return arr.reduce((s,e) => s + e.amount, 0); }
function groupByCategory(arr) {
  return arr.reduce((acc, e) => { acc[e.category] = (acc[e.category]||0) + e.amount; return acc; }, {});
}

/* ── Toast ──────────────────────────────────────────────────── */
function toast(msg, type='info') {
  const tc = document.getElementById('toastContainer');
  const icons = { success:'fa-circle-check', error:'fa-circle-xmark', info:'fa-circle-info' };
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.innerHTML = `<i class="fa-solid ${icons[type]} toast-icon"></i><span>${msg}</span>`;
  tc.appendChild(t);
  setTimeout(() => { t.classList.add('removing'); setTimeout(() => t.remove(), 350); }, 3200);
}

/* ── Tab Routing ────────────────────────────────────────────── */
function initTabs() {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-tab-link]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tabLink));
  });
}

function switchTab(tab) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === `tab-${tab}`));
  if (tab === 'analytics')  renderCharts();
  if (tab === 'insights')   renderInsights();
  if (tab === 'calendar')   renderCalendar();
  if (tab === 'dashboard')  renderDashboard();
  // close mobile sidebar
  document.getElementById('sidebar').classList.remove('mobile-open');
  document.getElementById('sidebarOverlay').classList.remove('active');
}

/* ── Theme ──────────────────────────────────────────────────── */
function initTheme() {
  applyTheme(State.theme);
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);
  document.getElementById('themeToggleMobile').addEventListener('click', toggleTheme);
}
function toggleTheme() {
  State.theme = State.theme === 'dark' ? 'light' : 'dark';
  State.save();
  applyTheme(State.theme);
}
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const isDark = t === 'dark';
  const icon  = isDark ? 'fa-moon'  : 'fa-sun';
  const label = isDark ? 'Dark Mode' : 'Light Mode';
  document.getElementById('themeIcon').className   = `fa-solid ${icon}`;
  document.getElementById('themeLabel').textContent = label;
  document.getElementById('themeIconMobile').className = `fa-solid ${icon}`;
}

/* ── Mobile Sidebar ─────────────────────────────────────────── */
function initMobileSidebar() {
  document.getElementById('hamburger').addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('mobile-open');
    document.getElementById('sidebarOverlay').classList.add('active');
  });
  document.getElementById('sidebarOverlay').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('mobile-open');
    document.getElementById('sidebarOverlay').classList.remove('active');
  });
}

/* ── Modal ──────────────────────────────────────────────────── */
function openModal(editId=null) {
  State.editingId = editId;
  const modal = document.getElementById('expenseModal');
  document.getElementById('modalTitle').textContent = editId ? 'Edit Expense' : 'Add Expense';

  clearModalForm();
  if (editId) {
    const e = State.expenses.find(x => x.id === editId);
    if (e) {
      document.getElementById('expTitle').value  = e.title;
      document.getElementById('expAmount').value = e.amount;
      document.getElementById('expDate').value   = e.date;
      document.getElementById('expNotes').value  = e.notes || '';
      selectCategory(e.category);
    }
  } else {
    document.getElementById('expDate').value = new Date().toISOString().split('T')[0];
  }

  modal.classList.add('active');
}
function closeModal() {
  document.getElementById('expenseModal').classList.remove('active');
  State.editingId = null;
  State.selectedCategory = '';
}
function clearModalForm() {
  ['expTitle','expAmount','expDate','expNotes'].forEach(id => { document.getElementById(id).value = ''; });
  ['errTitle','errAmount','errDate','errCategory'].forEach(id => { document.getElementById(id).textContent = ''; });
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  State.selectedCategory = '';
}
function selectCategory(cat) {
  State.selectedCategory = cat;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
}

function initModal() {
  document.getElementById('openAddExpenseBtn').addEventListener('click',  () => openModal());
  document.getElementById('openAddExpenseBtn2').addEventListener('click', () => openModal());
  document.getElementById('closeModalBtn').addEventListener('click',   closeModal);
  document.getElementById('cancelModalBtn').addEventListener('click',  closeModal);
  document.getElementById('expenseModal').addEventListener('click', e => { if (e.target.id === 'expenseModal') closeModal(); });

  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => selectCategory(btn.dataset.cat));
  });

  document.getElementById('saveExpenseBtn').addEventListener('click', saveExpense);
}

function saveExpense() {
  // Validate
  let valid = true;
  const title  = document.getElementById('expTitle').value.trim();
  const amount = parseFloat(document.getElementById('expAmount').value);
  const date   = document.getElementById('expDate').value;
  const notes  = document.getElementById('expNotes').value.trim();

  if (!title)  { document.getElementById('errTitle').textContent  = 'Please enter a title.';    valid = false; }
  else           document.getElementById('errTitle').textContent  = '';
  if (!amount || amount <= 0) { document.getElementById('errAmount').textContent = 'Enter a valid amount.'; valid = false; }
  else                          document.getElementById('errAmount').textContent = '';
  if (!date)   { document.getElementById('errDate').textContent   = 'Pick a date.';             valid = false; }
  else           document.getElementById('errDate').textContent   = '';
  if (!State.selectedCategory) { document.getElementById('errCategory').textContent = 'Select a category.'; valid = false; }
  else                           document.getElementById('errCategory').textContent = '';

  if (!valid) return;

  if (State.editingId) {
    const idx = State.expenses.findIndex(e => e.id === State.editingId);
    if (idx > -1) {
      State.expenses[idx] = { ...State.expenses[idx], title, amount, date, notes, category: State.selectedCategory };
      toast('Expense updated!', 'success');
    }
  } else {
    State.expenses.unshift({ id: uid(), title, amount, date, notes, category: State.selectedCategory });
    toast('Expense added!', 'success');
  }

  State.save();
  closeModal();
  renderAll();
}

/* ── Delete Expense ─────────────────────────────────────────── */
function deleteExpense(id) {
  const card = document.querySelector(`[data-expense-id="${id}"]`);
  if (card) { card.style.animation = 'slideOut 0.3s ease forwards'; }
  setTimeout(() => {
    State.expenses = State.expenses.filter(e => e.id !== id);
    State.save();
    renderAll();
    toast('Expense deleted.', 'info');
  }, 280);
}

/* ── Dashboard ──────────────────────────────────────────────── */
let miniChart = null;
function renderDashboard() {
  const thisMonth = expensesByMonth(currentMonthKey());
  const spent     = totalOf(thisMonth);
  const remaining = Math.max(0, State.budget - spent);
  const savings   = Math.max(0, State.income - spent);

  animateCounter('statBudget',    State.budget);
  animateCounter('statSpent',     spent);
  animateCounter('statRemaining', remaining);
  animateCounter('statSavings',   savings);

  // Trend colors
  const pct = State.budget > 0 ? spent / State.budget : 0;
  const remEl = document.getElementById('statRemainingTrend');
  if (pct > 0.9) { remEl.className = 'stat-trend negative'; remEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Over budget!'; }
  else if (pct > 0.7) { remEl.className = 'stat-trend'; remEl.innerHTML = '<i class="fa-solid fa-arrow-trend-up"></i> Spending up'; }
  else { remEl.className = 'stat-trend positive'; remEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> On track'; }

  renderRecentExpenses(thisMonth);
  renderMiniChart(thisMonth);
  renderMonthComparison();

  document.getElementById('currentDateDisplay').textContent =
    new Date().toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
}

function animateCounter(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = 0; const dur = 900; const t0 = performance.now();
  function tick(t) {
    const p = Math.min((t - t0) / dur, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt(start + (target - start) * ease);
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function renderRecentExpenses(arr) {
  const el = document.getElementById('recentExpensesList');
  const recent = [...arr].sort((a,b) => new Date(b.date)-new Date(a.date)).slice(0,6);
  if (!recent.length) {
    el.innerHTML = `<div class="empty-state"><i class="fa-solid fa-receipt"></i><p>No expenses this month</p></div>`;
    return;
  }
  el.innerHTML = recent.map(e => `
    <div class="expense-row">
      <div class="exp-cat-icon">${CATEGORY_EMOJI[e.category]||'📦'}</div>
      <div class="exp-info">
        <div class="exp-title">${escHtml(e.title)}</div>
        <div class="exp-meta">${e.category} · ${fmtDate(e.date)}</div>
      </div>
      <div class="exp-amount">${fmt(e.amount)}</div>
    </div>`).join('');
}

function renderMiniChart(arr) {
  const catTotals = groupByCategory(arr);
  const labels    = Object.keys(catTotals);
  const data      = Object.values(catTotals);
  const total     = data.reduce((s,v)=>s+v,0);
  document.getElementById('miniChartTotal').textContent = fmt(total);

  const ctx = document.getElementById('miniDoughnutChart').getContext('2d');
  if (miniChart) miniChart.destroy();
  if (!labels.length) { miniChart = null; return; }

  miniChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels, datasets: [{
        data, backgroundColor: CATEGORY_COLORS,
        borderWidth: 0, hoverOffset: 8
      }]
    },
    options: {
      cutout: '72%', plugins: { legend: { display: false } },
      animation: { animateRotate: true, duration: 800 }
    }
  });

  const legend = document.getElementById('miniLegend');
  legend.innerHTML = labels.map((l,i) => `
    <div class="legend-item">
      <span class="legend-dot" style="background:${CATEGORY_COLORS[i%CATEGORY_COLORS.length]}"></span>
      <span class="legend-label">${l}</span>
      <span class="legend-val">${fmt(catTotals[l])}</span>
    </div>`).join('');
}

function renderMonthComparison() {
  const curr  = totalOf(expensesByMonth(currentMonthKey()));
  const prev  = totalOf(expensesByMonth(prevMonthKey()));
  document.getElementById('compCurrent').textContent = fmt(curr);
  document.getElementById('compPrev').textContent    = fmt(prev);

  const badge = document.getElementById('compChangeBadge');
  if (prev === 0) { badge.textContent = '—'; badge.className = 'comp-change-badge'; }
  else {
    const pct = ((curr - prev) / prev * 100).toFixed(1);
    const up  = curr > prev;
    badge.textContent = `${up?'↑':'↓'} ${Math.abs(pct)}%`;
    badge.className   = `comp-change-badge ${up?'positive':'negative'}`;
  }

  // Category comparison
  const currCats = groupByCategory(expensesByMonth(currentMonthKey()));
  const prevCats = groupByCategory(expensesByMonth(prevMonthKey()));
  const allCats  = [...new Set([...Object.keys(currCats), ...Object.keys(prevCats)])];

  const grid = document.getElementById('compCategoryGrid');
  grid.innerHTML = allCats.map(cat => {
    const c = currCats[cat]||0, p = prevCats[cat]||0;
    const diff = c - p;
    const cls  = diff > 0 ? 'up' : 'down';
    const arrow= diff > 0 ? '↑' : '↓';
    return `
      <div class="comp-cat-item">
        <div class="comp-cat-name">${CATEGORY_EMOJI[cat]} ${cat}</div>
        <div class="comp-cat-change ${cls}">${arrow} ${fmt(Math.abs(diff))}</div>
      </div>`;
  }).join('');
}

/* ── Expenses List Tab ──────────────────────────────────────── */
function renderExpensesList() {
  const search  = document.getElementById('searchInput').value.trim().toLowerCase();
  const catF    = document.getElementById('filterCategory').value;
  const sort    = document.getElementById('filterSort').value;
  const minAmt  = parseFloat(document.getElementById('filterMinAmount').value) || 0;
  const maxAmt  = parseFloat(document.getElementById('filterMaxAmount').value) || Infinity;

  let list = State.expenses.filter(e => {
    if (catF && e.category !== catF) return false;
    if (e.amount < minAmt || e.amount > maxAmt) return false;
    if (search && !e.title.toLowerCase().includes(search) && !e.category.toLowerCase().includes(search)) return false;
    return true;
  });

  list.sort((a,b) => {
    if (sort === 'date-desc')   return new Date(b.date) - new Date(a.date);
    if (sort === 'date-asc')    return new Date(a.date) - new Date(b.date);
    if (sort === 'amount-desc') return b.amount - a.amount;
    if (sort === 'amount-asc')  return a.amount - b.amount;
    return 0;
  });

  const container = document.getElementById('expenseListContainer');
  if (!list.length) {
    container.innerHTML = `<div class="glass-card"><div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i><p>No expenses match your filters.</p></div></div>`;
    return;
  }
  container.innerHTML = list.map(e => `
    <div class="expense-card" data-expense-id="${e.id}">
      <div class="exp-card-icon">${CATEGORY_EMOJI[e.category]||'📦'}</div>
      <div class="exp-card-info">
        <div class="exp-card-title">${escHtml(e.title)}</div>
        <div class="exp-card-sub">
          <span class="cat-tag">${e.category}</span>
          ${fmtDate(e.date)}
          ${e.notes ? `· <em>${escHtml(e.notes.substring(0,40))}${e.notes.length>40?'…':''}</em>` : ''}
        </div>
      </div>
      <div class="exp-card-amount">${fmt(e.amount)}</div>
      <div class="exp-card-actions">
        <button class="icon-btn" title="Edit" onclick="openModal('${e.id}')"><i class="fa-solid fa-pen"></i></button>
        <button class="icon-btn delete" title="Delete" onclick="deleteExpense('${e.id}')"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>`).join('');
}

function initFilters() {
  ['searchInput','filterCategory','filterSort','filterMinAmount','filterMaxAmount'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderExpensesList);
  });
}

/* ── Budget Tab ─────────────────────────────────────────────── */
function initBudget() {
  document.getElementById('incomeInput').value = State.income || '';
  document.getElementById('budgetInput').value = State.budget || '';
  document.getElementById('saveBudgetBtn').addEventListener('click', () => {
    State.income = parseFloat(document.getElementById('incomeInput').value) || 0;
    State.budget = parseFloat(document.getElementById('budgetInput').value) || 0;
    State.save();
    renderBudget();
    renderDashboard();
    toast('Budget saved!', 'success');
  });
}
function renderBudget() {
  document.getElementById('incomeInput').value = State.income || '';
  document.getElementById('budgetInput').value = State.budget || '';

  const thisMonth = expensesByMonth(currentMonthKey());
  const spent     = totalOf(thisMonth);
  const remaining = Math.max(0, State.budget - spent);
  const pct       = State.budget > 0 ? Math.min((spent / State.budget) * 100, 100) : 0;

  document.getElementById('budgetIncome').textContent    = fmt(State.income);
  document.getElementById('budgetLimit').textContent     = fmt(State.budget);
  document.getElementById('budgetSpent').textContent     = fmt(spent);
  document.getElementById('budgetRemaining').textContent = fmt(remaining);
  document.getElementById('budgetPct').textContent       = pct.toFixed(1) + '%';

  const bar = document.getElementById('budgetProgressBar');
  bar.style.width = pct + '%';
  bar.className   = 'progress-bar-fill' + (pct >= 90 ? ' crit' : pct >= 70 ? ' warn' : '');

  // Per-category
  const catTotals = groupByCategory(thisMonth);
  const cats      = Object.keys(catTotals).sort((a,b) => catTotals[b]-catTotals[a]);
  const catEl     = document.getElementById('categoryBudgets');
  catEl.innerHTML = cats.length ? cats.map(cat => {
    const v = catTotals[cat];
    const catPct = State.budget > 0 ? Math.min((v/State.budget)*100,100).toFixed(1) : 0;
    return `<div class="cat-budget-item">
      <div class="cat-budget-header">
        <span class="cat-budget-name">${CATEGORY_EMOJI[cat]} ${cat}</span>
        <span class="cat-budget-val">${fmt(v)} · ${catPct}%</span>
      </div>
      <div class="progress-bar-track" style="height:6px">
        <div class="progress-bar-fill" style="width:${catPct}%"></div>
      </div>
    </div>`;
  }).join('') : '<p style="color:var(--text-muted);font-size:13px">No spending this month.</p>';
}

/* ── Goals Tab ──────────────────────────────────────────────── */
function initGoals() {
  document.getElementById('addGoalBtn').addEventListener('click', () => {
    const name   = document.getElementById('goalName').value.trim();
    const target = parseFloat(document.getElementById('goalTarget').value) || 0;
    const saved  = parseFloat(document.getElementById('goalSaved').value)  || 0;
    if (!name || target <= 0) { toast('Enter goal name and target amount.', 'error'); return; }
    State.goals.push({ id: uid(), name, target, saved });
    State.save();
    document.getElementById('goalName').value   = '';
    document.getElementById('goalTarget').value = '';
    document.getElementById('goalSaved').value  = '';
    renderGoals();
    toast('Goal added!', 'success');
  });
}
function renderGoals() {
  const grid = document.getElementById('goalsGrid');
  if (!State.goals.length) {
    grid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-bullseye"></i><p>No goals yet.</p></div>`;
    return;
  }
  grid.innerHTML = State.goals.map(g => {
    const pct  = Math.min(g.saved / g.target * 100, 100);
    const circ = 2 * Math.PI * 45;
    const dash = circ - (circ * pct / 100);
    return `
      <div class="goal-card">
        <div class="goal-ring-wrap">
          <svg viewBox="0 0 100 100">
            <defs>
              <linearGradient id="goalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#6c63ff"/>
                <stop offset="100%" stop-color="#a78bfa"/>
              </linearGradient>
            </defs>
            <circle class="goal-ring-track" cx="50" cy="50" r="45"/>
            <circle class="goal-ring-fill" cx="50" cy="50" r="45"
              stroke-dasharray="${circ}"
              stroke-dashoffset="${dash}"/>
          </svg>
          <div class="goal-ring-label">
            <span>${pct.toFixed(0)}%</span>
            <small>done</small>
          </div>
        </div>
        <div class="goal-name">${escHtml(g.name)}</div>
        <div class="goal-meta">Saved ${fmt(g.saved)} of ${fmt(g.target)}</div>
        <div class="goal-remaining">₹${(g.target - g.saved).toLocaleString('en-IN')} to go</div>
        <div class="goal-card-actions">
          <button class="btn btn-sm btn-outline" onclick="addToGoal('${g.id}')"><i class="fa-solid fa-plus"></i> Add</button>
          <button class="btn btn-sm btn-danger"  onclick="deleteGoal('${g.id}')"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>`;
  }).join('');
}
function addToGoal(id) {
  const amount = parseFloat(prompt('Add to savings (₹):'));
  if (isNaN(amount) || amount <= 0) return;
  const g = State.goals.find(x => x.id === id);
  if (g) { g.saved = Math.min(g.saved + amount, g.target); State.save(); renderGoals(); toast(`Added ${fmt(amount)} to ${g.name}!`, 'success'); }
}
function deleteGoal(id) {
  State.goals = State.goals.filter(g => g.id !== id);
  State.save(); renderGoals(); toast('Goal removed.', 'info');
}

/* ── Calendar ───────────────────────────────────────────────── */
function initCalendar() {
  document.getElementById('calPrev').addEventListener('click', () => {
    State.calMonth--; if (State.calMonth < 0) { State.calMonth = 11; State.calYear--; }
    renderCalendar();
  });
  document.getElementById('calNext').addEventListener('click', () => {
    State.calMonth++; if (State.calMonth > 11) { State.calMonth = 0; State.calYear++; }
    renderCalendar();
  });
}
function renderCalendar() {
  const y = State.calYear, m = State.calMonth;
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  document.getElementById('calMonthLabel').textContent = `${months[m]} ${y}`;

  const first = new Date(y, m, 1).getDay();
  const days  = new Date(y, m+1, 0).getDate();
  const today = new Date();

  // Group expenses by day string
  const byDay = {};
  State.expenses.forEach(e => {
    const d = new Date(e.date);
    if (d.getFullYear() === y && d.getMonth() === m) {
      const key = d.getDate();
      byDay[key] = (byDay[key]||0) + e.amount;
    }
  });

  const grid = document.getElementById('calendarGrid');
  let html = '';
  for (let i = 0; i < first; i++) html += '<div class="cal-day empty"></div>';
  for (let d = 1; d <= days; d++) {
    const isToday   = today.getDate()===d && today.getMonth()===m && today.getFullYear()===y;
    const hasExp    = !!byDay[d];
    const cls       = ['cal-day', isToday?'today':'', hasExp?'has-expense':''].join(' ');
    const totalDisp = hasExp ? `<span class="cal-day-total">${fmt(byDay[d])}</span>` : '';
    html += `<div class="${cls}" onclick="selectCalDay(${d})">${d}${totalDisp}</div>`;
  }
  grid.innerHTML = html;
}
function selectCalDay(day) {
  document.querySelectorAll('.cal-day').forEach(el => el.classList.remove('selected'));
  const all = document.querySelectorAll('.cal-day:not(.empty)');
  all.forEach(el => { if (parseInt(el.textContent) === day) el.classList.add('selected'); });

  const y = State.calYear, m = State.calMonth;
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  document.getElementById('calDetailTitle').textContent = `${months[m]} ${day}, ${y}`;

  const dayExps = State.expenses.filter(e => {
    const d = new Date(e.date);
    return d.getDate()===day && d.getMonth()===m && d.getFullYear()===y;
  });
  const list = document.getElementById('calDetailList');
  if (!dayExps.length) {
    list.innerHTML = `<div class="empty-state"><i class="fa-solid fa-calendar-xmark"></i><p>No expenses on this day</p></div>`;
    return;
  }
  list.innerHTML = dayExps.map(e => `
    <div class="cal-exp-item">
      <span class="cal-exp-emoji">${CATEGORY_EMOJI[e.category]||'📦'}</span>
      <div class="cal-exp-info">
        <div class="cal-exp-name">${escHtml(e.title)}</div>
        <div class="cal-exp-cat">${e.category}</div>
      </div>
      <span class="cal-exp-amt">${fmt(e.amount)}</span>
    </div>`).join('');
}

/* ── Analytics Charts ───────────────────────────────────────── */
let charts = {};
function renderCharts() {
  const isDark = State.theme === 'dark';
  const textColor = isDark ? '#8b8fa8' : '#5c5f80';
  const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';

  Chart.defaults.color = textColor;
  Chart.defaults.borderColor = gridColor;

  // Pie
  const allCats = groupByCategory(State.expenses);
  const catLabels = Object.keys(allCats);
  const catData   = Object.values(allCats);
  destroyChart('pieChart');
  if (catLabels.length) {
    charts.pie = new Chart(document.getElementById('pieChart').getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: catLabels,
        datasets: [{ data: catData, backgroundColor: CATEGORY_COLORS, borderWidth: 0, hoverOffset: 10 }]
      },
      options: {
        cutout: '65%',
        plugins: { legend: { position: 'bottom', labels: { padding: 16, usePointStyle: true } } },
        animation: { duration: 900 }
      }
    });
  }

  // Bar (monthly)
  const monthTotals = {};
  State.expenses.forEach(e => {
    const mk = monthKey(e.date);
    monthTotals[mk] = (monthTotals[mk]||0) + e.amount;
  });
  const sortedMonths = Object.keys(monthTotals).sort();
  const monthLabels  = sortedMonths.map(mk => {
    const [y,m] = mk.split('-');
    return new Date(y, m-1).toLocaleDateString('en-IN', { month:'short', year:'2-digit' });
  });
  destroyChart('barChart');
  if (sortedMonths.length) {
    charts.bar = new Chart(document.getElementById('barChart').getContext('2d'), {
      type: 'bar',
      data: {
        labels: monthLabels,
        datasets: [{
          label: 'Monthly Spending',
          data: sortedMonths.map(k => monthTotals[k]),
          backgroundColor: 'rgba(108,99,255,0.7)',
          borderRadius: 8, borderSkipped: false
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: gridColor },
               ticks: { callback: v => '₹' + v.toLocaleString('en-IN') } },
          x: { grid: { display: false } }
        },
        animation: { duration: 800 }
      }
    });
  }

  // Line
  const sorted = [...State.expenses].sort((a,b)=>new Date(a.date)-new Date(b.date));
  const lineLabels = sorted.map(e => fmtDate(e.date));
  const lineData   = [];
  sorted.reduce((acc,e,i) => { lineData[i] = acc + e.amount; return acc + e.amount; }, 0);
  destroyChart('lineChart');
  if (sorted.length) {
    charts.line = new Chart(document.getElementById('lineChart').getContext('2d'), {
      type: 'line',
      data: {
        labels: lineLabels,
        datasets: [{
          label: 'Cumulative Spending',
          data: lineData,
          borderColor: '#a78bfa',
          backgroundColor: 'rgba(167,139,250,0.12)',
          fill: true, tension: 0.4, pointRadius: 3, pointHoverRadius: 6
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: gridColor },
               ticks: { callback: v => '₹' + v.toLocaleString('en-IN') } },
          x: { grid: { display: false }, ticks: { maxTicksLimit: 12 } }
        },
        animation: { duration: 900 }
      }
    });
  }
}
function destroyChart(id) { if (charts[id]) { charts[id].destroy(); delete charts[id]; } }

/* ── Insights ───────────────────────────────────────────────── */
function renderInsights() {
  const grid = document.getElementById('insightsGrid');
  const insights = generateInsights();
  if (!insights.length) {
    grid.innerHTML = `<div class="empty-state"><i class="fa-solid fa-lightbulb"></i><p>Add expenses to unlock insights.</p></div>`;
    return;
  }
  grid.innerHTML = insights.map(i => `
    <div class="insight-card insight-type-${i.type}">
      <div class="insight-icon">${i.emoji}</div>
      <div class="insight-text">${i.text}</div>
    </div>`).join('');
}

function generateInsights() {
  const insights = [];
  const curr = expensesByMonth(currentMonthKey());
  const prev = expensesByMonth(prevMonthKey());
  if (!curr.length) return insights;

  const total = totalOf(curr);
  const currCats = groupByCategory(curr);
  const prevCats = groupByCategory(prev);

  // Top category
  const topCat = Object.entries(currCats).sort((a,b)=>b[1]-a[1])[0];
  if (topCat) insights.push({ type:'info', emoji:'📊', text:`Your biggest spend this month is <strong>${topCat[0]}</strong> at ${fmt(topCat[1])}.` });

  // Budget usage
  if (State.budget > 0) {
    const pct = (total/State.budget*100).toFixed(1);
    const t   = pct >= 90 ? 'alert' : pct >= 70 ? 'warning' : 'success';
    const e   = pct >= 90 ? '🚨' : pct >= 70 ? '⚠️' : '✅';
    insights.push({ type:t, emoji:e, text:`You have used <strong>${pct}%</strong> of your monthly budget (${fmt(total)} of ${fmt(State.budget)}).` });
  }

  // Category changes vs prev month
  Object.keys(currCats).forEach(cat => {
    const c = currCats[cat], p = prevCats[cat]||0;
    if (p > 0) {
      const diff = ((c-p)/p*100).toFixed(1);
      if (Math.abs(diff) >= 15) {
        const up = c > p;
        insights.push({ type: up?'warning':'success', emoji: up?'📈':'📉',
          text:`You spent <strong>${Math.abs(diff)}% ${up?'more':'less'}</strong> on ${cat} this month (${fmt(c)} vs ${fmt(p)}).` });
      }
    }
  });

  // Highest day
  const byDay = {};
  curr.forEach(e => { byDay[e.date] = (byDay[e.date]||0) + e.amount; });
  const topDay = Object.entries(byDay).sort((a,b)=>b[1]-a[1])[0];
  if (topDay) {
    insights.push({ type:'info', emoji:'📅',
      text:`Your highest spending day was <strong>${fmtDate(topDay[0])}</strong> at ${fmt(topDay[1])}.` });
  }

  // Daily average
  const days = new Set(curr.map(e=>e.date)).size;
  if (days > 0) insights.push({ type:'info', emoji:'💡', text:`Your average daily spend this month is <strong>${fmt(total/days)}</strong>.` });

  // Savings tip
  if (State.income > 0) {
    const saved = Math.max(0, State.income - total);
    const pct   = (saved/State.income*100).toFixed(1);
    insights.push({ type: pct >= 30 ? 'success' : 'info', emoji:'💰',
      text:`You've saved <strong>${fmt(saved)}</strong> this month — <strong>${pct}%</strong> of your income.` });
  }

  return insights;
}

/* ── Export ─────────────────────────────────────────────────── */
function exportCSV() {
  if (!State.expenses.length) { toast('No expenses to export.', 'error'); return; }
  const header = 'Title,Category,Amount,Date,Notes';
  const rows   = State.expenses.map(e =>
    `"${e.title}","${e.category}",${e.amount},"${e.date}","${(e.notes||'').replace(/"/g,'""')}"`
  );
  const csv  = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'flowfinance-expenses.csv'; a.click();
  URL.revokeObjectURL(url);
  toast('CSV exported!', 'success');
}

function exportPDF() {
  if (!State.expenses.length) { toast('No expenses to export.', 'error'); return; }
  const curr  = expensesByMonth(currentMonthKey());
  const spent = totalOf(curr);
  const rows  = State.expenses.slice(0,50).map(e =>
    `<tr><td>${escHtml(e.title)}</td><td>${e.category}</td><td>${fmt(e.amount)}</td><td>${fmtDate(e.date)}</td></tr>`
  ).join('');

  const el = document.createElement('div');
  el.id = 'pdfExportTarget';
  el.innerHTML = `
    <h1 style="font-size:22px;margin-bottom:4px">FlowFinance — Expense Report</h1>
    <p style="color:#666;margin-bottom:20px">Generated on ${new Date().toLocaleDateString('en-IN')}</p>
    <div style="display:flex;gap:24px;margin-bottom:24px">
      <div style="flex:1;background:#f4f4fb;border-radius:10px;padding:16px">
        <div style="font-size:12px;color:#888">This Month Spent</div>
        <div style="font-size:24px;font-weight:800">${fmt(spent)}</div>
      </div>
      <div style="flex:1;background:#f4f4fb;border-radius:10px;padding:16px">
        <div style="font-size:12px;color:#888">Budget</div>
        <div style="font-size:24px;font-weight:800">${fmt(State.budget)}</div>
      </div>
      <div style="flex:1;background:#f4f4fb;border-radius:10px;padding:16px">
        <div style="font-size:12px;color:#888">Total Expenses</div>
        <div style="font-size:24px;font-weight:800">${State.expenses.length}</div>
      </div>
    </div>
    <h2 style="font-size:15px;margin-bottom:10px">Expense Records</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px">
      <thead><tr style="background:#6c63ff;color:#fff">
        <th style="padding:8px;text-align:left">Title</th>
        <th style="padding:8px;text-align:left">Category</th>
        <th style="padding:8px;text-align:right">Amount</th>
        <th style="padding:8px;text-align:left">Date</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  document.body.appendChild(el);
  html2pdf().set({ margin:10, filename:'flowfinance-report.pdf', image:{ type:'jpeg', quality:0.95 },
    html2canvas:{ scale:2 }, jsPDF:{ unit:'mm', format:'a4', orientation:'portrait' }
  }).from(el).save().then(() => { document.body.removeChild(el); toast('PDF exported!', 'success'); });
}

/* ── Voice Input ────────────────────────────────────────────── */
function initVoice() {
  const btn = document.getElementById('voiceBtn');
  if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
    btn.title = 'Voice input not supported in this browser';
    btn.disabled = true; btn.style.opacity = '0.4';
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SR();
  recognition.lang = 'en-IN'; recognition.interimResults = false;

  let listening = false;
  btn.addEventListener('click', () => {
    if (listening) { recognition.stop(); return; }
    recognition.start(); listening = true;
    btn.classList.add('listening');
    document.getElementById('voiceIcon').className = 'fa-solid fa-microphone-slash';
    document.getElementById('voiceBtnLabel').textContent = 'Listening…';
  });
  recognition.onresult = e => {
    const text = e.results[0][0].transcript.toLowerCase();
    parseVoiceInput(text);
  };
  recognition.onend = () => {
    listening = false; btn.classList.remove('listening');
    document.getElementById('voiceIcon').className = 'fa-solid fa-microphone';
    document.getElementById('voiceBtnLabel').textContent = 'Voice Input';
  };
  recognition.onerror = () => { recognition.onend(); toast('Voice recognition error.', 'error'); };
}

function parseVoiceInput(text) {
  // e.g. "spent 500 on food", "travel expense 1200", "shopping 300 for clothes"
  const amountMatch = text.match(/(\d+(?:\.\d+)?)/);
  const amount = amountMatch ? amountMatch[1] : '';

  const catMap = { food:'Food', travel:'Travel', shopping:'Shopping', entertainment:'Entertainment',
                   bills:'Bills', health:'Health', other:'Other' };
  let foundCat = '';
  for (const [kw, cat] of Object.entries(catMap)) { if (text.includes(kw)) { foundCat = cat; break; } }

  // Title: remove numbers and common filler words, take remaining
  const titleRaw = text.replace(/\d+(\.\d+)?/g,'').replace(/\b(spent|expense|on|for|rs|rupees|inr)\b/g,'').trim();
  const title    = titleRaw.length > 2 ? titleRaw.charAt(0).toUpperCase() + titleRaw.slice(1) : (foundCat || 'Voice Expense');

  if (amount) document.getElementById('expAmount').value = amount;
  if (title)  document.getElementById('expTitle').value  = title;
  if (foundCat) selectCategory(foundCat);
  toast(`Voice parsed: "${text}"`, 'info');
}

/* ── GSAP Animations ────────────────────────────────────────── */
function initAnimations() {
  if (typeof gsap === 'undefined') return;
  // Sidebar nav items stagger
  gsap.from('.nav-item', { x: -30, opacity: 0, stagger: 0.06, duration: 0.5, ease: 'power2.out', delay: 0.1 });
  // Stat cards
  gsap.fromTo(
    '.stat-card',
    { y: 30 },
    { y: 0, visibility: 'visible', stagger: 0.08, duration: 0.55, ease: 'power2.out', delay: 0.25, clearProps: 'transform,visibility' }
  );
  // Dashboard cards
  gsap.from('.glass-card', { y: 20, opacity: 0, stagger: 0.06, duration: 0.5, ease: 'power2.out', delay: 0.35 });
}

/* ── Helpers ────────────────────────────────────────────────── */
function fmtDate(dateStr) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
}
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── Render All ─────────────────────────────────────────────── */
function renderAll() {
  renderDashboard();
  renderExpensesList();
  renderBudget();
  renderGoals();
}

/* ── Init ───────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  State.load();
  initTheme();
  initMobileSidebar();
  initTabs();
  initModal();
  initFilters();
  initBudget();
  initGoals();
  initCalendar();
  initVoice();
  initAnimations();

  document.getElementById('exportCsvBtn').addEventListener('click', exportCSV);
  document.getElementById('exportPdfBtn').addEventListener('click', exportPDF);

  renderAll();
  renderCalendar();
});

// Expose globals for inline onclick
window.openModal   = openModal;
window.deleteExpense = deleteExpense;
window.selectCalDay  = selectCalDay;
window.addToGoal   = addToGoal;
window.deleteGoal  = deleteGoal;
