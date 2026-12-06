import { render, screen, within, fireEvent, act } from '@testing-library/react'
import '@testing-library/jest-dom'
import Teams from '../../src/app/components/ui/Teams/Teams'
import { calculateTeamStats } from '../../src/app/utils/calculatePlayerAndTeamStats'
import {
  LONG_PRESS_MS,
  MOVE_TOLERANCE_PX,
} from '../../src/app/hooks/useTouchDrag'

// Touch drag and drop on a phone: hold a player, drag them onto a team.
// These render the real Teams and TeamsPlayerList, so they cover the
// listeners the hook registers on the document, which is where the real
// behaviour lives.

const makePlayer = (id, name) => ({
  _id: id,
  name,
  gameKnowledgeScore: 7,
  goalScoringScore: 7,
  attackScore: 7,
  midfieldScore: 7,
  defenseScore: 7,
  fitnessScore: 7,
  gender: 'male',
})

// jsdom has no touch event constructors that take touch points, so build the
// event by hand. Like a real browser's, it bubbles and can be cancelled.
const touchEvent = (type, points) => {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', {
    value: type === 'touchend' || type === 'touchcancel' ? [] : points,
  })
  Object.defineProperty(event, 'changedTouches', { value: points })
  return event
}

const touch = (type, target, x, y) => {
  const event = touchEvent(type, [{ clientX: x, clientY: y }])
  fireEvent(target, event)
  return event
}

const ghost = () => document.getElementById('touch-drag-ghost')

describe('Touch drag and drop', () => {
  let container
  let setBalancedTeams

  const zone = (teamIndex) =>
    container.querySelector(`[data-team-index="${teamIndex}"]`)
  // Looked up inside the container: the copy that follows the finger is also
  // in the page, outside it, and has the same text
  const alice = () => within(container).getByText('Alice Smith')
  const pickUpAlice = () => {
    touch('touchstart', alice(), 100, 100)
    act(() => {
      jest.advanceTimersByTime(LONG_PRESS_MS)
    })
  }

  beforeEach(() => {
    jest.useFakeTimers()
    // jsdom implements neither of these
    window.scrollBy = jest.fn()
    document.elementFromPoint = jest.fn()

    setBalancedTeams = jest.fn()
    const balancedTeams = [
      calculateTeamStats({
        players: [makePlayer('1', 'Alice Smith'), makePlayer('2', 'Bob Jones')],
      }),
      calculateTeamStats({ players: [makePlayer('3', 'Charlie Brown')] }),
    ]
    ;({ container } = render(
      <Teams
        balancedTeams={balancedTeams}
        setBalancedTeams={setBalancedTeams}
        totalPlayers={3}
        selectedGameInfo={null}
      />
    ))
  })

  afterEach(() => {
    jest.useRealTimers()
    delete document.elementFromPoint
    delete window.matchMedia
  })

  describe('picking a player up', () => {
    it('lifts the player after a hold, leaving a copy that follows the finger', () => {
      // The row sits at (80, 90) and the finger lands 20px in and 10px down
      alice().getBoundingClientRect = () => ({
        left: 80,
        top: 90,
        width: 150,
        height: 24,
      })
      touch('touchstart', alice(), 100, 100)
      expect(ghost()).toBeNull()

      act(() => {
        jest.advanceTimersByTime(LONG_PRESS_MS)
      })

      expect(ghost()).toBeInTheDocument()
      expect(ghost()).toHaveTextContent('Alice Smith')
      expect(alice()).toHaveClass('opacity-30')
      // The copy starts exactly over the row, so nothing jumps
      expect(ghost().style.left).toBe('80px')
      expect(ghost().style.top).toBe('90px')

      // ...and keeps the same grip on it as the finger moves
      touch('touchmove', alice(), 160, 240)
      expect(ghost().style.left).toBe('140px')
      expect(ghost().style.top).toBe('230px')
    })

    it('does nothing for a quick tap', () => {
      touch('touchstart', alice(), 100, 100)
      act(() => {
        jest.advanceTimersByTime(LONG_PRESS_MS / 2)
      })
      touch('touchend', alice(), 100, 100)
      act(() => {
        jest.advanceTimersByTime(LONG_PRESS_MS * 2)
      })

      expect(ghost()).toBeNull()
      expect(alice()).not.toHaveClass('opacity-30')
      expect(setBalancedTeams).not.toHaveBeenCalled()
    })

    it('leaves a vertical swipe to scroll the page', () => {
      touch('touchstart', alice(), 100, 100)
      const move = touch('touchmove', alice(), 100, 100 + MOVE_TOLERANCE_PX + 5)
      act(() => {
        jest.advanceTimersByTime(LONG_PRESS_MS * 2)
      })
      touch('touchend', alice(), 100, 300)

      // Not picked up, and the page was free to scroll
      expect(move.defaultPrevented).toBe(false)
      expect(ghost()).toBeNull()
      expect(setBalancedTeams).not.toHaveBeenCalled()
    })

    it('tolerates a finger that wobbles a little during the hold', () => {
      touch('touchstart', alice(), 100, 100)
      touch('touchmove', alice(), 100 + MOVE_TOLERANCE_PX - 2, 100)
      act(() => {
        jest.advanceTimersByTime(LONG_PRESS_MS)
      })

      expect(ghost()).toBeInTheDocument()
    })

    it('does not pick up on pinch-to-zoom', () => {
      touch('touchstart', alice(), 100, 100)
      fireEvent(
        alice(),
        touchEvent('touchmove', [
          { clientX: 100, clientY: 100 },
          { clientX: 200, clientY: 200 },
        ])
      )
      act(() => {
        jest.advanceTimersByTime(LONG_PRESS_MS * 2)
      })

      expect(ghost()).toBeNull()
    })
  })

  describe('dragging', () => {
    it('stops the page scrolling while a player is held', () => {
      pickUpAlice()

      // Vertical movement: the direction a phone's single column of teams needs
      const move = touch('touchmove', alice(), 100, 400)

      expect(move.defaultPrevented).toBe(true)
    })

    it('highlights only the team under the finger', () => {
      pickUpAlice()

      document.elementFromPoint.mockReturnValue(zone(1))
      touch('touchmove', alice(), 100, 400)
      expect(zone(0)).not.toHaveClass('drag-over-highlight')
      expect(zone(1)).toHaveClass('drag-over-highlight')

      document.elementFromPoint.mockReturnValue(zone(0))
      touch('touchmove', alice(), 100, 150)
      expect(zone(0)).toHaveClass('drag-over-highlight')
      expect(zone(1)).not.toHaveClass('drag-over-highlight')
    })

    it('scrolls the page up or down while held near an edge', () => {
      pickUpAlice()

      touch('touchmove', alice(), 100, 10)
      act(() => {
        jest.advanceTimersByTime(48)
      })
      expect(window.scrollBy).toHaveBeenCalledWith(0, -8)

      window.scrollBy.mockClear()
      touch('touchmove', alice(), 100, window.innerHeight - 10)
      act(() => {
        jest.advanceTimersByTime(48)
      })
      expect(window.scrollBy).toHaveBeenCalledWith(0, 8)

      window.scrollBy.mockClear()
      touch('touchmove', alice(), 100, window.innerHeight / 2)
      act(() => {
        jest.advanceTimersByTime(48)
      })
      expect(window.scrollBy).not.toHaveBeenCalled()
    })
  })

  describe('dropping', () => {
    it('moves the player to the team under the finger', () => {
      pickUpAlice()
      document.elementFromPoint.mockReturnValue(zone(1))
      touch('touchmove', alice(), 100, 400)
      const end = touch('touchend', alice(), 100, 400)

      expect(setBalancedTeams).toHaveBeenCalledTimes(1)
      const [teams] = setBalancedTeams.mock.calls[0]
      expect(teams[0].players.map((p) => p.name)).toEqual(['Bob Jones'])
      expect(teams[1].players.map((p) => p.name)).toEqual([
        'Charlie Brown',
        'Alice Smith',
      ])
      // Stops the browser following the drag with a click
      expect(end.defaultPrevented).toBe(true)
    })

    it('tidies up the copy, the dimming and the highlight', () => {
      pickUpAlice()
      document.elementFromPoint.mockReturnValue(zone(1))
      touch('touchmove', alice(), 100, 400)
      touch('touchend', alice(), 100, 400)

      expect(ghost()).toBeNull()
      expect(alice()).not.toHaveClass('opacity-30')
      expect(alice()).not.toHaveClass('border-indigo-500')
      expect(zone(1)).not.toHaveClass('drag-over-highlight')
    })

    it('does not move a player dropped on their own team', () => {
      pickUpAlice()
      document.elementFromPoint.mockReturnValue(zone(0))
      touch('touchend', alice(), 100, 100)

      expect(setBalancedTeams).not.toHaveBeenCalled()
      expect(ghost()).toBeNull()
    })

    it('does not move a player dropped outside every team', () => {
      pickUpAlice()
      document.elementFromPoint.mockReturnValue(document.body)
      touch('touchend', alice(), 100, 100)

      expect(setBalancedTeams).not.toHaveBeenCalled()
      expect(ghost()).toBeNull()
    })

    it('abandons the drag if the browser cancels the touch', () => {
      pickUpAlice()
      document.elementFromPoint.mockReturnValue(zone(1))
      touch('touchmove', alice(), 100, 400)
      touchEventCancel()

      expect(ghost()).toBeNull()
      expect(alice()).not.toHaveClass('opacity-30')
      expect(zone(1)).not.toHaveClass('drag-over-highlight')

      // A stray touchend afterwards must not drop anything
      touch('touchend', alice(), 100, 400)
      expect(setBalancedTeams).not.toHaveBeenCalled()
    })

    function touchEventCancel() {
      fireEvent(alice(), touchEvent('touchcancel', []))
    }
  })

  describe('native drag and drop', () => {
    const dragStart = () => {
      const dataTransfer = { setData: jest.fn(), effectAllowed: '' }
      const notCancelled = fireEvent.dragStart(alice(), { dataTransfer })
      return { notCancelled, dataTransfer }
    }

    it('still works for a mouse', () => {
      const { notCancelled, dataTransfer } = dragStart()

      expect(notCancelled).toBe(true)
      expect(dataTransfer.setData).toHaveBeenCalled()
    })

    it('is cancelled when it starts from a touch, so it cannot take over the gesture', () => {
      touch('touchstart', alice(), 100, 100)
      const { notCancelled, dataTransfer } = dragStart()

      expect(notCancelled).toBe(false)
      expect(dataTransfer.setData).not.toHaveBeenCalled()
    })

    it('works again once the touch has ended', () => {
      touch('touchstart', alice(), 100, 100)
      touch('touchend', alice(), 100, 100)

      expect(dragStart().notCancelled).toBe(true)
    })
  })

  describe('on a touch screen', () => {
    const mockPointer = (coarse) => {
      window.matchMedia = jest.fn((query) => ({
        matches: query === '(pointer: coarse)' && coarse,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }))
    }

    const renderTeams = () =>
      render(
        <Teams
          balancedTeams={[
            calculateTeamStats({ players: [makePlayer('1', 'Dana Lee')] }),
            calculateTeamStats({ players: [makePlayer('2', 'Evan Wu')] }),
          ]}
          setBalancedTeams={jest.fn()}
          totalPlayers={2}
          selectedGameInfo={null}
        />
      )

    it('stops offering the browser native drag, which Android hands to the OS', () => {
      mockPointer(true)
      renderTeams()

      expect(screen.getByText('Dana Lee')).toHaveAttribute('draggable', 'false')
    })

    it('keeps native drag for a mouse', () => {
      mockPointer(false)
      renderTeams()

      expect(screen.getByText('Dana Lee')).toHaveAttribute('draggable', 'true')
    })
  })
})
