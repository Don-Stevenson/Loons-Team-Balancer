import { useEffect, useRef, useState } from 'react'

// Touch drag and drop: press and hold a player, then drag them onto a team.
//
// Phones don't use the browser's built-in HTML5 drag and drop (the rows are
// not `draggable` on touch devices; see useCoarsePointer). That API is
// designed around a mouse. On Android it hands the gesture to the operating
// system, which cancels the touch events, and it behaves differently from
// one browser and device to the next.
//
// This is a small touch-only drag instead. It has to work on a single-column
// phone layout, where the other team is above or below the one you're
// dragging from, so the page must keep scrolling normally until a player has
// been picked up. That is why a hold is required: a finger that moves before
// the hold finishes is a scroll, and one that has held is a drag.

// How long a finger must rest on a player before they are picked up
export const LONG_PRESS_MS = 250
// A finger that moves further than this (px) before the hold finishes is scrolling
export const MOVE_TOLERANCE_PX = 8
// While dragging, the page scrolls when the finger is this close (px) to the top or bottom edge
const AUTO_SCROLL_EDGE_PX = 80
const AUTO_SCROLL_STEP_PX = 8
const AUTO_SCROLL_INTERVAL_MS = 16

const DROP_ZONE_SELECTOR = '[data-team-drop-zone]'

const dropZoneAt = (x, y) =>
  document.elementFromPoint(x, y)?.closest(DROP_ZONE_SELECTOR) ?? null

const highlightDropZoneAt = (x, y) => {
  const zone = dropZoneAt(x, y)
  document.querySelectorAll(DROP_ZONE_SELECTOR).forEach((el) => {
    el.classList.toggle('drag-over-highlight', el === zone)
  })
}

const placeGhost = (gesture) => {
  gesture.ghost.style.left = `${gesture.lastX - gesture.grabX}px`
  gesture.ghost.style.top = `${gesture.lastY - gesture.grabY}px`
}

// The hold finished: lift the player off the list. A copy follows the finger
// and the original row is dimmed.
const pickUp = (gesture) => {
  const { element } = gesture
  const rect = element.getBoundingClientRect()

  gesture.pickupTimer = null
  gesture.dragging = true
  // Where on the row the finger is, so the copy stays under the finger
  gesture.grabX = gesture.lastX - rect.left
  gesture.grabY = gesture.lastY - rect.top

  const ghost = element.cloneNode(true)
  ghost.id = 'touch-drag-ghost'
  Object.assign(ghost.style, {
    position: 'fixed',
    margin: '0',
    width: `${rect.width}px`,
    zIndex: '9999',
    pointerEvents: 'none',
    opacity: '0.9',
    transform: 'scale(1.05)',
    transition: 'none',
  })
  gesture.ghost = ghost
  placeGhost(gesture)
  document.body.appendChild(ghost)

  element.classList.add('opacity-30', 'border-indigo-500')

  // Scroll the page while the finger is held near the top or bottom edge
  gesture.scrollTimer = setInterval(() => {
    if (!gesture.scrollDirection) return
    window.scrollBy(0, gesture.scrollDirection * AUTO_SCROLL_STEP_PX)
    // The page moved under a finger that didn't, so the team under it may have changed
    highlightDropZoneAt(gesture.lastX, gesture.lastY)
  }, AUTO_SCROLL_INTERVAL_MS)
}

// Undo everything the gesture added to the page and forget it
const endTouch = (touchRef) => {
  const gesture = touchRef.current
  if (!gesture) return

  clearTimeout(gesture.pickupTimer)
  clearInterval(gesture.scrollTimer)
  gesture.ghost?.remove()
  gesture.element.classList.remove('opacity-30', 'border-indigo-500')
  document.querySelectorAll(DROP_ZONE_SELECTOR).forEach((el) => {
    el.classList.remove('drag-over-highlight')
  })

  touchRef.current = null
}

/**
 * @param {(sourceTeamIndex: number, playerIndex: number, destTeamIndex: number) => void} movePlayer
 *   Called when a player is dropped on a team
 * @returns {{
 *   handleTouchStart: (e: React.TouchEvent, teamIndex: number, playerIndex: number) => void,
 *   isTouching: () => boolean,
 * }}
 */
export const useTouchDrag = (movePlayer) => {
  // The gesture in progress, if any. A ref rather than state: the listeners
  // below are registered once and must always see the current gesture, and
  // moving a finger shouldn't re-render the page.
  const touchRef = useRef(null)

  // The listeners are registered once, so they call the latest movePlayer
  // (which closes over the current teams) through a ref
  const movePlayerRef = useRef(movePlayer)
  useEffect(() => {
    movePlayerRef.current = movePlayer
  })

  useEffect(() => {
    const handleMove = (e) => {
      const gesture = touchRef.current
      if (!gesture) return

      // A second finger means pinch-to-zoom, not a drag
      if (e.touches.length !== 1) {
        endTouch(touchRef)
        return
      }

      const { clientX: x, clientY: y } = e.touches[0]
      gesture.lastX = x
      gesture.lastY = y

      if (!gesture.dragging) {
        // Moved before the hold finished, so the user is scrolling the page
        if (
          Math.hypot(x - gesture.startX, y - gesture.startY) > MOVE_TOLERANCE_PX
        ) {
          endTouch(touchRef)
        }
        return
      }

      // Keep the page still while a player is being dragged. This is why the
      // listener is registered here with { passive: false } and not with
      // React's onTouchMove: React registers touch move listeners as passive,
      // and preventDefault does nothing in a passive listener.
      if (e.cancelable) e.preventDefault()

      placeGhost(gesture)
      gesture.scrollDirection =
        y < AUTO_SCROLL_EDGE_PX
          ? -1
          : y > window.innerHeight - AUTO_SCROLL_EDGE_PX
            ? 1
            : 0
      highlightDropZoneAt(x, y)
    }

    const handleEnd = (e) => {
      const gesture = touchRef.current
      if (!gesture) return

      const wasDragging = gesture.dragging
      const touch = e.changedTouches[0]
      endTouch(touchRef)

      // A tap, or a scroll that started before the hold: nothing to drop
      if (!wasDragging) return

      // Stop the browser following a drag with a click or mouse events
      if (e.cancelable) e.preventDefault()

      const zone = touch && dropZoneAt(touch.clientX, touch.clientY)
      if (!zone) return

      movePlayerRef.current(
        gesture.teamIndex,
        gesture.playerIndex,
        parseInt(zone.getAttribute('data-team-index'), 10)
      )
    }

    const handleCancel = () => endTouch(touchRef)

    document.addEventListener('touchmove', handleMove, { passive: false })
    document.addEventListener('touchend', handleEnd, { passive: false })
    document.addEventListener('touchcancel', handleCancel)

    return () => {
      document.removeEventListener('touchmove', handleMove)
      document.removeEventListener('touchend', handleEnd)
      document.removeEventListener('touchcancel', handleCancel)
      endTouch(touchRef)
    }
  }, [])

  const handleTouchStart = (e, teamIndex, playerIndex) => {
    endTouch(touchRef)
    // Two fingers is pinch-to-zoom
    if (e.touches.length !== 1) return

    const { clientX, clientY } = e.touches[0]
    const gesture = {
      element: e.currentTarget,
      teamIndex,
      playerIndex,
      startX: clientX,
      startY: clientY,
      lastX: clientX,
      lastY: clientY,
      grabX: 0,
      grabY: 0,
      dragging: false,
      ghost: null,
      scrollDirection: 0,
      pickupTimer: null,
      scrollTimer: null,
    }
    gesture.pickupTimer = setTimeout(() => pickUp(gesture), LONG_PRESS_MS)
    touchRef.current = gesture
  }

  return { handleTouchStart, isTouching: () => touchRef.current !== null }
}

/**
 * True when the main way of pointing is a finger (a phone or tablet).
 * Starts false so server and first client render agree.
 */
export const useCoarsePointer = () => {
  const [coarse, setCoarse] = useState(false)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return

    const query = window.matchMedia('(pointer: coarse)')
    const update = () => setCoarse(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return coarse
}
