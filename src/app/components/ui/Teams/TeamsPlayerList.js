import HoverPlayerStats from '../HoverPlayerStats/HoverPlayerStats'

// Classes that set a row's height. Player rows and the empty spacer rows
// share them, so a padded team box is exactly as tall as a full one.
// In print each name stays on one line, so every row is the same height.
const rowSizeClasses =
  'ml-4 rounded border-[2.5px] border-transparent px-1 print:overflow-hidden print:text-ellipsis print:whitespace-nowrap print:border-0 print:text-xl print:leading-tight'

const TeamsPlayerList = ({
  team,
  teamIndex,
  minRows = 0,
  handleDragStart,
  handleDragEnd,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
  hoveredPlayer,
  handleMouseEnter,
  handleMouseLeave,
}) => {
  // Pad shorter teams with invisible rows so every team box is the same size
  const spacerRows = Math.max(0, minRows - team.players.length)

  return (
    <ul className="relative list-disc pl-5 print:mt-1 print:list-none print:pl-4">
      {team.players
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((player, playerIndex) => (
          <li
            key={`${player.name}-${playerIndex}`}
            draggable="true"
            onDragStart={(e) =>
              handleDragStart(e, teamIndex, playerIndex, player._id)
            }
            onDragEnd={handleDragEnd}
            onTouchStart={(e) =>
              handleTouchStart(e, teamIndex, playerIndex, player._id)
            }
            onTouchMove={(e) => handleTouchMove(e, teamIndex)}
            onTouchEnd={(e) => handleTouchEnd(e, teamIndex)}
            onContextMenu={(e) => e.preventDefault()}
            onMouseEnter={() => handleMouseEnter(player)}
            onMouseLeave={handleMouseLeave}
            className={`relative max-w-[190px] cursor-grab select-none list-disc [-webkit-touch-callout:none] [-webkit-user-select:none] [touch-action:pan-y] hover:border-indigo-300 active:cursor-grabbing print:max-w-none ${rowSizeClasses}`}
          >
            {player.name}
            {hoveredPlayer && hoveredPlayer === player && (
              <HoverPlayerStats hoveredPlayer={hoveredPlayer} />
            )}
          </li>
        ))}
      {Array.from({ length: spacerRows }, (_, i) => (
        <li
          key={`spacer-${i}`}
          aria-hidden="true"
          data-spacer-row="true"
          className={`invisible list-none ${rowSizeClasses}`}
        >
          {' '}
        </li>
      ))}
    </ul>
  )
}

export default TeamsPlayerList
