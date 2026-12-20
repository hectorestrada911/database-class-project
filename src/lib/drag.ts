import { useEffect, type RefObject } from 'react'

/**
 * A sideways strip still lets a vertical drag scroll the page.
 * Horizontal drags stay with the strip.
 */
export function useVerticalPageDrag(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let startX = 0
    let startY = 0
    let lastY = 0
    let axis: 'x' | 'y' | null = null

    function start(x: number, y: number) {
      startX = x
      startY = y
      lastY = y
      axis = null
    }

    function move(x: number, y: number, event: Event) {
      const dx = x - startX
      const dy = y - startY
      if (!axis && Math.hypot(dx, dy) > 8) axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'
      if (axis !== 'y') return
      event.preventDefault()
      window.scrollBy(0, lastY - y)
      lastY = y
    }

    function onTouchStart(event: TouchEvent) {
      const touch = event.touches[0]
      if (touch) start(touch.clientX, touch.clientY)
    }

    function onTouchMove(event: TouchEvent) {
      const touch = event.touches[0]
      if (touch) move(touch.clientX, touch.clientY, event)
    }

    function onWheel(event: WheelEvent) {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      const line = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
      event.preventDefault()
      window.scrollBy(0, event.deltaY * line)
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('wheel', onWheel)
    }
  }, [ref])
}
