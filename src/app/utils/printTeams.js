/*
 * Prints the teams from a separate, hidden page instead of the live app page.
 *
 * Printing the live page in Chrome sometimes came out completely white. The
 * page's print styles are fine (every printout tested in Chrome and Safari
 * came out right), so the trigger is something around the live page at the
 * moment of printing, such as a browser extension injecting into the page
 * after typing in an input, or the app updating while Cmd+P's preview is
 * being drawn. This sidesteps all of that: it copies the teams as they are
 * on screen right now into a hidden iframe that holds nothing but the team
 * sheets and the app's stylesheets, and prints that page. Printing from the
 * iframe also pauses the app until the print dialog closes.
 */

export const PRINT_FRAME_ID = 'teams-print-frame'

// Classes the drag and drop code adds to the page by hand. A drag that didn't
// finish cleanly can leave them behind, and they must not reach the paper.
const DRAG_CLASSES = [
  'opacity-30',
  'opacity-50',
  'border-indigo-500',
  'drag-over-highlight',
]

// Give up waiting for a stylesheet after this long and print anyway
const STYLESHEET_TIMEOUT_MS = 3000

/**
 * The HTML of the printable part of `source`: a copy with everything that is
 * hidden on paper (inputs, buttons, stats) taken out, so only the team sheets
 * are left.
 */
export const getPrintableHtml = (source) => {
  const copy = source.cloneNode(true)
  copy.querySelectorAll('.print\\:hidden').forEach((el) => el.remove())
  copy.querySelectorAll('input, textarea, select, button').forEach((el) => {
    el.remove()
  })
  const dragged = DRAG_CLASSES.map((c) => `.${c}`).join(', ')
  copy.querySelectorAll(dragged).forEach((el) => {
    el.classList.remove(...DRAG_CLASSES)
  })
  return copy.outerHTML
}

// The app's stylesheets, as tags for the print page's <head>. Links get their
// full URL so they load the same files the app already has.
const getStylesheetTags = () =>
  Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((node) =>
      node.tagName === 'LINK'
        ? `<link rel="stylesheet" href="${node.href}">`
        : node.outerHTML
    )
    .join('\n')

const escapeHtml = (text) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  )

// Characters a file name can't hold on at least one of Mac, Windows or Linux
const FILE_NAME_UNSAFE = /[\\/:*?"<>|]+/g

const pad = (n) => String(n).padStart(2, '0')

/**
 * The name a printout is saved under (the browser adds .pdf): the game picked
 * in the upcoming games dropdown, or "Teams" if none is, and today's date,
 * e.g. "Winter Saturday Strollers - 2026-12-06".
 * @param {string} [gameTitle]
 * @param {Date} [date]
 */
export const getPrintFileName = (gameTitle, date = new Date()) => {
  const name =
    String(gameTitle ?? '')
      .replace(FILE_NAME_UNSAFE, '-')
      .replace(/\s+/g, ' ')
      .trim() || 'Teams'
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`
  return `${name} - ${day}`
}

// The tab's own title while a print has borrowed it, otherwise null
let titleBeforePrint = null

/** Give the tab back the title it had before a print borrowed it */
export const restorePageTitle = () => {
  if (titleBeforePrint === null) return
  document.title = titleBeforePrint
  titleBeforePrint = null
}

/**
 * Show `title` as the tab's title until `win` has finished printing. Chrome's
 * Save as PDF names the file after the tab's title, even when the page being
 * printed is a frame with a title of its own.
 * @param {string} title
 * @param {Window} [win] the window being printed
 */
export const setTitleUntilPrinted = (title, win = window) => {
  // A print whose afterprint never came still has the tab's title stored
  restorePageTitle()
  titleBeforePrint = document.title
  document.title = title
  win.addEventListener('afterprint', restorePageTitle, { once: true })
}

const waitForStylesheets = (doc) =>
  Promise.all(
    Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).map(
      (link) =>
        new Promise((resolve) => {
          if (link.sheet) return resolve()
          link.addEventListener('load', resolve, { once: true })
          link.addEventListener('error', resolve, { once: true })
          setTimeout(resolve, STYLESHEET_TIMEOUT_MS)
        })
    )
  )

/**
 * Print the teams in `source` (the element holding them on screen).
 * @param {HTMLElement} source
 * @param {object} [options]
 * @param {string} [options.title] the printout's title, which a saved PDF is
 *   named after. Defaults to the page's title.
 * @returns {Promise<void>} resolves once the print dialog has been opened
 */
export const printTeams = async (source, { title = document.title } = {}) => {
  // Only one print page at a time. The previous one is kept until now rather
  // than removed when print() returns, because some browsers return from
  // print() before they have finished drawing the page.
  restorePageTitle()
  document.getElementById(PRINT_FRAME_ID)?.remove()

  const frame = document.createElement('iframe')
  frame.id = PRINT_FRAME_ID
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  // Out of sight but still laid out: a display:none frame can't be printed
  Object.assign(frame.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: '1000px',
    height: '1000px',
    border: '0',
  })
  document.body.appendChild(frame)

  const doc = frame.contentDocument
  doc.open()
  doc.write(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
${getStylesheetTags()}
</head>
<body>
<div class="mx-6">${getPrintableHtml(source)}</div>
</body>
</html>`)
  doc.close()

  await waitForStylesheets(doc)
  await doc.fonts?.ready

  const printWindow = frame.contentWindow
  setTitleUntilPrinted(title, printWindow)
  try {
    printWindow.focus()
    printWindow.print()
  } catch (printError) {
    restorePageTitle()
    throw printError
  }
}

/** True for Cmd+P (Mac) or Ctrl+P (Windows, Linux) */
export const isPrintShortcut = (event) =>
  Boolean(event.metaKey || event.ctrlKey) &&
  !event.altKey &&
  !event.shiftKey &&
  event.key?.toLowerCase() === 'p'
