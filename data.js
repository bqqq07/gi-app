// تجهيز البيانات والبحث (بدون أي اعتماد على المتصفح عشان نقدر نختبرها)
(function (root) {
  const KEYS = ['issue_date', 'title', 'organization', 'field', 'contact_person', 'contact_phone'];

  // الأرقام العربية والفاصلة العشرية العربية -> لاتيني
  function latin(s) {
    return String(s)
      .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660)
      .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x06f0)
      .replace(/[٫،,]/g, '.');
  }

  // "850.001" -> "0850.001" ، "0006_003" -> "0006.003" ، "GI.7.028" -> "0007.028"
  function normalizeNumber(raw) {
    const m = latin(raw).trim().match(/^(?:GI[\s._-]*)?(\d{1,4})[._](\d{3})(-\w+)?/i);
    return m ? m[1].padStart(4, '0') + '.' + m[2] + (m[3] || '') : null;
  }

  function clean(s) {
    return s.replace(/["{}]/g, '').replace(/\s+/g, ' ').replace(/^[\s,:]+|[\s,]+$/g, '');
  }

  // gi_data.json ناتج عن تقسيم خاطئ على الفواصل، فنلصق القيم ونقرأ من اسم كل مفتاح للي بعده
  function parseRecord(rec) {
    const line = Object.values(rec).join(',');
    const marks = KEYS
      .map(k => ({ k, m: line.match(new RegExp('"' + k + '"\\s*:')) }))
      .filter(x => x.m)
      .map(x => ({ k: x.k, at: x.m.index, end: x.m.index + x.m[0].length }))
      .sort((a, b) => a.at - b.at);
    const out = {};
    marks.forEach((x, i) => {
      out[x.k] = clean(line.slice(x.end, i + 1 < marks.length ? marks[i + 1].at : line.length));
    });
    const head = line.slice(0, marks.length ? marks[0].at : line.length);
    const number = normalizeNumber(clean(head).replace(/^GI_number\s*:\s*/, ''));
    // العنوان أحياناً بدون مفتاح "title": يكون هو النص بين التاريخ والمفتاح التالي
    if (!out.title && out.issue_date) {
      const parts = out.issue_date.match(/^([\d/.-]+)\s*"?\s*,\s*(.+)$/);
      if (parts) { out.issue_date = parts[1]; out.title = clean(parts[2]); }
    }
    return { number, title: out.title || '', date: out.issue_date || '', org: out.organization || '' };
  }

  function titleFromFile(name) {
    return name
      .replace(/\.pdf$/i, '')
      .replace(/^(?:GI[\s._-]*)?\d{1,4}[._]\d{3}(-\d+)?/i, '')
      .replace(/^[\s._-]+|\s+$/g, '')
      .replace(/ _ /g, ' & ');
  }

  // كل الأرقام: من ملف البيانات + أي PDF ما له سجل
  function buildList(records, files) {
    const map = new Map();
    for (const rec of records) {
      const r = parseRecord(rec);
      if (!r.number) continue;
      const old = map.get(r.number);
      if (!old) map.set(r.number, { ...r, files: [] });
      else for (const k of ['title', 'date', 'org']) if (!old[k]) old[k] = r[k];
    }
    for (const name of files) {
      const number = normalizeNumber(name) || name.replace(/\.pdf$/i, '').trim();
      let item = map.get(number);
      if (!item) map.set(number, (item = { number, title: '', date: '', org: '', files: [] }));
      item.files.push(name);
    }
    for (const item of map.values()) {
      // الملف الأساسي (اسمه هو الرقم بالضبط) أولاً
      item.files.sort((a, b) => (b === item.number + '.pdf') - (a === item.number + '.pdf') || a.localeCompare(b));
      if (!item.title) item.title = item.files.map(titleFromFile).find(Boolean) || '';
    }
    return [...map.values()].sort((a, b) => a.number.localeCompare(b.number));
  }

  function search(list, numberQuery, nameQuery) {
    const num = latin(numberQuery).replace(/gi/i, '').replace(/_/g, '.').replace(/\s/g, '');
    const words = nameQuery.toLowerCase().split(/\s+/).filter(Boolean);
    const bare = num.replace(/\./g, '');
    const exact = normalizeNumber(num);
    return list.filter(it => {
      if (num) {
        const n = it.number.toLowerCase();
        const hit = num.includes('.') ? ('.' + n).includes(num.toLowerCase()) || n.includes(num.toLowerCase())
          : n.replace(/\./g, '').includes(bare.toLowerCase());
        if (!hit) return false;
      }
      const t = it.title.toLowerCase();
      return words.every(w => t.includes(w));
    }).sort((a, b) => (b.number === exact) - (a.number === exact));
  }

  const api = { normalizeNumber, parseRecord, buildList, search };
  if (typeof module !== 'undefined') module.exports = api;
  else root.GI = api;
})(this);
