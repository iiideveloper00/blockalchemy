import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { checks, type Finding } from './audit-layout'

type Entry = { id: string; name: string; lang: string; width: number; height: number; image: string; headerGap?: number; issues: Finding[] }
const dir = 'docs/audit/'
const json = (file: string) => JSON.parse(readFileSync(dir+file+'.json','utf8'))
const before: Entry[] = json('before'), after: Entry[] = json('after')
const key = (e: Entry) => [e.id,e.lang,e.width].join('/')
assert.deepEqual(before.map(key),after.map(key))
assert(after.every(e=>existsSync(dir+e.image)))
assert(before.filter(e=>e.id.startsWith('looks-')).every(e=>existsSync(dir+e.image)))
const routes: {back:string[]; offline:string[]; cachedChunks:number; errors:string[]} = json('navigation')
assert.deepEqual(routes.errors, [])
const states = after.filter(e=>e.lang==='zh'&&e.width===390)
assert.equal(states.length*6,after.length)
const labels: Record<Finding['kind'], string> = {
  overflow:'元素溢出或裁切',truncation:'文字截斷',small:'小於 44 px 的操作區',
  gap:'超過 48 px 的內容間隙',contrast:'文字對比低於 AA',overlap:'控制鈕或文字重疊',
  aria:'圖示按鈕缺少 aria-label',translation:'英文介面殘留中文',
}
const count = (rows: Entry[],k: Finding['kind']) => rows.reduce((sum,e)=>sum+e.issues.filter(i=>i.kind===k).length,0)
const types = (e: Entry) => [...new Set(e.issues.map(i=>labels[i.kind]))].join('、')
const h = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const card = (e: Entry) => `<figure data-lang="${e.lang}" data-width="${e.width}"><a href="${e.image}" aria-label="${h(e.name)} ${e.lang} ${e.width}×${e.height}"><img loading="lazy" decoding="async" width="${e.width}" height="${e.height}" alt="${h(e.name)}" src="${e.image}"></a><figcaption>${e.lang==='zh'?'繁中':'English'} · ${e.width} × ${e.height}</figcaption></figure>`
writeFileSync(dir+'index.html',`<!doctype html>
<html lang="zh-Hant-TW"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>方塊煉金術 · R09 畫面稽核</title>
<style>
:root{color-scheme:dark;font:16px/1.5 system-ui,sans-serif;background:#141d28;color:#f1e6ca}*{box-sizing:border-box}body{max-width:1180px;padding:clamp(12px,3vw,40px);margin:auto}
h1,h2{font-family:Georgia,'Microsoft JhengHei',serif}h1{margin:0;font-size:clamp(26px,5vw,42px)}h2{font-size:19px;margin:0 0 12px}
header{border-bottom:1px solid #74674f;padding-bottom:18px}a{color:#c2e4d8}nav{position:sticky;top:0;background:#17232cf5;display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 0;z-index:1}
select{font:inherit;min-height:44px;background:#23343e;border:1px solid #98866a;border-radius:8px;color:inherit;padding:5px}section{padding:22px 0;border-bottom:1px solid #445052;scroll-margin-top:95px}
.wall{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,165px),1fr));align-items:start;gap:12px}figure{margin:0;max-width:330px}figure a{display:block;background:#222d39;border:1px solid #6f6856;border-radius:9px;overflow:hidden}
img{width:100%;height:auto;display:block}figcaption{font-size:14px;color:#d4c39f;margin-top:6px}details{margin:18px 0}summary{cursor:pointer;padding:12px 0;color:#e2c98e}[hidden]{display:none}
</style><header><h1>方塊煉金術 · 畫面稽核</h1><p>R09 正式版 · ${states.length} 個狀態 · ${after.length} 張截圖。點縮圖可開啟原尺寸。</p><a href="report.md">查看稽核與載入量測</a></header>
<details><summary>外觀櫃修改前後 · 390 × 844</summary><div class="wall">
<figure><a href="baseline/zh-looks-0-390.jpg"><img loading="lazy" width="390" height="844" src="baseline/zh-looks-0-390.jpg" alt="原版外觀櫃"></a><figcaption>R08</figcaption></figure>
<figure><a href="screens/zh-looks-0-390.jpg"><img loading="lazy" width="390" height="844" src="screens/zh-looks-0-390.jpg" alt="新版外觀櫃"></a><figcaption>R09</figcaption></figure></div></details>
<nav aria-label="稽核篩選"><select id="locale" aria-label="語言"><option value="zh">繁體中文</option><option value="en">English</option><option value="">雙語</option></select>
<select id="size" aria-label="視窗尺寸"><option value="">三種尺寸</option><option value="360">360 × 640</option><option value="390">390 × 844</option><option value="430">430 × 932</option></select>
<select id="jump" aria-label="跳至畫面"><option value="">跳至畫面</option>${states.map(e=>`<option value="${e.id}">${h(e.name)}</option>`).join('')}</select></nav><main>
${states.map(e=>`<section id="${e.id}"><h2>${h(e.name)}</h2><div class="wall">${after.filter(a=>e.id===a.id).map(card).join('')}</div></section>`).join('\n')}
</main><script>
const locale=document.querySelector('#locale'),size=document.querySelector('#size'),jump=document.querySelector('#jump');
function filter(){for(const f of document.querySelectorAll('figure[data-lang]'))f.hidden=!!((locale.value&&f.dataset.lang!==locale.value)||(size.value&&f.dataset.width!==size.value))}
locale.onchange=size.onchange=filter;jump.onchange=()=>document.getElementById(jump.value)?.scrollIntoView();filter();
</script></html>\n`)
type Sample={fcp:number;ready:number;interactive:number;gzip:number}
const median=(s:Sample[],k:keyof Sample)=>s.map(x=>x[k]).sort((a,b)=>a-b)[Math.floor(s.length/2)]
const b= json('load-before') as Sample[], a=json('load-after') as Sample[]
assert.equal(a.length,5)
assert.equal(b.length,5)
assert(a.every(s=>s.gzip<=70000 && s.fcp>0 && s.interactive>=s.fcp))
const example=after.find(e=>e.id==='looks-0'&&e.lang==='zh'&&e.width===390)!
const formerGap = before.find(e=>key(e)===key(example))!.issues.find(i=>i.kind==='gap')!.detail
const grouped=(rows:Entry[])=>states.flatMap(s=>{
 const runs=rows.filter(e=>e.id===s.id&&e.issues.length)
 return runs.length ? ['| '+s.name+' | '+[...new Set(runs.flatMap(e=>types(e).split('、')))].join('、')+' | '+runs.reduce((n,e)=>n+e.issues.length,0)+' |']:[]
})
const report=`# R09 畫面稽核

[開啟雙語縮圖牆](index.html) · [R08 逐筆量測](before.json) · [R09 逐筆量測](after.json)

以同一組日期、進度與戰局走正式版操作流程。繁中與英文各測 360×640、390×844、430×932，共 ${states.length} 個狀態、每版 ${after.length} 組。每個違規元素或碰撞組合按狀態、語言與尺寸分別計一次。數字表示這批樣本的實測結果。

| 檢查項目 | R08 | R09 |
| --- | ---: | ---: |
${checks.map(k=>'| '+labels[k]+' | '+count(before,k)+' | '+count(after,k)+' |').join('\n')}

### 外觀櫃

390×844 的材質頁，標題列底緣到分頁列上緣由 ${formerGap} px 縮為 ${example.headerGap} px。[改版前](baseline/zh-looks-0-390.jpg) · [改版後](${example.image})。四種分頁與三種尺寸的 24 張修改前截圖都在 baseline/。其他修改前截圖可由稽核腳本重建於 .qa/audit/baseline/。

### 冷啟動

同一台 Chrome、390×844、傳輸 gzip。CDP 模擬 Fast 3G（下載 1.6 Mbit/s、上傳 750 kbit/s、延遲 150 ms），CPU 降速四倍。每版五次獨立導覽，停用 HTTP 快取並隔離 service worker 安裝。初始 JS 加總首頁就緒前所有實際傳回的 JS（含 modulepreload）。FCP 取瀏覽器 Paint Timing。可互動時間取首頁出現後立刻點「設定」，到設定面板顯示的下一影格，包含第一個操作所需的載入。表列中位數。[R08 原始樣本](load-before.json) · [R09 原始樣本](load-after.json)

| 指標 | R08 | R09 |
| --- | ---: | ---: |
| 首頁 JS gzip（bytes） | ${median(b,'gzip')} | ${median(a,'gzip')} |
| FCP（ms） | ${median(b,'fcp')} | ${median(a,'fcp')} |
| 首次操作完成（ms） | ${median(b,'interactive')} | ${median(a,'interactive')} |

用瀏覽器上一頁走過 ${routes.back.length} 條返回路徑。確認 ${routes.cachedChunks} 個 JS 檔入快取後，關閉本機伺服器，停用 HTTP 快取，以新分頁測四種模式落子與存檔，以及星路、外觀、圖鑑和分享圖卡。[返回與離線實測紀錄](navigation.json)

### 檢查範圍

- 比較可操作元素、內容區、Canvas 與文字 Range 的邊界，逐層檢查裁切。可捲清單與星路橫捲只豁免可捲的軸，頁面本身仍需容納全部區域。
- 逐對比較按鈕與文字區塊，檢查 44×44 CSS px 操作區、無文字的圖示按鈕名稱，並掃描英文畫面的文字與操作名稱。
- 量頁首到第一個可見內容及直向內容間距。插畫畫框、棋盤、彈窗背景和底部固定操作區各有用途。
- 以隱去 HTML 文字的同畫面截圖取得實際背景色。在文字行的 20%、50%、80% 位置計算相對亮度與透明度。一般文字門檻 4.5:1，大字 3:1，停用按鈕依 WCAG 豁免。這是抽樣檢查。Canvas、SVG 插畫與系統分享面板不在文字量測內。

### 修改前發現

| 畫面 | 分類 | 次數 |
| --- | --- | ---: |
${grouped(before).join('\n')}

### 修改後發現

${grouped(after).length ? '| 畫面 | 分類 | 次數 |\n| --- | --- | ---: |\n'+grouped(after).join('\n') : '這批樣本的八項檢查全部為 0。'}
`
writeFileSync(dir+'report.md',report)
console.log(states.length+' states, '+after.length+' captures. '+checks.map(k=>k+' '+count(before,k)+' → '+count(after,k)).join(', '))
assert(after.every(e=>e.issues.length===0),'Outstanding layout findings')
