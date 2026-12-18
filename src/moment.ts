import { moment as obsidianMoment } from 'obsidian'
import type Moment from 'moment'

// The moment Obsidian ships, with the language of the app. Obsidian's typings import it as a namespace,
// which TypeScript doesn't see as callable with esModuleInterop
export const moment = obsidianMoment as unknown as typeof Moment

// A day for JQL or as a key, e.g. 2026-12-18: in English, as some languages write the digits differently
export function isoDay(date: Moment.MomentInput): string {
    return moment(date).locale('en').format('YYYY-MM-DD')
}
