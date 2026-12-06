'use strict';
// アフィリエイトリンク設定。
// - url が空の項目は表示されない（承認待ちの間は空のままでよい）
// - 変更したら `node build.js` を再実行する（論点ページに反映。アプリ側は読み込むだけ）
// - url: ASP の広告リンクの href（必須）
// - display: 'both'=バナー＋ボタン / 'button'=micro（ボタン上の一言）＋cta（ボタン文言） / 'banner'=img のみ / 省略=label/lead のテキスト
// - pixel: テキスト素材に付く 1×1 の計測画像 URL（任意。ボタン表示の時だけ出力）
const AFFILIATES = [
  {
    id: 'book-sukkiri', kind: 'book',
    label: 'スッキリわかる 日商簿記3級',
    lead: '図解中心。仕訳の「なぜ」を紙で固めたい人向け',
    url: '',
  },
  {
    id: 'book-pablof', kind: 'book',
    label: 'パブロフ流でみんな合格 日商簿記3級',
    lead: 'イラストで取引の流れを追える定番テキスト',
    url: '',
  },
  {
    id: 'course-ohara', kind: 'course',
    label: '資格の大原（専門課程）',
    lead: '簿記・会計を学校で本格的に学ぶなら。資料請求はこちら',
    // アクセストレード。飛び先は専門課程（専門学校）ページ。簿記3級向けの講座プログラムが取れたら差し替える
    // 2026-10-31 クレアール（簿記直リンク）に差し替えたため停止。戻す時は url を入れる
    url: '', // 'https://h.accesstrade.net/sp/cc?rk=01002q1c00p1lz'
    // display: 'both'（バナー＋マイクロコピー＋ボタン）/ 'button' / 'banner' / 省略でテキスト
    display: 'banner',
    micro: '＼資料請求は無料／',
    cta: '資格の大原（専門課程）を見る →',
    img: 'https://h.accesstrade.net/sp/rr?rk=01002q1c00p1lz', imgWidth: 468, imgHeight: 60,
  },
  {
    id: 'course-crear', kind: 'course',
    label: 'クレアール簿記アカデミー',
    lead: '動画で理解したい人向け。講義が丁寧で、つまずきやすい所から説明してくれる',
    // アクセストレード。テキスト素材（飛び先 crear-ac.co.jp/boki/ の簿記ページ）。バナー素材はトップページ行きしか無いので使わない
    url: 'https://h.accesstrade.net/sp/cc?rk=01001zse00p1lz',
    display: 'button',
    micro: '＼資料請求は無料／',
    cta: 'クレアール簿記アカデミーを見る →',
    // ASP のインプレッション計測用 1×1 画像（テキスト素材に付属）
    pixel: 'https://h.accesstrade.net/sp/rr?rk=01001zse00p1lz',
  },
  {
    id: 'course-studying', kind: 'course',
    label: 'スタディング 簿記3級',
    lead: 'スマホ完結。通勤中に講義＋問題',
    url: '',
  },
];

if (typeof module !== 'undefined') module.exports = { AFFILIATES };
