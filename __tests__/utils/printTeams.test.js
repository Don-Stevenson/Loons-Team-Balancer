import {
  PRINT_FRAME_ID,
  getPrintFileName,
  getPrintableHtml,
  isPrintShortcut,
  printTeams,
  restorePageTitle,
} from '../../src/app/utils/printTeams'

// A cut-down copy of what Teams renders: things that print, and things that
// are hidden on paper
const buildTeamsArea = () => {
  const area = document.createElement('div')
  area.innerHTML = `
    <div class="mb-6 text-center print:block"><h2>Sunday Pickup</h2></div>
    <div class="print:hidden"><input id="customColours" value="blue, white"></div>
    <div class="flex justify-center print:hidden"><button>Print Teams</button></div>
    <p class="hidden print:block">Only on paper</p>
    <div class="grid print:block">
      <div data-team-drop-zone="true" class="border-blue-500 drag-over-highlight">
        <h3 class="team-heading">Blue Team</h3>
        <div class="print:hidden">Team stats</div>
        <ul>
          <li class="opacity-50 border-indigo-500">Alex Smith</li>
          <li>Sam Miller</li>
        </ul>
      </div>
    </div>`
  document.body.appendChild(area)
  return area
}

afterEach(() => {
  restorePageTitle()
  document.body.innerHTML = ''
  document.head.innerHTML = ''
  document.title = ''
  jest.useRealTimers()
})

describe('getPrintableHtml', () => {
  it('keeps the title and the team sheets', () => {
    const html = getPrintableHtml(buildTeamsArea())

    expect(html).toContain('Sunday Pickup')
    expect(html).toContain('Blue Team')
    expect(html).toContain('Alex Smith')
    expect(html).toContain('Sam Miller')
    expect(html).toContain('Only on paper')
  })

  it('leaves out everything hidden on paper, inputs and buttons', () => {
    const html = getPrintableHtml(buildTeamsArea())

    expect(html).not.toContain('Team stats')
    expect(html).not.toContain('<input')
    expect(html).not.toContain('<button')
    expect(html).not.toContain('Print Teams')
  })

  it('drops classes a drag left behind', () => {
    const html = getPrintableHtml(buildTeamsArea())

    expect(html).not.toContain('drag-over-highlight')
    expect(html).not.toContain('opacity-50')
    expect(html).not.toContain('border-indigo-500')
    // The team's own colour classes stay
    expect(html).toContain('border-blue-500')
  })

  it('does not change the page itself', () => {
    const area = buildTeamsArea()
    const before = area.outerHTML

    getPrintableHtml(area)

    expect(area.outerHTML).toBe(before)
  })
})

describe('printTeams', () => {
  // Start printing, stub the hidden page's print() before it runs, then let
  // the stylesheet wait run out
  const startPrint = async (source, options) => {
    jest.useFakeTimers()
    const printing = printTeams(source, options)
    const frame = document.getElementById(PRINT_FRAME_ID)
    const print = jest.fn()
    frame.contentWindow.print = print
    frame.contentWindow.focus = jest.fn()
    await jest.advanceTimersByTimeAsync(3000)
    await printing
    return { frame, print }
  }

  it('prints the teams from a hidden page of their own', async () => {
    const { frame, print } = await startPrint(buildTeamsArea())

    expect(print).toHaveBeenCalledTimes(1)
    const printed = frame.contentDocument.body
    expect(printed.textContent).toContain('Blue Team')
    expect(printed.textContent).toContain('Alex Smith')
    expect(printed.querySelector('input')).toBeNull()
    expect(printed.textContent).not.toContain('Team stats')
  })

  it('gives the print page the app stylesheets', async () => {
    document.head.innerHTML = `
      <link rel="stylesheet" href="/_next/static/css/app.css">
      <style>.team-heading { color: red }</style>`

    const { frame } = await startPrint(buildTeamsArea())

    const head = frame.contentDocument.head
    expect(
      head.querySelector('link[rel="stylesheet"]').getAttribute('href')
    ).toBe('http://localhost/_next/static/css/app.css')
    expect(head.querySelector('style').textContent).toContain('.team-heading')
  })

  it('uses the page title, safely escaped', async () => {
    document.title = 'Loons <Team> Balancer'

    const { frame } = await startPrint(buildTeamsArea())

    expect(frame.contentDocument.title).toBe('Loons <Team> Balancer')
    expect(frame.contentDocument.head.querySelector('script')).toBeNull()
  })

  it('titles the print page with the given title', async () => {
    document.title = 'Team Generator'

    const { frame } = await startPrint(buildTeamsArea(), {
      title: 'Sunday Pickup - 2026-12-06',
    })

    expect(frame.contentDocument.title).toBe('Sunday Pickup - 2026-12-06')
  })

  it("gives the tab the title until printing is done, so Chrome's PDF is named after it", async () => {
    document.title = 'Team Generator'

    const { frame, print } = await startPrint(buildTeamsArea(), {
      title: 'Sunday Pickup - 2026-12-06',
    })

    expect(print).toHaveBeenCalledTimes(1)
    expect(document.title).toBe('Sunday Pickup - 2026-12-06')

    frame.contentWindow.dispatchEvent(new Event('afterprint'))

    expect(document.title).toBe('Team Generator')
  })

  it("gives the tab its title back if the last print's afterprint never came", async () => {
    document.title = 'Team Generator'
    const area = buildTeamsArea()

    await startPrint(area, { title: 'First - 2026-12-06' })
    const { frame } = await startPrint(area, { title: 'Second - 2026-12-06' })
    expect(document.title).toBe('Second - 2026-12-06')

    frame.contentWindow.dispatchEvent(new Event('afterprint'))

    expect(document.title).toBe('Team Generator')
  })

  it('gives the tab its title back if printing throws', async () => {
    document.title = 'Team Generator'
    jest.useFakeTimers()
    const printing = printTeams(buildTeamsArea(), { title: 'Sunday Pickup' })
    const frame = document.getElementById(PRINT_FRAME_ID)
    frame.contentWindow.focus = jest.fn()
    frame.contentWindow.print = () => {
      throw new Error('no printer')
    }
    const failed = expect(printing).rejects.toThrow('no printer')
    await jest.advanceTimersByTimeAsync(3000)
    await failed

    expect(document.title).toBe('Team Generator')
  })

  it('keeps the hidden page out of sight but laid out', async () => {
    const { frame } = await startPrint(buildTeamsArea())

    expect(frame).toHaveAttribute('aria-hidden', 'true')
    expect(frame.style.position).toBe('fixed')
    expect(frame.style.left).toBe('-10000px')
    expect(frame.style.display).not.toBe('none')
  })

  it('replaces the previous print page instead of piling them up', async () => {
    const area = buildTeamsArea()

    const { frame: first } = await startPrint(area)
    const { frame: second } = await startPrint(area)

    expect(document.querySelectorAll(`#${PRINT_FRAME_ID}`)).toHaveLength(1)
    expect(first.isConnected).toBe(false)
    expect(second.isConnected).toBe(true)
  })
})

describe('getPrintFileName', () => {
  const today = new Date(2026, 11, 6, 15, 30)

  it('is the selected game and the date', () => {
    expect(getPrintFileName('Winter Saturday Strollers', today)).toBe(
      'Winter Saturday Strollers - 2026-12-06'
    )
  })

  it('is "Teams" and the date when no game is selected', () => {
    expect(getPrintFileName(undefined, today)).toBe('Teams - 2026-12-06')
    expect(getPrintFileName(null, today)).toBe('Teams - 2026-12-06')
    expect(getPrintFileName('   ', today)).toBe('Teams - 2026-12-06')
  })

  it('pads single digit months and days', () => {
    expect(getPrintFileName('Pickup', new Date(2027, 0, 3))).toBe(
      'Pickup - 2027-01-03'
    )
  })

  it('swaps out characters a file name cannot hold', () => {
    expect(getPrintFileName('Fall 10/11: "Rec" League', today)).toBe(
      'Fall 10-11- -Rec- League - 2026-12-06'
    )
  })

  it("defaults to today's date", () => {
    jest.useFakeTimers({ now: today })

    expect(getPrintFileName('Pickup')).toBe('Pickup - 2026-12-06')
  })
})

describe('isPrintShortcut', () => {
  it('is true for Cmd+P and Ctrl+P', () => {
    expect(isPrintShortcut({ metaKey: true, key: 'p' })).toBe(true)
    expect(isPrintShortcut({ ctrlKey: true, key: 'p' })).toBe(true)
    expect(isPrintShortcut({ metaKey: true, key: 'P' })).toBe(true)
  })

  it('is false for other keys and combinations', () => {
    expect(isPrintShortcut({ key: 'p' })).toBe(false)
    expect(isPrintShortcut({ metaKey: true, key: 'c' })).toBe(false)
    // Option+Cmd+P opens the system print dialog: leave it to the browser
    expect(isPrintShortcut({ metaKey: true, altKey: true, key: 'p' })).toBe(
      false
    )
    expect(isPrintShortcut({ metaKey: true, shiftKey: true, key: 'p' })).toBe(
      false
    )
  })
})
