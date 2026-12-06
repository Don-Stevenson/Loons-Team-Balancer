import { render, screen, within, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import PlayerList from '../../src/app/components/ui/PlayerList/PlayerList'
import PlayerListToggleIsPlaying from '../../src/app/components/ui/PlayerList/PlayerListToggleIsPlaying'
import PlayerListManager from '../../src/app/components/ui/PlayerList/PlayerListManager'
import DeleteConfirmationModal from '../../src/app/components/ui/Modal/DeleteConfirmationModal'
import {
  getInitial,
  getSortedInitials,
} from '../../src/app/utils/playerInitials'

const players = [
  { _id: '1', name: 'Maria Gonzalez', isPlayingThisWeek: true },
  { _id: '2', name: 'alice smith', isPlayingThisWeek: false },
  { _id: '3', name: 'Mark Taylor', isPlayingThisWeek: true },
  { _id: '4', name: 'Ben Carter', isPlayingThisWeek: false },
]

// The nav links to the sections by id, so every link must point at a heading
// that is really on the page, and that section must hold the right players
const expectLinkToJumpToSection = (letter, playerNames) => {
  const link = screen.getByRole('link', { name: letter })
  const section = document.getElementById(link.getAttribute('href').slice(1))

  expect(section).toBeInTheDocument()
  expect(
    within(section).getByRole('heading', { level: 3, name: letter })
  ).toBeInTheDocument()
  playerNames.forEach((name) => {
    expect(within(section).getByText(name)).toBeInTheDocument()
  })
}

describe('modals and the sticky alphabet nav', () => {
  // The nav sticks above the list with z-10. A modal overlay must sit higher
  // or the letters show undimmed on top of it, and can still be clicked
  it('puts the delete confirmation above the nav, like the add and edit modals', () => {
    render(
      <DeleteConfirmationModal
        isOpen={true}
        onClose={jest.fn()}
        onConfirm={jest.fn()}
        playerName="Ben Carter"
      />
    )

    const overlay = screen.getByText('Confirm Deletion').closest('.fixed')
    expect(overlay).toHaveClass('z-50')
  })
})

describe('playerInitials', () => {
  it('upper-cases the first letter of the name', () => {
    expect(getInitial('alice smith')).toBe('A')
    expect(getInitial('Ben Carter')).toBe('B')
  })

  it('lists each initial once, in alphabetical order', () => {
    expect(getSortedInitials(players)).toEqual(['A', 'B', 'M'])
  })

  it('has no initials without players', () => {
    expect(getSortedInitials([])).toEqual([])
  })
})

describe('PlayerList alphabet navigation (Manage Players)', () => {
  const renderList = (list = players) =>
    render(
      <PlayerList
        players={list}
        onEditPlayer={jest.fn()}
        onDeletePlayer={jest.fn()}
      />
    )

  it('has a link for each letter that has players, and no others', () => {
    renderList()

    const nav = screen.getByRole('navigation', {
      name: 'Jump to players by first letter',
    })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(['A', 'B', 'M'])
  })

  it('links each letter to the section for that letter', () => {
    renderList()

    expectLinkToJumpToSection('A', ['alice smith'])
    expectLinkToJumpToSection('B', ['Ben Carter'])
    expectLinkToJumpToSection('M', ['Maria Gonzalez', 'Mark Taylor'])
  })

  it('makes the sections focusable so a jump can move focus into them', () => {
    renderList()

    const section = document.getElementById(
      screen.getByRole('link', { name: 'M' }).getAttribute('href').slice(1)
    )
    expect(section).toHaveAttribute('tabindex', '-1')
  })

  it('marks the letter headings as headings for screen reader users', () => {
    renderList()

    expect(
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    ).toEqual(['A', 'B', 'M'])
  })

  it('shows no navigation when there are no players', () => {
    renderList([])

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('has no letter for a first letter nobody has, until a player with it is added', () => {
    const xi = { _id: '5', name: 'Xi Chen', isPlayingThisWeek: true }
    const { rerender } = renderList()
    const props = { onEditPlayer: jest.fn(), onDeletePlayer: jest.fn() }

    expect(screen.queryByRole('link', { name: 'X' })).not.toBeInTheDocument()

    rerender(<PlayerList players={[...players, xi]} {...props} />)

    expectLinkToJumpToSection('X', ['Xi Chen'])

    rerender(<PlayerList players={players} {...props} />)

    expect(screen.queryByRole('link', { name: 'X' })).not.toBeInTheDocument()
  })

  it('keeps a letter while any player with it is left', () => {
    const { rerender } = renderList()
    const props = { onEditPlayer: jest.fn(), onDeletePlayer: jest.fn() }
    const withoutMaria = players.filter((player) => player._id !== '1')

    rerender(<PlayerList players={withoutMaria} {...props} />)

    expectLinkToJumpToSection('M', ['Mark Taylor'])

    rerender(
      <PlayerList
        players={withoutMaria.filter((player) => player._id !== '3')}
        {...props}
      />
    )

    expect(screen.queryByRole('link', { name: 'M' })).not.toBeInTheDocument()
  })

  it('scrolls to the section when a letter is clicked', () => {
    const originalScrollTo = window.scrollTo
    window.scrollTo = jest.fn()
    renderList()

    fireEvent.click(screen.getByRole('link', { name: 'B' }))

    expect(window.scrollTo).toHaveBeenCalledTimes(1)
    window.scrollTo = originalScrollTo
  })

  it('still lets every player be edited and deleted', () => {
    const onEditPlayer = jest.fn()
    render(
      <PlayerList
        players={players}
        onEditPlayer={onEditPlayer}
        onDeletePlayer={jest.fn()}
      />
    )

    const mariaSection = document.getElementById(
      screen.getByRole('link', { name: 'M' }).getAttribute('href').slice(1)
    )
    fireEvent.click(within(mariaSection).getAllByTestId('edit-player')[0])

    expect(onEditPlayer).toHaveBeenCalledWith('1')
    expect(screen.getAllByTestId('delete-player')).toHaveLength(4)
  })
})

describe('PlayerListToggleIsPlaying section ids (Create Teams)', () => {
  it('gives each letter section an id built from the given prefix', () => {
    render(
      <PlayerListToggleIsPlaying
        players={players}
        onTogglePlayingThisWeek={jest.fn()}
        idPrefix="roster"
      />
    )

    expect(document.getElementById('roster-a')).toBeInTheDocument()
    expect(document.getElementById('roster-b')).toBeInTheDocument()
    expect(document.getElementById('roster-m')).toBeInTheDocument()
    expect(document.getElementById('roster-c')).not.toBeInTheDocument()
  })

  it('files the players under the right letter', () => {
    render(
      <PlayerListToggleIsPlaying
        players={players}
        onTogglePlayingThisWeek={jest.fn()}
        idPrefix="roster"
      />
    )

    const section = document.getElementById('roster-m')
    expect(
      within(section).getByRole('heading', { level: 3, name: 'M' })
    ).toBeInTheDocument()
    expect(within(section).getByText('Maria Gonzalez')).toBeInTheDocument()
    expect(within(section).getByText('Mark Taylor')).toBeInTheDocument()
    expect(within(section).queryByText('Ben Carter')).not.toBeInTheDocument()
  })

  it('makes the sections focusable so a jump can move focus into them', () => {
    render(
      <PlayerListToggleIsPlaying
        players={players}
        onTogglePlayingThisWeek={jest.fn()}
        idPrefix="roster"
      />
    )

    expect(document.getElementById('roster-a')).toHaveAttribute(
      'tabindex',
      '-1'
    )
  })

  it('still toggles a player when clicked', () => {
    const onToggle = jest.fn()
    render(
      <PlayerListToggleIsPlaying
        players={players}
        onTogglePlayingThisWeek={onToggle}
        idPrefix="roster"
      />
    )

    fireEvent.click(screen.getByText('Ben Carter'))

    expect(onToggle).toHaveBeenCalledWith('4')
  })
})

describe('PlayerListManager alphabet navigation (Create Teams)', () => {
  const renderManager = (props = {}) =>
    render(
      <PlayerListManager
        players={players}
        selectedPlayerCount={2}
        selectAll={false}
        openPlayerList={true}
        queryRsvpsForGame={[]}
        bulkUpdateMutation={{ isPending: false }}
        onTogglePlayingThisWeek={jest.fn()}
        onSelectAll={jest.fn()}
        onTogglePlayerList={jest.fn()}
        {...props}
      />
    )

  it('has a link for each letter that has players, and no others', async () => {
    renderManager()
    await screen.findByText('Ben Carter')

    const nav = screen.getByRole('navigation', {
      name: 'Jump to players by first letter',
    })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(['A', 'B', 'M'])
  })

  it('links each letter to the section for that letter', async () => {
    renderManager()
    await screen.findByText('Ben Carter')

    expectLinkToJumpToSection('A', ['alice smith'])
    expectLinkToJumpToSection('B', ['Ben Carter'])
    expectLinkToJumpToSection('M', ['Maria Gonzalez', 'Mark Taylor'])
  })

  it('sits in the same sticky header as the count and the toggle button', async () => {
    renderManager()
    await screen.findByText('Ben Carter')

    const header = screen.getByRole('navigation').parentElement
    expect(header).toHaveClass('sticky', 'top-0')
    expect(
      within(header).getByText('Total Players Selected: 2')
    ).toBeInTheDocument()
    expect(
      within(header).getByTestId('toggle-player-list-button')
    ).toBeInTheDocument()
    // The header does the sticking from sm, so the nav must not stick on its
    // own then. (On small screens it is a rail fixed to the screen instead.)
    const nav = screen.getByRole('navigation')
    expect(nav).not.toHaveClass('sm:sticky')
    expect(nav).toHaveClass('sm:static')
  })

  it('has no letter for a first letter nobody has, until a player with it is added', async () => {
    const xi = { _id: '5', name: 'Xi Chen', isPlayingThisWeek: true }
    const { rerender } = renderManager()
    await screen.findByText('Ben Carter')

    expect(screen.queryByRole('link', { name: 'X' })).not.toBeInTheDocument()

    rerender(
      <PlayerListManager
        players={[...players, xi]}
        selectedPlayerCount={3}
        selectAll={false}
        openPlayerList={true}
        queryRsvpsForGame={[]}
        bulkUpdateMutation={{ isPending: false }}
        onTogglePlayingThisWeek={jest.fn()}
        onSelectAll={jest.fn()}
        onTogglePlayerList={jest.fn()}
      />
    )

    expectLinkToJumpToSection('X', ['Xi Chen'])
  })

  it('hides the navigation along with the list', () => {
    renderManager({ openPlayerList: false })

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    // The count and the show/hide button stay
    expect(screen.getByText('Total Players Selected: 2')).toBeInTheDocument()
    expect(screen.getByText('Show Player List')).toBeInTheDocument()
  })

  it('shows no navigation when there are no players', () => {
    renderManager({ players: [], selectedPlayerCount: 0 })

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('still toggles the list from the button', () => {
    const onTogglePlayerList = jest.fn()
    renderManager({ onTogglePlayerList })

    fireEvent.click(screen.getByTestId('toggle-player-list-button'))

    expect(onTogglePlayerList).toHaveBeenCalledTimes(1)
  })
})
