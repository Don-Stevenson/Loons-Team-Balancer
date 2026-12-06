'use client'

import { useEffect, useRef, useState } from 'react'

// Space (px) left between the sticky header and the section a letter jumps to
const JUMP_GAP = 8

// Added to the rail while no part of the list is on screen. They apply at every
// width, so the `sm:` ones put the bar back for tablet and desktop. (Tailwind's
// `max-sm:` is not an option: this project's screens config does not generate it.)
export const HIDDEN_RAIL_CLASSES =
  'invisible opacity-0 sm:visible sm:opacity-100'

// Text colour of a letter: red for the one that was last clicked
export const ACTIVE_LETTER_CLASS = 'text-loonsRed'
export const INACTIVE_LETTER_CLASS = 'text-slate-700'

// Id of the section holding the players for one letter. The lists put this id
// on their sections and the nav links to it, so both must use the same prefix.
export const getSectionId = (idPrefix, initial) =>
  `${idPrefix}-${encodeURIComponent(initial.toLowerCase())}`

// The element that sticks to the top of the screen while the list scrolls:
// the nav itself, or a parent that keeps it together with other sticky controls
const getStickyHeader = (element) => {
  for (
    let node = element;
    node && node !== document.body;
    node = node.parentElement
  ) {
    if (window.getComputedStyle(node).position === 'sticky') return node
  }
  return null
}

// How much of the top of the screen the sticky header covers once stuck
const getStickyHeaderHeight = (element) => {
  const header = getStickyHeader(element)
  if (!header) return 0
  const stuckAt = parseFloat(window.getComputedStyle(header).top) || 0
  return header.getBoundingClientRect().height + stuckAt
}

const isPlainLeftClick = (event) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey

/**
 * Letters that jump to the matching section of a player list.
 *
 * There is one letter for each section the list has, and no others: a letter
 * appears when the first player with that initial is added and goes when the
 * last one is removed. Each is a real anchor link (href="#<section id>"). A
 * plain click is handled here so the page can scroll smoothly and stop below
 * any sticky header instead of underneath it. Anything else (open in a new
 * tab, copy link) is left to the browser.
 *
 * The letter that was clicked last stays red (and is marked aria-current) so
 * you can see where you went.
 *
 * Small screens: a rail down the right edge of the screen, vertically centred
 * and always in reach while the list scrolls. It sits in the page margin so it
 * covers none of the list, and fades out when no part of the list is on screen
 * so it never floats over whatever comes after the list. Each letter is 32px
 * wide and 40px tall so a fingertip can hit one.
 *
 * From `sm` up: a bar above the list, with the letters wrapping and centred.
 *
 * @param {string[]} initials  letters to show, in order (one per list section)
 * @param {string} idPrefix    must match the prefix the list uses for its section ids
 * @param {boolean} sticky     bar only (`sm` up): stick to the top of the screen
 *                             while the list scrolls. Pass false when a parent
 *                             already does that.
 */
export default function AlphabetNav({ initials, idPrefix, sticky = true }) {
  const navRef = useRef(null)
  // Only matters for the rail on small screens. Starts true so it never
  // flashes away on load; the observer below corrects it right after.
  const [isListInView, setIsListInView] = useState(true)
  // The letter that was clicked last. It stays red so you can see where you went.
  const [activeInitial, setActiveInitial] = useState(null)
  const initialsKey = initials.join('')

  // Once the last player with that letter is removed there is nothing to be
  // marked, and it must not come back red if a player with it is added later
  useEffect(() => {
    setActiveInitial((current) =>
      current && initials.includes(current) ? current : null
    )
    // `initials` is a new array on every render, so depend on its letters
  }, [initialsKey])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return

    const sections = initials
      .map((initial) =>
        document.getElementById(getSectionId(idPrefix, initial))
      )
      .filter(Boolean)
    if (sections.length === 0) return

    const sectionsOnScreen = new Set()
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) sectionsOnScreen.add(target)
        else sectionsOnScreen.delete(target)
      })
      setIsListInView(sectionsOnScreen.size > 0)
    })
    sections.forEach((section) => observer.observe(section))

    return () => observer.disconnect()
    // `initials` is a new array on every render, so depend on its letters
  }, [initialsKey, idPrefix])

  if (initials.length === 0) return null

  const handleClick = (event, initial, sectionId) => {
    const section = document.getElementById(sectionId)
    if (!section || !isPlainLeftClick(event)) return

    event.preventDefault()
    setActiveInitial(initial)

    const top =
      section.getBoundingClientRect().top +
      window.scrollY -
      getStickyHeaderHeight(navRef.current) -
      JUMP_GAP
    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    )?.matches

    window.scrollTo({
      top: Math.max(top, 0),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
    // Move focus with the view so keyboard and screen reader users carry on
    // from the letter they picked (the next Tab lands on its first player)
    section.focus({ preventScroll: true })
  }

  return (
    <nav
      ref={navRef}
      aria-label="Jump to players by first letter"
      className={`fixed right-0 top-1/2 z-20 -translate-y-1/2 transition-[opacity,visibility] duration-200 sm:translate-y-0 print:hidden ${
        sticky
          ? 'sm:sticky sm:top-0 sm:z-10 sm:bg-gray-100 sm:py-2'
          : 'sm:static sm:z-auto'
      } ${isListInView ? '' : HIDDEN_RAIL_CLASSES}`}
    >
      <div className="rounded-l-xl bg-white/95 shadow-md ring-1 ring-slate-200 sm:mx-auto sm:max-w-5xl sm:rounded-xl sm:bg-white sm:shadow-sm">
        {/* Small screens: one column of letters, 40px tall. The column is no taller
            than the screen less 10rem, which keeps it clear of the page
            header above it and the floating buttons below it; if every letter
            does not fit in that, they shrink to fit. From sm: wrapping rows;
            from lg the letters are narrow enough for all 26 on one row. */}
        <ul className="flex max-h-[calc(100dvh-10rem)] flex-col items-center py-1 sm:max-h-none sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-1 sm:gap-y-0.5 sm:px-2 sm:py-1 lg:gap-x-0">
          {initials.map((initial) => {
            const sectionId = getSectionId(idPrefix, initial)
            const isActive = initial === activeInitial
            return (
              <li
                key={initial}
                className="flex h-10 min-h-0 w-8 sm:h-auto sm:w-10 lg:w-9"
              >
                <a
                  href={`#${sectionId}`}
                  onClick={(event) => handleClick(event, initial, sectionId)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`flex h-full w-full items-center justify-center rounded-md text-[1.1rem] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-loonsRed active:bg-slate-200 active:text-loonsRed sm:h-10 sm:text-2xl [@media(hover:hover)]:hover:bg-slate-100 [@media(hover:hover)]:hover:text-loonsRed ${
                    isActive ? ACTIVE_LETTER_CLASS : INACTIVE_LETTER_CLASS
                  }`}
                >
                  {initial}
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}
