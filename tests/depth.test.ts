import { describe, it, expect } from 'vitest'
import {
  advance,
  chooseNode,
  comboLimit,
  draw,
  evaluate,
  legal,
  nearestPlacement,
  newRun,
  place,
  resolveRound,
  rotate,
  startRound,
  targetFor,
  useItem,
} from '../src/core/game'
import { chart, accessible, camp, collect } from '../src/core/route'
import { events, eventChoice } from '../src/core/events'
import { aiStep, aiTravel } from '../src/core/ai'
import { fresh, migrate, sync, seen, codexTotals, masteryLevel } from '../src/core/profile'
import { bosses, type Gem, type Run, type Tile, type NodeKind } from '../src/core/model'
import { cellValue, relics, setCounts } from '../src/core/relics'
import { grant, rollShop } from '../src/core/shop'
import { heroText, bossText, relicText } from '../src/i18n/catalog'
import { encounters } from '../src/i18n/atlas'
import { relicFormula } from '../src/i18n/symbols'
import { eventArt, heroArt, keeperArt, relicArt } from '../src/render/portraits'
const tile = (): Tile => ({ id: 0, shape: 0, spin: 0, element: 0 })
const gem = (element: Gem['element'] = 0): Gem => ({ piece: 0, born: 0, element })
function battle(id?: number) {
  const r = newRun(941)
  startRound(r)
  r.phase = 'play'
  r.target = 1e6
  r.tray = [tile(), tile(), tile()]
  if (id !== undefined) r.relics = [grant(id)]
  return r
}
function fill(r: Run) {
  for (let i = 1; i < 8; i++) r.board[i] = gem()
}
function visit(kind: NodeKind) {
  const r = newRun(156)
  r.route.rows[0][0] = kind
  expect(chooseNode(r, 0)).toBe(true)
  return r
}
describe('航圖與路線獎勵', () => {
  it('同種子同層重現。左右分支各兩條路，中間三條，終點必為鍋主', () => {
    for (let i = 0; i < 40; i++) {
      const a = chart(i, 2)
      expect(a).toEqual(chart(i, 2))
      expect(a.rows[2]).toEqual(['boss'])
      for (const n of [0, 1, 2]) {
        a.path = [n]
        expect([0, 1, 2].filter((c) => accessible(a, c))).toHaveLength(n === 1 ? 3 : 2)
      }
    }
    const r = visit('event')
    eventChoice(r, 1)
    advance(r)
    const snapshot = JSON.stringify(r)
    expect(chooseNode(r, 2)).toBe(false)
    expect(JSON.stringify(r)).toBe(snapshot)
    r.route.rows[1][1] = 'chest'
    chooseNode(r, 1)
    collect(r, -1)
    chooseNode(r, 0)
    expect(r.boss).toBe(r.order[0])
    r.score = r.target
    resolveRound(r)
    advance(r)
    expect(r.phase).toBe('route')
    expect(r.round).toBe(3)
    expect(r.route.path).toEqual([])
  })
  it('菁英鍋目標與稀有度；滿欄替換、拒領兩次及寶箱金幣', () => {
    const r = visit('elite')
    expect(r.target).toBe(Math.round(targetFor(1, 0, 'apprentice') * 1.4))
    r.score = r.target
    resolveRound(r)
    expect(r.eliteWins).toBe(1)
    expect(new Set(r.route.gifts).size).toBe(3)
    expect(r.route.gifts.every((id) => relics[id].rarity >= 1)).toBe(true)
    r.relics = [0, 1, 2, 3, 4].map((id) => grant(id))
    const id = r.route.gifts.find((i) => i > 4)!
    expect(collect(r, -1)).toBe(false)
    expect(collect(r, id)).toBe(false)
    expect(collect(r, id, 3)).toBe(true)
    expect(r.relics[3].id).toBe(id)
    expect(collect(r, id)).toBe(false)
    const b = visit('chest'),
      old = b.gold
    collect(b, -1)
    expect(b.gold).toBe(old + 8)
  })
  it('營火指定附魔或刪兩個不同身分，不可清空方塊袋或重領', () => {
    const r = visit('camp'),
      e = r.route.enchant
    expect(camp(r, [2])).toBe(true)
    expect(r.deck[2].enchant).toBe(e)
    expect(camp(r, [2])).toBe(false)
    const b = visit('camp')
    expect(camp(b, [2, 2])).toBe(false)
    expect(camp(b, [1, 4])).toBe(true)
    expect(b.deck).toHaveLength(18)
    expect(b.deck.some((p) => [1, 4].includes(p.id))).toBe(false)
    const c = visit('camp')
    c.deck = c.deck.slice(0, 2)
    expect(camp(c, [0, 1])).toBe(false)
  })
  it('路過商店的貨架只生成一次，離開回到同層', () => {
    const r = visit('shop')
    expect(r.shop).toHaveLength(5)
    expect(r.reward).toBe(0)
    const s = fresh()
    s.run = r
    expect(migrate(JSON.stringify(s)).run).toEqual(r)
    advance(r)
    expect(r.phase).toBe('route')
    expect(r.route.path).toEqual([0])
  })
})
describe('十五個奇遇的決策與代價', () => {
  const checks: ((r: Run) => void)[] = [
    (r) => {
      expect(r.relics).toHaveLength(2)
      expect(r.relics.every((i) => relics[i.id].rarity >= 1)).toBe(true)
    },
    (r) => {
      expect(r.cellBonus).toBe(3)
      expect(r.deck.filter((p) => p.enchant === 'lead')).toHaveLength(2)
    },
    (r) => expect([15, 27]).toContain(r.gold),
    (r) => {
      expect(r.nextSteps).toBe(5)
      expect(r.gold).toBe(16)
    },
    (r) => {
      expect(r.deck).toHaveLength(18)
      expect(r.gold).toBe(26)
    },
    (r) => {
      expect(r.deck.some((p) => p.enchant === 'rainbow')).toBe(true)
      expect(r.nextSteps).toBe(-2)
    },
    (r) => {
      expect(r.items).toHaveLength(0)
      expect(r.gold).toBe(27)
    },
    (r) => {
      expect(r.deck.filter((p) => p.element === 0)).toHaveLength(3)
      expect(r.gold).toBe(23)
    },
    (r) => {
      expect(r.cellBonus).toBe(2)
      expect(r.nextSteps).toBe(-3)
    },
    (r) => {
      expect(r.gold).toBe(13)
      expect(relics[r.relics[1].id].rarity).toBeGreaterThanOrEqual(2)
    },
    (r) => {
      expect(r.items).toHaveLength(2)
      expect(r.deck.at(-1)?.enchant).toBe('lead')
    },
    (r) => {
      expect(r.deck.at(-1)?.enchant).toBe('feather')
      expect(r.gold).toBe(17)
    },
    (r) => {
      expect(r.gold).toBe(30)
      expect(r.nextSteps).toBe(-4)
    },
    (r) => {
      expect(r.deck.filter((p) => p.enchant)).toHaveLength(3)
      expect(r.gold).toBe(16)
    },
    (r) => {
      expect(r.deck.find((p) => p.enchant === 'glass')?.shape).toBe(0)
      expect(r.gold).toBe(22)
    },
  ]
  events.forEach((_, id) =>
    it(encounters[id][0], () => {
      const r = visit('event')
      r.route.event = id
      r.relics = [grant(1)]
      r.deck.forEach((p) => (p.element = 1))
      r.gold = 20
      const other = structuredClone(r),
        pass = structuredClone(r)
      expect(eventChoice(r, 0)).toBe(true)
      checks[id](r)
      eventChoice(other, 0)
      expect(other).toEqual(r)
      expect(eventChoice(r, 0)).toBe(false)
      expect(eventChoice(pass, 1)).toBe(true)
      expect(pass.gold).toBe(21)
      expect(pass.deck).toHaveLength(20)
      advance(r)
      expect(r.phase).toBe('route')
    }),
  )
  it('不能用付不起的金幣交換；存檔不會重擲已揭曉的結果', () => {
    const r = visit('event')
    r.route.event = 2
    r.gold = 4
    const before = structuredClone(r)
    expect(eventChoice(r, 0)).toBe(false)
    expect(r).toEqual(before)
    r.gold = 5
    eventChoice(r, 0)
    const s = fresh()
    s.run = r
    const resumed = migrate(JSON.stringify(s)).run!
    expect(eventChoice(resumed, 0)).toBe(false)
    expect(resumed).toEqual(r)
  })
})
describe('新增觸媒逐件驗算', () => {
  const scored: [number, (r: Run) => void, number, number, number][] = [
    [42, (r) => (r.relics[0].charge = 8), 49, 4, 0],
    [
      43,
      (r) => {
        r.tray[0]!.element = 1
        r.lastElement = 2
      },
      41,
      5,
      0,
    ],
    [
      44,
      (r) => {
        r.tray[0]!.element = 2
        r.deck[0].enchant = 'foil'
      },
      45,
      2,
      0,
    ],
    [45, (r) => (r.tray[0]!.element = 3), 41, 2, 3],
    [46, (r) => (r.board[1] = gem(2)), 41, 3.2, 0],
    [47, (r) => (r.board[1] = gem(1)), 41, 5, 0],
    [48, (r) => (r.board[1] = { ...gem(2), enchant: 'mirror' }), 76, 2, 0],
    [
      49,
      (r) => {
        r.tray[0]!.element = 3
        r.lastElement = 3
      },
      41,
      4,
      0,
    ],
    [50, (r) => (r.board[1] = gem(4)), 41, 5, 0],
    [
      52,
      (r) => {
        r.board[1] = gem(2)
        r.turn = 9
      },
      53,
      2,
      0,
    ],
    [54, (r) => (r.deck.length = 16), 41, 8, 0],
    [55, (r) => (r.lastElement = 1), 41, 5.8, 0],
    [56, (r) => (r.steps = 1), 161, 4, 0],
    [57, (r) => (r.bottles = 8), 41, 10, 0],
    [
      58,
      (r) => {
        for (let i = 8; i < 64; i += 8) r.board[i] = gem()
      },
      131,
      7,
      0,
    ],
    [
      59,
      (r) => {
        r.board.fill(null)
        r.tray = [tile(), null, null]
      },
      1,
      4,
      0,
    ],
    [60, () => {}, 41, 10, 0],
    [62, (r) => (r.board[2] = gem(4)), 41, 2, 2],
    [
      63,
      (r) => {
        r.board.fill(null)
        r.tray[0]!.shape = 16
      },
      25,
      1,
      0,
    ],
    [64, () => {}, 57, 4, 2],
    [65, (r) => (r.combo = 1), 41, 9, 0],
    [67, (r) => (r.tray[1] = null), 65, 4, 0],
  ]
  scored.forEach(([id, setup, chips, mult, coins]) =>
    it(relicText[id][0], () => {
      const r = battle(id)
      fill(r)
      setup(r)
      const before = structuredClone(r)
      const preview = evaluate(r, r.tray[0]!, 0, 0)
      expect(r).toEqual(before)
      expect(preview).toMatchObject({ chips, mult, coins })
      expect(place(r, 0, 0, 0)).toMatchObject({ score: preview.score, triggers: [id] })
      if (id === 67) {
        expect(r.tray.every(Boolean)).toBe(true)
        expect(r.tray[2]).toEqual(before.tray[2])
      }
    }),
  )
  it('灰燼印只從無清線火方塊蓄力', () => {
    const r = battle(42)
    place(r, 0, 0, 0)
    expect(r.relics[0].charge).toBe(4)
  })
  it('潮汐鐘檢查袋中水元素', () => {
    const r = battle(51)
    r.deck.forEach((p) => (p.element = 1))
    startRound(r)
    expect(r.steps).toBe(23)
  })
  it('金庫鑰在鍋主關額外八金', () => {
    const r = battle(53)
    r.boss = 'ash'
    r.steps = 0
    r.score = r.target
    resolveRound(r)
    expect(r.reward).toBe(11)
  })
  it('空瓶架須兩欄都空才補藥', () => {
    const r = battle(61)
    r.items = []
    startRound(r)
    startRound(r)
    expect(r.items).toEqual(['redraw'])
  })
  it('旅人錢囊只在進店加兩金', () => {
    const r = battle(66)
    r.gold = 20
    r.phase = 'shop'
    rollShop(r, true)
    expect(r.gold).toBe(22)
    rollShop(r)
    expect(r.gold).toBe(20)
  })
  it('萬向儀開場少三步，可旋轉，五手才斷連', () => {
    const r = battle(68)
    startRound(r)
    r.phase = 'play'
    expect(rotate(r, 0)).toBe(true)
    expect(r.steps).toBe(17)
    expect(comboLimit(r)).toBe(5)
  })
  it('雙色聖杯承認兩色純淨線，保留石格限制', () => {
    const r = battle(69)
    fill(r)
    r.board[1] = gem(2)
    expect(evaluate(r, tile(), 0, 0).pure).toBe(1)
    expect(evaluate(r, tile(), 0, 0).mult).toBe(5)
    r.board[2] = gem(4)
    expect(evaluate(r, tile(), 0, 0).pure).toBe(0)
  })
  it('折時沙漏讓最後一塊在清線或剩三步以內時免步', () => {
    const r = battle(70)
    place(r, 0, 1, 1)
    place(r, 1, 2, 2)
    const quiet = structuredClone(r)
    place(quiet, 2, 3, 3)
    expect(quiet.steps).toBe(17)
    const late = structuredClone(r)
    late.steps = 3
    place(late, 2, 3, 3)
    expect(late.steps).toBe(3)
    fill(r)
    place(r, 2, 0, 0)
    expect(r.steps).toBe(18)
  })
  it('碎星羅盤補炸藥，清線粉碎遠處石格', () => {
    const r = battle(71)
    startRound(r)
    expect(r.items).toContain('bomb')
    r.phase = 'play'
    r.tray[0] = tile()
    fill(r)
    r.board[63] = gem(4)
    const without = structuredClone(r)
    without.relics = []
    const base = evaluate(without, tile(), 0, 0).chips
    expect(evaluate(r, tile(), 0, 0).chips).toBe(base + 18)
    r.board[61] = r.board[62] = gem(4)
    expect(evaluate(r, tile(), 0, 0).chips).toBe(base + 48)
    r.boss = 'picky'
    r.picky = 2
    const rejected = place(r, 0, 0, 0)!
    expect(rejected.score).toBe(0)
    expect(rejected.triggers).not.toContain(71)
    expect(rejected.removed).toContain(63)
  })
  it('三件同元素才有共鳴，放置其他元素不加成', () => {
    const r = battle()
    r.relics = [grant(0), grant(19)]
    expect(evaluate(r, tile(), 0, 0).mult).toBe(1)
    r.relics.push(grant(42))
    expect(setCounts(r)).toEqual([3, 0, 0, 0])
    expect(evaluate(r, tile(), 0, 0).mult).toBe(4)
    expect(evaluate(r, { ...tile(), element: 1 }, 0, 0).mult).toBe(1)
  })
})
describe('新鍋主、附魔、藥劑與角色', () => {
  function keeper(id: Run['order'][number]) {
    const r = battle()
    r.round = 2
    r.order[0] = id
    startRound(r)
    r.phase = 'play'
    r.target = 1e6
    return r
  }
  it('落灰只在第五手落石', () => {
    const r = keeper('ash')
    r.turn = 4
    r.tray[0] = tile()
    place(r, 0, 0, 0)
    expect(r.board.filter((g) => g?.element === 4)).toHaveLength(1)
  })
  it('霜凍兩步斷連', () => expect(comboLimit(keeper('winter'))).toBe(2))
  it('徵稅少三步', () => expect(keeper('toll').steps).toBe(17))
  it('化石林第四手未消生兩石', () => {
    const r = keeper('fossil')
    r.turn = 3
    r.tray[0] = tile()
    place(r, 0, 0, 0)
    expect(r.board.filter((g) => g?.element === 4)).toHaveLength(2)
  })
  it('蝕日王同時石化、乾旱、落灰', () => {
    const r = keeper('eclipse')
    expect(r.board.filter(Boolean)).toHaveLength(6)
    r.board.fill(null)
    fill(r)
    r.tray[0] = tile()
    r.turn = 4
    expect(place(r, 0, 0, 0)!.mult).toBe(2)
    expect(r.board.filter(Boolean)).toHaveLength(1)
  })
  it('深海巨鯨同時沉重、徵稅、吞金，第八層只從兩位終焉中取一', () => {
    const r = keeper('leviathan')
    r.deck = [tile()]
    draw(r)
    expect(r.tray[0]?.shape).toBe(13)
    expect(r.steps).toBe(17)
    r.turn = 3
    place(r, 0, 0, 0)
    expect(r.gold).toBe(3)
    expect(new Set(Array.from({ length: 100 }, (_, i) => newRun(i).order[7]))).toEqual(
      new Set(['eclipse', 'leviathan']),
    )
  })
  it('炙紋放置加十二藥力', () => {
    const r = battle()
    r.tray[0]!.enchant = 'ember'
    expect(place(r, 0, 0, 0)?.chips).toBe(13)
  })
  it('凝露需要計分消除才獲兩金', () => {
    const r = battle()
    fill(r)
    r.tray[0]!.enchant = 'dew'
    expect(place(r, 0, 0, 0)?.coins).toBe(2)
  })
  it('苔衣留兩步格值十五', () => {
    expect([1, 2].map((t) => cellValue({ ...gem(), enchant: 'moss' }, t))).toEqual([5, 15])
  })
  it('金印只在付得起時消耗金幣', () => {
    const r = battle()
    const t = { ...tile(), enchant: 'ingot' as const }
    expect(evaluate(r, t, 0, 0)).toMatchObject({ chips: 26, coins: -1 })
    r.gold = 0
    expect(evaluate(r, t, 0, 0)).toMatchObject({ chips: 1, coins: 0 })
  })
  it('漏刻露增加三步且耗瓶', () => {
    const r = battle()
    r.items = ['hour']
    useItem(r, 0)
    expect([r.steps, r.bottles, r.items.length]).toEqual([23, 1, 0])
  })
  it('虹彩露只染當批', () => {
    const r = battle()
    r.items = ['prism']
    useItem(r, 0)
    expect(r.tray.every((t) => t?.enchant === 'rainbow')).toBe(true)
    expect(r.deck.every((p) => !p.enchant)).toBe(true)
  })
  it('裂隙鑿只清選定的橫列', () => {
    const r = battle()
    fill(r)
    r.board[8] = gem()
    r.items = ['chisel']
    expect(useItem(r, 0, 23)).toBe(false)
    expect(useItem(r, 0, 0)).toBe(true)
    expect(r.board.filter(Boolean)).toHaveLength(1)
  })
  it('縮形粉保留身分元素及附魔', () => {
    const r = battle()
    r.items = ['pebble']
    const t = { ...tile(), shape: 16, enchant: 'foil' as const }
    r.tray[1] = t
    useItem(r, 0, 1)
    expect(r.tray[1]).toEqual({ ...tile(), enchant: 'foil' })
  })
  it('刻印師與織色師的差異與解鎖', () => {
    const r = newRun(19, 'engraver')
    startRound(r)
    expect(r.deck.every((p) => p.enchant)).toBe(true)
    expect(r.steps).toBe(17)
    const w = battle()
    w.hero = 'weaver'
    place(w, 0, 0, 0)
    place(w, 1, 1, 0)
    expect(w.steps).toBe(17)
    w.tray[2]!.element = 1
    expect(place(w, 2, 2, 0)?.mult).toBe(3)
    const s = fresh()
    s.run = r
    r.eliteWins = 2
    r.eventsDone = 3
    sync(s)
    expect(s.profile.heroes).toEqual([0, 1, 6, 7])
  })
})
describe('長期進度、遷移及操作', () => {
  it('熟練度獨立且可跨無盡追加一次，圖鑑完成稱號與星砂防重領', () => {
    const s = fresh()
    const r = (s.run = battle())
    r.phase = 'won'
    r.round = 23
    sync(s)
    sync(s)
    expect(s.profile.mastery).toEqual([8, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(masteryLevel(108)).toBe(10)
    advance(r)
    r.phase = 'lost'
    r.round = 27
    r.total += 3100
    sync(s)
    sync(s)
    expect(s.profile.mastery[0]).toBe(10)
    expect(s.profile.endless).toEqual({ floor: 2, score: 3100 })
    const before = s.profile.sand
    for (let i = 0; i < codexTotals[1]; i++) seen(s.profile, 1, i)
    seen(s.profile, 1, 0)
    expect(s.profile.sand).toBe(before + 20)
    expect(s.profile.titles).toEqual([1])
  })
  it.each([2, 3])('v%i 傳統商店、盤面與時砂快照接續分岔', (version) => {
    const s = fresh()
    s.run = battle()
    s.run.round = 5
    s.run.phase = 'shop'
    s.run.pool = [0, 1]
    s.undo = structuredClone(s.run)
    s.undo.phase = 'play'
    s.undo.board[12] = gem(3)
    const data = JSON.parse(JSON.stringify(s))
    data.version = version
    delete data.run.route
    delete data.undo.route
    delete data.profile.seals
    const restored = migrate(JSON.stringify(data))
    const r = restored.run!
    expect(restored.undo?.board[12]).toEqual(gem(3))
    expect(r.rng).toBe(s.run.rng)
    expect(r.pool).toContain(71)
    advance(r)
    expect(r.round).toBe(6)
    expect(r.route.path).toEqual([])
    expect(r.phase).toBe('route')
  })
  it('置中預覽能找到最近合法位置，無解時回傳空值；預覽不耗步', () => {
    const r = battle()
    const t = { ...tile(), shape: 3 }
    expect(nearestPlacement(r, t, 4, 3)).toEqual({ x: 3, y: 3 })
    r.board[28] = gem()
    expect(nearestPlacement(r, t, 4, 3)).toBeNull()
    expect(nearestPlacement(r, t, 3, 3)).toEqual({ x: 1, y: 3 })
    expect(r.turn).toBe(0)
    r.board.fill(gem())
    expect(nearestPlacement(r, t, 4, 3)).toBeNull()
  })
  it('每個圖鑑主體都有可區辨的插圖，數字徽章齊全', () => {
    for (const [count, art] of [
      [72, relicArt],
      [14, keeperArt],
      [8, heroArt],
      [15, eventArt],
    ] as const)
      expect(new Set(Array.from({ length: count }, (_, i) => art(i, 80))).size).toBe(count)
    expect(relicFormula).toHaveLength(relics.length)
    expect(heroText).toHaveLength(10)
    expect(bossText).toHaveLength(bosses.length)
  })
  it('AI 走完整航線，同種子重現所有決策與勝敗', () => {
    function replay() {
      const r = newRun(612)
      const offered = new Set<number>()
      for (let i = 0; i < 2000 && r.phase !== 'won' && r.phase !== 'lost'; i++) {
        if (r.phase === 'intro') r.phase = 'play'
        else if (r.phase === 'play') aiStep(r)
        else if (r.phase === 'shop') advance(r)
        else aiTravel(r, offered)
      }
      expect(['lost', 'won']).toContain(r.phase)
      return [r, [...offered]]
    }
    expect(replay()).toEqual(replay())
  })
})
