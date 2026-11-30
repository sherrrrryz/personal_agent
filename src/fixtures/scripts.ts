import type { ChatContext, ChatScript, MessageAttachment, OutgoingMessage, Snapshot, WorkflowVersion } from '@/runtime/model'
import { tx, type Text } from '@/runtime/text'
import { addDays, datePart } from '@/runtime/time'

import { col, row, wf } from './build'
import { column, moduleId, nodeId, tableId } from './keys'
import { researchFollowUp, researchTopic } from './research'
import { breedTypes } from './vocabulary'

// The scripted chat (spec part 2 § Fake workflow runtime, "Scripted chat").
// Anything she types that is not one of these prompts gets the canned reply.
// A reply is replayed as a process (D-45): `steps` are what the AI does before
// it answers — only what the story already says it does.

/** 原型只演示脚本中的对话 — the one honest reply to anything unscripted. */
export const cannedReply = tx('原型只演示脚本中的对话。', 'This prototype only plays the scripted conversations.')

/** Where an unscripted conversation is filed. */
export const miscTopic = { id: 'misc', title: tx('其他对话', 'Other conversations'), moduleIds: [] as string[] }

/** The ids of the scripts, for scene builders and tests. */
export const scriptId = {
  confirmations: 'tomorrow-confirmations',
  /** The AI's report once she has approved the drafted confirmations (D-65). */
  confirmationsSent: 'tomorrow-confirmations-sent',
  hero: 'hero-duration-rule',
  anniversary: 'shop-anniversary',
  review: 'move-weekly-review',
  /** The guided tour's conversation in 功能设置 (D-63): her ask, then her two answers. */
  groupNotices: 'group-notices',
  groupNoticesByModule: 'group-notices-by-module',
  groupNoticesOrder: 'group-notices-order',
  research: 'shampoo-research',
} as const

/** 通知's workflow and the version in force, if it is there. */
function noticesWorkflow(state: Snapshot) {
  const workflow = state.workflows.find((each) => each.moduleId === moduleId.notifications)
  const version = workflow?.versions.find((each) => each.n === workflow.current)
  return workflow && version ? { workflow, version } : null
}

/** 通知's page groups 重要的事 by feature once its workflow has the step (D-63). */
export function groupsByModule(version: Pick<WorkflowVersion, 'nodes'>): boolean {
  return version.nodes.some((node) => node.id === nodeId.groupByModule)
}

/** The conversation is about 通知, asked with 功能设置 open — and its workflow does not group yet. */
const inNoticeSettings = (state: Snapshot, context: ChatContext) => {
  const notices = noticesWorkflow(state)
  return context.moduleId === moduleId.notifications && context.window === 'settings' && notices !== null && !groupsByModule(notices.version)
}

/** Where the conversation is filed (D-63). */
const noticeGroupsTopic = {
  id: 'notice-groups',
  title: tx('通知分组', 'Grouping notifications'),
  summary: tx(
    '你让 AI 把同类型的通知放在一起。AI 确认了按来自的功能分组、事情多的组在前、待你确认的仍放最上面，然后给「通知」的流程加了一步「按功能分组」。',
    'You asked the AI to put notifications of one kind together. It checked that they group by the feature they come from, fuller groups first, with what waits for you still on top, then added the step “Group by feature” to the Notifications process.',
  ),
  moduleIds: [moduleId.notifications],
}

/** The version the conversation proposes: 按功能分组 after 挑出最重要的, and 重要的事 fed by it, grouped (D-63). */
function groupedNotices(version: WorkflowVersion) {
  const nodes = structuredClone(version.nodes)
  const at = nodes.findIndex((node) => node.id === nodeId.rank)
  nodes.splice(
    at + 1,
    0,
    wf.step(nodeId.groupByModule, tx('按功能分组', 'Group by feature'), {
      detail: tx(
        '按来自的功能分组，每组写出条数；事情多的组在前，组内最新的在上。',
        'Groups items by the feature they come from, with a count each; fuller groups first, newest first within a group.',
      ),
    }),
  )
  const important = nodes.find((node) => node.id === nodeId.important)
  if (important) {
    important.label = tx('重要的事（按功能分组）', 'Important (by feature)')
    if (important.emits) important.emits.title = important.label
  }
  const edges = version.edges
    .filter((edge) => !(edge.from === nodeId.rank && edge.to === nodeId.important))
    .concat(
      { id: `${nodeId.rank}>${nodeId.groupByModule}`, from: nodeId.rank, to: nodeId.groupByModule },
      { id: `${nodeId.groupByModule}>${nodeId.important}`, from: nodeId.groupByModule, to: nodeId.important },
    )
  return { nodes, edges }
}

/** The topic the AI files the hero conversation under (stage 5 of the hero flow). */
const durationTopic = {
  id: 'duration-rule',
  title: tx('服务时长规则', 'Service duration rule'),
  summary: tx(
    '你按品种和毛长给了一条估时规则：长毛大型 4 小时，短毛小型 2 小时，其他 3 小时。它成为长期功能「服务时长」，并按每只狗的实际耗时继续学习。',
    'You gave a rule for estimating time by breed and coat: long-haired large dogs 4 hours, short-haired small dogs 2 hours, others 3 hours. It became the standing feature “Service duration” and keeps learning from the time each dog actually takes.',
  ),
  moduleIds: [moduleId.appointments],
}

/** Tomorrow's bookings, with the customer each confirmation goes to (the dog's owner). */
function tomorrowsBookings(state: Snapshot) {
  const appointments = state.memory.find((table) => table.id === tableId.appointments)
  const dogs = state.memory.find((table) => table.id === tableId.dogs)
  if (!appointments) return null
  const tomorrow = addDays(datePart(state.storyTime), 1)
  const c = column.appointments
  const rows = appointments.rows
    .filter((each) => String(each.cells[c.start]).startsWith(tomorrow))
    .sort((a, b) => String(a.cells[c.start]).localeCompare(String(b.cells[c.start])))
    .map((each) => {
      const dogId = String(each.cells[c.dog])
      const owner = dogs?.rows.find((dog) => dog.id === dogId)?.cells[column.dogs.owner]
      return { booking: each, dogId, customer: (owner ?? tx('', '')) as Text }
    })
  return { appointments, rows }
}

/**
 * The confirmations the AI drafted, one per booking, as a table attached to
 * its reply (D-65): to whom, for which dog, when and with whom — what will be
 * sent once she approves.
 */
function draftedConfirmations(state: Snapshot): MessageAttachment[] {
  const tomorrow = tomorrowsBookings(state)
  if (!tomorrow) return []
  const c = column.appointments
  const shown = [c.dog, c.start, c.groomer]
  return [
    {
      kind: 'table',
      name: tx('待发送的确认邮件', 'Confirmation emails to send'),
      titleColumn: 'customer',
      columns: [
        col('customer', 'text', '收件人', 'To'),
        ...tomorrow.appointments.columns.filter((each) => shown.includes(each.id as (typeof shown)[number])),
      ],
      rows: tomorrow.rows.map(({ booking, customer }) =>
        row(booking.id, { customer, ...Object.fromEntries(shown.map((id) => [id, booking.cells[id]])) }),
      ),
    },
  ]
}

/** What goes out when she approves: one email per booking tomorrow (D-65). */
function confirmationEmails(state: Snapshot): OutgoingMessage[] {
  return (tomorrowsBookings(state)?.rows ?? []).map(({ booking, dogId, customer }) => ({
    appointmentId: booking.id,
    dogId,
    customer,
    channel: 'mail',
  }))
}

/** Where the confirmations conversation is filed (both of its replies). */
const confirmationsTopic = {
  id: 'confirmations',
  title: tx('预约确认', 'Booking confirmations'),
  summary: tx(
    '你让 AI 查看第二天的预约并给顾客发确认。AI 先拟好确认邮件，你同意后才发出。这件事之后设成了长期功能「预约确认」，每晚 19:00 自动更新。',
    'You asked the AI to look up the next day’s bookings and confirm them with the customers. It drafted the confirmation emails and sent them only once you agreed. It later became the standing feature “Booking confirmations”, which updates every evening at 19:00.',
  ),
  moduleIds: [moduleId.appointments],
}

/** Her rule of thumb, restated by the AI as a small table. */
function ruleTable(): MessageAttachment[] {
  return [
    {
      kind: 'table',
      name: tx('按类型的大致时长', 'Rough time by type'),
      titleColumn: 'type',
      columns: [col('type', 'text', '类型', 'Type'), col('minutes', 'duration', '大致时长', 'Rough time')],
      rows: Object.entries(breedTypes).map(([code, type]) => row(code, { type: type.name, minutes: type.minutes })),
    },
  ]
}

export const chatScripts: readonly ChatScript[] = [
  // The guided tour's conversation (D-63), offered in 功能设置 on 通知: three turns, the AI making sure
  // what she means before it changes anything, then the change as a proposal she approves.
  {
    id: scriptId.groupNotices,
    scenes: ['e1'],
    prompt: tx('把同类型通知放在一起', 'Put notifications of the same kind together'),
    surface: 'in-place',
    topic: noticeGroupsTopic,
    title: tx('把同类型通知放在一起', 'Notifications of one kind together'),
    where: inNoticeSettings,
    steps: [
      tx('读取「通知」流程的当前版本', 'Reading the current version of the Notifications process'),
      tx('查看现在的 8 条重要的事', 'Looking at the 8 important items there are now'),
    ],
    reply: tx(
      '可以。先确认一下“同类型”指什么：现在的 8 条重要的事分别来自 预约（3 条）、商品与库存（2 条）、顾客与宠物、排班、邮件（各 1 条）。你是想按它们来自的功能分组吗？',
      'Sure. First, what does “of the same kind” mean? The 8 important items now come from Appointments (3), Products and stock (2), and Clients and pets, Shifts and Mail (1 each). Do you want them grouped by the feature they come from?',
    ),
  },
  {
    id: scriptId.groupNoticesByModule,
    scenes: ['e1'],
    follows: scriptId.groupNotices,
    prompt: tx('对，按功能分。', 'Yes, by feature.'),
    surface: 'in-place',
    topic: noticeGroupsTopic,
    title: tx('把同类型通知放在一起', 'Notifications of one kind together'),
    steps: [tx('比较各组的条数和时间', 'Comparing the groups by count and time')],
    reply: tx(
      '好。几组之间怎么排？我建议事情多的组放前面，组里最新的在上面。还有，待你确认的事要不要单独放在最上面，不放进分组里？',
      'Good. How should the groups be ordered? I suggest the fuller groups first, newest first within each. And should what waits for your decision stay on its own at the top, outside the groups?',
    ),
  },
  {
    id: scriptId.groupNoticesOrder,
    scenes: ['e1'],
    follows: scriptId.groupNoticesByModule,
    prompt: tx('就这样排，待我确认的单独放最上面。', 'Order them like that, and keep what waits for me on its own at the top.'),
    surface: 'in-place',
    topic: noticeGroupsTopic,
    title: tx('把同类型通知放在一起', 'Notifications of one kind together'),
    steps: [tx('整理要改的步骤', 'Working out the steps to change')],
    reply: tx(
      '明白了，我会这样改「通知」的流程：在「挑出最重要的」之后加一步「按功能分组」；「重要的事」改成按功能分好的几组，每组写出条数，事情多的组在前，组里最新的在上；「待你确认」照旧单独放在最上面。你确认后，流程保存为第 2 版，通知页面随之更新。',
      'Understood. I will change the Notifications process like this: after “Pick what matters most”, a new step “Group by feature”; “Important” becomes groups by feature, each with its count, fuller groups first, newest first within a group; “Waiting for you” stays on its own at the top. Once you confirm, the process is saved as version 2 and the Notifications page follows.',
    ),
    proposal: (state) => {
      const notices = noticesWorkflow(state)
      if (!notices) return null
      return {
        moduleId: moduleId.notifications,
        mode: 'assisted',
        title: tx('修改「通知」的流程', 'Change the Notifications process'),
        parts: [
          {
            id: 'group',
            text: tx('加一步「按功能分组」，把重要的事按功能分组显示？', 'Add the step “Group by feature” and show the important items grouped by feature?'),
            state: 'pending',
          },
        ],
        onAccept: { action: 'approveWorkflowChange', input: { workflowId: notices.workflow.id } },
      }
    },
    workflowChange: (state) => {
      const notices = noticesWorkflow(state)
      if (!notices) return null
      return {
        workflowId: notices.workflow.id,
        draft: {
          reason: tx('AI 按你的要求把重要的事按功能分组', 'The AI grouped the important items by feature at your request'),
          ...groupedNotices(notices.version),
          steps: [
            tx('加入步骤「按功能分组」', 'Adding the step “Group by feature”'),
            tx('把「重要的事」接到新步骤后面', 'Connecting “Important” after the new step'),
            tx('保存为第 2 版', 'Saving it as version 2'),
          ],
        },
      }
    },
  },
  {
    // The guided tour's research (D-64): typed into the bar by the tour, never offered. The panel gets a
    // short answer; the research itself plays when the conversation is opened full screen (`followUp`).
    id: scriptId.research,
    scenes: ['e1'],
    offered: false,
    prompt: tx('帮我调研现在市场上最流行的低敏香波', 'Research the most popular hypoallergenic shampoos on the market right now'),
    surface: 'in-place',
    topic: researchTopic,
    title: tx('低敏香波市场调研', 'Hypoallergenic shampoo market research'),
    steps: [tx('确定这次调研要查的内容', 'Working out what this research has to cover')],
    reply: tx(
      '好的。这次调研要查几个平台的销量，读买家评价，再比较成分和价格，内容会比较多。我在全屏的对话里一步步做给你看。',
      'Sure. This research means checking sales on several platforms, reading buyer reviews and comparing ingredients and prices, so there will be a lot to show. I will take you through it step by step in the full-screen conversation.',
    ),
    followUp: researchFollowUp,
  },
  {
    id: scriptId.confirmations,
    scenes: ['e1'],
    prompt: tx('明天有哪些预约？帮我给顾客发确认。', 'What is booked for tomorrow? Send the customers a confirmation for me.'),
    surface: 'in-place',
    topic: confirmationsTopic,
    title: tx('明天的预约确认', 'Tomorrow’s confirmations'),
    template: 'confirmations',
    // Sending cannot be undone (D-65): the AI drafts the emails and sends nothing until she approves.
    steps: [tx('查看明天的预约', 'Looking up tomorrow’s bookings'), tx('拟确认邮件', 'Drafting the confirmation emails')],
    reply: tx(
      '明天有 4 个预约。确认发出去就不能撤回，所以我先拟好了邮件，你看过之后再决定发不发。以孙先生为例（另外三封只换称呼、狗、时间和美容师）：\n\n收件人：孙先生\n主题：明天 10:00 雪球的洗护预约确认\n\n孙先生您好：\n雪球明天（11月3日周二）10:00 到店做洗剪吹，预计 2 小时，由周岚为它服务。\n时间没问题的话，直接回复「确认」就好；需要改时间，回复这封邮件告诉我们。\n—— 周岚宠物美容',
      'There are 4 bookings tomorrow. A confirmation cannot be taken back once it is sent, so I have drafted the emails first; look them over before you decide. Here is Mr Sun’s (the other three change only the name, the dog, the time and the groomer):\n\nTo: Mr Sun\nSubject: Xueqiu’s grooming tomorrow at 10:00 — please confirm\n\nDear Mr Sun,\nXueqiu is booked for a wash, cut and dry tomorrow (Tue, Nov 3) at 10:00, about 2 hours, with Zhou Lan.\nIf the time suits you, just reply “Confirm”; to change it, reply to this email and let us know.\n— Zhou Lan Pet Grooming',
    ),
    attachments: draftedConfirmations,
    proposal: (state) => {
      const messages = confirmationEmails(state)
      if (messages.length === 0) return null
      return {
        moduleId: moduleId.appointments,
        mode: 'assisted',
        title: tx('发送确认邮件', 'Send the confirmation emails'),
        parts: [
          {
            id: 'send',
            text: tx(
              `给这 ${messages.length} 位顾客发送上面的确认邮件？邮件发出后不能撤回。`,
              `Send the confirmation emails above to these ${messages.length} customers? Once sent, they cannot be taken back.`,
            ),
            state: 'pending',
          },
        ],
        onAccept: { action: 'sendMessages', input: { messages } },
        acceptedReply: scriptId.confirmationsSent,
      }
    },
  },
  {
    id: scriptId.confirmationsSent,
    scenes: ['e1'],
    whenAccepted: true,
    prompt: tx('发送确认邮件', 'Send the confirmation emails'),
    surface: 'in-place',
    topic: confirmationsTopic,
    title: tx('明天的预约确认', 'Tomorrow’s confirmations'),
    steps: [tx('发送 4 封确认邮件', 'Sending the 4 confirmation emails'), tx('记录发送时间', 'Recording when they were sent')],
    reply: tx(
      '已发送 4 封确认邮件：孙先生（雪球）、何女士（Max）、郑女士（土豆）、冯先生（胖虎）。顾客回复确认后，我会把状态改成「已确认」。如果想每天晚上都这样做，可以把这次对话设为长期——以后每晚 19:00 我会给第二天有预约的顾客发确认，两小时内没回复的交给你决定。',
      'I have sent 4 confirmation emails: Mr Sun (Xueqiu), Ms He (Max), Ms Zheng (Tudou) and Mr Feng (Panghu). When a customer replies to confirm, I will mark it “Confirmed”. If you want this done every evening, keep this conversation as a feature — every evening at 19:00 I will confirm the next day’s bookings, and leave anyone who has not replied within two hours for you to decide.',
    ),
  },
  {
    id: scriptId.hero,
    scenes: ['s0'],
    prompt: tx(
      '我给长毛大狗做一次要 4 小时，短毛小狗 2 小时左右。以后帮我按狗的品种和毛长估时间，预约和排班都按这个来。',
      'A long-haired large dog takes me 4 hours, a short-haired small one about 2. From now on, estimate the time from the dog’s breed and coat, and plan bookings and shifts by it.',
    ),
    surface: 'in-place',
    topic: durationTopic,
    title: tx('按品种和毛长估时间', 'Estimate time by breed and coat'),
    template: 'duration',
    steps: [
      tx('读取顾客与宠物档案（品种、毛长、体型）', 'Reading the customer and pet files (breed, coat, size)'),
      tx('把你的经验整理成时长表', 'Putting your rule of thumb into a table'),
    ],
    reply: tx(
      '明白了。我把你的经验整理成下面这张表：长毛大型 4 小时，短毛小型 2 小时，其他 3 小时。同一个品种的狗差别也可能很大，所以我还会按名字记录每只狗的实际耗时。这听起来是一条长期规则——要不要把它设为长期，以后预约和排班都按它来？',
      'Understood. I have put your rule of thumb into the table below: long-haired large dogs 4 hours, short-haired small dogs 2 hours, others 3 hours. Dogs of one breed can differ a lot, so I will also record each dog’s actual time by name. This sounds like a standing rule — shall I keep it as a feature, so bookings and shifts follow it from now on?',
    ),
    attachments: ruleTable,
    proposal: () => ({
      moduleId: moduleId.appointments,
      mode: 'assisted',
      title: tx('把这条规则设为长期', 'Keep this rule as a feature'),
      parts: [
        {
          id: 'persist',
          text: tx(
            '在「预约」下创建长期功能「服务时长」，按品种表和每只狗的记录估算时长？',
            'Create the feature “Service duration” under Appointments, estimating from the breed table and each dog’s record?',
          ),
          state: 'pending',
        },
      ],
      onAccept: { action: 'createSubModule', input: { parentId: moduleId.appointments, template: 'duration' } },
    }),
  },
  {
    id: scriptId.anniversary,
    scenes: ['s0'],
    prompt: tx('帮我想想下个月的店庆活动怎么做', 'Help me think through next month’s shop anniversary event'),
    surface: 'thread',
    topic: {
      id: 'anniversary',
      title: tx('店庆活动', 'Shop anniversary'),
      summary: tx(
        '你在筹划下个月的店庆。AI 给了三个方向：老顾客回馈、新客体验价、当天的拍照角。还没有定下来。',
        'You are planning next month’s shop anniversary. The AI offered three directions: rewards for regulars, a trial price for new customers, a photo corner on the day. Nothing is decided yet.',
      ),
      moduleIds: [],
    },
    title: tx('店庆活动怎么做', 'Planning the shop anniversary'),
    steps: [tx('整理可以展开的方向', 'Drafting directions to start from')],
    reply: tx(
      '可以从三个方向想：一、老顾客回馈——来过三次以上的狗狗当月洗护九折；二、新客体验价——第一次来的小型犬洗澡 68 元；三、店庆当天设一个拍照角，照片发给主人。你想先把哪一个展开？',
      'Three directions to start from: first, rewards for regulars — dogs with three or more visits get 10% off grooming that month; second, a trial price for new customers — a first bath for a small dog at ¥68; third, a photo corner on the day, with the pictures sent to the owners. Which one shall we work out first?',
    ),
  },
  {
    id: scriptId.review,
    scenes: ['s1', 's2', 's3', 's4', 's5'],
    prompt: tx('把每周复盘改到周一早上 9 点', 'Move the weekly review to Monday at 9 in the morning'),
    surface: 'in-place',
    topic: durationTopic,
    title: tx('复盘时间改到周一早上', 'Weekly review moved to Monday morning'),
    // Only in the workflow editor of a module whose workflow has the review trigger.
    where: (state, context) =>
      context.view === 'workflow' &&
      state.workflows.some(
        (workflow) =>
          workflow.moduleId === context.moduleId &&
          workflow.versions.some((version) => version.n === workflow.current && version.nodes.some((node) => node.id === nodeId.review)),
      ),
    steps: [
      tx('读取这个流程的当前版本', 'Reading the current version of this process'),
      tx('找到开始条件「每周一复盘」', 'Finding the start condition “Review every Monday”'),
    ],
    reply: tx(
      '可以。这会把「每周一复盘」的时间从 18:00 改为 09:00，其他步骤不变。你确认后，流程会保存为一个新版本。',
      'Yes. This moves “Review every Monday” from 18:00 to 09:00 and leaves every other step as it is. Once you confirm, the process is saved as a new version.',
    ),
    proposal: (state, context) => {
      const workflow = state.workflows.find((each) => each.moduleId === context.moduleId)
      if (!workflow || !context.moduleId) return null
      return {
        moduleId: context.moduleId,
        mode: 'assisted',
        title: tx('修改复盘时间', 'Change the review time'),
        parts: [{ id: 'time', text: tx('把「每周一复盘」改为周一 09:00？', 'Move “Review every Monday” to Monday 09:00?'), state: 'pending' }],
        onAccept: {
          action: 'saveNodeParams',
          input: {
            workflowId: workflow.id,
            nodeId: nodeId.review,
            params: { weekday: 1, time: '09:00' },
            reason: tx('AI 按你的要求把复盘时间改为周一 09:00', 'The AI moved the review to Monday 09:00 at your request'),
            author: 'ai',
          },
        },
      }
    },
  },
]
