import { useState, useRef, useEffect } from 'react'
import { calculateTeamStats } from '../../../utils/calculatePlayerAndTeamStats'
import TeamHeader from './TeamsHeader'
import TeamStats from './TeamsStats'
import TeamsPlayerList from './TeamsPlayerList'
import GameMeetDate, { todaysDate } from '../GamesSelector/GameMeetDate'
import { getTeamName } from '../../../utils/getTeamName'
import { parseCustomColours } from '../../../utils/parseCustomColours'
import CustomizeTeamColours from './CustomizeTeamColours'

// Custom hook for drag and drop functionality (supports both mouse and touch)
const useDragAndDrop = (balancedTeams, setBalancedTeams) => {
  const [draggedPlayer, setDraggedPlayer] = useState(null)
  const [touchState, setTouchState] = useState({
    isDragging: false,
    startY: 0,
    startX: 0,
    currentElement: null,
    ghostElement: null,
  })
  const autoScrollIntervalRef = useRef(null)

  const handleDragStart = (e, teamIndex, playerIndex, playerId) => {
    // Store the dragged player info
    setDraggedPlayer({ teamIndex, playerIndex, playerId })

    // Add visual feedback
    e.target.classList.add('opacity-50')
    e.target.classList.add('border-indigo-500')

    // Set the drag data
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({ teamIndex, playerIndex, playerId })
    )
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragEnd = (e) => {
    e.target.classList.remove('opacity-50')
    e.target.classList.remove('border-indigo-500')

    setDraggedPlayer(null)
  }

  const handleDragOver = (e, teamIndex) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'

    e.currentTarget.classList.add('drag-over-highlight')
  }

  const handleDragLeave = (e) => {
    e.currentTarget.classList.remove('drag-over-highlight')
  }

  const handleDrop = (e, destTeamIndex) => {
    e.preventDefault()

    e.currentTarget.classList.remove('drag-over-highlight')

    const { teamIndex: sourceTeamIndex, playerIndex } = draggedPlayer

    if (sourceTeamIndex === destTeamIndex) return

    // Create a copy of teams to work with
    const newBalancedTeams = Array.from(balancedTeams)

    const movedPlayer = newBalancedTeams[sourceTeamIndex].players[playerIndex]

    newBalancedTeams[sourceTeamIndex].players.splice(playerIndex, 1)

    newBalancedTeams[destTeamIndex].players.push(movedPlayer)

    newBalancedTeams[sourceTeamIndex] = calculateTeamStats(
      newBalancedTeams[sourceTeamIndex]
    )
    newBalancedTeams[destTeamIndex] = calculateTeamStats(
      newBalancedTeams[destTeamIndex]
    )

    setBalancedTeams(newBalancedTeams)
  }

  // Touch event handlers for mobile
  const handleTouchStart = (e, teamIndex, playerIndex, playerId) => {
    const touch = e.touches[0]
    const element = e.currentTarget

    // Only start drag if it's a long press (will be handled in touchmove)
    // Store initial position to detect if it's a scroll or drag
    setTouchState({
      isDragging: false,
      startY: touch.clientY,
      startX: touch.clientX,
      currentElement: element,
      ghostElement: null,
      teamIndex,
      playerIndex,
      playerId,
    })

    // Store the dragged player info
    setDraggedPlayer({ teamIndex, playerIndex, playerId })
  }

  const handleTouchMove = (e, teamIndex) => {
    // Don't interfere if we don't have touch state initialized
    if (!touchState.currentElement || touchState.startY === 0) {
      return
    }

    const touch = e.touches[0]
    if (!touch) return

    // Calculate movement distance
    const deltaY = Math.abs(touch.clientY - touchState.startY)
    const deltaX = Math.abs(touch.clientX - touchState.startX)

    // If moved more than 10px, determine if it's a drag or scroll
    if (!touchState.isDragging && (deltaY > 10 || deltaX > 10)) {
      // If horizontal movement is dominant (30% more horizontal than vertical), it's a drag
      if (deltaX > deltaY * 1.3) {
        e.preventDefault() // Prevent scrolling only when dragging

        // Create ghost element
        const ghostElement = touchState.currentElement.cloneNode(true)
        ghostElement.id = 'touch-drag-ghost'
        ghostElement.style.position = 'fixed'
        ghostElement.style.zIndex = '9999'
        ghostElement.style.pointerEvents = 'none'
        ghostElement.style.opacity = '0.8'
        ghostElement.style.transform = 'scale(1.05)'
        ghostElement.style.transition = 'none'
        ghostElement.style.width = `${touchState.currentElement.offsetWidth}px`
        ghostElement.style.left = `${
          touch.clientX - touchState.currentElement.offsetWidth / 2
        }px`
        ghostElement.style.top = `${
          touch.clientY - touchState.currentElement.offsetHeight / 2
        }px`
        document.body.appendChild(ghostElement)

        setTouchState((prev) => ({ ...prev, isDragging: true, ghostElement }))

        // Add visual feedback to original element
        if (touchState.currentElement) {
          touchState.currentElement.classList.add('opacity-30')
          touchState.currentElement.classList.add('border-indigo-500')
        }
      } else if (deltaY > 20) {
        // Clear vertical movement - only cancel if significant vertical scroll detected
        // Clear auto-scroll interval if it exists
        if (autoScrollIntervalRef.current) {
          clearInterval(autoScrollIntervalRef.current)
          autoScrollIntervalRef.current = null
        }
        setTouchState({
          isDragging: false,
          startY: 0,
          startX: 0,
          currentElement: null,
          ghostElement: null,
        })
        setDraggedPlayer(null)
        return
      }
    }

    // Continue dragging
    if (touchState.isDragging) {
      e.preventDefault() // Prevent scrolling while dragging

      // Update ghost element position
      if (touchState.ghostElement) {
        touchState.ghostElement.style.left = `${
          touch.clientX - touchState.ghostElement.offsetWidth / 2
        }px`
        touchState.ghostElement.style.top = `${
          touch.clientY - touchState.ghostElement.offsetHeight / 2
        }px`
      }

      // Auto-scroll logic: scroll the page when near edges
      const scrollThreshold = 80 // pixels from edge to trigger scroll
      const scrollSpeed = 8 // pixels per frame
      const viewportHeight = window.innerHeight

      // Clear any existing auto-scroll interval
      if (autoScrollIntervalRef.current) {
        clearInterval(autoScrollIntervalRef.current)
        autoScrollIntervalRef.current = null
      }

      // Check if touch is near top or bottom edge
      if (touch.clientY < scrollThreshold) {
        // Near top - scroll up
        autoScrollIntervalRef.current = setInterval(() => {
          window.scrollBy(0, -scrollSpeed)
        }, 16) // ~60fps
      } else if (touch.clientY > viewportHeight - scrollThreshold) {
        // Near bottom - scroll down
        autoScrollIntervalRef.current = setInterval(() => {
          window.scrollBy(0, scrollSpeed)
        }, 16) // ~60fps
      }

      // Find the team container under the touch point
      const elementAtPoint = document.elementFromPoint(
        touch.clientX,
        touch.clientY
      )
      const teamContainer = elementAtPoint?.closest('[data-team-drop-zone]')

      // Remove highlight from all team containers
      document.querySelectorAll('[data-team-drop-zone]').forEach((el) => {
        el.classList.remove('drag-over-highlight')
      })

      // Add highlight to the current team container
      if (teamContainer) {
        teamContainer.classList.add('drag-over-highlight')
      }
    }
  }

  const handleTouchEnd = (e, currentTeamIndex) => {
    // Clear auto-scroll interval
    if (autoScrollIntervalRef.current) {
      clearInterval(autoScrollIntervalRef.current)
      autoScrollIntervalRef.current = null
    }

    // Clean up visual feedback if exists
    if (touchState.currentElement) {
      touchState.currentElement.classList.remove('opacity-30')
      touchState.currentElement.classList.remove('opacity-50')
      touchState.currentElement.classList.remove('border-indigo-500')
    }

    // Remove ghost element
    if (touchState.ghostElement) {
      touchState.ghostElement.remove()
    }

    // Remove highlight from all team containers
    document.querySelectorAll('[data-team-drop-zone]').forEach((el) => {
      el.classList.remove('drag-over-highlight')
    })

    if (!touchState.isDragging) {
      // It was just a tap, not a drag
      setDraggedPlayer(null)
      setTouchState({
        isDragging: false,
        startY: 0,
        startX: 0,
        currentElement: null,
        ghostElement: null,
      })
      return
    }

    // Get the last touch position
    const touch = e.changedTouches[0]
    if (!touch) {
      // Reset state if no touch data
      setDraggedPlayer(null)
      setTouchState({
        isDragging: false,
        startY: 0,
        startX: 0,
        currentElement: null,
        ghostElement: null,
      })
      return
    }

    // Find the team container under the touch point
    const elementAtPoint = document.elementFromPoint(
      touch.clientX,
      touch.clientY
    )
    const teamContainer = elementAtPoint?.closest('[data-team-drop-zone]')

    if (teamContainer && draggedPlayer) {
      const destTeamIndex = parseInt(
        teamContainer.getAttribute('data-team-index'),
        10
      )
      const sourceTeamIndex = draggedPlayer.teamIndex
      const playerIndex = draggedPlayer.playerIndex

      if (sourceTeamIndex !== destTeamIndex) {
        // Create a copy of teams to work with
        const newBalancedTeams = Array.from(balancedTeams)

        const movedPlayer =
          newBalancedTeams[sourceTeamIndex].players[playerIndex]

        newBalancedTeams[sourceTeamIndex].players.splice(playerIndex, 1)

        newBalancedTeams[destTeamIndex].players.push(movedPlayer)

        newBalancedTeams[sourceTeamIndex] = calculateTeamStats(
          newBalancedTeams[sourceTeamIndex]
        )
        newBalancedTeams[destTeamIndex] = calculateTeamStats(
          newBalancedTeams[destTeamIndex]
        )

        setBalancedTeams(newBalancedTeams)
      }
    }

    setDraggedPlayer(null)
    setTouchState({
      isDragging: false,
      startY: 0,
      startX: 0,
      currentElement: null,
      ghostElement: null,
    })
  }

  return {
    draggedPlayer,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  }
}

const Teams = ({
  balancedTeams,
  setBalancedTeams,
  totalPlayers,
  selectedGameInfo,
}) => {
  const [hoveredPlayer, setHoveredPlayer] = useState(null)
  const hoverTimeoutRef = useRef(null)
  const [customColourInput, setCustomColourInput] = useState('')
  const [parsedCustomColours, setParsedCustomColours] = useState([])
  const [overrideDate, setOverrideDate] = useState(null)

  useEffect(() => {
    setOverrideDate(null)
  }, [selectedGameInfo?._id])

  const handleMouseEnter = (player) => {
    // Clear any existing timeout
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
    }

    // Set a new timeout to show the player stats after 0.5 seconds
    hoverTimeoutRef.current = setTimeout(() => {
      setHoveredPlayer(player)
    }, 500)
  }

  const handleMouseLeave = () => {
    // Clear the timeout if mouse leaves before 0.5 seconds
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current)
      hoverTimeoutRef.current = null
    }

    // Hide the player stats immediately
    setHoveredPlayer(null)
  }

  const {
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  } = useDragAndDrop(balancedTeams, setBalancedTeams)

  // Handle input changes
  const handleColourInputChange = (e) => {
    const input = e.target.value
    setCustomColourInput(input)
    setParsedCustomColours(parseCustomColours(input))
  }

  const getTeamColourClasses = (index, totalTeams) => {
    // If we have a custom colour for this team index, use it
    if (parsedCustomColours.length > 0 && parsedCustomColours[index]) {
      return parsedCustomColours[index]
    }

    // Otherwise fall back to default logic
    const isThreeColorSystem = totalTeams === 3

    if (isThreeColorSystem) {
      const colourIndex = index % 3
      if (colourIndex === 0)
        return 'border-loonsRed bg-red-200 print:bg-white [--team-colour:theme(colors.loonsRed)]'
      if (colourIndex === 1)
        return 'team-black border-gray-800 bg-gray-200 print:bg-white [--team-colour:theme(colors.black)]'
      return 'team-white border-gray-500 bg-white print:bg-white [--team-colour:theme(colors.white)]'
    }

    return index % 2 === 0
      ? 'border-loonsRed bg-red-200 print:bg-white [--team-colour:theme(colors.loonsRed)]'
      : 'team-black border-gray-800 bg-gray-200 print:bg-white [--team-colour:theme(colors.black)]'
  }

  // Every team box is sized for the largest team, so all boxes match.
  const largestTeamSize = Math.max(
    0,
    ...balancedTeams.map((team) => team.players.length)
  )

  // Printing: 4 boxes (2 rows) fit on a page for teams of up to 12 players;
  // bigger teams print 2 to a page.
  const teamsPerPage = largestTeamSize > 12 ? 2 : 4

  const totalPages = Math.ceil(balancedTeams.length / teamsPerPage)

  const teamGroups = []
  for (let i = 0; i < totalPages; i++) {
    const startIdx = i * teamsPerPage
    const endIdx = Math.min(startIdx + teamsPerPage, balancedTeams.length)
    teamGroups.push(balancedTeams.slice(startIdx, endIdx))
  }

  return (
    <>
      {/* Game name for print - only visible when printing */}
      {selectedGameInfo ? (
        <div className="mb-6 text-center print:block">
          <h2 className="text-2xl font-bold text-black">
            {selectedGameInfo?.title ? selectedGameInfo.title : ''}
          </h2>
        </div>
      ) : (
        <div className="mb-6 text-center print:block">
          <h2 className="text-2xl font-bold text-black">
            {`Teams - ${todaysDate}`}
          </h2>
        </div>
      )}

      <div className="mb-6 text-center print:block">
        <GameMeetDate
          meetdate={overrideDate ?? selectedGameInfo?.meetdate ?? new Date()}
          onDateChange={setOverrideDate}
        />
      </div>
      <CustomizeTeamColours
        customColourInput={customColourInput}
        handleColourInputChange={handleColourInputChange}
        parsedCustomColours={parsedCustomColours}
        balancedTeams={balancedTeams}
      />

      <div className="mb-4 flex flex-wrap justify-center text-center text-xl sm:text-start print:hidden">
        Total Number of People Playing: {totalPlayers}
      </div>
      {/*
        Printing: each group is one page. On paper the group and its cards are
        plain blocks, not grid/flex: Safari ignores page breaks inside flex
        and grid layouts and slices cards across pages. Cards sit two per row
        as inline-blocks, which no browser splits, so a row that doesn't fit
        moves to the next page whole instead of leaving a near-blank page.
        orphans/widows 1: each row is a line of inline-blocks, and with the
        default of 2 a two-row group can't be split between its rows, so the
        whole group jumps to the next page when it doesn't fit under the title
        (common in landscape), leaving the first page with only a title.
      */}
      {teamGroups.map((group, pageIndex) => (
        <div
          key={pageIndex}
          className={`mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 md:grid-cols-2 print:m-0 print:block print:max-w-none print:px-0 print:py-0 print:[orphans:1] print:[widows:1] ${
            pageIndex > 0 ? 'print:break-before-page' : ''
          }`}
        >
          {group.map((team, index) => {
            const actualIndex = pageIndex * teamsPerPage + index

            return (
              <div
                key={actualIndex}
                data-team-drop-zone="true"
                data-team-index={actualIndex}
                className={`print:border-1 flex max-w-[600px] flex-col rounded border-4 p-2 print:mb-1 print:inline-block print:w-[calc(50%-2px)] print:break-inside-avoid print:p-1 print:align-top print:text-sm print:odd:mr-1 ${getTeamColourClasses(
                  actualIndex,
                  balancedTeams.length
                )}`}
                onDragOver={(e) => handleDragOver(e, actualIndex)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, actualIndex)}
              >
                <TeamHeader
                  team={team}
                  index={actualIndex}
                  balancedTeams={balancedTeams}
                  parsedCustomColours={parsedCustomColours}
                  customColourInput={customColourInput}
                />
                <TeamStats
                  team={team}
                  index={actualIndex}
                  totalTeams={balancedTeams.length}
                />
                <h4 className="mt-2 font-semibold print:hidden">
                  {getTeamName(
                    actualIndex,
                    balancedTeams,
                    parsedCustomColours,
                    customColourInput
                  )}{' '}
                  Players:
                </h4>
                <TeamsPlayerList
                  team={team}
                  teamIndex={actualIndex}
                  minRows={largestTeamSize}
                  handleDragStart={handleDragStart}
                  handleDragEnd={handleDragEnd}
                  handleTouchStart={handleTouchStart}
                  handleTouchMove={handleTouchMove}
                  handleTouchEnd={handleTouchEnd}
                  hoveredPlayer={hoveredPlayer}
                  handleMouseEnter={handleMouseEnter}
                  handleMouseLeave={handleMouseLeave}
                />
              </div>
            )
          })}
        </div>
      ))}
    </>
  )
}

export default Teams
