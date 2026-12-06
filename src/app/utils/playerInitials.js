// The player lists file each player under the first letter of their name.
// Keeping the rule in one place means the lists and the alphabet nav above
// them always agree on which letters exist.

export const getInitial = (name) => name.charAt(0).toUpperCase()

// Distinct initials of the given players, in alphabetical order
export const getSortedInitials = (players) =>
  [...new Set(players.map((player) => getInitial(player.name)))].sort()
