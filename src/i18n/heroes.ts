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
)
