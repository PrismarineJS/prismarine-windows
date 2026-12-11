/* eslint-env mocha */

const { describe, it, afterEach } = require('mocha')
const assert = require('assert')

const mcVersion = '1.8'
const registry = require('prismarine-registry')(mcVersion)
const windows = require('..')(registry)
const Item = require('prismarine-item')(registry)

function getAssertFunctions (slot) {
  return {
    isEmpty: function () {
      assert.equal(slot, null, 'slot is not empty')
      return this
    },
    isNotEmpty: function () {
      assert.notEqual(slot, null, 'slot is empty')
      return this
    },
    hasCount: function (count) {
      this.isNotEmpty()
      assert.equal(slot.count, count, 'slot count doesn\'t match')
      return this
    },
    hasMaxCount: function () {
      this.isNotEmpty()
      assert.equal(slot.count, slot.stackSize, 'slot doesn\'t have max count')
      return this
    },
    hasType: function (type) {
      this.isNotEmpty()
      assert.equal(slot.type, type, `slot doesn't have type ${type}`)
      return this
    }
  }
}

function getActualSlot (slotShorthand, inventoryEnd) {
  // negative values start from the end of the inventory
  return slotShorthand < 0 ? inventoryEnd + slotShorthand : slotShorthand
}

function getSlotShorthand (actualSlot, inventoryEnd) {
  const negativeSlotShorthand = actualSlot - inventoryEnd
  return Math.abs(negativeSlotShorthand) < actualSlot ? negativeSlotShorthand : actualSlot
}

function createTestWindow (type, slotCount = undefined, winLoader = windows, ItemClass = Item) {
  const testWindow = winLoader.createWindow(1, 'minecraft:' + type, type, slotCount ?? (type === 'chest' ? 27 : undefined))
  testWindow.updatedSlots = []
  testWindow.assertedSlots = []

  testWindow.prepareSlot = function (slotShorthand, count, type) {
    testWindow.updateSlot(getActualSlot(slotShorthand, testWindow.inventoryEnd), new ItemClass(type, count))

    return testWindow
  }

  testWindow.prepareSelectedItem = function (count, type) {
    testWindow.selectedItem = new ItemClass(type, count)

    return testWindow
  }

  testWindow.executeClick = function (mode, mouseButton, slotShorthand, gamemode) {
    const slot = getActualSlot(slotShorthand, testWindow.inventoryEnd)
    const click = {
      slot,
      mouseButton,
      mode,
      windowId: testWindow.id,
      item: slot === -999 ? null : testWindow.slots[slot]
    }

    testWindow.updatedSlots = []
    testWindow.assertedSlots = []
    const onSlotUpdate = (slot) => {
      slot = +slot
      if (!testWindow.updatedSlots.includes(slot)) {
        testWindow.updatedSlots.push(slot)
      }
    }

    testWindow.on('updateSlot', onSlotUpdate)

    const changedSlots = testWindow.acceptClick(click, gamemode)

    testWindow.removeListener('updateSlot', onSlotUpdate)

    return changedSlots
  }

  testWindow.assertSlot = function (slotShorthand) {
    let slot = getActualSlot(slotShorthand, testWindow.inventoryEnd)
    if (!testWindow.assertedSlots.includes(slot)) {
      testWindow.assertedSlots.push(slot)
    }
    slot = testWindow.slots[slot]
    return getAssertFunctions(slot)
  }

  testWindow.assertSelectedItem = function () {
    return getAssertFunctions(testWindow.selectedItem)
  }

  return testWindow
}

// item ids
const firstItem = 1
const secondItem = 2

let testWindow = null

afterEach(function () {
  testWindow.updatedSlots.forEach((slot) => {
    if (!testWindow.assertedSlots.includes(slot)) {
      const slotShorthand = getSlotShorthand(slot, testWindow.inventoryEnd)
      assert.fail(`slot ${slotShorthand}${slotShorthand !== slot ? ` (actual: ${slot})` : ''} updated, but has not been asserted`)
    }
  })
})

describe('mode 0 | normal click', () => {
  describe('mouseButton 0', () => {
    it('pickup item', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 64, firstItem)

      testWindow.executeClick(0, 0, 0)

      testWindow.assertSlot(0).isEmpty()
      testWindow.assertSelectedItem().hasCount(64).hasType(firstItem)
    })
  })

  describe('mouseButton 1', () => {
    it('drop one of selected Item into a slot (same item)', () => {
      testWindow = createTestWindow('chest')
        .prepareSelectedItem(64, firstItem)
        .prepareSlot(0, 1, firstItem)

      testWindow.executeClick(0, 1, 0)

      testWindow.assertSelectedItem().hasCount(63)
      testWindow.assertSlot(0).hasCount(2)
    })

    it('drop one of selected Item into a slot (empty slot)', () => {
      testWindow = createTestWindow('chest')
        .prepareSelectedItem(64, firstItem)

      testWindow.executeClick(0, 1, 0)

      testWindow.assertSelectedItem().hasCount(63)
      testWindow.assertSlot(0).hasCount(1)
    })

    it('drop selected Item into a slot (empty slot)', () => {
      testWindow = createTestWindow('chest')
        .prepareSelectedItem(1, firstItem)

      testWindow.executeClick(0, 1, 0)

      testWindow.assertSelectedItem().isEmpty()
      testWindow.assertSlot(0).hasCount(1)
    })
  })

  describe('mouseButton 0', () => {
    it('drop all of selected Item into a slot (almost full with same item)', () => {
      testWindow = createTestWindow('chest')
        .prepareSelectedItem(64, firstItem)
        .prepareSlot(0, 60, firstItem)

      testWindow.executeClick(0, 0, 0)

      testWindow.assertSelectedItem().hasCount(60)
      testWindow.assertSlot(0).hasCount(64)
    })

    it('drop selected Item into empty slot', () => {
      testWindow = createTestWindow('chest')
        .prepareSelectedItem(1, firstItem)

      testWindow.executeClick(0, 0, 0)

      testWindow.assertSelectedItem().isEmpty()
      testWindow.assertSlot(0).isNotEmpty().hasCount(1).hasType(firstItem)
    })
  })
})

describe('mode 1 | shift click', () => {
  describe('mouseButton 0', () => {
    it('shift out of chest into inventory', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 64, firstItem)

      testWindow.executeClick(1, 0, 0)

      testWindow.assertSlot(0).isEmpty()
      testWindow.assertSlot(-1).isNotEmpty().hasCount(64).hasType(firstItem)
    })

    it('shift out of inventory into chest', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(-1, 64, firstItem)

      testWindow.executeClick(1, 0, -1)

      testWindow.assertSlot(0).isNotEmpty().hasCount(64).hasType(firstItem)
      testWindow.assertSlot(-1).isEmpty()
    })

    it.skip('shift out of inventory into armor slot (unimplemented)', () => {
      const someBoots = registry.itemsByName.leather_boots.id
      testWindow = createTestWindow('inventory')
        .prepareSlot(-1, 1, someBoots)

      testWindow.executeClick(1, 0, -1)

      testWindow.assertSlot(-1).isEmpty()
      // 8 is the slot for boots
      testWindow.assertSlot(8).isNotEmpty().hasType(someBoots).hasCount(1)
    })
  })
})

describe('mode 2 | number click', () => {
  describe('mouseButton 0', () => {
    it('from full slot into empty slot', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 64, firstItem)

      // mouseButton 0 = hotbarStart
      // slot 0 = windowStart
      testWindow.executeClick(2, 0, 0)

      testWindow.assertSlot(-9).isNotEmpty().hasCount(64).hasType(firstItem)
      testWindow.assertSlot(0).isEmpty()
    })

    it('from empty slot into full slot', () => {
      testWindow = createTestWindow('chest')
        // -9 = hotbarStart
        .prepareSlot(-9, 64, firstItem)

      // mouseButton 0 = hotbarStart
      // slot 0 = windowStart
      testWindow.executeClick(2, 0, 0)

      testWindow.assertSlot(-9).isEmpty()
      testWindow.assertSlot(0).isNotEmpty().hasCount(64).hasType(firstItem)
    })

    it('from slot with item to slot with same item', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(-9, 32, firstItem)
        .prepareSlot(0, 32, firstItem)

      testWindow.executeClick(2, 0, 0)

      if (registry.version['>=']('1.9')) {
        // expect nothing to happen
        testWindow.assertSlot(0).hasCount(32)
        testWindow.assertSlot(-9).hasCount(32)
      } else {
        testWindow.assertSlot(0).isEmpty()
        testWindow.assertSlot(-9).isNotEmpty().hasCount(64).hasType(firstItem)
        testWindow.assertSlot(-8).isEmpty()
      }
    })

    it('from slot with item to slot with different item', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 64, firstItem)
        .prepareSlot(-1, 64, secondItem)

      // mouseButton 8 = hotbarEnd
      // slot 0 = windowStart
      testWindow.executeClick(2, 8, 0)

      if (registry.version['>=']('1.9')) {
        testWindow.assertSlot(0).isNotEmpty().hasCount(64).hasType(secondItem)
        testWindow.assertSlot(-1).isNotEmpty().hasCount(64).hasType(firstItem)
      } else {
        testWindow.assertSlot(0).isEmpty()
        testWindow.assertSlot(-1).isNotEmpty().hasCount(64).hasType(firstItem)
        testWindow.assertSlot(-9).isNotEmpty().hasCount(64).hasType(secondItem)
      }
    })

    it('same slot click does nothing', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(62, 64, firstItem)

      // slot 62 = hotbarEnd
      // mouseButton 8 = hotbarEnd
      // slot 0 = windowStart
      testWindow.executeClick(2, 8, 62)

      // no asserts, test would fail regardless
      // if something did change
    })
  })
})

describe('mode 3 | middle click', () => {
  describe('mouseButton 2', () => {
    it('get stack into selectedItem (gamemode 0)', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 1, firstItem)

      testWindow.executeClick(3, 2, 0)

      // expect no change
      testWindow.assertSelectedItem().isEmpty()
    })

    it('get stack into selectedItem (gamemode 1)', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 1, firstItem)

      testWindow.executeClick(3, 2, 0, /* gamemode = */1)

      testWindow.assertSelectedItem().isNotEmpty().hasCount(64).hasType(firstItem)
    })
  })
})

describe('mode 4 | drop click', () => {
  describe('mouseButton 0', () => {
    it('drop 1 of stack', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 64, firstItem)

      testWindow.executeClick(4, 0, 0)

      testWindow.assertSlot(0).isNotEmpty().hasCount(64 - 1).hasType(firstItem)
    })
  })

  describe('mouseButton 1', () => {
    it('drop full stack', () => {
      testWindow = createTestWindow('chest')
        .prepareSlot(0, 64, firstItem)

      testWindow.executeClick(4, 1, 0)

      testWindow.assertSlot(0).isEmpty()
    })
  })
})

it('returning changed slots works', () => {
  testWindow = createTestWindow('chest')
    .prepareSlot(0, 64, firstItem)

  const changedSlots = testWindow.executeClick(0, 0, 0)

  testWindow.assertSlot(0).isEmpty()
  testWindow.assertSelectedItem().isNotEmpty()

  assert.equal(changedSlots.length, 1)
  assert.equal(changedSlots[0], 0)
  // selectedItem isn't included in changedSlots
})

describe('findInventoryItem (#138)', () => {
  // The off-hand slot only exists on 1.9+, so use a modern registry to get a
  // window with a slot past inventoryEnd.
  const registry19 = require('prismarine-registry')('1.16.5')
  const windows19 = require('..')(registry19)
  const Item19 = require('prismarine-item')(registry19)
  const mutton = registry19.itemsByName.mutton.id

  it('finds an item held in the off-hand slot', () => {
    const win = windows19.createWindow(1, 'minecraft:inventory', 'inv')
    const offhand = win.slots.length - 1
    assert(offhand >= win.inventoryEnd, 'expected a slot past inventoryEnd')
    win.updateSlot(offhand, new Item19(mutton, 1))

    const foundById = win.findInventoryItem(mutton)
    assert(foundById, 'off-hand item not found by id')
    assert.equal(foundById.slot, offhand)

    const foundByName = win.findInventoryItem('mutton')
    assert(foundByName, 'off-hand item not found by name')
    assert.equal(foundByName.slot, offhand)
  })

  it('still finds items in the regular inventory and hotbar', () => {
    const win = windows19.createWindow(1, 'minecraft:inventory', 'inv')
    win.updateSlot(win.inventoryStart, new Item19(mutton, 1))
    win.updateSlot(win.hotbarStart, new Item19(mutton, 1))

    const found = win.findInventoryItem(mutton)
    assert(found, 'inventory item not found')
    assert.equal(found.slot, win.inventoryStart)
  })

  it('does not return items from container slots', () => {
    const win = windows19.createWindow(1, 'minecraft:generic_9x3', 'chest')
    win.updateSlot(0, new Item19(mutton, 1)) // container slot

    assert.equal(win.findInventoryItem(mutton), null)
    const foundContainer = win.findContainerItem(mutton)
    assert(foundContainer, 'container item not found')
    assert.equal(foundContainer.slot, 0)
  })
})

describe('inventory shiftClick across 1.8 and 1.9+', () => {
  const shiftClickVersions = ['1.8', '1.12.2', '1.16.5', '1.20.4', '26.1']

  it('keeps lastEmptySlotRange end bound inclusive', () => {
    testWindow = createTestWindow('inventory')
    assert.strictEqual(testWindow.lastEmptySlotRange(9, 12), 12)
    assert.strictEqual(testWindow.lastEmptySlotRange(9, 9), 9)
    assert.strictEqual(testWindow.lastEmptySlotRange(10, 9), null)
  })

  for (const version of shiftClickVersions) {
    describe(`mcVersion ${version}`, () => {
      const reg = require('prismarine-registry')(version)
      const wins = require('..')(reg)
      const VerItem = require('prismarine-item')(reg)
      const stick = reg.itemsByName.stick.id
      const cobble = reg.itemsByName.cobblestone.id
      const hasOffhand = reg.version['>=']('1.9')
      const craftType = reg.supportFeature('village&pillageInventoryWindows') ? 'crafting' : 'crafting_table'

      it('shift crafting result into last hotbar slot without touching off-hand', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
          .prepareSlot(0, 4, stick)

        testWindow.executeClick(1, 0, 0)

        testWindow.assertSlot(0).isEmpty()
        testWindow.assertSlot(-1).isNotEmpty().hasCount(4).hasType(stick)
        if (hasOffhand) {
          testWindow.assertSlot(45).isEmpty()
        }
      })

      it('shift crafting result merges into partial stack at slot 44 and ignores off-hand', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
          .prepareSlot(-1, 62, stick)
          .prepareSlot(0, 4, stick)
        if (hasOffhand) {
          testWindow.prepareSlot(45, 10, stick)
        }

        testWindow.executeClick(1, 0, 0)

        testWindow.assertSlot(0).isEmpty()
        testWindow.assertSlot(-1).hasCount(64).hasType(stick)
        testWindow.assertSlot(-2).hasCount(2).hasType(stick)
        if (hasOffhand) {
          testWindow.assertSlot(45).hasCount(10).hasType(stick)
        }
      })

      it('shift crafting grid slot into first main inventory slot', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
          .prepareSlot(1, 4, stick)

        testWindow.executeClick(1, 0, 1)

        testWindow.assertSlot(1).isEmpty()
        testWindow.assertSlot(testWindow.inventoryStart).hasCount(4).hasType(stick)
      })

      it('shift crafting grid slot when inventory is full never spills into off-hand', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
        for (let i = testWindow.inventoryStart; i < testWindow.inventoryEnd; i++) {
          testWindow.prepareSlot(i, 64, cobble)
        }
        testWindow.prepareSlot(1, 4, stick)

        testWindow.executeClick(1, 0, 1)

        testWindow.assertSlot(1).hasCount(4).hasType(stick)
        if (hasOffhand) {
          testWindow.assertSlot(45).isEmpty()
        }
      })

      it('shift main inventory slot 35 into first hotbar slot', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
          .prepareSlot(35, 16, stick)

        testWindow.executeClick(1, 0, 35)

        testWindow.assertSlot(35).isEmpty()
        testWindow.assertSlot(-9).hasCount(16).hasType(stick)
      })

      it('shift main inventory slot 35 when hotbar is full stays in slot 35', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
        for (let i = testWindow.hotbarStart; i < testWindow.inventoryEnd; i++) {
          testWindow.prepareSlot(i, 64, cobble)
        }
        testWindow.prepareSlot(35, 16, stick)

        testWindow.executeClick(1, 0, 35)

        testWindow.assertSlot(35).hasCount(16).hasType(stick)
        testWindow.assertSlot(testWindow.inventoryStart).isEmpty()
        if (hasOffhand) {
          testWindow.assertSlot(45).isEmpty()
        }
      })

      it('shift hotbar slot into first main inventory slot', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
          .prepareSlot(-9, 16, stick)

        testWindow.executeClick(1, 0, -9)

        testWindow.assertSlot(-9).isEmpty()
        testWindow.assertSlot(testWindow.inventoryStart).hasCount(16).hasType(stick)
      })

      it('shift hotbar slot when main inventory is full stays put without moving to another hotbar slot or off-hand', () => {
        testWindow = createTestWindow('inventory', undefined, wins, VerItem)
        for (let i = testWindow.inventoryStart; i < testWindow.hotbarStart; i++) {
          testWindow.prepareSlot(i, 64, cobble)
        }
        testWindow.prepareSlot(-8, 16, stick)

        testWindow.executeClick(1, 0, -8)

        testWindow.assertSlot(-8).hasCount(16).hasType(stick)
        testWindow.assertSlot(-9).isEmpty()
        if (hasOffhand) {
          testWindow.assertSlot(45).isEmpty()
        }
      })

      it('shift crafting table output into last hotbar slot', () => {
        testWindow = createTestWindow(craftType, undefined, wins, VerItem)
          .prepareSlot(0, 4, stick)

        testWindow.executeClick(1, 0, 0)

        testWindow.assertSlot(0).isEmpty()
        testWindow.assertSlot(-1).hasCount(4).hasType(stick)
      })

      it('shift crafting table grid slot into first main inventory slot', () => {
        testWindow = createTestWindow(craftType, undefined, wins, VerItem)
          .prepareSlot(1, 4, cobble)

        testWindow.executeClick(1, 0, 1)

        testWindow.assertSlot(1).isEmpty()
        testWindow.assertSlot(testWindow.inventoryStart).hasCount(4).hasType(cobble)
      })

      if (hasOffhand) {
        it('shift off-hand slot 45 into first main inventory slot', () => {
          testWindow = createTestWindow('inventory', undefined, wins, VerItem)
            .prepareSlot(45, 8, stick)

          testWindow.executeClick(1, 0, 45)

          testWindow.assertSlot(45).isEmpty()
          testWindow.assertSlot(testWindow.inventoryStart).hasCount(8).hasType(stick)
        })

        it('shift off-hand slot 45 into first hotbar slot when main inventory is full', () => {
          testWindow = createTestWindow('inventory', undefined, wins, VerItem)
          for (let i = testWindow.inventoryStart; i < testWindow.hotbarStart; i++) {
            testWindow.prepareSlot(i, 64, cobble)
          }
          testWindow.prepareSlot(45, 8, stick)

          testWindow.executeClick(1, 0, 45)

          testWindow.assertSlot(45).isEmpty()
          testWindow.assertSlot(-9).hasCount(8).hasType(stick)
        })
      }
    })
  }
})
