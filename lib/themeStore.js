/**
 * Persist the chosen warm theme id.
 *
 * The host only persists its own preferences (light / dark / system), and the web
 * origin changes with the port on every restart — so a custom theme id kept in
 * `localStorage` is lost both ways. A small file under the DSH home survives both.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const FILE = path.join(os.homedir(), '.dsh', 'warm-paper', 'theme.json')

/** @returns {string} the saved theme id, or '' when nothing was saved. */
export function readTheme() {
  try {
    const doc = JSON.parse(fs.readFileSync(FILE, 'utf8'))
    return typeof doc.id === 'string' ? doc.id : ''
  } catch {
    return ''
  }
}

/** @param {string} id */
export function writeTheme(id) {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true })
    fs.writeFileSync(FILE, JSON.stringify({ id: String(id || '') }), 'utf8')
    return true
  } catch {
    return false
  }
}

export const THEME_FILE = FILE
