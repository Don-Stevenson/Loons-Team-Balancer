import React from 'react'
import PlayerCard from '../Card/PlayerCard'
import AlphabetNav, { getSectionId } from './AlphabetNav'
import { getInitial } from '../../../utils/playerInitials'

const ID_PREFIX = 'manage-players'

const PlayerList = ({ players, onEditPlayer, onDeletePlayer }) => {
  const playersByInitial = players.reduce((acc, player) => {
    const initial = getInitial(player.name)
    if (!acc[initial]) {
      acc[initial] = []
    }
    acc[initial].push(player)
    return acc
  }, {})

  const sortedInitials = Object.keys(playersByInitial).sort()

  return (
    <div className="flex flex-col gap-4">
      <AlphabetNav initials={sortedInitials} idPrefix={ID_PREFIX} />
      {sortedInitials.map((initial) => (
        <div
          key={initial}
          id={getSectionId(ID_PREFIX, initial)}
          tabIndex={-1}
          className="flex flex-col gap-1 focus:outline-none"
        >
          <h3 className="px-2 text-2xl font-bold text-slate-700">{initial}</h3>
          <div className="grid w-full grid-cols-[repeat(auto-fill,_minmax(16rem,_1fr))] gap-4 p-2 xl:grid-cols-[repeat(auto-fill,_minmax(17.5rem,_max-content))]">
            {playersByInitial[initial].map((player) => (
              <PlayerCard
                key={player._id}
                player={player}
                onEditPlayer={onEditPlayer}
                onDeletePlayer={onDeletePlayer}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export default PlayerList
