import type { ChatReplyPart, MessageAttachment } from '@/runtime/model'
import { tx } from '@/runtime/text'

import { col, row } from './build'
import { moduleId } from './keys'

// The guided tour's market research (D-64): 帮我调研现在市场上最流行的低敏香波, answered in two
// parts (`ChatScript.followUp`). Every product, figure and review here is invented prototype data
// (D-56) — the names are fictional, not real brands — and the reply says so.

/** The topic the research is filed under. */
export const researchTopic = {
  id: 'shampoo-research',
  title: tx('低敏香波调研', 'Hypoallergenic shampoo research'),
  summary: tx(
    '你让 AI 调研了现在最受欢迎的宠物低敏香波。热门款都不加香精和色素，用燕麦或氨基酸温和清洁，每 100 ml 12–25 元。AI 建议补货时优先考虑「绒舒燕麦低敏香波」，给掉毛的狗试用「净芮洋甘菊舒缓香波」，前台零售放「青岚氨基酸温和香波」。还没有下单。',
    'You asked the AI to research the most popular hypoallergenic pet shampoos. The popular ones add no fragrance or colouring and clean gently with oat or amino acids, at ¥12–25 per 100 ml. The AI suggests Rongshu Oat when restocking, Jingrui Chamomile as a trial for shedding dogs and Qinglan Amino Acid for retail at the counter. Nothing is ordered yet.',
  ),
  moduleIds: [moduleId.inventory],
}

/** The products compared: name, key ingredients, what it suits, price per 100 ml, rating. */
const products = [
  ['rongshu', tx('绒舒 燕麦低敏香波', 'Rongshu Oat Hypoallergenic'), tx('胶体燕麦、氨基酸', 'Colloidal oat, amino acids'), tx('敏感肌、容易痒', 'Sensitive, itchy skin'), tx('约 ¥18', 'about ¥18'), 4.8],
  ['qinglan', tx('青岚 氨基酸温和香波', 'Qinglan Amino Acid Gentle'), tx('氨基酸、芦荟', 'Amino acids, aloe'), tx('日常洗护、幼犬', 'Everyday washing, puppies'), tx('约 ¥14', 'about ¥14'), 4.7],
  ['jingrui', tx('净芮 洋甘菊舒缓香波', 'Jingrui Chamomile Soothing'), tx('洋甘菊、泛醇', 'Chamomile, panthenol'), tx('换季掉毛、皮屑多', 'Seasonal shedding, dandruff'), tx('约 ¥22', 'about ¥22'), 4.6],
  ['xiaohe', tx('小禾 无泪配方香波', 'Xiaohe Tear-free'), tx('椰油基清洁、无泪配方', 'Coconut-based cleansers, tear-free'), tx('幼犬幼猫、怕水的狗', 'Puppies, kittens, dogs afraid of water'), tx('约 ¥12', 'about ¥12'), 4.5],
  ['fumu', tx('肤沐 神经酰胺修护香波', 'Fumu Ceramide Repair'), tx('神经酰胺、积雪草', 'Ceramides, centella'), tx('皮肤偏干', 'Dry skin'), tx('约 ¥25', 'about ¥25'), 4.4],
  ['baiduo', tx('白朵 浅色毛低敏香波', 'Baiduo Light Coat'), tx('氨基酸、亮泽成分', 'Amino acids, shine agents'), tx('白色和浅色毛', 'White and light coats'), tx('约 ¥20', 'about ¥20'), 4.3],
] as const

/** What the shop might do with each: the suggestion, the product, why. */
const advice = [
  ['restock', tx('补货时优先考虑', 'Restock with this first'), 'rongshu', tx('评分最高，敏感肌狗的主人复购多；店里的低敏香波只剩 2 瓶', 'The best rated, and owners of sensitive dogs buy it again; the shop is down to 2 bottles')],
  ['trial', tx('先试一瓶', 'Try one bottle'), 'jingrui', tx('换季掉毛的狗多，可以先给像土豆这样的狗试用', 'Many dogs shed with the season; try it on dogs like Tudou first')],
  ['retail', tx('放在前台零售', 'Sell at the counter'), 'qinglan', tx('价格适中、味道淡，糯米的主人就问过能不能买一瓶带回家', 'Fair price and a faint scent; Nuomi’s owner already asked to buy a bottle')],
  ['skip', tx('暂时不进', 'Not for now'), 'baiduo', tx('评价分歧大，店里白毛的狗不多', 'Reviews are mixed, and few dogs at the shop have white coats')],
] as const

function researchTables(): MessageAttachment[] {
  const name = (id: string) => products.find(([each]) => each === id)?.[1] ?? null
  return [
    {
      kind: 'table',
      name: tx('热门低敏香波对比（示例数据）', 'Popular hypoallergenic shampoos compared (sample data)'),
      titleColumn: 'product',
      columns: [
        col('product', 'text', '产品', 'Product'),
        col('ingredients', 'text', '主要成分', 'Key ingredients'),
        col('suits', 'text', '适合', 'Suits'),
        col('price', 'text', '每 100 ml', 'Per 100 ml'),
        col('rating', 'number', '评分', 'Rating'),
      ],
      rows: products.map(([id, product, ingredients, suits, price, rating]) => row(id, { product, ingredients, suits, price, rating })),
    },
    {
      kind: 'table',
      name: tx('给店里的建议', 'Suggestions for the shop'),
      titleColumn: 'suggestion',
      columns: [col('suggestion', 'text', '建议', 'Suggestion'), col('product', 'text', '产品', 'Product'), col('reason', 'text', '理由', 'Why')],
      rows: advice.map(([id, suggestion, product, reason]) => row(id, { suggestion, product: name(product), reason })),
    },
  ]
}

/** The research itself, played in the dedicated chat: the process, the summary, the two tables. */
export const researchFollowUp: ChatReplyPart = {
  steps: [
    tx('搜索三个电商平台近 30 天的宠物低敏香波销量榜', 'Searching three shopping platforms for the last 30 days’ best-selling hypoallergenic pet shampoos'),
    tx('筛出销量前 20 的产品，读取近 3 个月的买家评价（约 2,400 条）', 'Taking the top 20 and reading the last 3 months of buyer reviews (about 2,400)'),
    tx('比较成分：有没有香精、色素和 SLS，用的是什么舒缓成分', 'Comparing ingredients: fragrance, colouring, SLS, and the soothing ingredients used'),
    tx('对比规格和每 100 ml 的价格', 'Comparing bottle sizes and the price per 100 ml'),
    tx('对照店里的库存和顾客档案（敏感肌、最近掉毛多的狗）', 'Checking the shop’s stock and the customer files (sensitive skin, dogs shedding a lot lately)'),
    tx('整理结论和进货建议', 'Writing up the findings and what to stock'),
  ],
  reply: tx(
    '调研完成（以下是原型里的示例数据）。\n\n现在最受欢迎的低敏香波有三个共同点：不加香精和色素，用燕麦或氨基酸温和清洁，多是 500 ml 左右的大瓶。买家最常夸的是「洗完不痒、不掉皮屑」，最常抱怨的是「泡沫少，要多冲一会儿」。价格集中在每 100 ml 12–25 元，你店里现在这款大约 16 元，在中间。\n\n下面两张表，一张是热门产品的对比，一张是给店里的进货建议。',
    'The research is done (what follows is the prototype’s sample data).\n\nThe most popular hypoallergenic shampoos share three things: no fragrance or colouring, gentle cleansing with oat or amino acids, and mostly large bottles of about 500 ml. Buyers most often praise “no itching and no flakes after the wash”, and most often complain of “little lather, it takes longer to rinse”. Prices cluster at ¥12–25 per 100 ml; the one your shop sells now is about ¥16, in the middle.\n\nBelow are two tables: the popular products compared, and suggestions for what the shop might stock.',
  ),
  attachments: researchTables,
}
