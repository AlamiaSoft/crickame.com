import type { GridlockIsoLevel } from './index';

/**
 * Pre-generated, BFS-verified GridLock Isometric levels (id 6..20).
 * Generated deterministically via generateVerifiedGridlockIsoLevel so module import is 0ms.
 */
export const GENERATED_GRIDLOCK_ISO_LEVELS: readonly GridlockIsoLevel[] = [
  {
    "id": 6,
    "name": "Vector Gate",
    "size": 4,
    "exit": {
      "r": 2,
      "c": 3
    },
    "par": 6,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 3,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 1,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 2,
        "c": 3,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "key",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "vio1",
        "toR": 2,
        "toC": 0
      },
      {
        "blockId": "amb2",
        "toR": 1,
        "toC": 0
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "b1",
        "toR": 3,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 3
      }
    ]
  },
  {
    "id": 7,
    "name": "Azure Vault",
    "size": 4,
    "exit": {
      "r": 3,
      "c": 3
    },
    "par": 8,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 1,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 3,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 2,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 2,
        "c": 3,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "key",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "amb2",
        "toR": 3,
        "toC": 1
      },
      {
        "blockId": "b1",
        "toR": 2,
        "toC": 1
      },
      {
        "blockId": "b2",
        "toR": 0,
        "toC": 0
      },
      {
        "blockId": "amb1",
        "toR": 1,
        "toC": 0
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 3
      }
    ]
  },
  {
    "id": 8,
    "name": "Cobalt Shift",
    "size": 4,
    "exit": {
      "r": 2,
      "c": 3
    },
    "par": 6,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 3,
        "c": 0,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 2,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 1,
        "c": 2,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 0,
        "c": 2,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "key",
        "toR": 1,
        "toC": 1
      },
      {
        "blockId": "amb2",
        "toR": 2,
        "toC": 0
      },
      {
        "blockId": "b1",
        "toR": 3,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 1,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 3
      }
    ]
  },
  {
    "id": 9,
    "name": "Nebula Lock",
    "size": 4,
    "exit": {
      "r": 3,
      "c": 3
    },
    "par": 12,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 3,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 1,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 0,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 2,
        "c": 3,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "amb1",
        "toR": 3,
        "toC": 1
      },
      {
        "blockId": "vio1",
        "toR": 2,
        "toC": 0
      },
      {
        "blockId": "amb2",
        "toR": 1,
        "toC": 0
      },
      {
        "blockId": "b2",
        "toR": 2,
        "toC": 1
      },
      {
        "blockId": "vio2",
        "toR": 1,
        "toC": 3
      },
      {
        "blockId": "b1",
        "toR": 0,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "b1",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "vio2",
        "toR": 0,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 3
      }
    ]
  },
  {
    "id": 10,
    "name": "Ion Corridor",
    "size": 4,
    "exit": {
      "r": 3,
      "c": 3
    },
    "par": 10,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 2,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 0,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 3,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 3,
        "c": 2,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "b1",
        "toR": 1,
        "toC": 0
      },
      {
        "blockId": "b2",
        "toR": 3,
        "toC": 0
      },
      {
        "blockId": "vio1",
        "toR": 2,
        "toC": 1
      },
      {
        "blockId": "b1",
        "toR": 1,
        "toC": 2
      },
      {
        "blockId": "b2",
        "toR": 1,
        "toC": 0
      },
      {
        "blockId": "b2",
        "toR": 1,
        "toC": 1
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 0
      },
      {
        "blockId": "b2",
        "toR": 1,
        "toC": 0
      },
      {
        "blockId": "vio1",
        "toR": 1,
        "toC": 1
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 3
      }
    ]
  },
  {
    "id": 11,
    "name": "Prism Array",
    "size": 4,
    "exit": {
      "r": 3,
      "c": 3
    },
    "par": 7,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 3,
        "c": 0,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 0,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 2,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 2,
        "c": 2,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 1,
        "c": 2,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 2,
        "c": 0,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "key",
        "toR": 2,
        "toC": 1
      },
      {
        "blockId": "amb2",
        "toR": 0,
        "toC": 0
      },
      {
        "blockId": "vio1",
        "toR": 0,
        "toC": 3
      },
      {
        "blockId": "b1",
        "toR": 1,
        "toC": 1
      },
      {
        "blockId": "vio2",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 3
      }
    ]
  },
  {
    "id": 12,
    "name": "Cipher Deck",
    "size": 5,
    "exit": {
      "r": 4,
      "c": 3
    },
    "par": 7,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 0,
        "c": 0,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 3,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 2,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 3,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 2,
        "c": 4,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 2,
        "c": 3,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 4,
        "c": 3,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "key",
        "toR": 4,
        "toC": 0
      },
      {
        "blockId": "vio3",
        "toR": 0,
        "toC": 4
      },
      {
        "blockId": "b1",
        "toR": 2,
        "toC": 4
      },
      {
        "blockId": "amb3",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "vio2",
        "toR": 2,
        "toC": 1
      },
      {
        "blockId": "b2",
        "toR": 4,
        "toC": 4
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 3
      }
    ]
  },
  {
    "id": 13,
    "name": "Helix Chamber",
    "size": 5,
    "exit": {
      "r": 4,
      "c": 4
    },
    "par": 8,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 0,
        "c": 0,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 1,
        "c": 3,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 2,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 3,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 0,
        "c": 2,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 2,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 2,
        "c": 4,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 3,
        "c": 3,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "vio2",
        "toR": 3,
        "toC": 0
      },
      {
        "blockId": "b1",
        "toR": 2,
        "toC": 0
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 1
      },
      {
        "blockId": "b2",
        "toR": 3,
        "toC": 4
      },
      {
        "blockId": "amb3",
        "toR": 2,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 4
      }
    ]
  },
  {
    "id": 14,
    "name": "Pulse Matrix",
    "size": 5,
    "exit": {
      "r": 4,
      "c": 4
    },
    "par": 8,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 2,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 3,
        "c": 3,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 4,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 0,
        "c": 2,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 1,
        "c": 4,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 3,
        "c": 0,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "amb1",
        "toR": 2,
        "toC": 3
      },
      {
        "blockId": "amb2",
        "toR": 3,
        "toC": 2
      },
      {
        "blockId": "vio2",
        "toR": 1,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 0,
        "toC": 4
      },
      {
        "blockId": "vio2",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "amb1",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "b1",
        "toR": 1,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 4
      }
    ]
  },
  {
    "id": 15,
    "name": "Quasar Maze",
    "size": 5,
    "exit": {
      "r": 4,
      "c": 3
    },
    "par": 7,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 3,
        "c": 0,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 1,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 0,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 3,
        "c": 2,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 3,
        "c": 4,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 4,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 2,
        "c": 3,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "amb2",
        "toR": 1,
        "toC": 3
      },
      {
        "blockId": "amb3",
        "toR": 0,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "b3",
        "toR": 2,
        "toC": 4
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 3
      }
    ]
  },
  {
    "id": 16,
    "name": "Orbit Vault",
    "size": 5,
    "exit": {
      "r": 3,
      "c": 4
    },
    "par": 7,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 0,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 3,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 4,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 2,
        "c": 4,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 2,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 4,
        "c": 4,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 4,
        "c": 3,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "vio1",
        "toR": 0,
        "toC": 4
      },
      {
        "blockId": "vio2",
        "toR": 2,
        "toC": 0
      },
      {
        "blockId": "key",
        "toR": 1,
        "toC": 0
      },
      {
        "blockId": "key",
        "toR": 1,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 4
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 4
      }
    ]
  },
  {
    "id": 17,
    "name": "Zenith Grid",
    "size": 5,
    "exit": {
      "r": 4,
      "c": 4
    },
    "par": 7,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 4,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 1,
        "c": 3,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 0,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 3,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 2,
        "c": 4,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 3,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "amb3",
        "toR": 0,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 2
      },
      {
        "blockId": "amb2",
        "toR": 1,
        "toC": 2
      },
      {
        "blockId": "vio3",
        "toR": 1,
        "toC": 4
      },
      {
        "blockId": "key",
        "toR": 3,
        "toC": 4
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 4
      }
    ]
  },
  {
    "id": 18,
    "name": "Drift Core",
    "size": 6,
    "exit": {
      "r": 5,
      "c": 4
    },
    "par": 5,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 2,
        "c": 3,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 5,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 1,
        "c": 1,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 2,
        "c": 2,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 4,
        "c": 5,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 4,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 1,
        "c": 4,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 1,
        "c": 5,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 0,
        "c": 4,
        "w": 1,
        "h": 1
      },
      {
        "id": "b4",
        "type": "cyan",
        "r": 2,
        "c": 5,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "key",
        "toR": 2,
        "toC": 0
      },
      {
        "blockId": "key",
        "toR": 2,
        "toC": 1
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 1
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 4
      },
      {
        "blockId": "key",
        "toR": 5,
        "toC": 4
      }
    ]
  },
  {
    "id": 19,
    "name": "Aether Lock",
    "size": 6,
    "exit": {
      "r": 5,
      "c": 4
    },
    "par": 5,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 0,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 1,
        "c": 2,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 1,
        "c": 0,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 2,
        "c": 4,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 2,
        "c": 1,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 4,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 4,
        "c": 5,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 4,
        "c": 4,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 1,
        "c": 5,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 0,
        "c": 5,
        "w": 1,
        "h": 1
      },
      {
        "id": "b4",
        "type": "cyan",
        "r": 0,
        "c": 1,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "amb1",
        "toR": 1,
        "toC": 3
      },
      {
        "blockId": "amb2",
        "toR": 1,
        "toC": 1
      },
      {
        "blockId": "key",
        "toR": 5,
        "toC": 0
      },
      {
        "blockId": "vio2",
        "toR": 3,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 5,
        "toC": 4
      }
    ]
  },
  {
    "id": 20,
    "name": "Hyperion Core",
    "size": 6,
    "exit": {
      "r": 4,
      "c": 5
    },
    "par": 5,
    "blocks": [
      {
        "id": "key",
        "type": "key",
        "r": 1,
        "c": 0,
        "w": 1,
        "h": 1
      },
      {
        "id": "amb1",
        "type": "amber",
        "r": 3,
        "c": 4,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb2",
        "type": "amber",
        "r": 3,
        "c": 0,
        "w": 2,
        "h": 1
      },
      {
        "id": "amb3",
        "type": "amber",
        "r": 1,
        "c": 4,
        "w": 2,
        "h": 1
      },
      {
        "id": "vio1",
        "type": "violet",
        "r": 2,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio2",
        "type": "violet",
        "r": 0,
        "c": 3,
        "w": 1,
        "h": 2
      },
      {
        "id": "vio3",
        "type": "violet",
        "r": 4,
        "c": 0,
        "w": 1,
        "h": 2
      },
      {
        "id": "b1",
        "type": "royal",
        "r": 5,
        "c": 5,
        "w": 1,
        "h": 1
      },
      {
        "id": "b2",
        "type": "cyan",
        "r": 1,
        "c": 1,
        "w": 1,
        "h": 1
      },
      {
        "id": "b3",
        "type": "royal",
        "r": 4,
        "c": 3,
        "w": 1,
        "h": 1
      },
      {
        "id": "b4",
        "type": "cyan",
        "r": 2,
        "c": 0,
        "w": 1,
        "h": 1
      }
    ],
    "solution": [
      {
        "blockId": "key",
        "toR": 0,
        "toC": 0
      },
      {
        "blockId": "key",
        "toR": 0,
        "toC": 2
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 2
      },
      {
        "blockId": "b3",
        "toR": 5,
        "toC": 3
      },
      {
        "blockId": "key",
        "toR": 4,
        "toC": 5
      }
    ]
  }
];
