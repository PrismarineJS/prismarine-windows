/* eslint-env mocha */
const assert = require('node:assert/strict')

describe('26.4 menu registry', () => {
  it('opens jukebox and shifted smithing by the native menu id', () => {
    const { createWindow } = require('../')('26.4')
    const jukebox = createWindow(5, 8, 'Jukebox')
    assert.equal(jukebox.type, 'minecraft:jukebox')
    assert.equal(jukebox.inventoryStart, 27)
    assert.equal(jukebox.slots.length, 63)
    const smithing = createWindow(5, 22, 'Smithing')
    assert.equal(smithing.type, 'minecraft:smithing')
    assert.equal(smithing.inventoryStart, 4)
    assert.equal(smithing.craftingResultSlot, 3)
    assert.equal(createWindow(1, 25, 'Stonecutter').type, 'minecraft:stonecutter')
  })

  it('keeps the old anvil id on 26.1', () => {
    assert.equal(require('../')('26.1').createWindow(6, 8, 'Anvil').type, 'minecraft:anvil')
  })
})
