import { useState, useRef, useEffect } from 'react'
import { calculateTeamStats } from '../../../utils/calculatePlayerAndTeamStats'
import TeamHeader from './TeamsHeader'
import TeamStats from './TeamsStats'
import TeamsPlayerList from './TeamsPlayerList'
import GameMeetDate, { todaysDate } from '../GamesSelector/GameMeetDate'
import { getTeamName } from '../../../utils/getTeamName'
import { parseCustomColours } from '../../../utils/parseCustomColours'
import CustomizeTeamColours from './CustomizeTeamColours'
import { useTouchDrag, useCoarsePointer } from '../../../hooks/useTouchDrag'
import {
  printTeams,
  isPrintShortcut,
  getPrintFileName,
  setTitleUntilPrinted,
} from '../../../utils/printTeams'
import { Button } from '../Button/Button'

// Custom hook for drag and drop. A mouse uses the browser's built-in HTML5
// drag and drop; a finger uses useTouchDrag.
const useDragAndDrop = (balancedTeams, setBalancedTeams) => {
  const [draggedPlayer, setDraggedPlayer] = useState(null)

  const movePlayer = (sourceTeamIndex, playerIndex, destTeamIndex) => {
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

  const { handleTouchStart, isTouching } = useTouchDrag(movePlayer)

  const handleDragStart = (e, teamIndex, playerIndex, playerId) => {
    // A finger is handled by the touch drag. If the browser also started a
    // native drag from the same long press, the two would fight over it.
    if (isTouching()) {
      e.preventDefault()
      return
    }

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

    movePlayer(sourceTeamIndex, playerIndex, destTeamIndex)
  }

  return {
    draggedPlayer,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleTouchStart,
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

  // Everything that prints: the title, the date and the team boxes
  const printAreaRef = useRef(null)

  // Print the teams as they are on screen right now, from a page of their
  // own (see printTeams). If that fails, print the app page as before.
  // Either way a saved PDF is named after the selected game and today's date.
  const handlePrint = () => {
    if (!printAreaRef.current) return
    const title = getPrintFileName(selectedGameInfo?.title)
    printTeams(printAreaRef.current, { title }).catch((printError) => {
      console.error('Printing the teams page failed:', printError)
      setTitleUntilPrinted(title)
      window.print()
    })
  }

  // Cmd+P / Ctrl+P prints the same way as the Print Teams button. (The
  // browser's File > Print menu can't be redirected; it prints the app page.)
  const handlePrintRef = useRef(handlePrint)
  handlePrintRef.current = handlePrint
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!isPrintShortcut(event)) return
      event.preventDefault()
      handlePrintRef.current()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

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
  } = useDragAndDrop(balancedTeams, setBalancedTeams)

  // A finger can't use the browser's native drag, so the rows only offer it
  // to a mouse; see useTouchDrag
  const nativeDragEnabled = !useCoarsePointer()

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

  // The wrapper is a flex column with the same gap as the CreateTeams column
  // around it, so wrapping these in one element changes nothing on screen
  return (
    <div ref={printAreaRef} className="flex flex-col gap-4 print:block">
      {/* Game name for print - only visible when printing */}
      {selectedGameInfo ? (
        <div className="mb-6 text-center print:block">
          <h2 className="text-2xl font-bold text-black">
            {selectedGameInfo?.title ? selectedGameInfo.title : ''}
          </h2>
        </div>
      ) : (
        <div className="mb-6 text-center print:block">
          <h2 className="text-2xl font-bold text-black">{`Teams`}</h2>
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

      <div className="flex justify-center print:hidden">
        <Button
          variant="primary"
          text="Print Teams"
          onClick={handlePrint}
          testId="print-teams-button"
        />
      </div>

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
                  nativeDragEnabled={nativeDragEnabled}
                  hoveredPlayer={hoveredPlayer}
                  handleMouseEnter={handleMouseEnter}
                  handleMouseLeave={handleMouseLeave}
                />
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

export default Teams
