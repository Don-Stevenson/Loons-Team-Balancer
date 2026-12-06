/**
 * @jest-environment node
 */
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import AlphabetNav, {
  ACTIVE_LETTER_CLASS,
  HIDDEN_RAIL_CLASSES,
} from '../../src/app/components/ui/PlayerList/AlphabetNav'

const postcss = require('postcss')
const tailwindcss = require('tailwindcss')
const tailwindConfig = require('../../tailwind.config.js')

// The other tests check which classes the nav has, but jsdom applies no CSS, so
// they cannot tell when a class does nothing. That happened once: this
// project's Tailwind screens config does not generate `max-sm:` variants, so
// classes like `max-sm:invisible` were silently dropped and the rail never hid.
// Here every class the nav can have is run through Tailwind with the project's
// own config, and each must produce a rule.
const classesIn = (html) =>
  new Set(
    [...html.matchAll(/class="([^"]*)"/g)].flatMap(([, value]) =>
      value
        .split(/\s+/)
        .filter(Boolean)
        // renderToStaticMarkup escapes quotes and ampersands inside attributes
        .map((name) => name.replaceAll('&amp;', '&'))
    )
  )

const generatesCss = async (className) => {
  const { css } = await postcss([
    tailwindcss({
      ...tailwindConfig,
      content: [{ raw: className, extension: 'html' }],
      corePlugins: { preflight: false },
    }),
  ]).process('@tailwind utilities;', { from: undefined })
  return css.trim() !== ''
}

describe('AlphabetNav styles', () => {
  it('only uses classes the project Tailwind config generates', async () => {
    const renderNav = (sticky) =>
      renderToStaticMarkup(
        <AlphabetNav initials={['A', 'B']} idPrefix="list" sticky={sticky} />
      )
    // Classes that only appear after something happens (the rail fading out,
    // a letter being clicked) are not in the markup above, so add them from
    // the component
    const laterStateClasses = [
      ...HIDDEN_RAIL_CLASSES.split(' '),
      ACTIVE_LETTER_CLASS,
    ]
    const classNames = new Set([
      ...classesIn(renderNav(true)),
      ...classesIn(renderNav(false)),
      ...laterStateClasses,
    ])

    const missing = []
    await Promise.all(
      [...classNames].map(async (className) => {
        if (!(await generatesCss(className))) missing.push(className)
      })
    )

    expect(missing).toEqual([])
  }, 60000)

  it('really does drop classes the config cannot generate', async () => {
    // Guards the check above: if it passed for anything, it would prove nothing
    expect(await generatesCss('max-sm:invisible')).toBe(false)
    expect(await generatesCss('sm:visible')).toBe(true)
  })
})
