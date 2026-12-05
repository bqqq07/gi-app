const DATA_URL = 'https://raw.githubusercontent.com/bqqq818/gi-data-repo/main/gi_data.json';
const FILES_URL = 'https://data.jsdelivr.com/v1/packages/gh/bqqq818/gipdf@main?structure=flat';
const PDF_BASE = 'https://github.com/bqqq818/gipdf/blob/main/';

const $ = id => document.getElementById(id);
let all = [];

const pdfUrl = name => PDF_BASE + encodeURIComponent(name);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function pdfLink(name, cls) {
  const a = el('a', cls);
  a.href = pdfUrl(name);
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function row(item) {
  const li = el('li');
  // الضغط يفتح الملف الأساسي (رقمه.pdf) مباشرة، ولو ما فيه أساسي وفيه أكثر من ملف نعرض الاختيار
  const main = item.files.length === 1 || item.files[0] === item.number + '.pdf' ? item.files[0] : null;
  let box;
  if (main) box = pdfLink(main, 'row');
  else if (item.files.length) {
    box = el('button', 'row');
    box.type = 'button';
    box.onclick = () => showVersions(item);
  } else box = el('div', 'row nofile');

  const top = el('div', 'top');
  top.append(el('span', 'num', item.number));
  if (!item.files.length) top.append(el('span', 'badge', 'بدون ملف'));
  box.append(top, el('div', 'title', item.title || '—'));
  const meta = [item.org, item.date].filter(Boolean).join(' · ');
  if (meta) box.append(el('div', 'meta', meta));
  li.append(box);

  if (item.files.length > 1) {
    const more = el('button', 'more', 'كل النسخ (' + item.files.length + ')');
    more.type = 'button';
    more.onclick = () => showVersions(item);
    li.append(more);
  }
  return li;
}

function showVersions(item) {
  $('vTitle').textContent = item.number;
  $('vList').replaceChildren(...item.files.map(name => {
    const a = pdfLink(name, 'version');
    a.textContent = name;
    return a;
  }));
  $('versions').showModal();
}

function render() {
  const found = GI.search(all, $('qNum').value, $('qName').value);
  $('list').replaceChildren(...found.map(row));
  $('status').textContent = !found.length ? 'لا توجد نتائج'
    : found.length === all.length ? all.length + ' GI'
    : found.length + ' من ' + all.length;
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

async function load() {
  $('retry').hidden = true;
  $('status').textContent = 'جاري التحميل…';
  const [data, files] = await Promise.allSettled([getJson(DATA_URL), getJson(FILES_URL)]);
  if (data.status === 'rejected' && files.status === 'rejected') {
    $('status').textContent = 'تعذر تحميل البيانات. تأكد من الإنترنت.';
    $('retry').hidden = false;
    return;
  }
  const records = data.status === 'fulfilled' ? data.value : [];
  const names = files.status === 'fulfilled'
    ? files.value.files.map(f => f.name.replace(/^\//, '')).filter(n => /\.pdf$/i.test(n))
    : [];
  all = GI.buildList(records, names);
  render();
  if (data.status === 'rejected' || files.status === 'rejected') {
    $('status').textContent += data.status === 'rejected' ? ' — تعذر تحميل الأسماء' : ' — تعذر تحميل قائمة الملفات';
    $('retry').hidden = false;
  }
}

$('qNum').addEventListener('input', render);
$('qName').addEventListener('input', render);
$('retry').onclick = load;
load();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
