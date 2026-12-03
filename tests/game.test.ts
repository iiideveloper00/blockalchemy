import { describe, it, expect } from 'vitest'
import {
  advance,
  anyMove,
  handScore,
  canTurn,
  comboLimit,
  draw,
  evaluate,
  legal,
  newRun,
  place,
  resolveRound,
  restoreSand,
  rotate,
  startRound,
  targetFor,
  useItem,
  visible,
} from '../src/core/game'
import { dayKey, enchants, hash, type Element, type Run, type Tile } from '../src/core/model'
import { buy, grant, rollShop, sell } from '../src/core/shop'
import { form } from '../src/core/shapes'
import { activeSize, cellValue, relics } from '../src/core/relics'
import { aiStep, bestMove } from '../src/core/ai'
import { claim, encode, fresh, migrate, poolFor, SAVE_VERSION, selectTheme, sync, visit } from '../src/core/profile'
import { lesson, lessonDrops } from '../src/core/lesson'
import { relicText } from '../src/i18n/catalog'
const dot = (element: Element = 0): Tile => ({ id: 1, element, shape: 0, spin: 0 })
const gem = (element: Element | 4 = 0) => ({ element, piece: 1, born: 0 })
function run() {
  const r = newRun(123)
  r.phase = 'play'
  r.target = 999999
  r.tray = [dot(), dot(), dot()]
  return r
}
function row(r: Run, y = 0, e: Element | 4 = 0) {
  for (let x = 1; x < 8; x++) r.board[y * 8 + x] = gem(e)
}
function finish(r: Run) {
  r.score = r.target
  resolveRound(r)
}
describe('棋盤與計分', () => {
  it('拒絕盤外、不整格、重疊與無效放置，失敗時不修改狀態', () => {
    const r = run()
    r.board[0] = gem()
    const before = JSON.stringify(r)
    for (const x of [-1, 0.5, 8, 0]) expect(place(r, 0, x, 0)).toBeNull()
    expect(JSON.stringify(r)).toBe(before)
  })
  it('只在托盤用完時抽三塊，保留局內 PRNG 狀態', () => {
    const r = run()
    const seed = r.rng
    place(r, 0, 0, 0)
    expect(r.tray[0]).toBeNull()
    place(r, 1, 1, 1)
    expect(r.rng).toBe(seed)
    place(r, 2, 2, 2)
    expect(r.tray.every(Boolean)).toBe(true)
    expect(r.rng).not.toBe(seed)
  })
  it('交叉消除同時計兩條，交點計分兩次、清除一次', () => {
    const r = run()
    row(r)
    for (let y = 1; y < 8; y++) r.board[8 * y] = gem()
    const result = place(r, 0, 0, 0)!
    expect([
      result.lines.length,
      result.removed.length,
      result.chips,
      result.pure,
      result.mult,
      result.score,
    ]).toEqual([2, 15, 81, 2, 7, 567])
    expect(r.board.every((g) => !g)).toBe(true)
  })
  it('預覽不修改亂數或蓄力，分數等於落下結果', () => {
    const r = run()
    row(r)
    r.relics = [{ ...grant(2), charge: 4 }]
    const before = JSON.stringify(r)
    const a = evaluate(r, r.tray[0]!, 0, 0)
    expect(JSON.stringify(r)).toBe(before)
    expect(place(r, 0, 0, 0)!.score).toBe(a.score)
  })
  it('三步未消除斷連，途中再次消除能接續', () => {
    const r = run()
    row(r)
    place(r, 0, 0, 0)
    place(r, 1, 0, 3)
    expect(r.combo).toBe(1)
    place(r, 2, 1, 3)
    expect(r.combo).toBe(1)
    r.tray = [dot(), dot(), dot()]
    place(r, 0, 2, 3)
    expect(r.combo).toBe(0)
    expect(r.misses).toBe(3)
  })
  it('達標優先於用完最後一步，獎金含步數與利息', () => {
    const r = run()
    r.steps = 1
    r.gold = 20
    r.target = 100
    row(r)
    place(r, 0, 0, 0)
    expect(r.phase).toBe('shop')
    expect(r.reward).toBe(7)
    expect(r.gold).toBe(27)
    expect(r.board.every((g) => !g)).toBe(true)
  })
  it('沒有步數失敗；全滿時沒有藥劑則失敗', () => {
    const r = run()
    r.steps = 1
    place(r, 0, 0, 0)
    expect([r.phase, r.endReason]).toEqual(['lost', 'steps'])
    const s = run()
    s.board.fill(gem())
    s.items = []
    resolveRound(s)
    expect([s.phase, s.endReason]).toEqual(['lost', 'full'])
  })
  it('通過第八層後接續無盡模式，目標逐關乘 1.5', () => {
    const r = run()
    r.round = 23
    startRound(r)
    finish(r)
    expect(r.phase).toBe('won')
    const base = r.target
    advance(r)
    expect(r.endless).toBe(true)
    expect(r.target / base).toBeCloseTo(1.5, 2)
    expect(r.round).toBe(24)
  })
})
describe('資料驅動觸媒', () => {
  it('關卡與商店鉤子在進場時各執行一次', () => {
    const r = run()
    r.relics = [grant(34), grant(35), grant(36)]
    startRound(r)
    expect(r.steps).toBe(22)
    const regular = structuredClone(r)
    regular.pool = regular.pool.filter((id) => !regular.relics.some((item) => item.id === id))
    regular.relics = []
    finish(r)
    finish(regular)
    expect(r.reward).toBe(regular.reward + 3)
    expect(r.shop[0].id).toBe(regular.shop[0].id)
    expect(r.shop[0].cost).toBe(Math.max(1, regular.shop[0].cost - 3))
    rollShop(r)
    rollShop(regular)
    expect(r.shop).toEqual(regular.shop)
  })
  it('保存每一欄觸發前後的數值供演出重播', () => {
    const r = run()
    row(r)
    r.relics = [grant(7), grant(0), grant(30)]
    const result = place(r, 0, 0, 0)!
    expect(result.trace?.map((s) => [s.id, s.chips, s.mult])).toEqual([
      [-1, 41, 4],
      [7, 71, 4],
      [0, 71, 8],
      [30, 71, 10.8],
    ])
  })
  const scenarios: [number, (r: Run) => void, number, number][] = [
    [0, () => {}, 41, 8],
    [1, () => {}, 61, 4],
    [2, (r) => (r.relics[0].charge = 3), 41, 7],
    [
      3,
      (r) => {
        for (let y = 1; y < 8; y++) r.board[8 * y] = gem()
      },
      81,
      14,
    ],
    [
      4,
      (r) => {
        r.tray[0]!.shape = 11
        for (let y = 1; y < 4; y++) row(r, y)
      },
      164,
      52,
    ],
    [5, (r) => (r.gold = 36), 41, 7],
    [6, () => {}, 41, 20],
    [7, () => {}, 71, 4],
    [
      8,
      (r) => {
        r.board[1] = { ...gem(), bar: true }
      },
      61,
      4,
    ],
    [9, (r) => (r.combo = 4), 41, 12],
    [
      10,
      (r) => {
        r.board[1] = gem(1)
        r.board[2] = gem(2)
        r.board[3] = gem(3)
      },
      41,
      6,
    ],
    [11, (r) => (r.board[1] = gem(4)), 56, 2],
    [13, (r) => (r.steps = 2), 41, 8],
    [14, (r) => (r.board[1] = gem(3)), 44, 2],
    [15, (r) => (r.tray[0] = dot(1)), 41, 4],
    [16, (r) => (r.board[1] = gem(2)), 45, 2],
    [
      17,
      (r) => {
        r.board.fill(null)
        for (let y = 1; y < 8; y++) r.board[y * 8] = gem()
      },
      41,
      7,
    ],
    [18, () => {}, 41, 6],
    [19, () => {}, 53, 4],
    [
      20,
      (r) => {
        r.tray[0]!.shape = 4
        row(r, 1)
        row(r, 2)
      },
      123,
      25,
    ],
    [21, () => {}, 41, 6],
    [22, (r) => (r.gold = 2), 41, 8],
    [23, () => {}, 41, 10],
    [
      24,
      (r) => {
        r.tray[0]!.shape = 11
      },
      59,
      4,
    ],
    [
      25,
      (r) => {
        r.board[1]!.enchant = 'foil'
      },
      49,
      4,
    ],
    [
      27,
      (r) => {
        r.tray[0]!.enchant = 'feather'
      },
      41,
      8,
    ],
    [28, (r) => (r.boss = 'stone'), 41, 6],
    [29, (r) => (r.gold = 30), 51, 4],
    [30, () => {}, 41, 5.4],
    [
      31,
      (r) => {
        r.tray[0]!.shape = 4
      },
      43,
      7,
    ],
    [32, () => {}, 49, 4],
    [
      33,
      (r) => {
        r.turn = 3
      },
      41,
      10,
    ],
    [37, () => {}, 81, 4],
    [
      38,
      (r) => {
        r.relics.push(grant(34), grant(35), grant(36))
      },
      41,
      5.2,
    ],
    [
      39,
      (r) => {
        r.tray = [dot(), null, null]
      },
      41,
      12,
    ],
    [
      40,
      (r) => {
        r.round = 2
      },
      41,
      6,
    ],
    [
      41,
      (r) => {
        r.round = 1
        r.tray[0]!.shape = 2
      },
      48,
      4,
    ],
  ]
  for (const [id, setup, chips, mult] of scenarios)
    it(relicText[id][0] + '的藥力與倍率符合說明', () => {
      const r = run()
      row(r)
      r.relics = [grant(id)]
      setup(r)
      const result = place(r, 0, 0, 0)!
      expect(result.chips).toBe(chips)
      expect(result.mult).toBe(mult)
      expect(result.triggers).toContain(id)
    })
  it('冷靜頭腦保護前三步，第四次放置可以斷連', () => {
    const r = run()
    r.relics = [grant(12)]
    r.combo = 1
    for (let i = 0; i < 4; i++) {
      r.tray[0] = dot()
      place(r, 0, i, 0)
      expect(r.combo).toBe(i === 3 ? 0 : 1)
    }
  })
  it('報時鳥只在連擊為三的倍數時發三金', () => {
    const r = run()
    r.relics = [grant(26)]
    r.combo = 1
    row(r)
    expect(place(r, 0, 0, 0)!.coins).toBe(0)
    row(r)
    expect(place(r, 1, 0, 0)!.coins).toBe(3)
  })
  it('延時滴管每關增加兩步', () => {
    const r = run()
    r.relics = [grant(34)]
    startRound(r)
    expect(r.steps).toBe(22)
    startRound(r)
    expect(r.steps).toBe(22)
  })
  it('賞金秤在通關時加三金', () => {
    const r = run()
    r.relics = [grant(35)]
    r.steps = 0
    finish(r)
    expect(r.reward).toBe(6)
  })
  it('熟客票首件折三金且最低一金', () => {
    const r = run()
    r.relics = [grant(36)]
    finish(r)
    expect(r.shop[0].cost).toBe(Math.max(1, [4, 6, 8, 12][relics[r.shop[0].id].rarity] - 3))
  })
  it('按欄位順序觸發，先算加法再套乘法', () => {
    const r = run()
    row(r)
    r.relics = [grant(30), grant(0), grant(7)]
    const k = place(r, 0, 0, 0)!
    expect(k.triggers).toEqual([30, 0, 7])
    expect(k.score).toBe(Math.floor(71 * 8 * 1.35))
  })
  it('蓄力瓶會在消除後歸零，黃金比例遵守上限', () => {
    const r = run()
    r.relics = [grant(2), grant(14)]
    place(r, 0, 3, 5)
    expect(r.relics[0].charge).toBe(1)
    row(r, 0, 3)
    r.tray[1] = dot(3)
    expect(place(r, 1, 0, 0)!.coins).toBe(5)
    expect(r.relics[0].charge).toBe(0)
    row(r, 1, 3)
    expect(place(r, 2, 0, 1)!.coins).toBe(0)
  })
})
describe('八種鍋主、附魔與藥劑', () => {
  it('迷霧中的鳳凰羽救回棋盤後會揭露可放的方塊', () => {
    const r = run()
    r.boss = 'mist'
    r.board.fill(gem())
    r.items = ['phoenix']
    r.tray = [{ ...dot(), shape: 16 }, dot(), null]
    resolveRound(r)
    expect(r.phase).toBe('play')
    expect(r.tray[0]?.shape).toBe(0)
    expect(legal(r, r.tray[0]!, 2, 2)).toBe(true)
  })
  it('鍋滿時檢查實際可旋轉落點，不會被對稱形狀永久卡住', () => {
    const r = run()
    r.board.fill(gem())
    r.board[0] = null
    r.board[8] = null
    r.items = []
    r.hero = 'witch'
    r.tray = [{ ...dot(), shape: 1 }, null, null]
    resolveRound(r)
    expect(r.phase).toBe('play')
    r.tray = [{ ...dot(), shape: 13 }, null, null]
    resolveRound(r)
    expect(r.phase).toBe('lost')
  })
  it('石化開場六格；鏡像反轉形狀；迷霧只揭露第一塊', () => {
    const r = run()
    r.order[0] = 'stone'
    r.round = 2
    startRound(r)
    expect(r.board.filter(Boolean)).toHaveLength(6)
    const tile = { ...dot(), shape: 5 }
    expect(form(tile, true).cells).not.toEqual(form(tile).cells)
    r.boss = 'mist'
    expect(visible(r, 0)).toBe(true)
    expect(visible(r, 1)).toBe(false)
  })
  it('偏食無指定元素不計分，乾旱取消純淨倍率', () => {
    const r = run()
    r.boss = 'picky'
    r.picky = 3
    row(r)
    expect(place(r, 0, 0, 0)!.score).toBe(0)
    r.boss = 'drought'
    row(r)
    const k = place(r, 1, 0, 0)!
    expect(k.mult).toBe(3)
  })
  it('沉重固定大形狀，小方塊袋有後備形狀', () => {
    const r = run()
    r.boss = 'heavy'
    r.deck = [dot()]
    draw(r)
    expect(r.tray.every((t) => form(t!).cells.length >= 4)).toBe(true)
  })
  it('窄鍋按 6×6 消除，貪食每四手扣金', () => {
    const r = run()
    r.boss = 'narrow'
    expect(activeSize(r)).toBe(6)
    expect(legal(r, dot(), 0, 0)).toBe(false)
    for (let x = 2; x <= 6; x++) r.board[8 + x] = gem()
    expect(place(r, 0, 1, 1)!.lines[0]).toHaveLength(6)
    r.boss = 'greedy'
    r.turn = 3
    const gold = r.gold
    place(r, 1, 2, 2)
    expect(r.gold).toBe(gold - 1)
  })
  it('同色、彩虹判定純淨，石格會破壞純度', () => {
    const r = run()
    row(r)
    r.board[1] = { ...gem(2), enchant: 'rainbow' }
    expect(evaluate(r, dot(), 0, 0).pure).toBe(1)
    r.board[2] = gem(4)
    expect(evaluate(r, dot(), 0, 0).pure).toBe(0)
  })
  it('炸藥 3×3 可連鎖，金箔每格一次，玻璃按種子移除本體', () => {
    const r = run()
    row(r)
    r.board[1] = { ...gem(), enchant: 'blast' }
    r.board[10] = { ...gem(), enchant: 'blast' }
    r.board[19] = { ...gem(), enchant: 'foil' }
    r.rng = 7
    r.board[3] = { ...gem(), piece: 3, enchant: 'glass' }
    const k = place(r, 0, 0, 0)!
    expect(k.removed).toContain(19)
    expect(k.coins).toBe(1)
    expect(r.deck.some((p) => p.id === 3)).toBe(false)
  })
  it('羽毛不耗步數、鏡面允許旋轉、鉛塊生成石格、種子和琉璃改格值', () => {
    const r = run()
    r.tray[0]!.enchant = 'feather'
    place(r, 0, 0, 0)
    expect(r.steps).toBe(20)
    r.tray[1]!.enchant = 'mirror'
    expect(rotate(r, 1)).toBe(true)
    r.tray[1]!.enchant = 'lead'
    place(r, 1, 1, 0)
    expect(r.board.some((g) => g?.element === 4)).toBe(true)
    expect(cellValue({ ...gem(), enchant: 'lead' }, 3)).toBe(20)
    expect(cellValue({ ...gem(), enchant: 'seed', born: 1 }, 5)).toBe(9)
    expect(cellValue({ ...gem(), enchant: 'glass' }, 4)).toBe(10)
  })
  it('旋轉藥、碎石錘、重抽與炸藥包只在合法動作時消耗', () => {
    const r = run()
    r.items = ['turn', 'hammer']
    expect(useItem(r, 0, 0)).toBe(true)
    expect(r.tray[0]!.spin).toBe(1)
    expect(useItem(r, 0, 0)).toBe(false)
    r.board[0] = gem(4)
    expect(useItem(r, 0, 0)).toBe(true)
    r.items = ['redraw', 'bomb']
    r.tray = [null, null, null]
    useItem(r, 0)
    expect(r.tray.every(Boolean)).toBe(true)
    r.board[9] = gem()
    r.board[18] = gem()
    expect(useItem(r, 0, 9)).toBe(true)
    expect(r.board.every((g) => !g)).toBe(true)
  })
  it('時砂恢復棋盤、托盤與 PRNG，首領結算後封鎖；鳳凰羽只救一次', () => {
    const r = run()
    r.items = ['sand']
    const before = structuredClone(r)
    place(r, 0, 0, 0)
    const restored = restoreSand(r, before)!
    expect(restored.board).toEqual(before.board)
    expect(restored.tray).toEqual(before.tray)
    expect(restored.rng).toBe(before.rng)
    expect(restored.items).toEqual([])
    r.boss = 'greedy'
    r.phase = 'shop'
    expect(restoreSand(r, before)).toBeNull()
    r.phase = 'play'
    r.board.fill(gem())
    r.items = ['phoenix', 'phoenix']
    resolveRound(r)
    expect(r.board.filter((g) => !g)).toHaveLength(16)
    r.board.fill(gem())
    resolveRound(r)
    expect(r.phase).toBe('lost')
  })
})
describe('商店、角色與每日', () => {
  it('相同種子的商店和重抽完全相同，買賣不重複扣款', () => {
    const a = run(),
      b = run()
    for (const r of [a, b]) {
      r.gold = 40
      finish(r)
      rollShop(r)
    }
    expect(a.shop).toEqual(b.shop)
    expect(a.shop).toHaveLength(5)
    const price = a.shop[0].cost,
      gold = a.gold
    expect(buy(a, 0)).toBe(true)
    expect(buy(a, 0)).toBe(false)
    expect(a.gold).toBe(gold - price)
    sell(a, 0)
    expect(a.gold).toBe(gold - price + Math.floor(price / 2))
  })
  it('加入／附魔／刪除袋中指定方塊，保留最後一塊', () => {
    const r = run()
    r.phase = 'shop'
    r.gold = 50
    r.shop = [
      { kind: 'add', id: 0, piece: { id: 99, shape: 2, element: 1 }, cost: 3 },
      { kind: 'enchant', id: 0, cost: 4 },
      { kind: 'remove', id: 0, cost: 3 },
    ]
    buy(r, 0)
    const id = r.deck.at(-1)!.id
    expect(buy(r, 1, id)).toBe(true)
    expect(r.deck.at(-1)?.enchant).toBe(enchants[0])
    expect(buy(r, 2, id)).toBe(true)
    expect(r.deck).toHaveLength(20)
    r.deck = [r.deck[0]]
    r.shop[2].sold = false
    expect(buy(r, 2, r.deck[0].id)).toBe(false)
  })
  it('六位角色的起始差異與商人利息', () => {
    expect(newRun(1).items).toEqual(['hammer'])
    expect(newRun(1, 'smith').relics[0].id).toBe(0)
    const m = newRun(1, 'merchant')
    startRound(m)
    m.gold = 50
    finish(m)
    expect(m.reward).toBe(18)
    const w = newRun(1, 'witch')
    startRound(w)
    expect(w.target).toBe(375)
    expect(canTurn(w, w.tray[0]!)).toBe(true)
    const s = newRun(1, 'scholar')
    startRound(s)
    expect(s.relics[0].temporary).toBe(true)
    startRound(s)
    expect(s.relics).toHaveLength(1)
    const tiny = newRun(1, 'minimalist')
    startRound(tiny)
    expect(tiny.steps).toBe(25)
    expect(tiny.deck.every((p) => form({ ...p, spin: 0 }).cells.length <= 3)).toBe(true)
  })
  it('火候規則累加至 10，UTC+8 日界正確，相同日期局面一致', () => {
    const r = newRun(1, 'apprentice', 10)
    startRound(r)
    expect(r.steps).toBe(18)
    expect(r.gold).toBe(2)
    expect(r.board.filter(Boolean)).toHaveLength(2)
    expect(comboLimit(r)).toBe(2)
    r.round = 1
    startRound(r)
    expect(r.boss).toBeTruthy()
    expect(r.target).toBeGreaterThan(targetFor(1, 0, 'apprentice'))
    const day = dayKey(Date.parse('2026-12-01T16:00:00Z'))
    expect(day).toBe('2026-12-02')
    expect(newRun(10, 'apprentice', 0, day)).toEqual(newRun(99, 'witch', 8, day))
  })
  it('同種子逐步重播，在相同盤面選擇相同落點', () => {
    const replay = () => {
      const r = newRun(hash('repeat'))
      startRound(r)
      r.phase = 'play'
      while (r.phase === 'play') {
        expect(bestMove(r)).not.toBeNull()
        aiStep(r)
      }
      return r
    }
    expect(replay()).toEqual(replay())
  })
})
describe('存檔、遷移與長期進度', () => {
  it('編碼往返保留進行中局面及復原點', () => {
    const s = fresh()
    s.run = run()
    s.undo = structuredClone(s.run)
    place(s.run, 0, 1, 1)
    sync(s)
    expect(migrate(encode(s))).toEqual(s)
  })
  it('遷移 v1 加入新預設欄位，隔日重設任務，損壞資料回到工坊', () => {
    const s = migrate(
      JSON.stringify({
        version: 1,
        profile: { sand: 18, settings: { speed: 4 }, daily: { day: '2025-01-01' } },
      }),
      '2026-12-01',
    )
    expect(s.version).toBe(SAVE_VERSION)
    expect(s.profile.sand).toBe(18)
    expect(s.profile.settings.speed).toBe(4)
    expect(s.profile.daily.progress).toEqual([0, 0, 0])
    expect(migrate('{').run).toBeNull()
    expect(migrate('{"version":333}').version).toBe(SAVE_VERSION)
  })
  it('每局及達成獎勵只發一次，解鎖角色、觸媒與逐級火候', () => {
    const s = fresh()
    s.run = run()
    const r = s.run
    r.phase = 'won'
    r.clears = 24
    r.lines = 100
    r.best = 11000
    r.peakGold = 40
    sync(s)
    const sand = s.profile.sand
    sync(s)
    expect(s.profile.sand).toBe(sand)
    expect(s.profile.stats.runs).toBe(1)
    expect(s.profile.stats.lines).toBe(100)
    expect(s.profile.heroes).toHaveLength(6)
    expect(s.profile.heat).toBe(1)
    expect(poolFor(s.profile)).toContain(38)
  })
  it('每日任務領取一次，外觀只花星砂且能切換', () => {
    const p = fresh().profile
    p.daily.progress = [40, 4000, 6]
    expect(claim(p, 0)).toBe(true)
    expect(claim(p, 0)).toBe(false)
    claim(p, 1)
    expect(selectTheme(p, 1)).toBe(true)
    expect(p.sand).toBe(0)
    expect(selectTheme(p, 2)).toBe(false)
    expect(selectTheme(p, 0)).toBe(true)
  })
})

describe('R02 首局、計分回放與回訪', () => {
  it('偏食同時消兩列時，觸媒只計符合元素的線', () => {
    const r = run()
    r.boss = 'picky'
    r.picky = 3
    r.relics = [grant(3), grant(30)]
    row(r, 0, 0)
    row(r, 1, 3)
    const tile = { ...dot(), shape: 2 }
    const a = evaluate(r, tile, 0, 0)
    expect(a.lines).toHaveLength(2)
    expect(a.triggers).toEqual([30])
    expect(a).toMatchObject({ chips: 42, mult: 2.7, score: 113 })
  })
  it('空鍋法則同時發五金，若留一格便不觸發', () => {
    const r = run()
    r.relics = [grant(6)]
    row(r)
    const clean = evaluate(r, dot(), 0, 0)
    expect([clean.perfect, clean.mult, clean.coins]).toEqual([true, 20, 5])
    r.board[8] = gem()
    expect(evaluate(r, dot(), 0, 0)).toMatchObject({ perfect: false, mult: 4, coins: 0 })
  })
  it('連鎖反應的 1.1 加乘從第六擊開始，第四十五擊後封頂', () => {
    const r = run()
    r.relics = [grant(9)]
    row(r)
    for (const combo of [4, 5, 6, 45, 46]) {
      r.combo = combo - 1
      const factor = combo < 5 ? 1 : 1.5 * 1.1 ** Math.min(40, combo - 5)
      expect(evaluate(r, dot(), 0, 0).mult).toBeCloseTo((combo + 3) * factor, 5)
    }
  })
  it('黃金比例交點計兩份藥力，發一枚金幣', () => {
    const r = run()
    r.relics = [grant(14)]
    row(r)
    for (let y = 1; y < 8; y++) r.board[y * 8] = gem()
    expect(evaluate(r, dot(3), 0, 0)).toMatchObject({ chips: 87, coins: 1 })
  })
  it('深井繩與銅杵依三個關序分別加成', () => {
    const r = run()
    row(r)
    r.relics = [grant(40), grant(41)]
    for (const round of [0, 1, 2, 7]) {
      r.round = round
      const n = 2 + (round % 3)
      expect(evaluate(r, dot(), 0, 0)).toMatchObject({ chips: 41 + n, mult: 4 + [1, 2, 2][round % 3] })
    }
  })
  it('舊版局中存檔及時砂快照保留棋盤、最高分及亂數', () => {
    const old = JSON.parse(encode(fresh('2026-12-01')))
    old.version = 2
    old.run = run()
    old.run.best = 40
    old.profile.stats.best = 60
    old.profile.stats.runs = 1
    old.run.board[9] = gem(3)
    delete old.run.firstRun
    delete old.run.bestHand
    delete old.profile.login
    delete old.profile.tips
    delete old.recordAtStart
    old.undoProfile = structuredClone(old.profile)
    old.undo = structuredClone(old.run)
    const s = migrate(JSON.stringify(old), '2026-12-01')
    expect(s.run).toMatchObject({
      board: old.run.board,
      tray: old.run.tray,
      rng: old.run.rng,
      best: 40,
      firstRun: false,
      bestHand: null,
    })
    expect(s.undo).toEqual(s.run)
    expect(s.recordAtStart).toBe(60)
    visit(s, '2026-12-01')
    expect(s.undoProfile!.login).toEqual(s.profile.login)
  })
  it('四格水元素無清線時，潮汐瓶的每個結算節點都能驗算', () => {
    const r = run()
    r.relics = [grant(15)]
    r.tray[0] = { ...dot(1), shape: 13 }
    const a = place(r, 0, 2, 2)!
    expect(a.trace?.map((s) => [s.chips, s.mult, handScore(s.chips, s.mult)])).toEqual([
      [4, 1, 4],
      [4, 2, 8],
    ])
    expect(a.score).toBe(8)
    expect(handScore(100, 1.15)).toBe(115)
    expect(handScore(41, 7.25)).toBe(297)
  })
  it('偏食禁分時最終倍率為零，過關清盤不會被誤認為完美清空', () => {
    const r = run()
    r.boss = 'picky'
    r.picky = 3
    row(r)
    expect(place(r, 0, 0, 0)).toMatchObject({ score: 0, mult: 0, perfect: true })
    r.boss = null
    r.board[55] = gem(2)
    row(r)
    r.target = 1
    const a = place(r, 1, 0, 0)!
    expect(a.perfect).toBe(false)
    expect(r.phase).toBe('shop')
    expect(r.bestHand).toMatchObject({
      chips: a.chips,
      mult: a.mult,
      score: a.score,
      lines: a.lines,
      drop: a.drop,
    })
    expect(r.bestHand!.board[55]).toBe(2)
    expect(r.bestHand!.board.filter((e) => e >= 0)).toHaveLength(9)
  })
  it('窄鍋的四角與邊界採六格棋盤計算', () => {
    const r = run()
    r.boss = 'narrow'
    r.relics = [grant(1), grant(37)]
    for (let x = 2; x <= 6; x++) r.board[8 + x] = gem()
    expect(place(r, 0, 1, 1)!.chips).toBe(1 + 30 + 20 + 30)
  })
  it('三步教學可依序完成，最後一步接續第二步的棋盤與連擊', () => {
    let r = lesson(0)
    for (let step = 0; step < 3; step++) {
      if (step) r = lesson(step, r)
      const i = lessonDrops[step][0]
      const res = place(r, 0, i % 8, i >> 3)!
      expect(res.lines.length).toBe([1, 2, 1][step])
      expect(r.combo).toBe([1, 1, 2][step])
      if (step === 2) expect(res.perfect).toBe(true)
    }
  })
  it('首局前兩關補牌偏小，袋子皆放不下時借一格，第三關回歸原袋', () => {
    const r = newRun(1, 'apprentice', 0, '', undefined, true)
    for (const round of [0, 1]) {
      r.round = round
      r.board.fill(null)
      let small = 0
      for (let i = 0; i < 100; i++) {
        draw(r)
        small += r.tray.filter((t) => form(t!).cells.length <= 3).length
      }
      expect(small).toBeGreaterThan(180)
    }
    r.deck = [{ ...dot(), shape: 13 }]
    r.board.fill(gem())
    r.board[30] = null
    draw(r)
    expect(anyMove(r)).toBe(true)
    expect(r.deck).toHaveLength(1)
    r.round = 2
    draw(r)
    expect(anyMove(r)).toBe(false)
    expect(newRun(1, 'smith', 0, '2026-12-01', undefined, true)).toEqual(newRun(2, 'witch', 0, '2026-12-01'))
  })
  it('每日登入重讀防重領，第七天發大獎，第八天循環，漏一天重計', () => {
    const s = fresh()
    s.undoProfile = structuredClone(s.profile)
    const rewards = [1, 2, 3, 4, 5, 6, 15, 1]
    rewards.forEach((reward, i) => {
      const day = '2026-12-0' + (i + 1)
      expect(visit(s, day)).toBe(reward)
      expect(visit(migrate(encode(s), day), day)).toBe(0)
    })
    expect(s.profile.login.streak).toBe(8)
    expect(s.profile.sand).toBe(37)
    expect(s.undoProfile!.sand).toBe(37)
    expect(visit(s, '2026-12-10')).toBe(1)
    expect(s.profile.login.streak).toBe(1)
  })
  it('每日挑戰在零分開局即記為已玩，翌日更新', () => {
    const s = fresh('2026-12-01')
    s.run = newRun(1, 'apprentice', 0, '2026-12-01')
    sync(s, '2026-12-01')
    expect(s.profile.daily.played).toBe(true)
    visit(s, '2026-12-02')
    expect(s.profile.daily.played).toBe(false)
  })
})
