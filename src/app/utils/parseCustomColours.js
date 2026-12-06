// Parse custom colours from input string
export const parseCustomColours = (input) => {
  if (!input || input.trim() === '') return []

  // Split by comma and clean up
  const colourNames = input.split(',').map((c) => c.trim().toLowerCase())

  // Map common colour names to Tailwind classes
  const colourMap = {
    red: 'border-loonsRed bg-red-200 print:bg-white [--team-colour:theme(colors.loonsRed)]',
    blue: 'border-blue-500 bg-blue-200 print:bg-white [--team-colour:theme(colors.blue.500)]',
    green:
      'border-green-500 bg-green-200 print:bg-white [--team-colour:theme(colors.green.500)]',
    yellow:
      'border-yellow-400 bg-yellow-100 print:bg-white [--team-colour:theme(colors.yellow.400)]',
    purple:
      'border-purple-400 bg-purple-200 print:bg-white [--team-colour:theme(colors.purple.400)]',
    orange:
      'border-orange-500 bg-orange-200 print:bg-white [--team-colour:theme(colors.orange.500)]',
    pink: 'border-pink-300 bg-pink-100 print:bg-white [--team-colour:theme(colors.pink.300)]',
    black:
      'team-black border-gray-800 bg-gray-200 print:bg-white [--team-colour:theme(colors.black)]',
    white:
      'team-white border-gray-500 bg-white print:bg-white [--team-colour:theme(colors.white)]',
  }

  return colourNames.map((name) => colourMap[name] || null).filter(Boolean)
}
