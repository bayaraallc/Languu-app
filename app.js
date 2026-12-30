import { parseUtterance, numberToWords } from './parser.js';

const STORAGE_KEY = 'languu_data_v1';

const defaultState = {
  products: [
    { name: 'Аяга', price: 500, cost: 300, stock: 60, lowThreshold: 10, image: '☕' },
    { name: 'Оймс', price: 6000, cost: 3500, stock: 25, lowThreshold: 5, image: '🧦' },
    { name: 'Бээлий', price: 12000, cost: 8000, stock: 10, lowThreshold: 3, image: '🧤' },
    { name: 'Халуун сав', price: 28000, cost: 20000, stock: 3, lowThreshold: 5, image: '🫖' }
  ],
  records: [],
  orders: [],
  cashBaseline: 0,
  cashBaselineTime: 0,
  lastCashCount: null,
  pendingQuestion: null
};

let state = loadState();
let currentPeriod = 'today';

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...defaultState, ...JSON.parse(saved) } : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

function updateOnlineStatus() {
  const el = document.getElementById('net-status');
  if (navigator.onLine) {
    el.textContent = 'Интернэттэй байна';
    el.className = 'status-bar';
  } else {
    el.textContent = 'Интернэтгүй байна (Офлайн горим)';
    el.className = 'status-bar offline';
  }
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
updateOnlineStatus();

function speak(text) {
  document.getElementById('mic-status').textContent = text;
  if ('speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'mn-MN';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }
}

document.querySelectorAll('nav.bottom-nav button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('nav.bottom-nav button').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
    renderAll();
  });
});

document.querySelectorAll('.period-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentPeriod = btn.dataset.period;
    renderReport();
  });
});

function handleCommand(rawText) {
  if (!rawText || !rawText.trim()) return;
  const parsed = parseUtterance(rawText, state.products);

  if (state.pendingQuestion && parsed.action !== 'correct_last' && parsed.action !== 'undo') {
    const prevRec = state.records.find(r => r.id === state.pendingQuestion.recordId);
    if (prevRec) prevRec.needsReview = true;
    state.pendingQuestion = null;
  }

  if (parsed.action === 'undo') {
    const removed = state.records.pop();
    if (!removed) {
      speak('Буцаах бичилт алга байна.');
      return;
    }
    reverseInventory(removed);
    saveState();
    speak('Сүүлийн бичилтийг буцаалаа.');
    renderAll();
    return;
  }

  if (parsed.action === 'correct_last') {
    const last = state.records[state.records.length - 1];
    if (!last || !parsed.newValue) {
      speak('Засах утга ойлгогдсонгүй.');
      return;
    }
    reverseInventory(last);
    if (last.type === 'sale' || last.type === 'restock') {
      last.qty = parsed.newValue;
      last.needsReview = false;
      applyInventory(last);
      speak(`Заслаа. ${last.product} ${numberToWords(last.qty)} ширхэгээр бүртгэлээ.`);
    }
    state.pendingQuestion = null;
    saveState();
    renderAll();
    return;
  }

  if (parsed.action === 'check_stock') {
    const p = state.products.find(x => x.name.toLowerCase() === parsed.product.toLowerCase());
    if (!p) {
      speak(`${parsed.product} бүртгэлгүй байна.`);
    } else {
      speak(`${p.name} ${numberToWords(p.stock)} ширхэг үлдсэн байна.`);
    }
    return;
  }

  if (parsed.action === 'order') {
    state.orders.push({ id: Date.now(), product: parsed.product, qty: parsed.qty, time: Date.now() });
    saveState();
    speak(`${parsed.product} ${numberToWords(parsed.qty)} ширхэгийг захиалах жагсаалтад нэмлээ.`);
    renderAll();
    return;
  }

  if (parsed.action === 'cash_count') {
    state.lastCashCount = parsed.amount;
    state.cashBaseline = parsed.amount;
    state.cashBaselineTime = Date.now();
    state.records.push({
      id: Date.now(),
      type: 'cash_count',
      amount: parsed.amount,
      rawText,
      time: Date.now()
    });
    saveState();
    speak(`Кассын тооллого ${numberToWords(parsed.amount)} төгрөгөөр бүртгэлээ.`);
    renderAll();
    return;
  }

  if (parsed.action === 'expense') {
    const rec = {
      id: Date.now(),
      type: 'expense',
      description: parsed.description,
      amount: parsed.amount || 0,
      payment: parsed.payment,
      rawText,
      time: Date.now()
    };
    state.records.push(rec);
    saveState();
    speak(`${rec.description} зардалд ${numberToWords(rec.amount)} төгрөг бүртгэлээ.`);
    renderAll();
    return;
  }

  if (parsed.action === 'sale_multi') {
    let spokenParts = [];
    for (let item of parsed.items) {
      const p = state.products.find(x => x.name.toLowerCase() === item.product.toLowerCase());
      const unitPrice = item.price || (p ? p.price : 0);
      const rec = {
        id: Date.now() + Math.random(),
        type: 'sale',
        product: item.product,
        qty: item.qty,
        price: unitPrice,
        cost: p ? p.cost : 0,
        payment: parsed.payment,
        needsReview: !p || unitPrice === 0,
        rawText,
        time: Date.now()
      };
      state.records.push(rec);
      applyInventory(rec);
      spokenParts.push(`${item.product} ${numberToWords(item.qty)} ширхэг`);
    }
    saveState();
    speak(`${spokenParts.join(', ')} ${parsed.payment}ээр бүртгэлээ.`);
    renderAll();
    return;
  }

  if (parsed.action === 'sale' || parsed.action === 'restock') {
    let p = state.products.find(x => x.name.toLowerCase() === parsed.product.toLowerCase());
    let warnings = [];
    let unitPrice = parsed.price;

    if (!p && parsed.action === 'sale') {
      warnings.push('Бүртгэлгүй бараа');
      p = { name: parsed.product, price: unitPrice || 0, cost: 0, stock: 0, lowThreshold: 5, image: '📦' };
      state.products.push(p);
    } else if (!p && parsed.action === 'restock') {
      p = { name: parsed.product, price: 0, cost: unitPrice || 0, stock: 0, lowThreshold: 5, image: '📦' };
      state.products.push(p);
    }

    if (unitPrice === null) {
      unitPrice = parsed.action === 'sale' ? p.price : p.cost;
    }

    if (!unitPrice || unitPrice <= 0) {
      warnings.push('Үнэ мэдэгдэхгүй');
    } else if (parsed.action === 'sale' && p.price > 0 && (unitPrice > p.price * 3 || unitPrice < p.price / 3)) {
      warnings.push(`Үнэ ердийнхөөс гурав дахинаас илүү зөрсөн (ердийн үнэ ${numberToWords(p.price)} төгрөг)`);
    }

    if (parsed.action === 'sale' && parsed.qty > p.stock) {
      warnings.push(`Үлдэгдлээс олон (${numberToWords(p.stock)} ширхэг үлдсэн)`);
    }

    const rec = {
      id: Date.now(),
      type: parsed.action,
      product: p.name,
      qty: parsed.qty,
      price: unitPrice || 0,
      cost: parsed.action === 'restock' ? (unitPrice || p.cost) : p.cost,
      payment: parsed.payment,
      needsReview: warnings.length > 0,
      reason: warnings.join(', '),
      rawText,
      time: Date.now()
    };

    state.records.push(rec);
    applyInventory(rec);

    if (warnings.length > 0) {
      state.pendingQuestion = { recordId: rec.id, text: `${rec.product}: ${warnings.join(', ')}. Зөв үү?` };
      speak(`${rec.product} ${numberToWords(rec.qty)} ширхэг, ${numberToWords(rec.price)} төгрөгөөр бүртгэлээ. Анхаар: ${warnings.join(', ')}.`);
    } else {
      const actionWord = rec.type === 'sale' ? 'бүртгэлээ' : 'татан авалтаар бүртгэлээ';
      speak(`${rec.product} ${numberToWords(rec.qty)} ширхэг, ${numberToWords(rec.price)} төгрөгөөр ${actionWord}.`);
    }

    saveState();
    renderAll();
  }
}

function applyInventory(rec) {
  const p = state.products.find(x => x.name === rec.product);
  if (!p) return;
  if (rec.type === 'sale') p.stock -= rec.qty;
  if (rec.type === 'restock') {
    p.stock += rec.qty;
    if (rec.price > 0) p.cost = rec.price;
  }
}

function reverseInventory(rec) {
  const p = state.products.find(x => x.name === rec.product);
  if (!p) return;
  if (rec.type === 'sale') p.stock += rec.qty;
  if (rec.type === 'restock') p.stock -= rec.qty;
}

let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;

const micBtn = document.getElementById('mic-btn');
micBtn.addEventListener('click', async () => {
  if (!isRecording) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];
      mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
      mediaRecorder.onstop = async () => {
        const blob = new Blob(audioChunks, { type: 'audio/webm' });
        stream.getTracks().forEach(t => t.stop());
        if (!navigator.onLine) {
          speak('Интернэтгүй тул дууг бичвэр болгох боломжгүй байна. Доор бичиж бүртгэнэ үү.');
          return;
        }
        document.getElementById('mic-status').textContent = 'Боловсруулж байна...';
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          const base64 = reader.result.split(',')[1];
          try {
            const res = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || 'audio/webm' })
            });
            const data = await res.json();
            if (data.text) {
              handleCommand(data.text);
            } else {
              speak('Яриа сонсогдсонгүй.');
            }
          } catch {
            speak('Сервертэй холбогдож чадсангүй.');
          }
        };
      };
      mediaRecorder.start();
      isRecording = true;
      micBtn.classList.add('recording');
      document.getElementById('mic-status').textContent = 'Сонсож байна... Дуусахаар дахин дарна уу';
    } catch {
      speak('Микрофоны зөвшөөрөл өгнө үү.');
    }
  } else {
    mediaRecorder.stop();
    isRecording = false;
    micBtn.classList.remove('recording');
  }
});

document.getElementById('send-text-btn').addEventListener('click', () => {
  const input = document.getElementById('text-command');
  handleCommand(input.value);
  input.value = '';
});
document.getElementById('text-command').addEventListener('keypress', e => {
  if (e.key === 'Enter') {
    handleCommand(e.target.value);
    e.target.value = '';
  }
});

document.getElementById('export-btn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `languu-noots-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
});

document.getElementById('import-file').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      state = JSON.parse(reader.result);
      saveState();
      renderAll();
      alert('Нөөцийг амжилттай сэргээлээ!');
    } catch {
      alert('Файлын бүтэц буруу байна.');
    }
  };
  reader.readAsText(file);
});

function formatMNT(n) {
  return (n || 0).toLocaleString('mn-MN') + '₮';
}

function renderAll() {
  const pq = document.getElementById('pending-question');
  if (state.pendingQuestion) {
    pq.style.display = 'block';
    pq.textContent = '⚠️ ' + state.pendingQuestion.text;
  } else {
    pq.style.display = 'none';
  }

  const last = state.records[state.records.length - 1];
  const lastCard = document.getElementById('last-entry-card');
  if (last) {
    lastCard.className = last.needsReview ? 'card last-card review' : 'card last-card';
    if (last.type === 'sale' || last.type === 'restock') {
      document.getElementById('last-entry-text').textContent =
        `${last.product} ${last.qty} ш — ${formatMNT(last.price)}`;
      document.getElementById('last-entry-sub').textContent =
        `${last.type === 'sale' ? 'Борлуулалт' : 'Татан авалт'} • ${last.payment}${last.needsReview ? ' • ШАЛГАХ' : ''}`;
    } else if (last.type === 'expense') {
      document.getElementById('last-entry-text').textContent = `Зардал: ${last.description} — ${formatMNT(last.amount)}`;
      document.getElementById('last-entry-sub').textContent = last.payment;
    } else if (last.type === 'cash_count') {
      document.getElementById('last-entry-text').textContent = `Кассын тооллого: ${formatMNT(last.amount)}`;
      document.getElementById('last-entry-sub').textContent = '';
    }
  }

  const startOfDay = new Date().setHours(0,0,0,0);
  const todayRecs = state.records.filter(r => r.time >= startOfDay).reverse();
  const listEl = document.getElementById('today-list');
  listEl.innerHTML = todayRecs.length ? todayRecs.map(r => {
    let badge = '', title = '', val = '';
    if (r.type === 'sale') { badge = '<span class="badge badge-sale">Зарсан</span>'; title = `${r.product} (${r.qty} ш)`; val = formatMNT(r.qty * r.price); }
    if (r.type === 'restock') { badge = '<span class="badge badge-restock">Авсан</span>'; title = `${r.product} (${r.qty} ш)`; val = formatMNT(r.qty * r.price); }
    if (r.type === 'expense') { badge = '<span class="badge badge-expense">Зардал</span>'; title = r.description; val = formatMNT(r.amount); }
    if (r.type === 'cash_count') { badge = '<span class="badge">Касс</span>'; title = 'Тооллого'; val = formatMNT(r.amount); }
    if (r.needsReview) badge += ' <span class="badge badge-review">Шалгах</span>';
    return `<div class="record-item"><div>${badge} <strong>${title}</strong></div><div>${val}</div></div>`;
  }).join('') : '<div style="color:#718096;">Өнөөдөр бичилт алга</div>';

  const lowItems = state.products.filter(p => p.stock <= p.lowThreshold);
  const lowEl = document.getElementById('low-stock-alert');
  if (lowItems.length) {
    lowEl.style.display = 'block';
    lowEl.textContent = '⚠️ Дуусаж байгаа: ' + lowItems.map(p => `${p.name} (${p.stock} ш)`).join(', ');
  } else {
    lowEl.style.display = 'none';
  }

  document.getElementById('order-list').innerHTML = state.orders.length
    ? state.orders.map(o => `<div>• ${o.product} — ${o.qty} ш</div>`).join('')
    : 'Хоосон байна';

  document.getElementById('product-list').innerHTML = state.products.map(p => `
    <div class="card product-card">
      <div class="product-img">${p.image || '📦'}</div>
      <div style="flex:1;">
        <div style="font-weight:bold;font-size:1.05rem;">${p.name}</div>
        <div style="font-size:0.9rem;color:#4a5568;">Үнэ: ${formatMNT(p.price)} | Өртөг: ${formatMNT(p.cost)}</div>
      </div>
      <div style="text-align:right;">
        <div class="${p.stock <= p.lowThreshold ? 'low-stock' : ''}" style="font-size:1.1rem;font-weight:bold;">${p.stock} ш</div>
        <div style="font-size:0.75rem;color:#718096;">үлдэгдэл</div>
      </div>
    </div>
  `).join('');

  renderReport();
}

function renderReport() {
  const now = new Date();
  let since = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (currentPeriod === 'week') since -= 6 * 86400000;
  if (currentPeriod === 'month') since = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const recs = state.records.filter(r => r.time >= since);
  let sales = 0, cogs = 0, expense = 0;

  recs.forEach(r => {
    if (r.type === 'sale') {
      sales += r.qty * r.price;
      cogs += r.qty * (r.cost || 0);
    } else if (r.type === 'expense') {
      expense += r.amount;
    }
  });

  const profit = sales - cogs - expense;

  let expectedCash = state.cashBaseline || 0;
  state.records.filter(r => r.time > state.cashBaselineTime).forEach(r => {
    if (r.type === 'sale' && r.payment === 'бэлэн') expectedCash += r.qty * r.price;
    if (r.type === 'expense' && r.payment === 'бэлэн') expectedCash -= r.amount;
    if (r.type === 'restock' && r.payment === 'бэлэн') expectedCash -= r.qty * r.price;
  });

  const cashDiff = state.lastCashCount !== null ? (state.lastCashCount - expectedCash) : 0;

  document.getElementById('rep-sales').textContent = formatMNT(sales);
  document.getElementById('rep-cogs').textContent = formatMNT(cogs);
  document.getElementById('rep-expense').textContent = formatMNT(expense);
  document.getElementById('rep-profit').textContent = formatMNT(profit);
  document.getElementById('rep-expected-cash').textContent = formatMNT(expectedCash);
  document.getElementById('rep-cash-diff').textContent = formatMNT(cashDiff);

  const reviewRecs = state.records.filter(r => r.needsReview);
  document.getElementById('review-list').innerHTML = reviewRecs.length
    ? reviewRecs.map(r => `<div class="record-item"><div><strong>${r.product || r.description}</strong><div style="font-size:0.8rem;color:#b45309;">${r.reason || r.rawText}</div></div></div>`).join('')
    : 'Шалгах зүйл алга';
}

renderAll();
