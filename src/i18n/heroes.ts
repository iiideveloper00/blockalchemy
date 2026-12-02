import type { Entry } from './catalog'
export const heroText: Entry[] = [
  ['見習煉金師', 'Apprentice', '均衡方塊袋，攜帶一把碎石錘。', 'A balanced pouch and a stone hammer.'],
  ['火爐匠', 'Kilnsmith', '方塊袋偏火，起始持有炭火爐。', 'Fire-heavy pouch. Starts with Ember Kiln.'],
  [
    '守財商人',
    'Merchant',
    '起始 6 金，利息上限增加 5 金，觸媒欄位減為四格。',
    'Start with 6 coins. Interest cap increases by 5. Four catalyst slots.',
  ],
  [
    '鏡之魔女',
    'Mirror Witch',
    '方塊皆可旋轉，目標分數增加 25%。',
    'Rotate every piece. Targets increase by 25%.',
  ],
  [
    '混沌學者',
    'Chaos Scholar',
    '每關開始若有空位，獲得一個暫時觸媒。',
    'Gain a temporary catalyst each stage if a slot is open.',
  ],
  [
    '極簡主義者',
    'Minimalist',
    '起始袋只有一至三格方塊，每關額外五步。',
    'Small starting pieces and five extra moves per stage.',
  ],
]
heroText.push(
  [
    '刻印師',
    'Engraver',
    '起始袋每塊都有附魔，開場少三步。',
    'Every starting piece is enchanted. Start stages three moves short.',
  ],
  [
    '織色師',
    'Color Weaver',
    '連續放不同元素時倍率 +3；重複同元素時消耗兩步。',
    'Switch element for +3 multiplier. Repeating an element costs two moves.',
  ],
  [
    '園丁',
    'Gardener',
    '寶石再撐過三次放置就會開花。每條消除線上的花各加 1 倍率。每關少兩步，目標分數提高 10%。',
    'Gems bloom after surviving three more placements. Each flower on a cleared line adds 1 multiplier. Two fewer moves and 10% higher targets.',
  ],
  [
    '爆破師',
    'Sapper',
    '消除四條線點燃引信。下一塊落下時，以方塊中央炸開 3×3。炸到的寶石提供藥力，並觸發一次消除。只有一格藥劑欄，目標分數提高 5%。',
    'Clear four lines to light the fuse. The next piece blasts a 3×3 area around its center. Blasted gems give power and trigger one clear. One potion slot and 5% higher targets.',
  ],
)
