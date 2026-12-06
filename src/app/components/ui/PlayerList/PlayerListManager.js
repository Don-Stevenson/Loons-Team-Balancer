import { Button } from '../Button/Button'
import PlayerListToggleIsPlaying from './PlayerListToggleIsPlaying'
import AlphabetNav from './AlphabetNav'
import { getSortedInitials } from '../../../utils/playerInitials'
import { lazy, Suspense } from 'react'

const LoadingPlayers = lazy(() => import('../Loading/LoadingPlayers'))

// Shared by the alphabet nav and the list so each letter links to its section
const LIST_ID_PREFIX = 'playing-list'

export default function PlayerListManager({
  players,
  selectedPlayerCount,
  selectAll,
  openPlayerList,
  queryRsvpsForGame,
  bulkUpdateMutation,
  onTogglePlayingThisWeek,
  onSelectAll,
  onTogglePlayerList,
}) {
  return (
    <div className="print:hidden">
      <div className="flex-col flex-wrap">
        <h2 className="mb-4 text-center text-2xl font-bold text-loonsDarkBrown print:hidden">
          Player List
        </h2>
        {/* One sticky header for the count, the toggle button and the alphabet
            nav, so they stack instead of sticking on top of each other */}
        <div className="sticky top-0 z-10 mb-4 flex flex-col gap-2 bg-gray-100 py-2 print:hidden">
          <div className="flex flex-col items-center justify-center gap-2 sm:flex-row sm:justify-center md:gap-12 print:hidden">
            <div className="z-10 flex justify-center print:hidden">
              <span className="relative rounded-lg bg-white p-2 text-xl font-bold opacity-70">
                <p className="text-center text-gray-800">
                  {`Total Players Selected: ${selectedPlayerCount}`}
                </p>
              </span>
            </div>
            <div className="flex items-center justify-center">
              <Button
                variant="primary"
                onClick={onTogglePlayerList}
                text={openPlayerList ? 'Hide Player List' : 'Show Player List'}
                testId="toggle-player-list-button"
                backgroundClasses="!bg-loonsRed/80 hover:!bg-red-900/80"
              />
            </div>
          </div>
          {openPlayerList && players.length !== 0 && (
            <AlphabetNav
              initials={getSortedInitials(players)}
              idPrefix={LIST_ID_PREFIX}
              sticky={false}
            />
          )}
        </div>
        {openPlayerList && (
          <>
            <div className="mb-4 flex justify-center print:hidden">
              <label className="inline-flex items-center">
                <input
                  type="checkbox"
                  className="form-checkbox h-5 w-5 text-loonsRed"
                  checked={selectAll}
                  onChange={onSelectAll}
                  disabled={bulkUpdateMutation.isPending}
                />
                <span className="ml-2 text-sm text-gray-700">
                  Toggle All Players Playing / Not Playing
                </span>
              </label>
            </div>
            {players.length !== 0 && (
              <Suspense fallback={<LoadingPlayers />}>
                <PlayerListToggleIsPlaying
                  players={players}
                  rsvpsForGame={queryRsvpsForGame}
                  onTogglePlayingThisWeek={onTogglePlayingThisWeek}
                  idPrefix={LIST_ID_PREFIX}
                />
              </Suspense>
            )}
          </>
        )}
      </div>
    </div>
  )
}
