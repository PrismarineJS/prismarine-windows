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

  it('keeps component patches when splitting and placing a stack', () => {
    const Item = require('prismarine-item')('26.4')
    const win = require('../')('26.4').createWindow(1, 0, 'Chest')
    const source = Item.fromNotch({
      itemId: 1,
      itemCount: 4,
      components: [{ type: 'dispense_behavior', data: { type: 'string', value: 'pack:custom' } }],
      removeComponents: [{ type: 'lore' }]
    })
    win.updateSlot(0, source)
    const click = slot => win.acceptClick({ slot, item: win.slots[slot], mouseButton: 1, mode: 0 })
    click(0)
    click(1)
    assert.equal(win.slots[0].count, 2)
    assert.equal(win.slots[1].count, 1)
    assert.equal(win.selectedItem.count, 1)
    assert.ok(Item.equal(win.slots[0], win.slots[1], false))
    win.slots[1].components[0].data.value = 'pack:other'
    assert.equal(win.slots[0].components[0].data.value, 'pack:custom')
    click(1)
    assert.equal(win.selectedItem.components[0].data.value, 'pack:other')
  })
})
