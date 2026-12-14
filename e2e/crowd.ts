// Fills a channel with mock listeners, so you can open the app and see how a crowd looks.
//
//   npm run crowd -- <channel> [how many] [server]
//   npm run crowd -- ops 10
//   npm run crowd -- ops 10 https://your-server.example.com
//
// They join, listen, and take a turn "talking" (silence) every few seconds. Ctrl+C makes them leave.
import { setTimeout as sleep } from 'node:timers/promises'

import { joinMockListener, type MockListener } from './helpers/joinMockListener'

const NAMES = [
  'Sam',
  'Priya',
  'Alexandria Whitfield',
  'Mo',
  'Wanjiru',
  'Kasper',
  'Dee',
  'Otieno',
  'Freja',
  'Li Wei',
  'Tom',
  'Achieng',
  'Bo',
  'Nadia',
  'Juma',
  'Signe',
  'Raj',
  'Zawadi',
  'Emil',
  'Halima',
  'Noor',
  'Pete',
  'Mumbi',
  'Lars',
  'Ines',
]
const MAX_LISTENERS = 200
const BETWEEN_TURNS_MS = 6_000
const TURN_MS = 3_000

const [channel = 'ops', countArg = '10', server = 'http://localhost:8080'] = process.argv.slice(2)
const count = Math.min(Math.max(1, Number(countArg) || 10), MAX_LISTENERS)

const listeners: MockListener[] = []
try {
  for (let index = 0; index < count; index += 1) {
    listeners.push(await joinMockListener(server, channel, NAMES[index] ?? `Listener ${index + 1}`))
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  for (const listener of listeners) listener.leave()
  process.exit(1)
}
console.log(`${count} mock listeners are on "${channel}" at ${server}. Ctrl+C to make them leave.`)

process.on('SIGINT', () => {
  for (const listener of listeners) listener.leave()
  process.exit(0)
})

// Someone different takes a turn every few seconds, the newest arrivals (the ones behind "+N") included.
for (let turn = 0; ; turn += 1) {
  await sleep(BETWEEN_TURNS_MS)
  const listener = listeners.at(-1 - ((turn * 3) % listeners.length))!
  if (!(await listener.startTalking())) continue
  console.log(`${listener.name} is talking`)
  await sleep(TURN_MS)
  listener.stopTalking()
}
