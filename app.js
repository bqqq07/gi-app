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

// يظلل الكلمات المطابقة داخل العنوان
function highlight(text, words) {
  const box = el('span', 'title');
  if (!words.length) { box.textContent = text; return box; }
  const escaped = words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  text.split(new RegExp('(' + escaped.join('|') + ')', 'i'))
    .forEach((part, i) => part && box.append(i % 2 ? el('mark', '', part) : part));
  return box;
}

function row(item, words) {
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

  const body = el('span', 'body');
  body.append(el('span', 'num', item.number));
  if (!item.files.length) body.append(el('span', 'badge', 'بدون ملف'));
  body.append(highlight(item.title || '—', words));
  const meta = [item.org, item.date].filter(Boolean).join(' · ');
  if (meta) body.append(el('span', 'meta', meta));
  box.append(body);
  if (item.files.length) box.append(el('span', 'chev'));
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

let loading = true;
let problem = '';

function render() {
  const num = $('qNum').value, name = $('qName').value;
  // ما نعرض أي نتيجة إلا بعد ما يكتب المستخدم رقم أو حرف
  const searching = /[\p{L}\p{N}]/u.test(num + name);
  document.body.classList.toggle('searching', searching);
  const found = searching ? GI.search(all, num, name) : [];
  const words = name.toLowerCase().split(/\s+/).filter(Boolean);
  $('list').replaceChildren(...found.map(item => row(item, words)));
  const count = loading ? 'جاري التحميل…'
    : !all.length ? ''
    : !searching ? 'المتاح: ' + all.length
    : !found.length ? 'لا توجد نتائج'
    : 'النتائج: ' + found.length;
  $('status').textContent = [count, problem].filter(Boolean).join(' — ');
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

async function load() {
  $('retry').hidden = true;
  loading = true;
  problem = '';
  render();
  const [data, files] = await Promise.allSettled([getJson(DATA_URL), getJson(FILES_URL)]);
  loading = false;
  const noData = data.status === 'rejected', noFiles = files.status === 'rejected';
  const records = noData ? [] : data.value;
  const names = noFiles ? []
    : files.value.files.map(f => f.name.replace(/^\//, '')).filter(n => /\.pdf$/i.test(n));
  all = GI.buildList(records, names);
  problem = noData && noFiles ? 'تعذر تحميل البيانات. تأكد من الإنترنت.'
    : noData ? 'تعذر تحميل الأسماء'
    : noFiles ? 'تعذر تحميل قائمة الملفات' : '';
  $('retry').hidden = !problem;
  render();
}

$('qNum').addEventListener('input', render);
$('qName').addEventListener('input', render);
$('retry').onclick = load;
load();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
