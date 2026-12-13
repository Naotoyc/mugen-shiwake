'use strict';
// 論点別の静的解説ページ・sitemap.xml・robots.txt を questions.js から生成する。
//   node build.js
// 出力: topics/index.html, topics/<slug>/index.html, sitemap.xml, robots.txt
// 生成物はコミットする（GitHub Pages はビルドを走らせないため）。

const fs   = require('fs');
const path = require('path');
const { QUESTION_TEMPLATES } = require('./questions.js');
const { AFFILIATES } = require('./affiliates.js');
const { TOPIC_CONTENT } = require('./topics-content.js');
const { COMPARE_CONTENT } = require('./compare-content.js');

const crypto = require('crypto');
// キャッシュ対策: アセット内容のハッシュを ?v= に付ける（index.html / about.html にも書き戻す）
const ASSET_V = crypto.createHash('sha1').update(Buffer.concat(
  ['style.css', 'topics.css', 'script.js', 'affiliates.js', 'questions.js', 'mock.js'].map(f => fs.readFileSync(path.join(__dirname, f)))
)).digest('hex').slice(0, 8);
const SITE_URL   = 'https://naotoyc.github.io/mugen-shiwake/';
const SITE_NAME  = '無限仕訳';
const GA_ID      = 'G-Y078QDMH2J';
const OGP_IMAGE  = SITE_URL + 'mugen-shiwake-ogp.png';
const OUT_DIR    = path.join(__dirname, 'topics');
const BUILD_DATE = new Date().toISOString().slice(0, 10);

// 論点名 → URLスラッグ。新しい論点を questions.js に足したらここにも足す（無いとビルドが止まる）。
const SLUGS = {
  '仕訳の基本': 'shiwake-kihon',
  '現金': 'genkin',
  '普通預金': 'futsu-yokin',
  '当座預金': 'toza-yokin',
  '小口現金': 'koguchi-genkin',
  '現金過不足': 'genkin-kafusoku',
  '売掛金': 'urikakekin',
  '買掛金': 'kaikakekin',
  '売上': 'uriage',
  '仕入': 'shiire',
  'クレジット売掛金': 'credit-urikakekin',
  '受取手形': 'uketori-tegata',
  '支払手形': 'shiharai-tegata',
  '電子記録債権': 'denshi-kiroku-saiken',
  '電子記録債務': 'denshi-kiroku-saimu',
  '前払金': 'maebaraikin',
  '前受金': 'maeukekin',
  '未収入金': 'mishunyukin',
  '未払金': 'miharaikin',
  '仮払金': 'karibaraikin',
  '仮受金': 'kariukekin',
  '立替金': 'tatekaekin',
  '預り金': 'azukarikin',
  '借入金': 'kariirekin',
  '備品': 'bihin',
  '消耗品費': 'shomohinhi',
  '消耗品': 'shomohin',
  '旅費交通費': 'ryohi-kotsuhi',
  '通信費': 'tsushinhi',
  '租税公課': 'sozei-koka',
  '発送費': 'hassohi',
  '給料': 'kyuryo',
  '修繕費': 'shuzenhi',
  '保険料': 'hokenryo',
  '支払家賃': 'shiharai-yachin',
  '受取家賃': 'uketori-yachin',
  '貸倒引当金繰入': 'kashidaore-hikiatekin-kuriire',
  '貸倒引当金戻入': 'kashidaore-hikiatekin-modoshiire',
  '貸倒損失': 'kashidaore-sonshitsu',
  '償却債権取立益': 'shokyaku-saiken-toritateeki',
  '減価償却費': 'genka-shokyakuhi',
  '固定資産売却益': 'kotei-shisan-baikyakueki',
  '損益振替': 'soneki-furikae',
  '繰越利益剰余金': 'kurikoshi-rieki-joyokin',
  '資本金': 'shihonkin',
  '消費税': 'shohizei',
  '法人税等': 'hojinzei-to',
  '貯蔵品': 'chozohin',
  '前払費用': 'maebarai-hiyo',
  '未払費用': 'miharai-hiyo',
  '未収収益': 'mishu-shueki',
  '前受収益': 'maeuke-shueki',
  '差入保証金': 'sashiire-hoshokin',
  '受取商品券': 'uketori-shohinken',
  '訂正仕訳': 'teisei-shiwake',
};

// script.js の classifyDifficulty と同じ基準
const HARD_TOPICS = new Set([
  '減価償却費', '貸倒引当金繰入', '貸倒引当金戻入', '貸倒損失', '消費税',
  'クレジット売掛金', '固定資産売却益', '固定資産売却損', '損益振替', '訂正仕訳',
  '法人税等', '貯蔵品', '差入保証金', '受取商品券', '償却債権取立益', '現金過不足',
]);
const DIFF_LABEL = { basic: '基礎', standard: '標準', hard: '試験' };

// 例題は毎回同じ内容にする（差分ノイズを出さない）。
// 金額は 2・3・4・5・6・12 で割り切れる 60,000 の倍数から id で選ぶ。
const AMOUNTS = [60000, 120000, 180000, 240000, 300000];
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sample(tmpl) {
  const origRandom = Math.random;
  Math.random = seededRandom(tmpl.id * 7919 + 1);
  try {
    const amt = AMOUNTS[tmpl.id % AMOUNTS.length];
    return tmpl.generate.length > 0 ? tmpl.generate(amt) : tmpl.generate();
  } finally {
    Math.random = origRandom;
  }
}
function difficultyOf(tmpl, s) {
  if (tmpl.topic === '仕訳の基本') return 'basic';
  const compound = s.debit.length >= 2 || s.credit.length >= 2;
  return (HARD_TOPICS.has(tmpl.topic) || compound || tmpl.generate.length === 0) ? 'hard' : 'standard';
}

const esc = str => String(str)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const yen = n => n.toLocaleString('ja-JP');

// 「AIに質問」: 問題・正解・解説を載せたプロンプトを外部AIに渡す（API費用ゼロ）。
// script.js の buildAiPrompt / AI_LINKS と同じ形式にしておく。
const AI_LINKS = {
  chatgpt: { label: 'ChatGPT', base: 'https://chatgpt.com/?q=' },
  claude:  { label: 'Claude',  base: 'https://claude.ai/new?q=' },
};
function buildAiPrompt(q) {
  const line = e => `${e.account} ${yen(e.amount)}`;
  return [
    '簿記3級の仕訳問題について質問です。借方・貸方の増減の考え方から、初心者にも分かるように説明してください。',
    '', '【問題】', q.question,
    '', '【正解の仕訳】',
    '借方: ' + q.debit.map(line).join(' ／ '),
    '貸方: ' + q.credit.map(line).join(' ／ '),
    '', '【解説】', q.explanation,
    '', '【質問】', '（ここに聞きたいことを書いてください。例: なぜこの科目が借方になるのか？）',
  ].join('\n');
}
// 教材・講座（アフィリエイト）。url が入っている項目だけ出す。無ければブロックごと出さない。
function affiliateBlock(heading, place) {
  const items = AFFILIATES.filter(a => a.url);
  if (items.length === 0) return '';
  return `
    <section class="promo" aria-label="教材・講座（PR）">
      <div class="promo-head promo-head-slim">
        <span class="pr-tag">PR</span>
      </div>
      <ul class="promo-list">
        ${items.map(a => promoItemHtml(a, place, esc)).join('\n        ')}
      </ul>
    </section>`;
}

function promoItemHtml(a, place, esc) {
  const attrs = `href="${esc(a.url)}" target="_blank" rel="sponsored noopener" data-aff="${esc(a.id)}" data-kind="${esc(a.kind)}" data-place="${esc(place)}"`;
  const micro = a.micro ? `<div class="promo-micro">${esc(a.micro)}</div>` : '';
  const banner = a.img ? `<li class="promo-banner">${a.display === 'banner' ? micro : ''}<a ${attrs}><img src="${esc(a.img)}" alt="${esc(a.label)}" width="${a.imgWidth || ''}" height="${a.imgHeight || ''}" loading="lazy"></a></li>` : '';
  const pixel = a.pixel ? `<img src="${esc(a.pixel)}" width="1" height="1" alt="" aria-hidden="true" class="promo-pixel">` : '';
  const button = `<li class="promo-btn-wrap">${micro}<a class="promo-btn" ${attrs}>${esc(a.cta || a.label)}</a>${pixel}</li>`;
  if (a.display === 'both') return banner + button;
  if (a.display === 'button') return button;
  if (a.display === 'banner' && banner) return banner;
  return `<li><a ${attrs}><span class="promo-label">${esc(a.label)}</span><span class="promo-lead">${esc(a.lead || '')}</span></a></li>`;
}

function askAiBlock(q, topic) {
  const prompt = buildAiPrompt(q);
  const enc = encodeURIComponent(prompt);
  return `<div class="ask-ai">
        <div class="ask-ai-label">この問題をAIに質問する（問題文つきで開きます）</div>
        <div class="ask-ai-row">
          ${Object.entries(AI_LINKS).map(([k, v]) =>
            `<a class="ask-ai-btn" data-provider="${k}" data-topic="${esc(topic)}" target="_blank" rel="noopener" href="${v.base}${enc}">${v.label}</a>`).join('\n          ')}
          <button class="ask-ai-btn" type="button" data-copy="${esc(prompt)}" data-topic="${esc(topic)}">質問文をコピー</button>
        </div>
      </div>`;
}

// ── データ集計 ──
const topics = new Map(); // topic → { templates: [], examples: [] }
for (const t of QUESTION_TEMPLATES) {
  if (!SLUGS[t.topic]) throw new Error(`SLUGS に未登録の論点: ${t.topic}`);
  if (!topics.has(t.topic)) topics.set(t.topic, { templates: [], examples: [] });
  const s = sample(t);
  topics.get(t.topic).templates.push(t);
  topics.get(t.topic).examples.push({ ...s, id: t.id, difficulty: difficultyOf(t, s) });
}
const topicNames = [...topics.keys()].sort((a, b) => a.localeCompare(b, 'ja'));

function relatedTopics(name) {
  const count = new Map();
  for (const t of topics.get(name).templates) {
    for (const tag of t.tags || []) {
      if (tag !== name && topics.has(tag)) count.set(tag, (count.get(tag) || 0) + 1);
    }
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n]) => n);
}
function overallDifficulty(examples) {
  const n = examples.filter(e => e.difficulty === 'hard').length;
  if (n === examples.length) return '試験レベル';
  if (n === 0) return examples[0].difficulty === 'basic' ? '基礎レベル' : '標準レベル';
  return '標準〜試験レベル';
}

// ── HTML 部品 ──
function siteNav(cssPrefix, current, appHref) {
  const cls = k => `class="site-nav-tab${current === k ? ' is-current' : ''}"${current === k ? ' aria-current="page"' : ''}`;
  return `<nav class="site-nav" aria-label="メイン">
    <a ${cls('app')} href="${appHref || cssPrefix}">練習する</a>
    <a ${cls('mock')} href="${cssPrefix}mock/">模擬試験</a>
    <a ${cls('topics')} href="${cssPrefix}topics/">論点解説</a>
    <a ${cls('story')} href="${cssPrefix}story/">体験記</a>
  </nav>`;
}
function head({ title, description, canonical, jsonLd, cssPrefix, current, appHref }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${OGP_IMAGE}">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${OGP_IMAGE}">
  <meta name="theme-color" content="#2563eb" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#1e293b" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="${cssPrefix}favicon.svg" type="image/svg+xml">
  <link rel="icon" href="${cssPrefix}favicon-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="${cssPrefix}apple-touch-icon.png">
  <link rel="manifest" href="${cssPrefix}site.webmanifest">
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    // localhost・127.0.0.1・file: のプレビューでは GA4 を読み込まない（本番の集計に混ざるのを防ぐ）
    var __mugenMeasure = location.protocol !== 'file:' && !/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(location.hostname);
    if (__mugenMeasure) { var __ga = document.createElement('script'); __ga.async = true; __ga.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_ID}'; document.head.appendChild(__ga); }
    // 内部アクセス除外: 一度 ?internal=1 で開いた端末は以後 traffic_type=internal を送る（?internal=0 で解除）
    (function () {
      try {
        var q = new URLSearchParams(location.search).get('internal');
        if (q === '1') localStorage.setItem('mugen_internal', '1');
        if (q === '0') localStorage.removeItem('mugen_internal');
        window.__mugenInternal = localStorage.getItem('mugen_internal') === '1';
      } catch (e) { window.__mugenInternal = false; }
      if (window.__mugenInternal) document.documentElement.setAttribute('data-internal', '1');
    })();
    gtag('js', new Date());
    gtag('config', '${GA_ID}', window.__mugenInternal ? { traffic_type: 'internal' } : {});
  </script>
  <link rel="stylesheet" href="${cssPrefix}style.css?v=${ASSET_V}">
  <link rel="stylesheet" href="${cssPrefix}topics.css?v=${ASSET_V}">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
<!-- このファイルは build.js が生成します。直接編集しないでください。 -->
<header>
  <a class="site-title" href="${cssPrefix}">${SITE_NAME}</a>
  <div class="site-subtitle">簿記3級 第1問対策 — 論点別の例題と解説</div>
  ${siteNav(cssPrefix, current, appHref)}
  <p class="site-disclosure">当サイトにはアフィリエイト広告が含まれます</p>
</header>
<div class="container">
`;
}
function foot(cssPrefix) {
  return `
  <footer>
    <p><a href="${cssPrefix}">${SITE_NAME}</a> ｜ <a href="${cssPrefix}topics/">論点一覧</a> ｜ <a href="${cssPrefix}story/">合格体験記</a> ｜ <a href="${cssPrefix}about.html">運営者情報</a></p>
    <p style="margin-top:4px">問題は学習用に作成したオリジナルです</p>
  </footer>
</div>
<script>
(function () {
  function track(name, params) {
    try { if (typeof gtag === 'function') gtag('event', name, params || {}); } catch (e) { /* noop */ }
  }
  document.querySelectorAll('.ask-ai-btn[data-provider]').forEach(function (a) {
    a.addEventListener('click', function () {
      track('ask_ai', { provider: a.dataset.provider, topic: a.dataset.topic, source: 'topic_page' });
    });
  });
  document.querySelectorAll('.ask-ai-btn[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var label = b.textContent;
      navigator.clipboard.writeText(b.dataset.copy).then(function () {
        b.textContent = 'コピーしました';
        setTimeout(function () { b.textContent = label; }, 1500);
      });
      track('ask_ai', { provider: 'copy', topic: b.dataset.topic, source: 'topic_page' });
    });
  });
  document.querySelectorAll('a.cta, .site-nav-tab[href*="?topic="]').forEach(function (a) {
    a.addEventListener('click', function () { track('topic_page_to_app', { href: a.getAttribute('href') }); });
  });
  document.querySelectorAll('.promo a[data-aff]').forEach(function (a) {
    a.addEventListener('click', function () {
      track('affiliate_click', { id: a.dataset.aff, kind: a.dataset.kind, place: a.dataset.place });
    });
  });
  // 教材カードが画面に入ったら1回だけ記録する（論点・違い・体験記・模擬試験のページ。アプリ側は script.js）
  if ('IntersectionObserver' in window) {
    document.querySelectorAll('.promo').forEach(function (sec) {
      var a = sec.querySelector('a[data-aff]');
      if (!a) return;
      var io = new IntersectionObserver(function (entries) {
        if (!entries.some(function (e) { return e.isIntersecting; })) return;
        io.disconnect();
        track('affiliate_view', { place: a.dataset.place });
      }, { threshold: 0.5 });
      io.observe(sec);
    });
  }
})();
</script>
</body>
</html>
`;
}
function breadcrumbs(items) {
  return `<nav class="crumbs" aria-label="パンくず">${
    items.map((it, i) => it.href
      ? `<a href="${it.href}">${esc(it.name)}</a>`
      : `<span aria-current="page">${esc(it.name)}</span>`
    ).join('<span class="crumb-sep">›</span>')
  }</nav>`;
}
function breadcrumbJsonLd(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem', position: i + 1, name: it.name, ...(it.url ? { item: it.url } : {}),
    })),
  };
}
function journalTable(ex) {
  const rows = Math.max(ex.debit.length, ex.credit.length);
  let body = '';
  for (let i = 0; i < rows; i++) {
    const d = ex.debit[i], c = ex.credit[i];
    body += `<tr>
      <td class="debit-account">${d ? esc(d.account) : ''}</td>
      <td class="debit-amount">${d ? yen(d.amount) : ''}</td>
      <td class="credit-account">${c ? esc(c.account) : ''}</td>
      <td class="credit-amount">${c ? yen(c.amount) : ''}</td>
    </tr>`;
  }
  return `<div class="journal-wrapper">
    <table class="journal-table" aria-label="仕訳">
      <thead><tr><th scope="col">借方 科目</th><th scope="col">借方 金額</th><th scope="col">貸方 科目</th><th scope="col">貸方 金額</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>`;
}

// ── 論点ページ ──
function topicPage(name) {
  const { examples } = topics.get(name);
  const slug  = SLUGS[name];
  const url   = `${SITE_URL}topics/${slug}/`;
  const n     = examples.length;
  const level = overallDifficulty(examples);
  const guide = TOPIC_CONTENT[name];
  const titleHead = (guide && guide.titleHead) || `${name}の仕訳`;
  const title = `${titleHead}｜簿記3級 例題${n}問と解説【${SITE_NAME}】`;
  const description = guide
    ? `簿記3級「${name}」の仕訳を解説。${guide.lead}例題${n}問と無料の練習アプリ付きです。`
    : `簿記3級「${name}」の仕訳を例題${n}問で解説。借方・貸方の考え方を1問ずつ確認できます（${level}）。無料アプリで同じ論点を無限に反復練習できます。`;
  const crumbs = [
    { name: SITE_NAME, href: '../../', url: SITE_URL },
    { name: '論点一覧', href: '../', url: `${SITE_URL}topics/` },
    { name, url },
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: title,
        description,
        inLanguage: 'ja',
        isAccessibleForFree: true,
        dateModified: BUILD_DATE,
        mainEntityOfPage: url,
        about: { '@type': 'Thing', name: `簿記3級 ${name} 仕訳` },
        author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      },
      breadcrumbJsonLd(crumbs),
    ],
  };
  if (guide && guide.faq && guide.faq.length) {
    jsonLd['@graph'].push({
      '@type': 'FAQPage',
      mainEntity: guide.faq.map(f => ({
        '@type': 'Question', name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }
  const appHref = `../../?topic=${encodeURIComponent(name)}`;
  const guideHtml = guide ? guideSection(guide) : '';

  const examplesHtml = examples.map((ex, i) => `
    <article class="question-card example" id="q${ex.id}">
      <div class="card-header">
        <span class="topic-tag">例題${i + 1}</span>
        <span class="diff-pill diff-${ex.difficulty}">${DIFF_LABEL[ex.difficulty]}</span>
      </div>
      <h2 class="question-text">${esc(ex.question)}</h2>
      <div class="answer-label">仕訳</div>
      ${journalTable(ex)}
      <div class="explanation-box">${esc(ex.explanation)}</div>
      ${askAiBlock(ex, name)}
    </article>`).join('\n');

  const related = relatedTopics(name);
  const relatedHtml = related.length ? `
    <section class="related" aria-label="関連論点">
      <h2 class="section-title">関連する論点</h2>
      <ul class="topic-list">
        ${related.map(r => `<li><a href="../${SLUGS[r]}/">${esc(r)}<span class="topic-count">${topics.get(r).examples.length}問</span></a></li>`).join('')}
      </ul>
    </section>` : '';

  return head({ title, description, canonical: url, jsonLd, cssPrefix: '../../', current: 'topics', appHref }) +
    breadcrumbs(crumbs) + `
  <section class="intro">
    <h1>${esc(name)}の仕訳<span class="h1-sub">簿記3級 例題${n}問と解説</span></h1>
    <p>簿記3級 第1問で出る「${esc(name)}」の仕訳を、例題${n}問で確認します。各問に借方・貸方と解説を付けています。${READINGS[name] ? `「${esc(name)}」の読み方は「${READINGS[name]}」です。` : ''}</p>
    <div class="badges">
      <span class="badge">例題${n}問</span>
      <span class="badge">${level}</span>
      <span class="badge">解説付き</span>
    </div>
    <a class="btn btn-check cta" href="${appHref}">「${esc(name)}」をアプリで反復練習 →</a>
  </section>
  <main>
    ${guideHtml}
    ${comparesFor(name).length ? `<section class="related" aria-label="似た科目との違い">
      <h2 class="section-title">似た科目との違い</h2>
      <ul class="topic-list">${comparesFor(name).map(c => `<li><a href="../${c.slug}/">${esc(compareTitle(c))}</a></li>`).join('')}</ul>
    </section>` : ''}
    ${guide ? `<h2 class="section-title">例題${n}問で確認する</h2>` : ''}
    ${examplesHtml}
    <a class="btn btn-next cta" href="${appHref}">「${esc(name)}」の問題を無限に解く →</a>
    <p class="cta-note">金額がランダムに変わる同じ論点の問題を、答え合わせ・解説付きで何問でも解けます。無料・登録不要。</p>
    <a class="story-link" href="../../story/" data-story="topic_page">僕は講座を買っても簿記3級に9回落ちました。合格までに何を変えたかの記録 →</a>
    ${affiliateBlock(`「${name}」を紙や講座で固めるなら`, 'topic_page')}
    ${relatedHtml}
  </main>` + foot('../../');
}

// 勘定科目の読み方（「〇〇 読み方」の検索に対応。論点ページの導入文に出す）
const READINGS = {
  "売掛金": "うりかけきん",
  "消費税": "しょうひぜい",
  "売上": "うりあげ",
  "減価償却費": "げんかしょうきゃくひ",
  "前受金": "まえうけきん",
  "立替金": "たてかえきん",
  "現金過不足": "げんきんかぶそく",
  "未払金": "みはらいきん",
  "買掛金": "かいかけきん",
  "仮払金": "かりばらいきん",
  "現金": "げんきん",
  "普通預金": "ふつうよきん",
  "当座預金": "とうざよきん",
  "小口現金": "こぐちげんきん",
  "仕入": "しいれ",
  "前払金": "まえばらいきん",
  "未収入金": "みしゅうにゅうきん",
  "仮受金": "かりうけきん",
  "預り金": "あずかりきん",
  "クレジット売掛金": "クレジットうりかけきん",
  "受取手形": "うけとりてがた",
  "支払手形": "しはらいてがた",
  "電子記録債権": "でんしきろくさいけん",
  "電子記録債務": "でんしきろくさいむ",
  "借入金": "かりいれきん",
  "備品": "びひん",
  "消耗品費": "しょうもうひんひ",
  "消耗品": "しょうもうひん",
  "旅費交通費": "りょひこうつうひ",
  "通信費": "つうしんひ",
  "租税公課": "そぜいこうか",
  "発送費": "はっそうひ",
  "給料": "きゅうりょう",
  "修繕費": "しゅうぜんひ",
  "支払家賃": "しはらいやちん",
  "受取家賃": "うけとりやちん",
  "保険料": "ほけんりょう",
  "貯蔵品": "ちょぞうひん",
  "差入保証金": "さしいれほしょうきん",
  "受取商品券": "うけとりしょうひんけん",
  "貸倒引当金繰入": "かしだおれひきあてきんくりいれ",
  "貸倒損失": "かしだおれそんしつ",
  "貸倒引当金戻入": "かしだおれひきあてきんもどしいれ",
  "償却債権取立益": "しょうきゃくさいけんとりたてえき",
  "損益振替": "そんえきふりかえ",
  "繰越利益剰余金": "くりこしりえきじょうよきん",
  "資本金": "しほんきん",
  "法人税等": "ほうじんぜいとう",
  "前払費用": "まえばらいひよう",
  "未払費用": "みはらいひよう",
  "未収収益": "みしゅうしゅうえき",
  "前受収益": "まえうけしゅうえき",
  "固定資産売却益": "こていしさんばいきゃくえき",
  "訂正仕訳": "ていせいしわけ"
};

// 解説セクション（topics-content.js の内容）
function guideSection(g) {
  const para = body => (body || []).map(t => `<p>${esc(t)}</p>`).join('\n        ');
  const list = items => items && items.length ? `<ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
  const sections = (g.sections || []).map(sec => `
      <section class="guide-section">
        <h2 class="section-title">${esc(sec.heading)}</h2>
        ${para(sec.body)}
        ${list(sec.list)}
      </section>`).join('\n');
  const faq = g.faq && g.faq.length ? `
      <section class="guide-section faq" aria-label="よくある質問">
        <h2 class="section-title">よくある質問</h2>
        ${g.faq.map(f => `<h3 class="faq-q">${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('\n        ')}
      </section>` : '';
  return `<div class="guide">${sections}${faq}
    </div>`;
}

// ── 論点一覧ページ ──
function indexPage() {
  const url = `${SITE_URL}topics/`;
  const total = QUESTION_TEMPLATES.length;
  const title = `簿記3級 仕訳の論点一覧（${topicNames.length}論点・例題${total}問）【${SITE_NAME}】`;
  const description = `簿記3級 第1問の仕訳を${topicNames.length}論点に分けて例題と解説で確認できます。現金・売掛金・貸倒引当金・減価償却・訂正仕訳など全${total}問。無料アプリで反復練習にそのまま進めます。`;
  const crumbs = [{ name: SITE_NAME, href: '../', url: SITE_URL }, { name: '論点一覧', url }];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: title, description, url, inLanguage: 'ja', dateModified: BUILD_DATE,
        hasPart: topicNames.map(n => ({ '@type': 'Article', name: `${n}の仕訳`, url: `${SITE_URL}topics/${SLUGS[n]}/` })),
      },
      breadcrumbJsonLd(crumbs),
    ],
  };

  const groups = { basic: [], standard: [], hard: [] };
  for (const n of topicNames) {
    const exs = topics.get(n).examples;
    const key = exs.every(e => e.difficulty === 'hard') ? 'hard'
              : exs.every(e => e.difficulty === 'basic') ? 'basic' : 'standard';
    groups[key].push(n);
  }
  const list = names => `<ul class="topic-list">${
    names.map(n => `<li><a href="${SLUGS[n]}/">${esc(n)}<span class="topic-count">${topics.get(n).examples.length}問</span></a></li>`).join('')
  }</ul>`;

  return head({ title, description, canonical: url, jsonLd, cssPrefix: '../', current: 'topics' }) +
    breadcrumbs(crumbs) + `
  <section class="intro">
    <h1>簿記3級 仕訳の論点一覧<span class="h1-sub">${topicNames.length}論点・例題${total}問</span></h1>
    <p>第1問で問われる仕訳を論点ごとに分けています。各ページで例題と解説を確認し、そのままアプリで同じ論点を反復できます。</p>
  </section>
  <main>
    <h2 class="section-title">まず押さえる（基礎）</h2>${list(groups.basic)}
    <h2 class="section-title">頻出の基本論点（標準）</h2>${list(groups.standard)}
    <h2 class="section-title">差がつく論点（試験レベル）</h2>${list(groups.hard)}
    <h2 class="section-title">似た科目の違い</h2>
    <ul class="topic-list">${COMPARE_CONTENT.map(c => `<li><a href="${c.slug}/">${esc(compareTitle(c))}</a></li>`).join('')}</ul>
    <a class="btn btn-next cta" href="../">全論点をアプリで反復練習 →</a>
    ${affiliateBlock('仕訳以外も含めて仕上げるなら', 'topics_index')}
  </main>` + foot('../');
}

// ── 「AとBの違い」ページ（compare-content.js） ──
// 「未払金 未払費用 違い」のような検索に対応する。topics/<slug>/ に出力する。
const compareTitle = c => `${c.a}と${c.b}の違い`;
const comparesFor = name => COMPARE_CONTENT.filter(c => c.a === name || c.b === name);
function comparePage(c) {
  for (const k of [c.a, c.b]) if (!SLUGS[k]) throw new Error(`compare-content.js: 論点が見つからない: ${k}`);
  const url = `${SITE_URL}topics/${c.slug}/`;
  const h1 = compareTitle(c);
  const title = `${h1}｜簿記3級 仕訳例と見分け方【${SITE_NAME}】`;
  const description = `簿記3級「${c.a}」と「${c.b}」の違いを解説。${c.lead}`;
  const crumbs = [
    { name: SITE_NAME, href: '../../', url: SITE_URL },
    { name: '論点一覧', href: '../', url: `${SITE_URL}topics/` },
    { name: h1, url },
  ];
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Article', headline: title, description, inLanguage: 'ja', isAccessibleForFree: true,
      dateModified: BUILD_DATE, mainEntityOfPage: url,
      author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL } },
    breadcrumbJsonLd(crumbs),
    { '@type': 'FAQPage', mainEntity: c.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ] };
  const reading = n => READINGS[n] ? `「${esc(n)}」の読み方は「${READINGS[n]}」です。` : '';
  const others = COMPARE_CONTENT.filter(o => o !== c);
  return head({ title, description, canonical: url, jsonLd, cssPrefix: '../../', current: 'topics' }) +
    breadcrumbs(crumbs) + `
  <section class="intro">
    <h1>${esc(h1)}<span class="h1-sub">簿記3級 仕訳例と見分け方</span></h1>
    <p>${esc(c.lead)}</p>
    <p>${reading(c.a)}${reading(c.b)}</p>
  </section>
  <main>
    <div class="guide">
      <section class="guide-section">
        <h2 class="section-title">${esc(h1)}を表で比べる</h2>
        <div class="story-table-wrap"><table class="story-table compare-table">
          <thead><tr><th></th><th>${esc(c.a)}</th><th>${esc(c.b)}</th></tr></thead>
          <tbody>${c.rows.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody>
        </table></div>
      </section>
      <section class="guide-section">
        <h2 class="section-title">${esc(c.a)}と${esc(c.b)}の見分け方</h2>
        ${c.rule.map(t => `<p>${esc(t)}</p>`).join('\n        ')}
      </section>
      ${c.examples.map(e => `<section class="guide-section">
        <h2 class="section-title">${esc(e.label)}</h2>
        <p>${esc(e.text)}</p>
      </section>`).join('\n      ')}
      <section class="guide-section">
        <h2 class="section-title">よくある間違い</h2>
        <ul>${c.mistakes.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </section>
      <section class="guide-section faq" aria-label="よくある質問">
        <h2 class="section-title">よくある質問</h2>
        ${c.faq.map(f => `<h3 class="faq-q">${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('\n        ')}
      </section>
    </div>
    <h2 class="section-title">それぞれの仕訳を例題で確認する</h2>
    <ul class="topic-list">
      ${[c.a, c.b].map(n => `<li><a href="../${SLUGS[n]}/">${esc(n)}の仕訳<span class="topic-count">${topics.get(n).examples.length}問</span></a></li>`).join('')}
    </ul>
    <a class="btn btn-next cta" href="../../?topic=${encodeURIComponent(c.a)}">「${esc(c.a)}」をアプリで反復練習 →</a>
    <a class="btn btn-check cta" href="../../?topic=${encodeURIComponent(c.b)}">「${esc(c.b)}」をアプリで反復練習 →</a>
    <p class="cta-note">金額がランダムに変わる問題を、答え合わせ・解説付きで何問でも解けます。無料・登録不要。</p>
    <a class="story-link" href="../../story/" data-story="compare_page">僕は講座を買っても簿記3級に9回落ちました。合格までに何を変えたかの記録 →</a>
    ${affiliateBlock('紙や講座で固めるなら', 'compare_page')}
    <section class="related" aria-label="ほかの違い">
      <h2 class="section-title">ほかの「違い」</h2>
      <ul class="topic-list">
        ${others.map(o => `<li><a href="../${o.slug}/">${esc(compareTitle(o))}</a></li>`).join('')}
      </ul>
    </section>
  </main>` + foot('../../');
}

// ── 第1問 模擬試験（全10回・各15問） ──
// 本番の第1問と同じ 15問・1問3点・45点満点。目標時間は15分（2026-11-25 ユーザー決定）。
// 中身は毎回同じにする（seed は回の番号）。論点は10回全体でなるべく均等に出す。
const MOCK_COUNT = 10, MOCK_SIZE = 15, MOCK_TARGET_MIN = 15, MOCK_OPTIONS = 6;
const MOCK_DIR = path.join(__dirname, 'mock');
// script.js の SIMILAR_ACCOUNTS（選択肢の候補）をそのまま使う
const SIMILAR_ACCOUNTS = (() => {
  const src = fs.readFileSync(path.join(__dirname, 'script.js'), 'utf8');
  const m = src.match(/const SIMILAR_ACCOUNTS = (\{[\s\S]*?\n\});/);
  if (!m) throw new Error('script.js から SIMILAR_ACCOUNTS を読めません');
  return Function(`return ${m[1]}`)();
})();
const { ACCOUNT_LIST } = require('./questions.js');
// 模擬試験の選び方から外している問題。190 と 195 は 2026-11-25 に文と正解を直したが、
// 公開済みの模擬試験10回の中身を変えないため、外したままにする（外すと出題の並びがずれる）。
const MOCK_EXCLUDE = new Set([190, 195]);
const MOCK_AMOUNTS = [60000, 120000, 180000, 240000, 300000, 360000, 480000, 600000, 720000, 900000];

function mockOptions(q, rnd) {
  const correct = [...new Set([...q.debit, ...q.credit].map(e => e.account))];
  const seen = new Set(correct);
  const pool = [];
  for (const acc of correct) for (const s of SIMILAR_ACCOUNTS[acc] || []) if (!seen.has(s)) { pool.push(s); seen.add(s); }
  const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const need = Math.max(MOCK_OPTIONS, correct.length + 2) - correct.length;
  let filler = shuffle(pool).slice(0, need);
  if (filler.length < need) filler = filler.concat(shuffle(ACCOUNT_LIST.filter(a => !seen.has(a))).slice(0, need - filler.length));
  return shuffle([...correct, ...filler]);
}

function buildMocks() {
  const names = topicNames.filter(n => n !== '仕訳の基本');   // 本番に出ない総論の論点は除く
  const used = new Map(names.map(n => [n, 0]));
  const usedTmpl = new Set();
  const exams = [];
  for (let n = 1; n <= MOCK_COUNT; n++) {
    const rnd = seededRandom(20261125 + n * 101);
    // 出題回数の少ない論点から選ぶ（同じ回数なら乱数で）
    const pick = names.map(name => [name, used.get(name), rnd()])
      .sort((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, MOCK_SIZE).map(x => x[0]);
    // 出題順は乱数で混ぜる（本番も論点の順番は決まっていない）
    for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pick[i], pick[j]] = [pick[j], pick[i]]; }
    const qs = pick.map((topic, i) => {
      used.set(topic, used.get(topic) + 1);
      const tmpls = topics.get(topic).templates.filter(t => !MOCK_EXCLUDE.has(t.id));
      const fresh = tmpls.filter(t => !usedTmpl.has(t.id));
      const tmpl = (fresh.length ? fresh : tmpls)[Math.floor(rnd() * (fresh.length || tmpls.length))];
      usedTmpl.add(tmpl.id);
      const orig = Math.random;
      Math.random = seededRandom(n * 100003 + i * 7919 + tmpl.id);
      let q;
      try {
        const amt = MOCK_AMOUNTS[Math.floor(rnd() * MOCK_AMOUNTS.length)];
        q = tmpl.generate.length > 0 ? tmpl.generate(amt) : tmpl.generate();
        if (tmpl.variants && tmpl.variants.length && tmpl.generate.length > 0) {
          const v = tmpl.variants[Math.floor(Math.random() * tmpl.variants.length)];
          q.question = typeof v === 'function' ? v(amt) : v;
        }
      } finally { Math.random = orig; }
      const dr = q.debit.reduce((s, e) => s + e.amount, 0), cr = q.credit.reduce((s, e) => s + e.amount, 0);
      if (dr !== cr || dr <= 0) throw new Error(`模擬試験 第${n}回 ${i + 1}問目（id ${tmpl.id}）の貸借が一致しません`);
      return { no: i + 1, id: tmpl.id, topic, slug: SLUGS[topic], question: q.question,
               debit: q.debit, credit: q.credit, explanation: q.explanation, options: mockOptions(q, rnd),
               difficulty: difficultyOf(tmpl, q) };
    });
    exams.push({ n, questions: qs });
  }
  return exams;
}
const MOCKS = buildMocks();

function mockPage(exam) {
  const url = `${SITE_URL}mock/${exam.n}/`;
  const title = `簿記3級 無料模擬試験 第1問 第${exam.n}回（仕訳15問・45点満点・目標15分）【${SITE_NAME}】`;
  const description = `簿記3級 第1問（仕訳15問）の模擬試験 第${exam.n}回です。本番と同じ15問・1問3点・45点満点で、目標時間は15分。採点後に解説と論点ページへのリンクで復習できます。無料・登録不要。`;
  const crumbs = [{ name: SITE_NAME, href: '../../', url: SITE_URL }, { name: '模擬試験', href: '../', url: `${SITE_URL}mock/` }, { name: `第${exam.n}回`, url }];
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Quiz', name: title, description, url, inLanguage: 'ja', educationalLevel: '日商簿記3級', about: '仕訳' },
    breadcrumbJsonLd(crumbs) ] };
  const data = exam.questions.map(q => ({ no: q.no, topic: q.topic, slug: q.slug, question: q.question,
    debit: q.debit, credit: q.credit, explanation: q.explanation, options: q.options }));
  const prev = exam.n > 1 ? `<a href="../${exam.n - 1}/">第${exam.n - 1}回</a>` : '';
  const next = exam.n < MOCK_COUNT ? `<a href="../${exam.n + 1}/">第${exam.n + 1}回</a>` : '';
  return head({ title, description, canonical: url, jsonLd, cssPrefix: '../../', current: 'mock' }) +
    breadcrumbs(crumbs) + `
  <section class="intro mock-intro">
    <h1>簿記3級 第1問 模擬試験 第${exam.n}回<span class="h1-sub">15問・1問3点・45点満点・目標15分</span></h1>
    <p>本番の第1問と同じ形式です。各問の選択肢から勘定科目を選び、金額を入力してください。「開始する」を押すと時間を計り始めます。</p>
    <button class="btn btn-next" id="mock-start" type="button">開始する</button>
  </section>
  <div class="mock-bar" id="mock-bar" hidden>
    <span class="mock-timer" id="mock-timer">0:00</span>
    <span class="mock-target">目標 ${MOCK_TARGET_MIN}:00</span>
    <span class="mock-progress" id="mock-progress">0 / ${MOCK_SIZE}問</span>
  </div>
  <main id="mock-main" data-exam="${exam.n}" data-target="${MOCK_TARGET_MIN * 60}">
    <ol class="mock-list">
      ${exam.questions.map(q => `<li class="mock-q" id="q${q.no}" data-no="${q.no}">
        <div class="mock-q-head"><span class="mock-q-no">第${q.no}問</span><span class="mock-q-mark" aria-live="polite"></span></div>
        <p class="mock-q-text">${esc(q.question)}</p>
        <p class="mock-q-options">選択肢：${q.options.map(esc).join('、')}</p>
        <fieldset class="mock-entry journal-input-wrap" disabled>
          <div class="journal-input-block"><div class="input-side-label debit-label">借方</div><div class="mock-rows" data-side="debit"></div><button class="btn-add-row" type="button" data-add="debit">＋ 行追加</button></div>
          <div class="input-divider"></div>
          <div class="journal-input-block"><div class="input-side-label credit-label">貸方</div><div class="mock-rows" data-side="credit"></div><button class="btn-add-row" type="button" data-add="credit">＋ 行追加</button></div>
        </fieldset>
        <div class="mock-answer" hidden></div>
      </li>`).join('\n      ')}
    </ol>
    <button class="btn btn-check" id="mock-submit" type="button" disabled>採点する</button>
    <section class="mock-result" id="mock-result" hidden role="dialog" aria-live="polite" aria-label="採点結果"></section>
    <button class="mock-result-fab" id="mock-result-fab" type="button" hidden>結果</button>
    <nav class="mock-pager">${prev}<a href="../">模擬試験の一覧</a>${next}</nav>
    ${affiliateBlock('仕訳以外も含めて仕上げるなら', 'mock')}
  </main>
  <script type="application/json" id="mock-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
  <script src="../../mock.js?v=${ASSET_V}" defer></script>` + foot('../../');
}

// ランダム（開くたびに15問を選び直す）。問題はブラウザで questions.js から作る。
// 中身が毎回変わるので検索の対象にはせず、canonical は一覧に向け、sitemap にも入れない。
function randomPage() {
  const url = `${SITE_URL}mock/`;
  const title = `簿記3級 無料模擬試験 第1問 ランダム（開くたびに問題が変わる）【${SITE_NAME}】`;
  const description = `簿記3級 第1問（仕訳15問・45点満点）の模擬試験です。開くたびに54論点から15問を選び直します。目標時間は15分。`;
  const crumbs = [{ name: SITE_NAME, href: '../../', url: SITE_URL }, { name: '模擬試験', href: '../', url }, { name: 'ランダム', url }];
  const jsonLd = { '@context': 'https://schema.org', '@graph': [breadcrumbJsonLd(crumbs)] };
  const conf = { random: true, similar: SIMILAR_ACCOUNTS, slugs: SLUGS, size: MOCK_SIZE, options: MOCK_OPTIONS };
  return head({ title, description, canonical: url, jsonLd, cssPrefix: '../../', current: 'mock' }) +
    breadcrumbs(crumbs) + `
  <section class="intro mock-intro">
    <h1>簿記3級 第1問 模擬試験 ランダム<span class="h1-sub">15問・1問3点・45点満点・目標15分・開くたびに問題が変わります</span></h1>
    <p>54論点から15問を選び直して出題します。各問の選択肢から勘定科目を選び、金額を入力してください。「開始する」を押すと時間を計り始めます。</p>
    <button class="btn btn-next" id="mock-start" type="button">開始する</button>
  </section>
  <div class="mock-bar" id="mock-bar" hidden>
    <span class="mock-timer" id="mock-timer">0:00</span>
    <span class="mock-target">目標 ${MOCK_TARGET_MIN}:00</span>
    <span class="mock-progress" id="mock-progress">0 / ${MOCK_SIZE}問</span>
  </div>
  <main id="mock-main" data-exam="random" data-target="${MOCK_TARGET_MIN * 60}">
    <ol class="mock-list" id="mock-list"></ol>
    <button class="btn btn-check" id="mock-submit" type="button" disabled>採点する</button>
    <section class="mock-result" id="mock-result" hidden role="dialog" aria-live="polite" aria-label="採点結果"></section>
    <button class="mock-result-fab" id="mock-result-fab" type="button" hidden>結果</button>
    <nav class="mock-pager"><a href="../">模擬試験の一覧</a></nav>
    ${affiliateBlock('仕訳以外も含めて仕上げるなら', 'mock')}
  </main>
  <script type="application/json" id="mock-data">${JSON.stringify(conf).replace(/</g, '\\u003c')}</script>
  <script src="../../questions.js?v=${ASSET_V}" defer></script>
  <script src="../../mock.js?v=${ASSET_V}" defer></script>` + foot('../../');
}

function mockIndexPage() {
  const url = `${SITE_URL}mock/`;
  const title = `簿記3級 模擬試験 無料｜第1問（仕訳15問）全${MOCK_COUNT}回・目標15分【${SITE_NAME}】`;
  const description = `簿記3級 第1問（仕訳15問・45点満点）の模擬試験を${MOCK_COUNT}回分、無料で解けます。本番と同じ形式で時間を計り、採点後は解説と論点ページで復習できます。登録不要・スマホ対応。`;
  const crumbs = [{ name: SITE_NAME, href: '../', url: SITE_URL }, { name: '模擬試験', url }];
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name: title, description, url, inLanguage: 'ja', dateModified: BUILD_DATE,
      hasPart: MOCKS.map(e => ({ '@type': 'Quiz', name: `第1問 模擬試験 第${e.n}回`, url: `${url}${e.n}/` })) },
    breadcrumbJsonLd(crumbs) ] };
  return head({ title, description, canonical: url, jsonLd, cssPrefix: '../', current: 'mock' }) +
    breadcrumbs(crumbs) + `
  <section class="intro">
    <h1>簿記3級 第1問 模擬試験（無料）<span class="h1-sub">全${MOCK_COUNT}回・各15問・45点満点・目標15分</span></h1>
    <p>第1問は仕訳15問・45点で、試験全体の配点の半分近くを占めます。本番と同じ15問を、目標の15分で解き切る練習用です。</p>
    <p>「ランダム」は開くたびに15問を選び直します。「第1回」から「第10回」は中身が固定なので、間違えた回を何度でも解き直せます。自分の最高点は、この端末に記録されます。</p>
  </section>
  <main>
    <h2 class="section-title">ランダム（開くたびに問題が変わる）</h2>
    <ul class="mock-index">
      <li><a href="random/"><span class="mock-index-title">ランダム</span><span class="mock-index-topics">54論点から15問を毎回選び直します</span><span class="mock-index-best" data-best="random"></span></a></li>
    </ul>
    <h2 class="section-title">第1回から第${MOCK_COUNT}回（問題は固定）</h2>
    <ul class="mock-index">
      ${MOCKS.map(e => `<li><a href="${e.n}/"><span class="mock-index-title">第${e.n}回</span><span class="mock-index-topics">${e.questions.slice(0, 4).map(q => esc(q.topic)).join('・')} ほか</span><span class="mock-index-best" data-best="${e.n}"></span></a></li>`).join('\n      ')}
    </ul>
    <a class="btn btn-next cta" href="../">論点を選んで反復練習する →</a>
  </main>
  <script>
  (function () {
    document.querySelectorAll('[data-best]').forEach(function (el) {
      try {
        var r = JSON.parse(localStorage.getItem('mugen_mock_' + el.dataset.best) || 'null');
        if (r) el.textContent = '最高 ' + r.score + '点（' + Math.floor(r.sec / 60) + '分' + (r.sec % 60) + '秒）';
      } catch (e) { /* noop */ }
    });
  })();
  </script>` + foot('../');
}

// ── 合格体験記 ──
// 本人の実体験（受験記録と本人談）だけで書く。数字は vault の projects/無限仕訳/簿記3級受験記録.md が正。
const STORY_RECORDS = [
  [1, '2025/04/18', 39, 27, 6, 6], [2, '2025/04/29', 40, 33, 4, 3], [3, '2025/07/11', null, null, null, null],
  [4, '2026/05/17', 59, 33, 0, 26], [5, '2026/06/04', 61, 36, 4, 21], [6, '2026/08/13', 63, 33, 9, 21],
  [7, '2026/10/05', 64, 39, 2, 23], [8, '2026/10/23', 50, 36, 5, 9], [9, '2026/11/02', 61, 36, 8, 17],
  [10, '2026/11/06', 80, 39, 13, 28],
];
function storyPage() {
  const url = `${SITE_URL}story/`;
  const h1 = '【実録】簿記3級の合格には仕訳を大量に解くべし｜9回落ちてから変えた2つのこと';
  const title = `${h1}【${SITE_NAME}】`;
  const description = '簿記3級に9回落ちて10回目に80点で合格した記録です。講座を買っても落ちた原因は、仕訳を解いた回数と受験の間隔でした。10回分の点数と、合格のために変えた2つのことを公開します。';
  const crumbs = [{ name: SITE_NAME, href: '../', url: SITE_URL }, { name: '合格体験記', url }];
  const jsonLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Article', headline: h1, description, url, inLanguage: 'ja', dateModified: BUILD_DATE,
      author: { '@type': 'Person', name: 'といし' } },
    breadcrumbJsonLd(crumbs) ] };
  const cell = v => (v === null ? '—' : v);
  const rows = STORY_RECORDS.map(([n, d, sum, q1, q2, q3]) =>
    `<tr${n === 10 ? ' class="is-pass"' : ''}><td>${n}</td><td>${d}</td><td>${sum === null ? '不明' : n === 10 ? `<strong>${sum}（合格）</strong>` : sum}</td><td>${cell(q1)}</td><td>${cell(q2)}</td><td>${cell(q3)}</td></tr>`).join('\n          ');
  const ifFull = STORY_RECORDS.filter(r => [4, 5, 6, 7, 9].includes(r[0])).map(([n, , sum, q1]) =>
    `<tr><td>${n}</td><td>${sum}</td><td>${sum - q1 + 45}</td></tr>`).join('\n          ');
  return head({ title, description, canonical: url, jsonLd, cssPrefix: '../', current: 'story' }) +
    breadcrumbs(crumbs) + `
  <section class="intro story-intro">
    <h1>${h1}</h1>
    <div class="story-voice">
      <p>「講座を買って、動画も見た。なのに簿記3級に受からない」</p>
      <p>「60点台で何度も止まって、もう向いていないのかもしれない」</p>
    </div>
    <p>そう感じていませんか。実は落ち続ける原因は理解不足ではなく、仕訳を解いた回数と受験の間隔の2つです。</p>
    <p>僕は1回目の受験の前にクレアールの講座を買ったものの9回も落ちました。3回目の後は心が折れかけて次の受験まで310日空いています。<br>そこから仕訳だけを大量に解けるアプリを自分で作り、受験の間を詰めて10回目にようやく80点で合格しました。<br>この記事では10回分の点数をすべて公開しています。僕がどこで点を落としていて、最後に何を変えたのかがわかります。</p>
    <p>あなたがどのフェーズにいても、読み終えるころには次の受験までに何をすればいいかが分かります。何度も落ちて手が止まっている人ほど最後まで読んでみてください。</p>
  </section>
  <main>
    <div class="guide story">
      <section class="guide-section">
        <h2 class="section-title">簿記3級に9回落ちた、10回分の点数</h2>
        <div class="story-table-wrap"><table class="story-table">
          <thead><tr><th>回</th><th>受験日</th><th>合計</th><th>第1問<br>（45点）</th><th>第2問<br>（20点）</th><th>第3問<br>（35点）</th></tr></thead>
          <tbody>
          ${rows}
          </tbody>
        </table></div>
        <p>合格点は70点です。4回目から9回目まで、6回続けて60点前後で止まっていました。</p>
      </section>

      <section class="guide-section">
        <h2 class="section-title">簿記3級の講座はクレアール。教材は良かったのに落ちた</h2>
        <p>1回目の受験の前に、クレアールの簿記講座を買いました。動画の先生は話し方に癖があって、聞いていて面白いです。講義の説明は丁寧で、内容の理解に困ったことはありません。</p>
        <p>それでも9回落ちました。今振り返ると、足りなかったのは「理解」ではなく、仕訳を手で解いた回数です。</p>
      </section>

      <section class="guide-section">
        <h2 class="section-title">不合格の原因1：第1問（仕訳）の失点</h2>
        <p>僕はもともと仕訳が苦手でした。2026年に落ちた5回のうち4回は、第1問が満点なら合格点の70点を超えていました。</p>
        <div class="story-table-wrap"><table class="story-table">
          <thead><tr><th>回</th><th>実際の合計</th><th>第1問が満点だった場合</th></tr></thead>
          <tbody>
          ${ifFull}
          </tbody>
        </table></div>
        <p>7回目は、第1問が満点でも69点で1点足りません。8回目は第3問が9点まで落ちていて、第1問が満点でも59点でした。</p>
        <p>第1問は15問すべてが仕訳で、1問3点です。2問落とすと6点が消えます。僕の不合格は、ほぼこの数問の差でした。</p>
        <p>第2問は最後まで苦手なままで、10回とも13点以下でした。第2問で点が取れない以上、確実に取れる第1問の点を積み上げるしかありません。合格した10回目も、第1問の39点と第3問の28点で、第2問の13点を補っています。</p>
        <p>第2問が毎回0点に近かった理由と、恥ずかしくて310日止まっていた間のことは、育児ブログに詳しく書きました。</p>
        <a class="story-link" href="https://minitoishi.com/boki3-accounting-fail-9times/" data-story="to_minitoishi">簿記3級に9回不合格。恥ずかしいと隠していた点数と、第2問の穴の話（minitoishi）→</a>
      </section>

      <section class="guide-section">
        <h2 class="section-title">不合格の原因2：簿記3級の受験間隔が空いた</h2>
        <p>3回目（2025年7月）から4回目（2026年5月）までは、310日空いています。3回落ちて、心が折れかけていました。記録を並べるまで、こんなに空いていたことに自分でも気づいていませんでした。</p>
        <p>間が空いた後は、点数がほとんど伸びていません。反対に、間を詰めた回は伸びています。</p>
        <ul>
          <li>9回目は8回目の10日後に受けて、点数は11点上がりました。</li>
          <li>10回目は9回目の4日後に受けて、19点上がって合格しました。</li>
        </ul>
      </section>

      <section class="guide-section">
        <h2 class="section-title">合格のために変えたこと1：仕訳を大量に解けるアプリを作った</h2>
        <p>テキストや動画で仕訳の問題を解くと、ページを開いて、問題を探して、答えを見るまでに時間がかかります。もっと簡単に、数をこなしたいと思いました。</p>
        <p>そこで、仕訳だけを金額を変えて何問でも解けるWebアプリ「無限仕訳」を自分で作りました。作ったのは4回目と5回目の間です。</p>
        <p>第1問の点数は、作る前の3回が27点から33点でした。作った後の6回は33点から39点です。満点にはなりませんでしたが、点数の底が上がりました。</p>
      </section>

      <section class="guide-section">
        <h2 class="section-title">合格のために変えたこと2：受験の間を詰めた</h2>
        <p>ネット試験は、申し込めば数日後に受けられます。最後は9回目の4日後に10回目を受けて、合格しました。間を詰めると、覚えた仕訳が抜ける前に本番を迎えられます。</p>
      </section>

      <section class="guide-section">
        <h2 class="section-title">簿記3級に落ち続けている人へ：合格までの3ステップ</h2>
        <p>僕のやり方をまとめると、次の3つです。</p>
        <ol>
          <li>内容の理解は、講座かテキストで固める（僕はクレアールでした）</li>
          <li>仕訳は、理解とは別に、数をこなして手に覚えさせる</li>
          <li>受験は、間を空けずに詰めて受ける</li>
        </ol>
        <p>講座を買っても受かるとは限りません。僕は買っても9回落ちました。ただ、理解の部分でクレアールに不満はありませんでした。動画で理解したい人には、今でも勧められる講座です。</p>
      </section>
    </div>
    ${affiliateBlock('講座で理解を固めるなら', 'story')}
    <section class="guide-section story-cta">
      <p>仕訳の反復は、無料の無限仕訳でできます。登録は要りません。</p>
      <a class="btn btn-next cta" href="../">仕訳を反復練習する →</a>
      <a class="btn cta story-cta-sub" href="../mock/">第1問の模擬試験を解く →</a>
    </section>
    <div class="guide story">
      <section class="guide-section">
        <h2 class="section-title">次は簿記2級の合格を目指す</h2>
        <p>第2問は10回とも13点以下で、最後まで弱いままでした。次は簿記2級を2027年3月に受けます。2級でも同じように記録を残していきます。</p>
      </section>
    </div>
  </main>` + foot('../');
}

// ── 出力 ──
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'index.html'), indexPage());
for (const name of topicNames) {
  const dir = path.join(OUT_DIR, SLUGS[name]);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), topicPage(name));
}
for (const c of COMPARE_CONTENT) {
  const dir = path.join(OUT_DIR, c.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), comparePage(c));
}

fs.rmSync(MOCK_DIR, { recursive: true, force: true });
fs.mkdirSync(MOCK_DIR, { recursive: true });
fs.writeFileSync(path.join(MOCK_DIR, 'index.html'), mockIndexPage());
fs.mkdirSync(path.join(MOCK_DIR, 'random'), { recursive: true });
fs.writeFileSync(path.join(MOCK_DIR, 'random', 'index.html'), randomPage());
fs.mkdirSync(path.join(__dirname, 'story'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'story', 'index.html'), storyPage());
for (const e of MOCKS) {
  fs.mkdirSync(path.join(MOCK_DIR, String(e.n)), { recursive: true });
  fs.writeFileSync(path.join(MOCK_DIR, String(e.n), 'index.html'), mockPage(e));
}

const urls = [
  { loc: SITE_URL, priority: '1.0' },
  { loc: `${SITE_URL}topics/`, priority: '0.8' },
  ...topicNames.map(n => ({ loc: `${SITE_URL}topics/${SLUGS[n]}/`, priority: '0.7' })),
  ...COMPARE_CONTENT.map(c => ({ loc: `${SITE_URL}topics/${c.slug}/`, priority: '0.7' })),
  { loc: `${SITE_URL}mock/`, priority: '0.8' },
  ...MOCKS.map(e => ({ loc: `${SITE_URL}mock/${e.n}/`, priority: '0.7' })),
  { loc: `${SITE_URL}story/`, priority: '0.8' },
];
fs.writeFileSync(path.join(__dirname, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${BUILD_DATE}</lastmod><priority>${u.priority}</priority></url>`).join('\n') +
  `\n</urlset>\n`);
fs.writeFileSync(path.join(__dirname, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /reports/\n\nSitemap: ${SITE_URL}sitemap.xml\n`);

// index.html / about.html のアセット参照に ?v= を付け直す
for (const f of ['index.html', 'about.html']) {
  const fp = path.join(__dirname, f);
  const before = fs.readFileSync(fp, 'utf8');
  const after = before.replace(/((?:href|src)=")((?:style|topics)\.css|(?:script|affiliates|questions)\.js)(?:\?v=[^"]*)?"/g, `$1$2?v=${ASSET_V}"`);
  if (after !== before) fs.writeFileSync(fp, after);
}
console.log(`mock: ${MOCKS.length} exams`);
console.log(`topics: ${topicNames.length} pages, examples: ${QUESTION_TEMPLATES.length}, sitemap: ${urls.length} urls`);
