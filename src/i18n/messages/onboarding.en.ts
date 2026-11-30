import type { Messages } from '../types'

// Namespace `onboarding` — the steps before the shell (D-30, D-66), and the
// two compositions they share with settings: the module set and the
// connector list.
const messages = {
  'step.progress': 'Step {step} of {total}',
  'menu.appearance': 'Language and appearance',
  'action.back': 'Back',
  'action.cancel': 'Cancel',
  'action.cancel.note': 'Return to settings without another interview.',

  // The welcome before the first run: who she is, what the AI does, how the guided tour works, and
  // that nothing here is a real AI.
  'intro.title': 'Welcome to Personal Agent',
  'intro.description': 'A prototype of how a shop manager runs the shop with an AI assistant. Before you start, meet your role.',
  'intro.points': 'Before you start',
  'intro.role.title': 'You manage a pet-grooming shop',
  'intro.role.body':
    'You are Zhou Lan. With two groomers you take bookings, groom dogs and sell shampoo and dog food. The rota, restocking and replying to customers are all on you.',
  'intro.agent.title': 'You want an AI agent to run the whole shop',
  'intro.agent.body':
    'Start by telling it about your work. It builds what you need: the screens you work in — Appointments, Clients and pets, Products and stock, Shifts — and the workflows that run on their own, such as confirming bookings every evening and flagging low stock.',
  'intro.tour.title': 'Follow the guide first, then explore',
  'intro.tour.body':
    'Next, a guide shows you what to click, one step at a time. While it runs, only the button it points to can be clicked; everything else waits. When the guide ends, the whole prototype is yours to explore.',
  'intro.prototype.title': 'A prototype — no AI is connected',
  'intro.prototype.body':
    'Every AI reply, the shop’s data and each flow are written in advance, only to show the design. Your answers type themselves into the box; you just press send.',
  'intro.start': 'Start',

  // The welcome step (D-66): who the AI is, and which way to build it — only work in the prototype.
  'welcome.title': 'Hi, I’m your AI agent',
  'welcome.description':
    'I learn how you work, then build the pages you need and the workflows that run every day on their own. Nothing happens until you confirm it.',
  'welcome.direction': 'What should I help you with?',
  'welcome.life.title': 'Personal life',
  'welcome.life.body': 'Your calendar, bills and things at home.',
  'welcome.life.disabled': 'This prototype shows work only',
  'welcome.work.title': 'Work',
  'welcome.work.body': 'Your shop, your clients and the day-to-day running.',

  // The brand step (D-66): a demo — the upload uses the prepared logo; the colour re-themes the app.
  'brand.title': 'Make it look like your shop',
  'brand.description': 'Upload your shop’s logo and pick a colour. Your whole workspace will use them.',
  'brand.logo': 'Shop logo',
  'brand.logo.empty.title': 'Upload your shop’s logo',
  'brand.logo.empty.body': 'PNG or SVG; square works best.',
  'brand.logo.choose': 'Choose file',
  'brand.logo.alt': 'Shop logo',
  'brand.logo.file': 'paws-logo.png',
  'brand.logo.uploaded': 'Uploaded',
  'brand.colour': 'Shop colour',
  'brand.colour.description': 'The buttons, highlights and charts take this colour.',
  'brand.palette.stock': 'Default',
  'brand.palette.red': 'Red',
  'brand.palette.orange': 'Orange',
  'brand.palette.yellow': 'Yellow',
  'brand.palette.green': 'Green',
  'brand.palette.cyan': 'Cyan',
  'brand.palette.blue': 'Blue',
  'brand.palette.purple': 'Purple',
  'brand.palette.pink': 'Pink',
  'brand.preview': 'Preview',
  'brand.preview.shop': 'My shop',
  'brand.preview.action': 'New booking',
  'brand.preview.item': 'Appointments',
  'brand.preview.progress': 'Today’s bookings',
  'brand.next': 'Next',

  // The guided tour (D-57): 返回上一步, and what the guide says at each step.
  'guide.back': 'Back a step',
  'guide.welcome.work': 'This prototype shows work. Click Work to have the AI help run your shop.',
  'guide.brand.upload': 'Your shop’s logo is ready. Click here to upload it.',
  'guide.brand.colour': 'Pick your shop’s colour. The whole interface takes it at once.',
  'guide.brand.next': 'The preview is on the right. If you like it, click Next to tell the AI about your work.',
  'guide.answer.1': 'Your answer is already written for you. Click here to send it to the AI.',
  'guide.continue': 'Click to continue',
  'guide.next': 'From your answers the AI proposes four features. Click Next to see them.',
  'guide.confirm': 'Look over the features the AI suggests, then click Confirm and generate.',
  'guide.finish': 'Connect accounts now or later in Settings. Click Finish to start using your workspace.',
  // The main page (D-60): 继续, and what the guide says about each part of the shell.
  'guide.proceed': 'Continue',
  'guide.return': 'Back',
  'guide.done': 'Done',
  'guide.shell.base':
    'This is the sidebar. Under Base are the features everyone has: notifications, messages, calendar, to-do, mail and files. Topics keeps everything you have talked over with the AI.',
  'guide.shell.shop':
    'My shop holds the features the AI built for your shop from your answers, the ones you just confirmed. Behind each one is a workflow that runs on its own schedule and updates the page with its results.',
  'guide.shell.chat':
    'This is the chat box, at the bottom of every page. Type a question or tell the AI what to do: it answers right here on the page, or opens a new conversation for the matter. To change a feature or its workflow, just tell it.',
  'guide.shell.notifications':
    'This is Notifications. The AI gathers the most important things from every feature on this page: proposals it has prepared that wait for your yes, and the items it ranked as important. Accept or decline them right here.',
  'guide.shell.settings':
    'The bar at the top shows which page you are on. Click Feature settings to see how often this feature updates, the workflow behind it and the data it uses.',
  'guide.settings.workflow':
    'This is the Notifications process: whenever a feature updates, it reads every feature’s content, picks what matters most and lays it out as the cards of the Notifications page. To change it, just tell the AI below.',
  'guide.settings.suggest': 'Try asking the AI to put notifications of the same kind together.',
  'guide.settings.send': 'Click Send',
  'guide.settings.accept': 'Click Accept to save the new process',
  'guide.settings.version': 'The process is now version 2, with one more step: Group by feature. The old version is under History.',
  'guide.settings.close': 'Close the window to see the new Notifications page',
  'guide.notifications.new':
    'This is the new Notifications page. Before: everything in one Important list. Now: grouped by the feature it comes from, with a count each and the fuller groups first; what waits for your decision still stands on its own at the top.',
  'guide.topics.send': 'The AI can research for you too. We have written a sentence for you: click Send to hand it to the AI.',
  'guide.topics.fullScreen': 'This research has a lot to show. Click Full screen to watch the AI work step by step in the whole conversation.',
  'guide.topics.topic': 'The research is done. Every conversation is filed under a topic: click “Topic: Hypoallergenic shampoo research” to see it.',
  'guide.topics.summary':
    'Clicking the topic moved the sidebar to Topics too: this is where you are now. Here the AI sums up the core of what you have talked about on this topic. To carry on, click “Continue this conversation” beside the conversation on the page.',
  'guide.appointments.nav': 'Next, Appointments. Click Appointments in the sidebar.',
  'guide.appointments.page': 'This is Appointments: the next 7 days of bookings by groomer, each dog with its own portrait, today’s row tinted pale yellow. At a glance above gives today’s bookings, those awaiting confirmation and the free time; open any booking for its details.',
  'guide.appointments.suggest': 'Let the AI do something for you. Click this suggestion to ask about tomorrow’s bookings and have it confirm them with the customers.',
  'guide.appointments.accept': 'A confirmation cannot be taken back once it is sent, so the AI drafts the emails first and waits for you. Once you have looked over who gets them and what they say, click Accept — only then does the AI send them.',
  'guide.appointments.persist': 'This needs doing every evening. Click Keep as a feature to turn this conversation into a standing feature.',
  'guide.appointments.create': 'The name and the feature it belongs to are filled in: Booking confirmations, under Appointments. Click Create.',
  'guide.end.title': 'Tour complete',
  'guide.end.body': 'Thanks for trying it out. From here on, explore freely. I built this prototype in about 16 hours of talking with AI, without drawing a single mockup in Figma. A lot of the logic has not had time to be worked out in detail, and the UI has had little time for polish, so it can only give a rough picture of the idea.',
  'guide.end.close': 'Explore freely',
  'guide.confirmations.page': 'This is the new Booking confirmations. The 4 confirmation emails just sent are all here: those not yet answered say Awaiting reply, and turn Confirmed when the customer confirms. From now on, every evening at 19:00 it confirms the next day’s bookings on its own, and leaves anyone who has not replied within two hours for you to decide.',

  // Step 1 — the profession interview.
  'profession.title': 'Tell me about your work',
  'profession.description': 'Four questions. From your answers I propose the features your workspace starts with.',
  'profession.log': 'Interview',
  'profession.next': 'Next',

  // Step 2 — the proposed module set.
  'modules.title': 'Your features',
  'modules.description': 'What I would set up for you. Rename, remove or add before I generate them.',
  'modules.loading': 'Working out which features to suggest…',
  'modules.error.title': 'Could not generate the suggestions',
  'modules.error.body': 'Nothing was changed. Try again, or go back a step.',
  'modules.confirm': 'Confirm and generate',
  'modules.confirm.blocked': 'Add at least one feature to continue.',

  // The module set (step 2 and `settings.profession`).
  'set.label': 'Profession features',
  'set.empty.title': 'No features yet',
  'set.empty.body': 'Add one and say what it should do.',
  'set.rename': 'Rename',
  'set.rename.name': 'Rename {name}',
  'set.rename.title': 'Rename feature',
  'set.remove': 'Remove',
  'set.remove.name': 'Remove {name}',
  'set.removed': 'Removed {name}',
  'set.undo': 'Undo',
  'set.remove.confirm.title': 'Remove {name}?',
  'set.remove.confirm.body': 'It leaves the sidebar together with its sub-features. Its conversations stay in Topics.',
  'set.remove.refused': '{name} can’t be removed: the steps that follow depend on it.',
  'set.add': 'Add feature',
  'set.add.title': 'Add a feature',
  'set.add.description': 'A feature you add starts empty: it shows what it will do once it is set up.',
  'set.add.demo': 'This is only a small demonstration: what you enter here won’t add a new feature.',
  'set.field.name': 'Name',
  'set.field.name.error': 'Give the feature a name.',
  'set.field.purpose': 'What it should do',
  'set.field.purpose.hint': 'Optional. One sentence is enough.',
  'set.save': 'Save',
  'set.added': 'Added {name}',

  // Step 3 — accounts.
  'accounts.title': 'Connect your accounts',
  'accounts.description': 'The accounts your features draw on. You can connect any of them later in Settings.',
  'accounts.finish': 'Finish',

  // The connector list (step 3 and `settings.accounts`).
  'connectors.primary': 'Your shop’s tools',
  'connectors.more': { one: 'More ({count})', other: 'More ({count})' },
  'connectors.loading': 'Reading your accounts…',
  'connectors.empty.onboarding.title': 'No account needed',
  'connectors.empty.onboarding.body': 'The features you chose need no account. You can finish.',
  'connectors.empty.settings.title': 'No accounts to connect',
  'connectors.empty.settings.body': 'Accounts appear here once a feature needs one.',
  'connectors.error.title': 'Could not read your accounts',
  'connectors.error.body': 'What follows is the last state we read. Authorisations that lapsed are marked.',
  'connectors.status.connected': 'Connected',
  'connectors.status.disconnected': 'Not connected',
  'connectors.status.expired.settings': 'Authorisation expired',
  'connectors.status.expired.onboarding': 'Authorisation failed',
  'connectors.feeds': 'Used by',
  'connectors.feeds.none': 'No feature uses it yet.',
  'connectors.connect': 'Connect',
  'connectors.connect.name': 'Connect {name}',
  'connectors.reconnect.settings': 'Reconnect',
  'connectors.reconnect.onboarding': 'Try again',
  'connectors.reconnect.name.settings': 'Reconnect {name}',
  'connectors.reconnect.name.onboarding': 'Try again: {name}',
  'connectors.connect.title': 'Connect {name}',
  'connectors.connect.body': 'Prototype: simulated authorisation. No sign-in page opens and nothing is sent to {name}.',
  'connectors.connect.confirm': 'Simulate connection',
  'connectors.connected': 'Connected {name} (simulated)',
  'connectors.disconnect': 'Disconnect',
  'connectors.disconnect.name': 'Disconnect {name}',
  'connectors.disconnect.title': 'Disconnect {name}?',
  'connectors.disconnect.body': 'These features stop updating until you connect it again: {modules}.',
  'connectors.disconnect.body.none': 'No feature uses it; nothing stops.',
  'connectors.disconnected': 'Disconnected {name}',
  'connectors.separator': ', ',
} satisfies Messages

export default messages

declare module '@/i18n/types' {
  interface MessageNamespaces {
    onboarding: typeof messages
  }
}
