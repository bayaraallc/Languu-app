// Монгол тоог цифр болгох болон цифрийг үг болгох хэсэг
const MONGOLIAN_NUMBERS = {
  'тэг': 0, 'нэг': 1, 'нэгэн': 1, 'ганц': 1, 'хоёр': 2, 'хоёрыг': 2,
  'гурав': 3, 'гурван': 3, 'гурвыг': 3, 'дөрөв': 4, 'дөрвөн': 4, 'дөрвийг': 4,
  'тав': 5, 'таван': 5, 'тавыг': 5, 'тавиар': 50, 'зургаа': 6, 'зургаан': 6,
  'долоо': 7, 'долоон': 7, 'найм': 8, 'найман': 8, 'ес': 9, 'есөн': 9,
  'арав': 10, 'арван': 10, 'хорь': 20, 'хорин': 20, 'гуч': 30, 'гучин': 30,
  'дөч': 40, 'дөчин': 40, 'тавь': 50, 'тавин': 50, 'жар': 60, 'жаран': 60,
  'дал': 70, 'далан': 70, 'ная': 80, 'наян': 80, 'ер': 90, 'ерэн': 90
};

const MULTIPLIERS = {
  'зуу': 100, 'зуун': 100, 'зуугаар': 100,
  'мянга': 1000, 'мянган': 1000, 'мянгаар': 1000,
  'сая': 1000000, 'саяар': 1000000
};

function cleanWord(w) {
  return w.toLowerCase().replace(/[.,!?₮"«»]/g, '').trim();
}

function wordsToNumber(words) {
  if (!words || words.length === 0) return null;
  let total = 0;
  let current = 0;
  let foundAny = false;

  for (let i = 0; i < words.length; i++) {
    let w = cleanWord(words[i]);
    if (!w) continue;

    if (/^\d+$/.test(w)) {
      current += parseInt(w, 10);
      foundAny = true;
      continue;
    }

    let baseW = w.replace(/(аар|ээр|иар|өөр|ыг|ийг|д|т)$/, '');
    if (w === 'тавиар') baseW = 'тавь';
    if (w === 'гучаар') baseW = 'гуч';
    if (w === 'дөчөөр') baseW = 'дөч';
    if (w === 'жараар') baseW = 'жар';
    if (w === 'далаар') baseW = 'дал';
    if (w === 'наяар') baseW = 'ная';
    if (w === 'ерөөр') baseW = 'ер';
    if (w === 'зуугаар') baseW = 'зуу';
    if (w === 'мянгаар') baseW = 'мянга';

    if (MONGOLIAN_NUMBERS[w] !== undefined) {
      current += MONGOLIAN_NUMBERS[w];
      foundAny = true;
    } else if (MONGOLIAN_NUMBERS[baseW] !== undefined) {
      current += MONGOLIAN_NUMBERS[baseW];
      foundAny = true;
    } else if (MULTIPLIERS[w] !== undefined || MULTIPLIERS[baseW] !== undefined) {
      const mult = MULTIPLIERS[w] || MULTIPLIERS[baseW];
      if (mult === 1000 || mult === 1000000) {
        total += (current === 0 ? 1 : current) * mult;
        current = 0;
      } else {
        current = (current === 0 ? 1 : current) * mult;
      }
      foundAny = true;
    }
  }
  return foundAny ? total + current : null;
}

export function numberToWords(num) {
  if (num === null || num === undefined || isNaN(num)) return '';
  if (num === 0) return 'тэг';
  if (num < 0) return 'хасах ' + numberToWords(Math.abs(num));

  const ones = ['', 'нэг', 'хоёр', 'гурав', 'дөрөв', 'тав', 'зургаа', 'долоо', 'найм', 'ес'];
  const onesAttr = ['', 'нэг', 'хоёр', 'гурван', 'дөрвөн', 'таван', 'зургаан', 'долоон', 'найман', 'есөн'];
  const tens = ['', 'арав', 'хорь', 'гуч', 'дөч', 'тавь', 'жар', 'дал', 'ная', 'ер'];
  const tensAttr = ['', 'арван', 'хорин', 'гучин', 'дөчин', 'тавин', 'жаран', 'далан', 'наян', 'ерэн'];

  function under1000(n, isAttr) {
    let res = [];
    const h = Math.floor(n / 100);
    const rem = n % 100;
    if (h > 0) {
      res.push(h === 1 ? (isAttr || rem > 0 ? 'зуун' : 'зуу') : onesAttr[h] + (isAttr || rem > 0 ? ' зуун' : ' зуу'));
    }
    const t = Math.floor(rem / 10);
    const o = rem % 10;
    if (t > 0) {
      res.push(isAttr || o > 0 ? tensAttr[t] : tens[t]);
    }
    if (o > 0) {
      res.push(isAttr ? onesAttr[o] : ones[o]);
    }
    return res.join(' ');
  }

  let parts = [];
  const millions = Math.floor(num / 1000000);
  const thousands = Math.floor((num % 1000000) / 1000);
  const rest = num % 1000;

  if (millions > 0) {
    parts.push(under1000(millions, true) + ' сая');
  }
  if (thousands > 0) {
    const tWord = thousands === 1 ? 'нэг' : under1000(thousands, true);
    parts.push(tWord + (rest > 0 ? ' мянган' : ' мянга'));
  }
  if (rest > 0) {
    parts.push(under1000(rest, false));
  }
  return parts.join(' ').trim();
}

function extractNumberTokens(text) {
  const words = text.toLowerCase().replace(/[.,!?₮"«»]/g, ' ').split(/\s+/).filter(Boolean);
  const numWordsSet = new Set([
    ...Object.keys(MONGOLIAN_NUMBERS),
    ...Object.keys(MULTIPLIERS),
    'тавиар', 'гучаар', 'дөчөөр', 'жараар', 'далаар', 'наяар', 'ерөөр', 'зуугаар', 'мянгаар'
  ]);

  let isNumWord = (w) => {
    if (/^\d+$/.test(w)) return true;
    if (numWordsSet.has(w)) return true;
    let base = w.replace(/(аар|ээр|иар|өөр|ыг|ийг|д|т)$/, '');
    return numWordsSet.has(base);
  };

  const groups = [];
  let currentGroup = [];
  let startIdx = -1;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (isNumWord(w)) {
      if (currentGroup.length === 0) startIdx = i;
      currentGroup.push(w);
    } else {
      if (currentGroup.length > 0) {
        groups.push({ words: currentGroup, value: wordsToNumber(currentGroup), startIdx, endIdx: i - 1 });
        currentGroup = [];
      }
    }
  }
  if (currentGroup.length > 0) {
    groups.push({ words: currentGroup, value: wordsToNumber(currentGroup), startIdx, endIdx: words.length - 1 });
  }
  return { words, groups };
}

export function parseUtterance(rawText, knownProducts = []) {
  const text = rawText.toLowerCase().replace(/[.,!?₮"«»]/g, ' ').replace(/\s+/g, ' ').trim();

  if (/^(буцаа|устга|арилга)/.test(text)) {
    return { action: 'undo', rawText };
  }

  if (/^(үгүй|биш|андуураад|буруу)/.test(text)) {
    const { groups } = extractNumberTokens(text);
    const val = groups.length > 0 ? groups[0].value : null;
    return { action: 'correct_last', newValue: val, rawText };
  }

  if (/(хэд үлдсэн|үлдэгдэл хэд|үлдэгдэл нь хэд|хэд байгаа)/.test(text)) {
    let productName = text.replace(/(хэд үлдсэн|бэ|вэ|үлдэгдэл хэд|үлдэгдэл нь хэд|хэд байгаа|нь)/g, '').trim();
    return { action: 'check_stock', product: findBestProductName(productName, knownProducts), rawText };
  }

  if (text.includes('захиал')) {
    const { words, groups } = extractNumberTokens(text);
    const qty = groups.length > 0 ? groups[0].value : 1;
    let cleaned = text.replace(/захиалах|захиалъя|захиал/g, '').trim();
    if (groups.length > 0) {
      cleaned = words.filter((_, idx) => idx < groups[0].startIdx || idx > groups[0].endIdx)
                     .join(' ').replace(/захиалах|захиалъя|захиал/g, '').trim();
    }
    return { action: 'order', product: findBestProductName(cleaned, knownProducts), qty, rawText };
  }

  if (text.includes('кассанд') || text.includes('кассын тооллого')) {
    const { groups } = extractNumberTokens(text);
    const amount = groups.length > 0 ? groups[0].value : null;
    return { action: 'cash_count', amount, rawText };
  }

  const payment = /(дансаар|данс|карт|картаар|шилжүүл|хаан|голомт|qpay)/.test(text) ? 'данс' : 'бэлэн';

  if (/(өглөө|төллөө|зардал|унаанд|такси|түрээс|цалин|хоолонд|тог|ус)/.test(text) && !text.includes('авлаа')) {
    const { words, groups } = extractNumberTokens(text);
    const amount = groups.length > 0 ? groups[0].value : null;
    let desc = words.filter((_, idx) => groups.every(g => idx < g.startIdx || idx > g.endIdx))
                    .join(' ')
                    .replace(/(өглөө|төллөө|зардалд|зардал|бэлнээр|дансаар|данс|төгрөг|төг)/g, '').trim();
    desc = desc.replace(/(д|т)$/, '').trim() || 'Бусад зардал';
    return { action: 'expense', description: desc, amount, payment, rawText };
  }

  const isRestock = /(авлаа|татсан|татан авалт|ирлээ|нэмсэн)/.test(text);

  const partsByComma = rawText.split(/,| болон | ба /).map(s => s.trim()).filter(Boolean);
  if (partsByComma.length >= 2 && !isRestock) {
    const items = [];
    for (let part of partsByComma) {
      const pClean = part.toLowerCase().replace(/(зарлаа|бэлнээр|дансаар|данс|бэлэн|ш|ширхэг)/g, '').trim();
      if (!pClean) continue;
      const { words, groups } = extractNumberTokens(pClean);
      if (groups.length === 1 && words.length >= 2) {
        const nameWords = words.filter((_, idx) => idx < groups[0].startIdx || idx > groups[0].endIdx);
        const name = nameWords.join(' ').trim();
        if (name && groups[0].value <= 50) {
          items.push({ product: findBestProductName(name, knownProducts), qty: groups[0].value, price: null });
        }
      }
    }
    if (items.length >= 2) {
      return { action: 'sale_multi', items, payment, rawText };
    }
  }

  const { words, groups } = extractNumberTokens(text);
  let price = null;
  let qty = 1;

  if (groups.length === 2) {
    const g1 = groups[0];
    const g2 = groups[1];
    const g1HasPriceSuffix = g1.words.some(w => /(аар|ээр|иар|өөр|мянга|зуу|сая)/.test(w) && /(аар|ээр|иар|өөр)$/.test(w));
    const g2HasPriceSuffix = g2.words.some(w => /(аар|ээр|иар|өөр)$/.test(w));

    if (g1HasPriceSuffix && !g2HasPriceSuffix) {
      price = g1.value;
      qty = g2.value;
    } else if (g2HasPriceSuffix && !g1HasPriceSuffix) {
      qty = g1.value;
      price = g2.value;
    } else {
      if (g1.value >= g2.value && g1.value >= 100) {
        price = g1.value;
        qty = g2.value;
      } else {
        qty = g1.value;
        price = g2.value;
      }
    }
  } else if (groups.length === 1) {
    const g = groups[0];
    if (g.value >= 100 || g.words.some(w => /(аар|ээр|иар|өөр)$/.test(w))) {
      price = g.value;
      qty = 1;
    } else {
      qty = g.value;
    }
  }

  const removeWords = new Set(['зарлаа', 'авлаа', 'татсан', 'дансаар', 'данс', 'бэлнээр', 'бэлэн', 'ш', 'ширхэг', 'төгрөг', 'төг']);
  let nameWords = words.filter((w, idx) => {
    if (removeWords.has(w)) return false;
    return groups.every(g => idx < g.startIdx || idx > g.endIdx);
  });

  let productName = findBestProductName(nameWords.join(' ').trim(), knownProducts);

  return {
    action: isRestock ? 'restock' : 'sale',
    product: productName || 'Тодорхойгүй бараа',
    qty,
    price,
    payment,
    rawText
  };
}

function findBestProductName(name, knownProducts) {
  if (!name) return '';
  const clean = name.trim().toLowerCase();
  const exact = knownProducts.find(p => p.name.toLowerCase() === clean);
  if (exact) return exact.name;
  const partial = knownProducts.find(p => clean.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(clean));
  if (partial) return partial.name;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
