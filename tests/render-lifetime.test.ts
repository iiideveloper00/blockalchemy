import { afterEach, expect, it, vi } from 'vitest'
import { newZen } from '../src/core/modes'
import { keeperArt } from '../src/render/portraits'
import { bosses } from '../src/core/model'
afterEach(() => vi.unstubAllGlobals())

it('draws each keeper in one viewport even inside a filtered map node', () => {
  for (const [id] of bosses.entries()) {
    const art = keeperArt(id, 54)
    expect(art.match(/<svg\b/g)).toHaveLength(1)
    expect(art).toContain('<g transform=')
  }
})

it('releases both board surfaces on every screen change and ignores a late resize callback', async () => {
  const surface = () => ({
    width: 780,
    height: 780,
    getContext: () => ({}),
    getBoundingClientRect: vi.fn(() => ({ width: 0 })),
  })
  const caches: ReturnType<typeof surface>[] = []
  vi.stubGlobal('Path2D', class {})
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = surface()
      caches.push(canvas)
      return canvas
    },
  })
  let resize = () => {}
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {}
      disconnect = disconnect
    },
  )
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const { Board } = await import('../src/render/board')
  for (let i = 0; i < 100; i++) {
    const visible = surface()
    const board = new Board(visible as unknown as HTMLCanvasElement, newZen(i), 0, true)
    board.destroy()
    resize()
    expect(visible.getBoundingClientRect).toHaveBeenCalledTimes(1)
    expect([visible.width, visible.height]).toEqual([0, 0])
  }
  expect(disconnect).toHaveBeenCalledTimes(100)
  expect(caches).toHaveLength(100)
  expect(caches.every((c) => c.width === 0 && c.height === 0)).toBe(true)
})
