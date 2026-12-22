/* eslint-env mocha */

const { describe, it } = require('mocha')
const assert = require('assert')
const loadRegistry = require('prismarine-registry')
const loadItem = require('prismarine-item')
const loadWindows = require('..')

function fixture (version, type) {
  const registry = loadRegistry(version)
  const Item = loadItem(registry)
  const window = loadWindows(registry).createWindow(1, type, 'Inventory')
  return {
    window,
    put (slot) {
      window.updateSlot(slot, new Item(registry.itemsByName.stone.id, 1))
    }
  }
}

describe('window.items() (#37)', () => {
  for (const version of ['1.12.2', '1.20.4']) {
    it(`includes the off-hand item in the ${version} player inventory`, () => {
      const { window, put } = fixture(version, 'minecraft:inventory')
      const offHand = 45
      assert.strictEqual(window.inventoryEnd, offHand)
      put(window.inventoryStart - 1) // Equipment, not player storage.
      put(window.inventoryStart)
      put(window.inventoryEnd - 1)
      assert.deepStrictEqual(window.items().map(item => item.slot), [
        window.inventoryStart, window.inventoryEnd - 1
      ])

      put(offHand)
      assert.deepStrictEqual(window.items().map(item => item.slot), [
        window.inventoryStart, window.inventoryEnd - 1, offHand
      ])
    })
  }

  it('does not add a slot to the 1.8 player inventory', () => {
    const { window, put } = fixture('1.8', 'minecraft:inventory')
    assert.strictEqual(window.inventoryEnd, window.slots.length)
    put(window.inventoryEnd - 1)
    assert.deepStrictEqual(window.items().map(item => item.slot), [window.inventoryEnd - 1])
  })

  it('does not include container contents in the player inventory', () => {
    const { window, put } = fixture('1.20.4', 'minecraft:generic_9x3')
    put(0)
    put(window.inventoryEnd - 1)
    assert.deepStrictEqual(window.items().map(item => item.slot), [window.inventoryEnd - 1])
    assert.deepStrictEqual(window.containerItems().map(item => item.slot), [0])
  })
})
