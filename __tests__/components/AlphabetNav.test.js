import { render, screen, fireEvent, act } from '@testing-library/react'
import '@testing-library/jest-dom'
import AlphabetNav, {
  getSectionId,
} from '../../src/app/components/ui/PlayerList/AlphabetNav'

describe('AlphabetNav', () => {
  const originalScrollTo = window.scrollTo
  const originalMatchMedia = window.matchMedia
  const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')

  beforeEach(() => {
    window.scrollTo = jest.fn()
    Object.defineProperty(window, 'scrollY', {
      value: 0,
      configurable: true,
      writable: true,
    })
  })

  afterEach(() => {
    window.scrollTo = originalScrollTo
    window.matchMedia = originalMatchMedia
    if (originalScrollY) {
      Object.defineProperty(window, 'scrollY', originalScrollY)
    }
    document.body.innerHTML = ''
  })

  // Adds a section to the page the way the lists do: an element whose id the
  // nav links to, placed `top` px below the top of the screen
  const addSection = (id, top) => {
    const section = document.createElement('div')
    section.id = id
    section.tabIndex = -1
    section.getBoundingClientRect = () => ({ top, bottom: top + 100 })
    document.body.appendChild(section)
    return section
  }

  describe('rendering', () => {
    it('is a labelled navigation landmark', () => {
      render(<AlphabetNav initials={['A', 'C']} idPrefix="list" />)

      expect(
        screen.getByRole('navigation', {
          name: 'Jump to players by first letter',
        })
      ).toBeInTheDocument()
    })

    it('links each letter that has players to its section', () => {
      render(<AlphabetNav initials={['A', 'C', 'M']} idPrefix="list" />)

      expect(screen.getByRole('link', { name: 'A' })).toHaveAttribute(
        'href',
        '#list-a'
      )
      expect(screen.getByRole('link', { name: 'C' })).toHaveAttribute(
        'href',
        '#list-c'
      )
      expect(screen.getByRole('link', { name: 'M' })).toHaveAttribute(
        'href',
        '#list-m'
      )
      expect(screen.getAllByRole('link')).toHaveLength(3)
    })

    it('shows only the letters it is given, with no placeholders for the rest', () => {
      render(<AlphabetNav initials={['A', 'C', 'X']} idPrefix="list" />)

      // Nothing for B, D, ... W, Y or Z: not a link, and not dimmed text either
      expect(screen.getAllByRole('listitem')).toHaveLength(3)
      expect(screen.getByRole('navigation')).toHaveTextContent(/^ACX$/)
      expect(screen.queryByText('B')).not.toBeInTheDocument()
      expect(screen.queryByText('Y')).not.toBeInTheDocument()
    })

    it('shows the letters in the order given', () => {
      render(<AlphabetNav initials={['B', 'M', 'T']} idPrefix="list" />)

      expect(
        screen.getAllByRole('link').map((link) => link.textContent)
      ).toEqual(['B', 'M', 'T'])
    })

    it('adds a letter when a section for it appears and drops it when the section goes', () => {
      const { rerender } = render(
        <AlphabetNav initials={['A', 'M']} idPrefix="list" />
      )
      expect(screen.queryByRole('link', { name: 'X' })).not.toBeInTheDocument()

      rerender(<AlphabetNav initials={['A', 'M', 'X']} idPrefix="list" />)
      expect(screen.getByRole('link', { name: 'X' })).toHaveAttribute(
        'href',
        '#list-x'
      )

      rerender(<AlphabetNav initials={['A', 'X']} idPrefix="list" />)
      expect(screen.queryByRole('link', { name: 'M' })).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'X' })).toBeInTheDocument()
    })

    it('adds a link for names that start with something other than A-Z', () => {
      render(<AlphabetNav initials={['5', 'A', 'É']} idPrefix="list" />)

      expect(screen.getByRole('link', { name: '5' })).toHaveAttribute(
        'href',
        '#list-5'
      )
      expect(screen.getByRole('link', { name: 'É' })).toHaveAttribute(
        'href',
        `#${getSectionId('list', 'É')}`
      )
    })

    it('renders nothing when there are no players', () => {
      const { container } = render(
        <AlphabetNav initials={[]} idPrefix="list" />
      )

      expect(container).toBeEmptyDOMElement()
    })

    it('is hidden when printing', () => {
      render(<AlphabetNav initials={['A']} idPrefix="list" />)

      expect(screen.getByRole('navigation')).toHaveClass('print:hidden')
    })
  })

  // Tailwind classes are not applied in jsdom, so these check that the right
  // ones are there: unprefixed classes are the small screen layout, `sm:`
  // classes take over from the `sm` breakpoint up
  describe('layout', () => {
    it('is a rail down the right edge, vertically centred, on small screens', () => {
      render(<AlphabetNav initials={['A', 'B']} idPrefix="list" />)

      expect(screen.getByRole('navigation')).toHaveClass(
        'fixed',
        'right-0',
        'top-1/2',
        '-translate-y-1/2'
      )
    })

    it('stacks the letters in a column on small screens and in rows from sm', () => {
      render(<AlphabetNav initials={['A', 'B']} idPrefix="list" />)

      expect(screen.getByRole('list')).toHaveClass(
        'flex-col',
        'sm:flex-row',
        'sm:flex-wrap'
      )
    })

    it('makes each letter big enough target for fingers on small screens, and its own size from sm', () => {
      render(<AlphabetNav initials={['A', 'B']} idPrefix="list" />)

      screen.getAllByRole('listitem').forEach((item) => {
        expect(item).toHaveClass('h-10', 'w-8', 'sm:h-auto', 'sm:w-10')
      })
      screen.getAllByRole('link').forEach((link) => {
        expect(link).toHaveClass('text-[1.1rem]', 'sm:text-2xl')
        expect(link).not.toHaveClass('text-sm')
      })
    })

    it('keeps the column clear of the page header and the floating buttons, shrinking the letters if it must', () => {
      render(<AlphabetNav initials={['A', 'B']} idPrefix="list" />)

      expect(screen.getByRole('list')).toHaveClass(
        'max-h-[calc(100dvh-10rem)]',
        'sm:max-h-none'
      )
      // min-h-0 is what lets a letter shrink below its height
      screen.getAllByRole('listitem').forEach((item) => {
        expect(item).toHaveClass('min-h-0')
      })
    })

    it('becomes a bar that sticks to the top of the screen from sm', () => {
      render(<AlphabetNav initials={['A']} idPrefix="list" />)

      expect(screen.getByRole('navigation')).toHaveClass(
        'sm:sticky',
        'sm:top-0',
        'sm:translate-y-0'
      )
    })

    it('does not stick itself from sm when the parent already does', () => {
      render(<AlphabetNav initials={['A']} idPrefix="list" sticky={false} />)

      const nav = screen.getByRole('navigation')
      expect(nav).toHaveClass('sm:static')
      expect(nav).not.toHaveClass('sm:sticky')
    })
  })

  // On small screens the rail is fixed to the screen, so it must go when the
  // list is off screen or it would float over whatever comes after the list
  describe('showing the rail only while the list is on screen', () => {
    const originalObserver = global.IntersectionObserver
    let observers

    beforeEach(() => {
      observers = []
      global.IntersectionObserver = class {
        constructor(callback) {
          this.callback = callback
          this.observed = []
          this.disconnect = jest.fn()
          observers.push(this)
        }
        observe(element) {
          this.observed.push(element)
        }
      }
    })

    afterEach(() => {
      global.IntersectionObserver = originalObserver
    })

    const report = (observer, changes) =>
      act(() =>
        observer.callback(
          changes.map(([target, isIntersecting]) => ({
            target,
            isIntersecting,
          }))
        )
      )

    it('watches the section of every letter', () => {
      const a = addSection('list-a', 100)
      const b = addSection('list-b', 900)
      render(<AlphabetNav initials={['A', 'B']} idPrefix="list" />)

      expect(observers).toHaveLength(1)
      expect(observers[0].observed).toEqual([a, b])
    })

    it('is shown to begin with, so it does not flash away on load', () => {
      addSection('list-a', 100)
      render(<AlphabetNav initials={['A']} idPrefix="list" />)

      expect(screen.getByRole('navigation')).not.toHaveClass('invisible')
    })

    it('fades out on small screens when no section is on screen', () => {
      const a = addSection('list-a', 100)
      const b = addSection('list-b', 900)
      render(<AlphabetNav initials={['A', 'B']} idPrefix="list" />)

      report(observers[0], [
        [a, false],
        [b, false],
      ])

      expect(screen.getByRole('navigation')).toHaveClass(
        'invisible',
        'opacity-0'
      )
    })

    it('stays while any one section is on screen', () => {
      const a = addSection('list-a', 100)
      const b = addSection('list-b', 900)
      render(<AlphabetNav initials={['A', 'B']} idPrefix="list" />)

      report(observers[0], [
        [a, true],
        [b, true],
      ])
      report(observers[0], [[a, false]])

      expect(screen.getByRole('navigation')).not.toHaveClass('invisible')
    })

    it('comes back when the list scrolls into view again', () => {
      const a = addSection('list-a', 100)
      render(<AlphabetNav initials={['A']} idPrefix="list" />)

      report(observers[0], [[a, false]])
      expect(screen.getByRole('navigation')).toHaveClass('invisible')

      report(observers[0], [[a, true]])
      expect(screen.getByRole('navigation')).not.toHaveClass('invisible')
    })

    it('only hides on small screens', () => {
      const a = addSection('list-a', 100)
      render(<AlphabetNav initials={['A']} idPrefix="list" />)

      report(observers[0], [[a, false]])

      // `invisible` / `opacity-0` apply at every width, so from sm up they
      // must be switched back or the bar would be hidden on desktop too
      // (Tailwind's `max-sm:` can't be used: this project's screens config
      // does not generate it)
      expect(screen.getByRole('navigation')).toHaveClass(
        'sm:visible',
        'sm:opacity-100'
      )
    })

    it('stops watching when it goes away', () => {
      addSection('list-a', 100)
      const { unmount } = render(
        <AlphabetNav initials={['A']} idPrefix="list" />
      )

      unmount()

      expect(observers[0].disconnect).toHaveBeenCalled()
    })

    it('starts watching the new section when a letter is added', () => {
      addSection('list-a', 100)
      const { rerender } = render(
        <AlphabetNav initials={['A']} idPrefix="list" />
      )
      const x = addSection('list-x', 1500)

      rerender(<AlphabetNav initials={['A', 'X']} idPrefix="list" />)

      expect(observers[0].disconnect).toHaveBeenCalled()
      expect(observers[1].observed).toContain(x)
    })

    it('stays shown when the browser has no IntersectionObserver', () => {
      delete global.IntersectionObserver
      addSection('list-a', 100)
      render(<AlphabetNav initials={['A']} idPrefix="list" />)

      expect(screen.getByRole('navigation')).not.toHaveClass('invisible')
    })
  })

  describe('getSectionId', () => {
    it('lower-cases the letter and adds the prefix', () => {
      expect(getSectionId('players', 'C')).toBe('players-c')
    })

    it('keeps the id free of characters that need escaping in a link', () => {
      expect(getSectionId('players', 'É')).toBe('players-%C3%A9')
    })
  })

  describe('clicking a letter', () => {
    it('scrolls smoothly to the section instead of jumping', () => {
      addSection('list-c', 640)
      render(<AlphabetNav initials={['C']} idPrefix="list" sticky={false} />)

      fireEvent.click(screen.getByRole('link', { name: 'C' }))

      expect(window.scrollTo).toHaveBeenCalledTimes(1)
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 640 - 8, // section position, less the gap under the header
        behavior: 'smooth',
      })
    })

    it('takes the current scroll position into account', () => {
      window.scrollY = 1000
      addSection('list-c', 200)
      render(<AlphabetNav initials={['C']} idPrefix="list" sticky={false} />)

      fireEvent.click(screen.getByRole('link', { name: 'C' }))

      expect(window.scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ top: 1000 + 200 - 8 })
      )
    })

    it('stops below the sticky header so the heading is not hidden under it', () => {
      addSection('list-c', 640)
      const { container } = render(
        <div style={{ position: 'sticky', top: '0px' }} data-testid="header">
          <AlphabetNav initials={['C']} idPrefix="list" sticky={false} />
        </div>
      )
      // Header stack (e.g. the count and toggle button plus the nav) 120px tall
      container.firstChild.getBoundingClientRect = () => ({ height: 120 })

      fireEvent.click(screen.getByRole('link', { name: 'C' }))

      expect(window.scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ top: 640 - 120 - 8 })
      )
    })

    it('counts the space above a sticky header that sticks below the top', () => {
      addSection('list-c', 640)
      const { container } = render(
        <div style={{ position: 'sticky', top: '16px' }}>
          <AlphabetNav initials={['C']} idPrefix="list" sticky={false} />
        </div>
      )
      container.firstChild.getBoundingClientRect = () => ({ height: 100 })

      fireEvent.click(screen.getByRole('link', { name: 'C' }))

      expect(window.scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ top: 640 - (100 + 16) - 8 })
      )
    })

    it('never scrolls above the top of the page', () => {
      addSection('list-a', 3)
      render(<AlphabetNav initials={['A']} idPrefix="list" sticky={false} />)

      fireEvent.click(screen.getByRole('link', { name: 'A' }))

      expect(window.scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ top: 0 })
      )
    })

    it('moves focus to the section so keyboard users carry on from there', () => {
      const section = addSection('list-c', 640)
      render(<AlphabetNav initials={['C']} idPrefix="list" sticky={false} />)

      fireEvent.click(screen.getByRole('link', { name: 'C' }))

      expect(section).toHaveFocus()
    })

    it('jumps without animation for people who prefer reduced motion', () => {
      window.matchMedia = jest.fn().mockReturnValue({ matches: true })
      addSection('list-c', 640)
      render(<AlphabetNav initials={['C']} idPrefix="list" sticky={false} />)

      fireEvent.click(screen.getByRole('link', { name: 'C' }))

      expect(window.matchMedia).toHaveBeenCalledWith(
        '(prefers-reduced-motion: reduce)'
      )
      expect(window.scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'auto' })
      )
    })

    it.each([
      ['ctrl', { ctrlKey: true }],
      ['cmd', { metaKey: true }],
      ['shift', { shiftKey: true }],
      ['alt', { altKey: true }],
      ['middle mouse button', { button: 1 }],
    ])(
      'leaves %s-clicks to the browser (e.g. open in a new tab)',
      (_, eventInit) => {
        addSection('list-c', 640)
        render(<AlphabetNav initials={['C']} idPrefix="list" sticky={false} />)

        // fireEvent returns false when something called preventDefault()
        const notPrevented = fireEvent.click(
          screen.getByRole('link', { name: 'C' }),
          eventInit
        )

        expect(notPrevented).toBe(true)
        expect(window.scrollTo).not.toHaveBeenCalled()
      }
    )

    it('leaves the link alone when its section is not on the page', () => {
      render(<AlphabetNav initials={['C']} idPrefix="list" sticky={false} />)

      const notPrevented = fireEvent.click(
        screen.getByRole('link', { name: 'C' })
      )

      expect(notPrevented).toBe(true)
      expect(window.scrollTo).not.toHaveBeenCalled()
    })
  })

  // The letter you picked stays red, so you can see where you went
  describe('marking the letter that was clicked', () => {
    const isMarked = (letter) => {
      const link = screen.getByRole('link', { name: letter })
      return (
        link.getAttribute('aria-current') === 'location' &&
        link.classList.contains('text-loonsRed') &&
        !link.classList.contains('text-slate-700')
      )
    }
    const isUnmarked = (letter) => {
      const link = screen.getByRole('link', { name: letter })
      return (
        !link.hasAttribute('aria-current') &&
        link.classList.contains('text-slate-700') &&
        !link.classList.contains('text-loonsRed')
      )
    }
    const renderLetters = (initials = ['A', 'P', 'Z']) => {
      initials.forEach((letter, index) =>
        addSection(`list-${letter.toLowerCase()}`, 300 * (index + 1))
      )
      return render(
        <AlphabetNav initials={initials} idPrefix="list" sticky={false} />
      )
    }

    it('has no letter marked until one is clicked', () => {
      renderLetters()
      ;['A', 'P', 'Z'].forEach((letter) =>
        expect(isUnmarked(letter)).toBe(true)
      )
    })

    it('turns the clicked letter red and leaves the others as they were', () => {
      renderLetters()

      fireEvent.click(screen.getByRole('link', { name: 'P' }))

      expect(isMarked('P')).toBe(true)
      expect(isUnmarked('A')).toBe(true)
      expect(isUnmarked('Z')).toBe(true)
    })

    it('keeps it red after the click, even when the mouse and focus move on', () => {
      renderLetters()
      const p = screen.getByRole('link', { name: 'P' })

      fireEvent.click(p)
      fireEvent.mouseLeave(p)
      fireEvent.blur(p)

      expect(isMarked('P')).toBe(true)
    })

    it('moves the red to the next letter clicked', () => {
      renderLetters()

      fireEvent.click(screen.getByRole('link', { name: 'P' }))
      fireEvent.click(screen.getByRole('link', { name: 'Z' }))

      expect(isMarked('Z')).toBe(true)
      expect(isUnmarked('P')).toBe(true)
    })

    it('keeps it red when the same letter is clicked again', () => {
      renderLetters()

      fireEvent.click(screen.getByRole('link', { name: 'P' }))
      fireEvent.click(screen.getByRole('link', { name: 'P' }))

      expect(isMarked('P')).toBe(true)
    })

    it('stays red when other letters come and go', () => {
      const { rerender } = renderLetters()
      fireEvent.click(screen.getByRole('link', { name: 'P' }))

      addSection('list-m', 900)
      rerender(
        <AlphabetNav
          initials={['A', 'M', 'P', 'Z']}
          idPrefix="list"
          sticky={false}
        />
      )
      expect(isMarked('P')).toBe(true)

      rerender(
        <AlphabetNav initials={['M', 'P']} idPrefix="list" sticky={false} />
      )
      expect(isMarked('P')).toBe(true)
    })

    it('is not marked when its letter goes, and not again if the letter comes back', () => {
      const { rerender } = renderLetters()
      fireEvent.click(screen.getByRole('link', { name: 'P' }))

      rerender(
        <AlphabetNav initials={['A', 'Z']} idPrefix="list" sticky={false} />
      )
      expect(screen.queryByRole('link', { name: 'P' })).not.toBeInTheDocument()

      rerender(
        <AlphabetNav
          initials={['A', 'P', 'Z']}
          idPrefix="list"
          sticky={false}
        />
      )
      expect(isUnmarked('P')).toBe(true)
    })

    it.each([
      ['ctrl', { ctrlKey: true }],
      ['cmd', { metaKey: true }],
      ['middle mouse button', { button: 1 }],
    ])(
      'is not marked by a %s-click, which opens the link somewhere else',
      (_, eventInit) => {
        renderLetters()

        fireEvent.click(screen.getByRole('link', { name: 'P' }), eventInit)

        expect(isUnmarked('P')).toBe(true)
      }
    )

    it('is not marked when the click goes nowhere because the section is missing', () => {
      render(<AlphabetNav initials={['P']} idPrefix="list" sticky={false} />)

      fireEvent.click(screen.getByRole('link', { name: 'P' }))

      expect(isUnmarked('P')).toBe(true)
    })

    it('is marked for the keyboard too, since Enter on a link is a click', () => {
      renderLetters()
      const p = screen.getByRole('link', { name: 'P' })

      p.focus()
      fireEvent.keyDown(p, { key: 'Enter' })
      fireEvent.click(p) // what the browser does for Enter on a link

      expect(isMarked('P')).toBe(true)
    })
  })
})
