/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/sealed_assets.json`.
 */
export type SealedAssets = {
  "address": "BX3fEkx5FKikEpbw1MkUAb5H8ZKK7VBUCPvEpt5ubohS",
  "metadata": {
    "name": "sealedAssets",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Nocturne Sealed Assets protocol program"
  },
  "instructions": [
    {
      "name": "acceptPrivateOffer",
      "discriminator": [
        57,
        127,
        121,
        212,
        51,
        95,
        189,
        9
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "offer",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  111,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "offer.id",
                "account": "offer"
              }
            ]
          }
        },
        {
          "name": "recA",
          "writable": true
        },
        {
          "name": "recB",
          "writable": true
        },
        {
          "name": "buyer",
          "docs": [
            "Public wallet that pays. Omit it to pay from a shielded `ticket` (open offers only)."
          ],
          "writable": true,
          "signer": true,
          "optional": true
        },
        {
          "name": "seller",
          "writable": true
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "ticket",
          "docs": [
            "Shielded payment: Ticket for (offer, bind_offer()) holding exactly the price."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "payer",
          "docs": [
            "Relayer submitting a ticket-paid accept; receives the ticket's rent back."
          ],
          "writable": true,
          "signer": true,
          "optional": true
        }
      ],
      "args": []
    },
    {
      "name": "applyArciumDecision",
      "discriminator": [
        51,
        146,
        247,
        156,
        73,
        158,
        56,
        219
      ],
      "accounts": [
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "provider",
          "signer": true
        },
        {
          "name": "bid",
          "docs": [
            "Winning bid (any bid account of this session when there is no winner)."
          ],
          "writable": true
        },
        {
          "name": "record",
          "docs": [
            "Winner's note record (win) or the seller's refund record (no sale)."
          ],
          "writable": true
        },
        {
          "name": "rule"
        }
      ],
      "args": [
        {
          "name": "job",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "winBid",
          "type": "u32"
        },
        {
          "name": "price",
          "type": "u64"
        }
      ]
    },
    {
      "name": "applyAuctionResult",
      "discriminator": [
        212,
        78,
        33,
        183,
        70,
        250,
        57,
        219
      ],
      "accounts": [
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "provider",
          "signer": true
        },
        {
          "name": "bid",
          "docs": [
            "Winning bid (any bid account of this session when there is no winner)."
          ],
          "writable": true
        },
        {
          "name": "record",
          "docs": [
            "Winner's note record (win) or the seller's refund record (no sale)."
          ],
          "writable": true
        },
        {
          "name": "rule"
        }
      ],
      "args": [
        {
          "name": "job",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "winBid",
          "type": "u32"
        },
        {
          "name": "price",
          "type": "u64"
        },
        {
          "name": "cmWin",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "resultHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "applyProvenAuctionResult",
      "discriminator": [
        195,
        242,
        69,
        219,
        209,
        85,
        193,
        173
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "rule"
        },
        {
          "name": "collection",
          "docs": [
            "Collection of the listed card. Its id must be the one pinned in the seller seat's provider binding",
            "(the proof enforces this); its policy goes into the winner's note."
          ]
        },
        {
          "name": "provider",
          "signer": true
        },
        {
          "name": "bid",
          "docs": [
            "Winning bid (any bid account of this session when there is no winner)."
          ],
          "writable": true
        },
        {
          "name": "record",
          "docs": [
            "Winner's note record (win) or the seller's refund record (no sale)."
          ],
          "writable": true
        }
      ],
      "args": [
        {
          "name": "job",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "winBid",
          "type": "u32"
        },
        {
          "name": "price",
          "type": "u64"
        },
        {
          "name": "cmWin",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "proof",
          "type": {
            "defined": {
              "name": "proof"
            }
          }
        }
      ]
    },
    {
      "name": "applyResult",
      "discriminator": [
        209,
        10,
        103,
        41,
        55,
        148,
        139,
        10
      ],
      "accounts": [
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "rule"
        },
        {
          "name": "provider",
          "docs": [
            "Result authentication: the provider key bound into the session terms at creation."
          ],
          "signer": true
        }
      ],
      "args": [
        {
          "name": "job",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "outcome",
          "type": "u8"
        },
        {
          "name": "resultCms",
          "type": {
            "array": [
              {
                "array": [
                  "u8",
                  32
                ]
              },
              2
            ]
          }
        },
        {
          "name": "resultHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "authoriseUse",
      "discriminator": [
        40,
        123,
        191,
        149,
        216,
        87,
        151,
        137
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nullifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.nf"
              }
            ]
          }
        },
        {
          "name": "collection",
          "docs": [
            "Revealed collection (eligibility is a collection-level statement)."
          ]
        },
        {
          "name": "auth",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              },
              {
                "kind": "arg",
                "path": "p.id"
              }
            ]
          }
        },
        {
          "name": "contextNullifier",
          "docs": [
            "Required (and created) only when p.scope != 0; omitted (None) for unscoped use."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        },
        {
          "name": "p",
          "type": {
            "defined": {
              "name": "attestParams"
            }
          }
        }
      ]
    },
    {
      "name": "cancelOffer",
      "discriminator": [
        92,
        203,
        223,
        40,
        92,
        89,
        53,
        119
      ],
      "accounts": [
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "offer",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  111,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "offer.id",
                "account": "offer"
              }
            ]
          }
        },
        {
          "name": "recA",
          "writable": true
        },
        {
          "name": "recB",
          "writable": true
        },
        {
          "name": "caller",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "cancelSession",
      "discriminator": [
        57,
        207,
        155,
        166,
        136,
        32,
        99,
        116
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "caller",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "claimArciumWin",
      "discriminator": [
        22,
        7,
        53,
        42,
        10,
        243,
        171,
        226
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "rule"
        },
        {
          "name": "collection",
          "docs": [
            "Collection of the listed card (its id and policy go into the proof; the seat's binding pins the id)."
          ]
        },
        {
          "name": "bid",
          "writable": true
        },
        {
          "name": "bidRecord",
          "docs": [
            "The winning bid's record, holding its claimHash."
          ]
        },
        {
          "name": "record",
          "docs": [
            "The winner's note record (encrypted to the winner by the winner)."
          ],
          "writable": true
        }
      ],
      "args": [
        {
          "name": "cmWin",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "proof",
          "type": {
            "defined": {
              "name": "proof"
            }
          }
        }
      ]
    },
    {
      "name": "claimAuctionRefund",
      "discriminator": [
        111,
        231,
        9,
        218,
        90,
        169,
        3,
        106
      ],
      "accounts": [
        {
          "name": "session",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "bid",
          "writable": true
        },
        {
          "name": "bidder",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "claimInbox",
      "discriminator": [
        75,
        185,
        143,
        97,
        159,
        148,
        195,
        134
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  111,
                  108
                ]
              }
            ]
          }
        },
        {
          "name": "inbox",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  110,
                  98,
                  111,
                  120
                ]
              },
              {
                "kind": "account",
                "path": "inbox.owner_pk",
                "account": "inbox"
              }
            ]
          }
        },
        {
          "name": "record",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "closeAuction",
      "discriminator": [
        225,
        129,
        91,
        48,
        215,
        73,
        203,
        172
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "caller",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "closeRecord",
      "discriminator": [
        111,
        192,
        122,
        188,
        38,
        234,
        242,
        249
      ],
      "accounts": [
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "uploader",
          "writable": true,
          "signer": true,
          "relations": [
            "record"
          ]
        }
      ],
      "args": []
    },
    {
      "name": "createAuction",
      "discriminator": [
        234,
        6,
        201,
        246,
        47,
        219,
        176,
        107
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "rule"
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "t.id"
              }
            ]
          }
        },
        {
          "name": "creator",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "t",
          "type": {
            "defined": {
              "name": "sessionTerms"
            }
          }
        }
      ]
    },
    {
      "name": "createCollection",
      "discriminator": [
        156,
        251,
        92,
        54,
        233,
        2,
        16,
        82
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "collection",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  108,
                  108,
                  101,
                  99,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              },
              {
                "kind": "arg",
                "path": "nonce"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "nonce",
          "type": "u64"
        },
        {
          "name": "p",
          "type": {
            "defined": {
              "name": "collectionParams"
            }
          }
        }
      ]
    },
    {
      "name": "createPrivateOffer",
      "discriminator": [
        255,
        218,
        70,
        156,
        162,
        41,
        235,
        160
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nullifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.nf"
              }
            ]
          }
        },
        {
          "name": "offer",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  111,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "arg",
                "path": "t.id"
              }
            ]
          }
        },
        {
          "name": "recA",
          "writable": true
        },
        {
          "name": "recB",
          "writable": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        },
        {
          "name": "t",
          "type": {
            "defined": {
              "name": "offerTerms"
            }
          }
        }
      ]
    },
    {
      "name": "createRecord",
      "discriminator": [
        116,
        124,
        63,
        58,
        126,
        204,
        178,
        10
      ],
      "accounts": [
        {
          "name": "record",
          "docs": [
            "Fresh keypair account: its address is random and unlinkable to the note it will carry."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "kind",
          "type": "u8"
        },
        {
          "name": "payload",
          "type": "bytes"
        }
      ]
    },
    {
      "name": "createSession",
      "discriminator": [
        242,
        193,
        143,
        179,
        150,
        25,
        122,
        227
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "rule"
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "arg",
                "path": "t.id"
              }
            ]
          }
        },
        {
          "name": "creator",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "t",
          "type": {
            "defined": {
              "name": "sessionTerms"
            }
          }
        }
      ]
    },
    {
      "name": "discloseFields",
      "discriminator": [
        110,
        254,
        247,
        68,
        161,
        33,
        61,
        82
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nullifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.nf"
              }
            ]
          }
        },
        {
          "name": "collection"
        },
        {
          "name": "disclosure",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  105,
                  115,
                  99,
                  108,
                  111,
                  115,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "id"
              }
            ]
          }
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        },
        {
          "name": "id",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "audience",
          "type": "pubkey"
        },
        {
          "name": "mask",
          "type": "u8"
        },
        {
          "name": "values",
          "type": {
            "array": [
              "u64",
              6
            ]
          }
        }
      ]
    },
    {
      "name": "expireSession",
      "discriminator": [
        102,
        173,
        129,
        188,
        181,
        251,
        173,
        72
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "caller",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "exportPublic",
      "discriminator": [
        184,
        107,
        232,
        107,
        95,
        238,
        106,
        77
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nullifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.nf"
              }
            ]
          }
        },
        {
          "name": "collection"
        },
        {
          "name": "exportRecord",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  120,
                  112,
                  111,
                  114,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              },
              {
                "kind": "arg",
                "path": "p.asset_id"
              }
            ]
          }
        },
        {
          "name": "mint",
          "writable": true,
          "signer": true
        },
        {
          "name": "ownerToken",
          "writable": true,
          "signer": true
        },
        {
          "name": "owner"
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "rent",
          "address": "SysvarRent111111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        },
        {
          "name": "p",
          "type": {
            "defined": {
              "name": "exportParams"
            }
          }
        }
      ]
    },
    {
      "name": "initPool",
      "discriminator": [
        116,
        233,
        199,
        204,
        115,
        159,
        171,
        36
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  111,
                  108
                ]
              }
            ]
          }
        },
        {
          "name": "admin",
          "writable": true,
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "p",
          "type": {
            "defined": {
              "name": "poolParams"
            }
          }
        }
      ]
    },
    {
      "name": "initialize",
      "discriminator": [
        175,
        175,
        109,
        31,
        13,
        152,
        155,
        237
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "chainTag",
          "type": "u64"
        },
        {
          "name": "treasury",
          "type": "pubkey"
        },
        {
          "name": "feeBps",
          "type": "u16"
        },
        {
          "name": "allowTestProviders",
          "type": "bool"
        }
      ]
    },
    {
      "name": "joinSession",
      "discriminator": [
        23,
        92,
        4,
        160,
        155,
        56,
        164,
        253
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nullifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.nf"
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "rule"
        },
        {
          "name": "collection"
        },
        {
          "name": "recognition",
          "docs": [
            "Required when the rule's studio is not the collection authority."
          ],
          "optional": true
        },
        {
          "name": "inputRecord"
        },
        {
          "name": "refundRecord",
          "writable": true
        },
        {
          "name": "player",
          "docs": [
            "Public wallet that funds the stake. Omit it to fund the stake from a shielded `ticket` instead,",
            "or when the session has no stake (auction listings, free games)."
          ],
          "writable": true,
          "signer": true,
          "optional": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "ticket",
          "docs": [
            "Shielded stake: a Ticket for (session, bind_join(seat, nf)) holding exactly the stake."
          ],
          "writable": true,
          "optional": true
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        },
        {
          "name": "seat",
          "type": "u8"
        },
        {
          "name": "payout",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "listRevealed",
      "discriminator": [
        117,
        42,
        185,
        249,
        45,
        165,
        181,
        67
      ],
      "accounts": [
        {
          "name": "join",
          "accounts": [
            {
              "name": "config",
              "pda": {
                "seeds": [
                  {
                    "kind": "const",
                    "value": [
                      99,
                      111,
                      110,
                      102,
                      105,
                      103
                    ]
                  }
                ]
              }
            },
            {
              "name": "tree",
              "writable": true,
              "pda": {
                "seeds": [
                  {
                    "kind": "const",
                    "value": [
                      116,
                      114,
                      101,
                      101
                    ]
                  }
                ]
              }
            },
            {
              "name": "nullifier",
              "writable": true,
              "pda": {
                "seeds": [
                  {
                    "kind": "const",
                    "value": [
                      110,
                      102
                    ]
                  },
                  {
                    "kind": "arg",
                    "path": "args.nf"
                  }
                ]
              }
            },
            {
              "name": "session",
              "writable": true,
              "pda": {
                "seeds": [
                  {
                    "kind": "const",
                    "value": [
                      115,
                      101,
                      115,
                      115,
                      105,
                      111,
                      110
                    ]
                  },
                  {
                    "kind": "account",
                    "path": "session.id",
                    "account": "session"
                  }
                ]
              }
            },
            {
              "name": "rule"
            },
            {
              "name": "collection"
            },
            {
              "name": "recognition",
              "docs": [
                "Required when the rule's studio is not the collection authority."
              ],
              "optional": true
            },
            {
              "name": "inputRecord"
            },
            {
              "name": "refundRecord",
              "writable": true
            },
            {
              "name": "player",
              "docs": [
                "Public wallet that funds the stake. Omit it to fund the stake from a shielded `ticket` instead,",
                "or when the session has no stake (auction listings, free games)."
              ],
              "writable": true,
              "signer": true,
              "optional": true
            },
            {
              "name": "payer",
              "writable": true,
              "signer": true
            },
            {
              "name": "systemProgram",
              "address": "11111111111111111111111111111111"
            },
            {
              "name": "ticket",
              "docs": [
                "Shielded stake: a Ticket for (session, bind_join(seat, nf)) holding exactly the stake."
              ],
              "writable": true,
              "optional": true
            }
          ]
        },
        {
          "name": "listing",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  108,
                  105,
                  115,
                  116,
                  105,
                  110,
                  103
                ]
              },
              {
                "kind": "account",
                "path": "join.session",
                "account": "joinSession"
              }
            ]
          }
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        },
        {
          "name": "payout",
          "type": "pubkey"
        },
        {
          "name": "assetId",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "mintPrivate",
      "discriminator": [
        198,
        236,
        76,
        182,
        80,
        98,
        60,
        78
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "collection",
          "writable": true
        },
        {
          "name": "schema",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  99,
                  104,
                  101,
                  109,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              },
              {
                "kind": "arg",
                "path": "args.schema_index"
              }
            ]
          }
        },
        {
          "name": "marker",
          "docs": [
            "Issuance marker: exists once per (collection, asset id). Duplicate issuance fails here."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  109,
                  97,
                  114,
                  107
                ]
              },
              {
                "kind": "arg",
                "path": "args.marker"
              }
            ]
          }
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "issuer",
          "docs": [
            "Collection authority or its delegated minter."
          ],
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "mintArgs"
            }
          }
        }
      ]
    },
    {
      "name": "openInbox",
      "discriminator": [
        210,
        172,
        188,
        164,
        4,
        122,
        231,
        223
      ],
      "accounts": [
        {
          "name": "inbox",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  110,
                  98,
                  111,
                  120
                ]
              },
              {
                "kind": "arg",
                "path": "ownerPk"
              }
            ]
          }
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "ownerPk",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "queueComputation",
      "discriminator": [
        1,
        149,
        103,
        13,
        102,
        227,
        93,
        164
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "caller",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "reclaimTicket",
      "discriminator": [
        60,
        9,
        5,
        192,
        248,
        253,
        129,
        4
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  111,
                  108
                ]
              }
            ]
          }
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "ticket.target",
                "account": "ticket"
              },
              {
                "kind": "account",
                "path": "ticket.bind",
                "account": "ticket"
              }
            ]
          }
        },
        {
          "name": "ticketPayer",
          "writable": true
        },
        {
          "name": "record",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "recognizeRule",
      "discriminator": [
        110,
        82,
        130,
        100,
        102,
        33,
        247,
        131
      ],
      "accounts": [
        {
          "name": "collection"
        },
        {
          "name": "rule"
        },
        {
          "name": "recognition",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  111,
                  103,
                  110,
                  105,
                  122,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              },
              {
                "kind": "account",
                "path": "rule"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "collection"
          ]
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "redeemClaim",
      "discriminator": [
        136,
        107,
        133,
        4,
        176,
        107,
        153,
        239
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "claimNullifier",
          "docs": [
            "One-use: second redemption of the same entitlement fails on this init."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.cnf"
              }
            ]
          }
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "claimArgs"
            }
          }
        }
      ]
    },
    {
      "name": "reenterPrivate",
      "discriminator": [
        50,
        65,
        185,
        61,
        189,
        132,
        40,
        52
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "collection"
        },
        {
          "name": "schema",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  99,
                  104,
                  101,
                  109,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              },
              {
                "kind": "arg",
                "path": "args.schema_index"
              }
            ]
          }
        },
        {
          "name": "exportRecord",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  101,
                  120,
                  112,
                  111,
                  114,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              },
              {
                "kind": "account",
                "path": "export_record.asset_id",
                "account": "exportRecord"
              }
            ]
          }
        },
        {
          "name": "mint",
          "writable": true
        },
        {
          "name": "holderToken",
          "writable": true
        },
        {
          "name": "holder",
          "signer": true
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "reenterArgs"
            }
          }
        }
      ]
    },
    {
      "name": "refundSeat",
      "discriminator": [
        129,
        180,
        63,
        255,
        27,
        159,
        213,
        234
      ],
      "accounts": [
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "refundRecord",
          "writable": true
        },
        {
          "name": "payout",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "seat",
          "type": "u8"
        }
      ]
    },
    {
      "name": "registerRule",
      "discriminator": [
        255,
        251,
        98,
        18,
        227,
        84,
        208,
        8
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "rule",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  117,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "authority"
              },
              {
                "kind": "arg",
                "path": "name"
              },
              {
                "kind": "arg",
                "path": "version"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "name",
          "type": {
            "array": [
              "u8",
              16
            ]
          }
        },
        {
          "name": "version",
          "type": "u16"
        },
        {
          "name": "p",
          "type": {
            "defined": {
              "name": "ruleParams"
            }
          }
        }
      ]
    },
    {
      "name": "registerSchema",
      "discriminator": [
        177,
        252,
        118,
        252,
        113,
        195,
        220,
        14
      ],
      "accounts": [
        {
          "name": "collection",
          "writable": true
        },
        {
          "name": "schema",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  99,
                  104,
                  101,
                  109,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              },
              {
                "kind": "account",
                "path": "collection.schema_count",
                "account": "collection"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "collection"
          ]
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "fields",
          "type": {
            "array": [
              {
                "defined": {
                  "name": "fieldSpec"
                }
              },
              12
            ]
          }
        },
        {
          "name": "upgradeAuthority",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "registerWrap",
      "discriminator": [
        230,
        135,
        8,
        20,
        183,
        244,
        183,
        31
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "collection",
          "writable": true
        },
        {
          "name": "wrap",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  114,
                  97,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              }
            ]
          }
        },
        {
          "name": "coreCollection"
        },
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "collection"
          ]
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "releaseUse",
      "discriminator": [
        250,
        225,
        90,
        182,
        151,
        54,
        89,
        198
      ],
      "accounts": [
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "auth",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  97,
                  117,
                  116,
                  104
                ]
              },
              {
                "kind": "account",
                "path": "auth.id",
                "account": "authRecord"
              }
            ]
          }
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "caller",
          "signer": true
        }
      ],
      "args": []
    },
    {
      "name": "sealCore",
      "discriminator": [
        31,
        69,
        103,
        105,
        185,
        186,
        194,
        183
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "collection"
        },
        {
          "name": "schema",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  99,
                  104,
                  101,
                  109,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              },
              {
                "kind": "arg",
                "path": "args.schema_index"
              }
            ]
          }
        },
        {
          "name": "wrap",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  114,
                  97,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              }
            ]
          }
        },
        {
          "name": "sealRecord",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "coreAsset"
              }
            ]
          }
        },
        {
          "name": "coreAsset",
          "writable": true
        },
        {
          "name": "coreCollection"
        },
        {
          "name": "vault",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  114,
                  101,
                  95,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "owner",
          "docs": [
            "The asset's current public owner."
          ],
          "signer": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "coreProgram",
          "address": "CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "sealArgs"
            }
          }
        }
      ]
    },
    {
      "name": "setAuthorities",
      "discriminator": [
        124,
        254,
        44,
        240,
        197,
        70,
        190,
        107
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        },
        {
          "name": "programData",
          "docs": [
            "Needed only when `authority` is the upgrade authority rather than the current admin."
          ],
          "optional": true
        }
      ],
      "args": [
        {
          "name": "admin",
          "type": "pubkey"
        },
        {
          "name": "treasury",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "setMinVerifierVersion",
      "discriminator": [
        220,
        110,
        205,
        83,
        81,
        212,
        113,
        184
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        }
      ],
      "args": [
        {
          "name": "v",
          "type": "u16"
        }
      ]
    },
    {
      "name": "setMinter",
      "discriminator": [
        13,
        170,
        92,
        172,
        137,
        194,
        39,
        2
      ],
      "accounts": [
        {
          "name": "collection",
          "writable": true
        },
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "collection"
          ]
        }
      ],
      "args": [
        {
          "name": "minter",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "setPaused",
      "discriminator": [
        91,
        60,
        125,
        192,
        176,
        225,
        166,
        218
      ],
      "accounts": [
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        }
      ],
      "args": [
        {
          "name": "paused",
          "type": "bool"
        }
      ]
    },
    {
      "name": "setPool",
      "discriminator": [
        119,
        30,
        14,
        180,
        115,
        225,
        167,
        238
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  111,
                  108
                ]
              }
            ]
          }
        },
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        }
      ],
      "args": [
        {
          "name": "p",
          "type": {
            "defined": {
              "name": "poolParams"
            }
          }
        }
      ]
    },
    {
      "name": "settleAuction",
      "discriminator": [
        246,
        196,
        183,
        98,
        222,
        139,
        46,
        133
      ],
      "accounts": [
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "bid",
          "writable": true
        },
        {
          "name": "bidder",
          "writable": true
        },
        {
          "name": "seller",
          "writable": true
        },
        {
          "name": "treasury",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "settleSession",
      "discriminator": [
        156,
        20,
        180,
        117,
        117,
        85,
        225,
        128
      ],
      "accounts": [
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "treasury",
          "writable": true
        },
        {
          "name": "payout0",
          "writable": true
        },
        {
          "name": "payout1",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "shieldDeposit",
      "discriminator": [
        197,
        58,
        196,
        180,
        224,
        142,
        178,
        40
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  111,
                  108
                ]
              }
            ]
          }
        },
        {
          "name": "depositor",
          "docs": [
            "Public wallet the SOL comes from. This is the one place a wallet meets the pool on the way in."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "screener",
          "docs": [
            "Required when the pool has a screener configured."
          ],
          "signer": true,
          "optional": true
        },
        {
          "name": "rec0",
          "writable": true,
          "optional": true
        },
        {
          "name": "rec1",
          "writable": true,
          "optional": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "vArgs"
            }
          }
        },
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "shieldTicket",
      "discriminator": [
        4,
        106,
        55,
        5,
        231,
        157,
        117,
        119
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  111,
                  108
                ]
              }
            ]
          }
        },
        {
          "name": "ticket",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  105,
                  99,
                  107,
                  101,
                  116
                ]
              },
              {
                "kind": "arg",
                "path": "t.target"
              },
              {
                "kind": "arg",
                "path": "t.bind"
              }
            ]
          }
        },
        {
          "name": "nf0",
          "writable": true,
          "optional": true
        },
        {
          "name": "nf1",
          "writable": true,
          "optional": true
        },
        {
          "name": "rec0",
          "docs": [
            "Change note record."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "rec1",
          "writable": true,
          "optional": true
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "vArgs"
            }
          }
        },
        {
          "name": "t",
          "type": {
            "defined": {
              "name": "ticketTerms"
            }
          }
        }
      ]
    },
    {
      "name": "shieldTransfer",
      "discriminator": [
        99,
        3,
        171,
        171,
        56,
        23,
        69,
        227
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nf0",
          "writable": true,
          "optional": true
        },
        {
          "name": "nf1",
          "writable": true,
          "optional": true
        },
        {
          "name": "rec0",
          "writable": true,
          "optional": true
        },
        {
          "name": "rec1",
          "writable": true,
          "optional": true
        },
        {
          "name": "payer",
          "docs": [
            "Relayer. Not bound by the proof and never the owner."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "vArgs"
            }
          }
        }
      ]
    },
    {
      "name": "shieldWithdraw",
      "discriminator": [
        130,
        198,
        163,
        95,
        23,
        64,
        116,
        214
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "pool",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  111,
                  111,
                  108
                ]
              }
            ]
          }
        },
        {
          "name": "nf0",
          "writable": true,
          "optional": true
        },
        {
          "name": "nf1",
          "writable": true,
          "optional": true
        },
        {
          "name": "rec0",
          "docs": [
            "Change note record."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "rec1",
          "writable": true,
          "optional": true
        },
        {
          "name": "recipient",
          "writable": true
        },
        {
          "name": "payer",
          "docs": [
            "Relayer; receives `fee`, bound by the proof's context."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "vArgs"
            }
          }
        },
        {
          "name": "amount",
          "type": "u64"
        },
        {
          "name": "fee",
          "type": "u64"
        }
      ]
    },
    {
      "name": "submitProvenBid",
      "discriminator": [
        28,
        148,
        83,
        115,
        241,
        70,
        107,
        36
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "bid",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  105,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "session"
              },
              {
                "kind": "account",
                "path": "session.bids",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "record"
        },
        {
          "name": "rule",
          "docs": [
            "The session's rule: decides whether bids must be proven."
          ]
        },
        {
          "name": "bidder",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "payer",
          "docs": [
            "Pays the bid account rent. With a ticket the ticket reimburses it."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "funder",
          "docs": [
            "Public wallet that funds the deposit. Omit it to fund from a shielded `ticket`."
          ],
          "writable": true,
          "signer": true,
          "optional": true
        },
        {
          "name": "ticket",
          "docs": [
            "Shielded deposit: Ticket for (session, bind_bid(record, bidder, deposit)) holding deposit + bid rent."
          ],
          "writable": true,
          "optional": true
        }
      ],
      "args": [
        {
          "name": "deposit",
          "type": "u64"
        },
        {
          "name": "pk",
          "type": {
            "array": [
              {
                "array": [
                  "u8",
                  32
                ]
              },
              2
            ]
          }
        },
        {
          "name": "proof",
          "type": {
            "defined": {
              "name": "proof"
            }
          }
        }
      ]
    },
    {
      "name": "submitSealedBid",
      "discriminator": [
        8,
        44,
        54,
        67,
        60,
        62,
        229,
        117
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "session",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  115,
                  115,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "session.id",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "bid",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  105,
                  100
                ]
              },
              {
                "kind": "account",
                "path": "session"
              },
              {
                "kind": "account",
                "path": "session.bids",
                "account": "session"
              }
            ]
          }
        },
        {
          "name": "record"
        },
        {
          "name": "rule",
          "docs": [
            "The session's rule: decides whether bids must be proven."
          ]
        },
        {
          "name": "bidder",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        },
        {
          "name": "payer",
          "docs": [
            "Pays the bid account rent. With a ticket the ticket reimburses it."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "funder",
          "docs": [
            "Public wallet that funds the deposit. Omit it to fund from a shielded `ticket`."
          ],
          "writable": true,
          "signer": true,
          "optional": true
        },
        {
          "name": "ticket",
          "docs": [
            "Shielded deposit: Ticket for (session, bind_bid(record, bidder, deposit)) holding deposit + bid rent."
          ],
          "writable": true,
          "optional": true
        }
      ],
      "args": [
        {
          "name": "deposit",
          "type": "u64"
        }
      ]
    },
    {
      "name": "transferPrivate",
      "discriminator": [
        8,
        138,
        216,
        149,
        36,
        40,
        49,
        164
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nullifier",
          "docs": [
            "Spent marker for the consumed note. A double spend fails on this init."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.nf"
              }
            ]
          }
        },
        {
          "name": "record",
          "writable": true
        },
        {
          "name": "payer",
          "docs": [
            "Fee payer / relayer. Not bound by the proof and never the owner's identity key."
          ],
          "writable": true,
          "signer": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        }
      ]
    },
    {
      "name": "unsealCore",
      "discriminator": [
        204,
        18,
        96,
        133,
        51,
        124,
        142,
        146
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "tree",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  101,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "nullifier",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  102
                ]
              },
              {
                "kind": "arg",
                "path": "args.nf"
              }
            ]
          }
        },
        {
          "name": "collection"
        },
        {
          "name": "wrap",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  119,
                  114,
                  97,
                  112
                ]
              },
              {
                "kind": "account",
                "path": "collection"
              }
            ]
          }
        },
        {
          "name": "sealRecord",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108
                ]
              },
              {
                "kind": "account",
                "path": "coreAsset"
              }
            ]
          }
        },
        {
          "name": "coreAsset",
          "writable": true
        },
        {
          "name": "coreCollection"
        },
        {
          "name": "vault",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  114,
                  101,
                  95,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              }
            ]
          }
        },
        {
          "name": "recipient"
        },
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "coreProgram",
          "address": "CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "args",
          "type": {
            "defined": {
              "name": "spendArgs"
            }
          }
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "authRecord",
      "discriminator": [
        76,
        144,
        164,
        194,
        118,
        136,
        121,
        90
      ]
    },
    {
      "name": "bid",
      "discriminator": [
        143,
        246,
        48,
        245,
        42,
        145,
        180,
        88
      ]
    },
    {
      "name": "collection",
      "discriminator": [
        48,
        160,
        232,
        205,
        191,
        207,
        26,
        141
      ]
    },
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "dataRecord",
      "discriminator": [
        51,
        30,
        73,
        146,
        52,
        76,
        80,
        152
      ]
    },
    {
      "name": "disclosure",
      "discriminator": [
        29,
        165,
        1,
        230,
        237,
        219,
        131,
        139
      ]
    },
    {
      "name": "exportRecord",
      "discriminator": [
        94,
        165,
        232,
        198,
        116,
        41,
        220,
        244
      ]
    },
    {
      "name": "inbox",
      "discriminator": [
        41,
        120,
        76,
        139,
        162,
        162,
        166,
        244
      ]
    },
    {
      "name": "listing",
      "discriminator": [
        218,
        32,
        50,
        73,
        43,
        134,
        26,
        58
      ]
    },
    {
      "name": "marker",
      "discriminator": [
        190,
        81,
        208,
        182,
        158,
        86,
        51,
        154
      ]
    },
    {
      "name": "noteTree",
      "discriminator": [
        163,
        196,
        164,
        169,
        176,
        98,
        32,
        121
      ]
    },
    {
      "name": "offer",
      "discriminator": [
        215,
        88,
        60,
        71,
        170,
        162,
        73,
        229
      ]
    },
    {
      "name": "recognition",
      "discriminator": [
        76,
        251,
        229,
        233,
        37,
        218,
        0,
        218
      ]
    },
    {
      "name": "rule",
      "discriminator": [
        82,
        10,
        53,
        40,
        250,
        61,
        143,
        130
      ]
    },
    {
      "name": "schema",
      "discriminator": [
        197,
        41,
        118,
        109,
        215,
        189,
        52,
        105
      ]
    },
    {
      "name": "sealRecord",
      "discriminator": [
        30,
        155,
        193,
        36,
        226,
        22,
        66,
        121
      ]
    },
    {
      "name": "session",
      "discriminator": [
        243,
        81,
        72,
        115,
        214,
        188,
        72,
        144
      ]
    },
    {
      "name": "shieldPool",
      "discriminator": [
        231,
        111,
        148,
        23,
        210,
        87,
        153,
        10
      ]
    },
    {
      "name": "ticket",
      "discriminator": [
        41,
        228,
        24,
        165,
        78,
        90,
        235,
        200
      ]
    },
    {
      "name": "wrapConfig",
      "discriminator": [
        206,
        124,
        54,
        185,
        4,
        69,
        228,
        116
      ]
    }
  ],
  "events": [
    {
      "name": "authoritiesSet",
      "discriminator": [
        19,
        70,
        118,
        88,
        8,
        9,
        226,
        144
      ]
    },
    {
      "name": "computationQueued",
      "discriminator": [
        243,
        182,
        17,
        111,
        92,
        29,
        135,
        44
      ]
    },
    {
      "name": "leafInserted",
      "discriminator": [
        89,
        243,
        212,
        8,
        215,
        191,
        187,
        152
      ]
    },
    {
      "name": "poolParamsSet",
      "discriminator": [
        8,
        63,
        125,
        114,
        226,
        116,
        155,
        90
      ]
    },
    {
      "name": "resultApplied",
      "discriminator": [
        168,
        155,
        189,
        134,
        67,
        197,
        36,
        226
      ]
    },
    {
      "name": "valueMinted",
      "discriminator": [
        238,
        46,
        159,
        101,
        66,
        16,
        238,
        34
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "paused",
      "msg": "protocol is paused"
    },
    {
      "code": 6001,
      "name": "unauthorised",
      "msg": "unauthorised signer"
    },
    {
      "code": 6002,
      "name": "invalidProof",
      "msg": "invalid proof"
    },
    {
      "code": 6003,
      "name": "verifierVersion",
      "msg": "verifier version not accepted"
    },
    {
      "code": 6004,
      "name": "fieldRange",
      "msg": "public input out of field range"
    },
    {
      "code": 6005,
      "name": "unknownRoot",
      "msg": "unknown or expired merkle root"
    },
    {
      "code": 6006,
      "name": "treeFull",
      "msg": "note tree is full"
    },
    {
      "code": 6007,
      "name": "poseidon",
      "msg": "poseidon syscall failed"
    },
    {
      "code": 6008,
      "name": "supplyExhausted",
      "msg": "collection supply exhausted"
    },
    {
      "code": 6009,
      "name": "schemaMismatch",
      "msg": "schema does not belong to collection"
    },
    {
      "code": 6010,
      "name": "policyMismatch",
      "msg": "policy hash mismatch"
    },
    {
      "code": 6011,
      "name": "recordState",
      "msg": "record is not in the expected state"
    },
    {
      "code": 6012,
      "name": "payloadTooLarge",
      "msg": "record payload too large"
    },
    {
      "code": 6013,
      "name": "payloadMismatch",
      "msg": "record payload hash mismatch"
    },
    {
      "code": 6014,
      "name": "invalidActionInput",
      "msg": "invalid public input for this action"
    },
    {
      "code": 6015,
      "name": "notEligible",
      "msg": "collection not eligible for this rule"
    },
    {
      "code": 6016,
      "name": "notRecognised",
      "msg": "rule is not recognised by the collection"
    },
    {
      "code": 6017,
      "name": "sessionState",
      "msg": "session is not in the required state"
    },
    {
      "code": 6018,
      "name": "deadlinePassed",
      "msg": "deadline has passed"
    },
    {
      "code": 6019,
      "name": "deadlineNotPassed",
      "msg": "deadline has not passed"
    },
    {
      "code": 6020,
      "name": "sessionFull",
      "msg": "session is full"
    },
    {
      "code": 6021,
      "name": "invalidSeat",
      "msg": "invalid seat"
    },
    {
      "code": 6022,
      "name": "invalidTerms",
      "msg": "invalid session terms"
    },
    {
      "code": 6023,
      "name": "resultMismatch",
      "msg": "result does not match session"
    },
    {
      "code": 6024,
      "name": "alreadyDone",
      "msg": "already settled or refunded"
    },
    {
      "code": 6025,
      "name": "offerState",
      "msg": "offer is not open"
    },
    {
      "code": 6026,
      "name": "wrongBuyer",
      "msg": "offer restricted to another buyer"
    },
    {
      "code": 6027,
      "name": "overflow",
      "msg": "arithmetic overflow"
    },
    {
      "code": 6028,
      "name": "exportDisabled",
      "msg": "export disabled for collection"
    },
    {
      "code": 6029,
      "name": "invalidSchema",
      "msg": "invalid schema definition"
    },
    {
      "code": 6030,
      "name": "invalidRule",
      "msg": "invalid rule definition"
    },
    {
      "code": 6031,
      "name": "authState",
      "msg": "authorisation is not active"
    },
    {
      "code": 6032,
      "name": "invalidBid",
      "msg": "bid invalid"
    },
    {
      "code": 6033,
      "name": "providerUnsupported",
      "msg": "provider kind not supported by this build"
    },
    {
      "code": 6034,
      "name": "poolLimit",
      "msg": "amount exceeds the shielded pool limit"
    },
    {
      "code": 6035,
      "name": "screenerRequired",
      "msg": "deposit screening signature missing"
    },
    {
      "code": 6036,
      "name": "ticketMismatch",
      "msg": "ticket does not match this action"
    },
    {
      "code": 6037,
      "name": "noFunding",
      "msg": "no funding source: pass a signing wallet or a ticket"
    },
    {
      "code": 6038,
      "name": "nothingToClaim",
      "msg": "nothing to claim"
    },
    {
      "code": 6039,
      "name": "alreadySealed",
      "msg": "asset is already sealed"
    },
    {
      "code": 6040,
      "name": "notSealed",
      "msg": "asset is not sealed"
    },
    {
      "code": 6041,
      "name": "notCoreAsset",
      "msg": "not a Metaplex Core asset"
    },
    {
      "code": 6042,
      "name": "wrongCoreCollection",
      "msg": "asset is not in the wrapped Core collection"
    },
    {
      "code": 6043,
      "name": "proofRequired",
      "msg": "this auction requires proven bids and results"
    },
    {
      "code": 6044,
      "name": "tooManyBids",
      "msg": "proven auction is full"
    },
    {
      "code": 6045,
      "name": "wrongExecutorKey",
      "msg": "executor key does not match the rule"
    },
    {
      "code": 6046,
      "name": "alreadyDecided",
      "msg": "auction already decided; waiting for the winner's claim"
    },
    {
      "code": 6047,
      "name": "notDecided",
      "msg": "auction not decided yet"
    }
  ],
  "types": [
    {
      "name": "attestParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "app",
            "type": "pubkey"
          },
          {
            "name": "actionTag",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "expiry",
            "type": "i64"
          },
          {
            "name": "lease",
            "docs": [
              "true: asset stays locked (no transfer possible) until expiry or revocation."
            ],
            "type": "bool"
          },
          {
            "name": "revokeKey",
            "type": "pubkey"
          },
          {
            "name": "predSel",
            "type": "u8"
          },
          {
            "name": "predMin",
            "type": "u64"
          },
          {
            "name": "scope",
            "docs": [
              "Context-nullifier scope (zero = no per-asset replay limit)."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "ctxNf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "authRecord",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "state",
            "type": "u8"
          },
          {
            "name": "app",
            "type": "pubkey"
          },
          {
            "name": "actionTag",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "predSel",
            "type": "u8"
          },
          {
            "name": "predMin",
            "type": "u64"
          },
          {
            "name": "expiry",
            "type": "i64"
          },
          {
            "name": "revokeKey",
            "type": "pubkey"
          },
          {
            "name": "refundCm",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "refundRecord",
            "type": "pubkey"
          },
          {
            "name": "scope",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "ctxNf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "authoritiesSet",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "treasury",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "bid",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "session",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u32"
          },
          {
            "name": "bidder",
            "type": "pubkey"
          },
          {
            "name": "deposit",
            "type": "u64"
          },
          {
            "name": "record",
            "type": "pubkey"
          },
          {
            "name": "recordHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "placedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "claimArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifierVersion",
            "type": "u16"
          },
          {
            "name": "proof",
            "type": {
              "defined": {
                "name": "proof"
              }
            }
          },
          {
            "name": "root",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "cnf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "out",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "collection",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "minter",
            "docs": [
              "Optional delegated issuance key (Pubkey::default() = none)."
            ],
            "type": "pubkey"
          },
          {
            "name": "nonce",
            "type": "u64"
          },
          {
            "name": "collectionId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "policyHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "ownerWriteMask",
            "type": "u8"
          },
          {
            "name": "discloseMask",
            "type": "u8"
          },
          {
            "name": "policyVersion",
            "type": "u32"
          },
          {
            "name": "maxSupply",
            "type": "u64"
          },
          {
            "name": "minted",
            "type": "u64"
          },
          {
            "name": "entitlements",
            "type": "u64"
          },
          {
            "name": "claimed",
            "type": "u64"
          },
          {
            "name": "schemaCount",
            "type": "u32"
          },
          {
            "name": "exportEnabled",
            "type": "bool"
          },
          {
            "name": "name",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "uri",
            "docs": [
              "Public, collection-level metadata (artwork/common metadata). Never per-asset."
            ],
            "type": {
              "array": [
                "u8",
                96
              ]
            }
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "collectionParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "name",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "uri",
            "type": {
              "array": [
                "u8",
                96
              ]
            }
          },
          {
            "name": "maxSupply",
            "type": "u64"
          },
          {
            "name": "ownerWriteMask",
            "type": "u8"
          },
          {
            "name": "discloseMask",
            "type": "u8"
          },
          {
            "name": "exportEnabled",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "computationQueued",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "session",
            "type": "pubkey"
          },
          {
            "name": "jobHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "computationId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "config",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "domain",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "chainTag",
            "type": "u64"
          },
          {
            "name": "treasury",
            "type": "pubkey"
          },
          {
            "name": "feeBps",
            "type": "u16"
          },
          {
            "name": "paused",
            "type": "bool"
          },
          {
            "name": "minVerifierVersion",
            "docs": [
              "Lowest verifier (VK bundle) version accepted; the build's VERIFIER_VERSION must be >= this."
            ],
            "type": "u16"
          },
          {
            "name": "allowTestProviders",
            "docs": [
              "Test-only providers (local executor) may be registered. MUST be false on value-bearing clusters."
            ],
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "dataRecord",
      "docs": [
        "Encrypted data written on-chain. Lives at a fresh random address per record so an asset is never",
        "identified by a persistent account. `payload` is opaque ciphertext (see docs/ENCRYPTION.md)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "status",
            "type": "u8"
          },
          {
            "name": "uploader",
            "type": "pubkey"
          },
          {
            "name": "payloadHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "cm",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "leafIndex",
            "type": "u64"
          },
          {
            "name": "createdSlot",
            "type": "u64"
          },
          {
            "name": "payload",
            "type": "bytes"
          }
        ]
      }
    },
    {
      "name": "disclosure",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "audience",
            "type": "pubkey"
          },
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "mask",
            "type": "u8"
          },
          {
            "name": "values",
            "type": {
              "array": [
                "u64",
                6
              ]
            }
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "exportParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "assetId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "mask",
            "type": "u8"
          },
          {
            "name": "values",
            "type": {
              "array": [
                "u64",
                6
              ]
            }
          }
        ]
      }
    },
    {
      "name": "exportRecord",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "assetId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "state",
            "type": "u8"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "publicAsset",
            "type": "pubkey"
          },
          {
            "name": "mask",
            "type": "u8"
          },
          {
            "name": "values",
            "type": {
              "array": [
                "u64",
                6
              ]
            }
          },
          {
            "name": "exportedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "fieldSpec",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "name",
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "class",
            "type": "u8"
          },
          {
            "name": "size",
            "docs": [
              "Encoded size in bytes of the plaintext value (1..=8; values are u64 in the commitment)."
            ],
            "type": "u8"
          },
          {
            "name": "writer",
            "type": "u8"
          },
          {
            "name": "disclosable",
            "type": "bool"
          },
          {
            "name": "revealRuleKind",
            "docs": [
              "For SEALED fields: the rule kind whose verified result may reveal it (0 = never)."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "inbox",
      "docs": [
        "Payout address for a shielded owner. Program-owned, derived from a one-time shielded key, so it can be",
        "used as any payout / refund destination; its lamports can only leave by becoming a note for owner_pk."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "ownerPk",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "claims",
            "type": "u64"
          },
          {
            "name": "claimed",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "leafInserted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "cm",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "index",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "listing",
      "docs": [
        "Public record of a revealed auction listing: which asset (by id) sits in seat 0 of `session`."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "session",
            "type": "pubkey"
          },
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "assetId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "marker",
      "docs": [
        "Existence-only markers: issuance marker, nullifier, claim nullifier, context nullifier."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "slot",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "mintArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifierVersion",
            "type": "u16"
          },
          {
            "name": "proof",
            "type": {
              "defined": {
                "name": "proof"
              }
            }
          },
          {
            "name": "schemaIndex",
            "type": "u32"
          },
          {
            "name": "marker",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "leaf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "kind",
            "docs": [
              "0 = private note to recipient, 1 = claimable entitlement."
            ],
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "noteTree",
      "serialization": "bytemuck",
      "repr": {
        "kind": "c"
      },
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "nextIndex",
            "type": "u64"
          },
          {
            "name": "rootIndex",
            "type": "u64"
          },
          {
            "name": "roots",
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                64
              ]
            }
          },
          {
            "name": "filled",
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                20
              ]
            }
          },
          {
            "name": "zeros",
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                21
              ]
            }
          }
        ]
      }
    },
    {
      "name": "offer",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "state",
            "type": "u8"
          },
          {
            "name": "sellerPayout",
            "type": "pubkey"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "expiry",
            "type": "i64"
          },
          {
            "name": "feeBps",
            "type": "u16"
          },
          {
            "name": "treasury",
            "type": "pubkey"
          },
          {
            "name": "outA",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "recA",
            "type": "pubkey"
          },
          {
            "name": "outB",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "recB",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "offerTerms",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "buyer",
            "type": "pubkey"
          },
          {
            "name": "expiry",
            "type": "i64"
          },
          {
            "name": "sellerPayout",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "poolParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "maxDeposit",
            "type": "u64"
          },
          {
            "name": "maxWithdraw",
            "type": "u64"
          },
          {
            "name": "tvlCap",
            "type": "u64"
          },
          {
            "name": "screener",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "poolParamsSet",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "maxDeposit",
            "type": "u64"
          },
          {
            "name": "maxWithdraw",
            "type": "u64"
          },
          {
            "name": "tvlCap",
            "type": "u64"
          },
          {
            "name": "screener",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "proof",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "a",
            "type": {
              "array": [
                "u8",
                64
              ]
            }
          },
          {
            "name": "b",
            "type": {
              "array": [
                "u8",
                128
              ]
            }
          },
          {
            "name": "c",
            "type": {
              "array": [
                "u8",
                64
              ]
            }
          }
        ]
      }
    },
    {
      "name": "recognition",
      "docs": [
        "Collection authority's explicit permission for another studio's rule to use its assets."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "rule",
            "type": "pubkey"
          },
          {
            "name": "grantedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "reenterArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifierVersion",
            "type": "u16"
          },
          {
            "name": "proof",
            "type": {
              "defined": {
                "name": "proof"
              }
            }
          },
          {
            "name": "schemaIndex",
            "type": "u32"
          },
          {
            "name": "leaf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "resultApplied",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "session",
            "type": "pubkey"
          },
          {
            "name": "outcome",
            "type": "u8"
          },
          {
            "name": "resultHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "rule",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "name",
            "type": {
              "array": [
                "u8",
                16
              ]
            }
          },
          {
            "name": "version",
            "type": "u16"
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "providerKind",
            "type": "u8"
          },
          {
            "name": "provider",
            "docs": [
              "Key that authenticates results (local executor signer, or the provider's callback authority)."
            ],
            "type": "pubkey"
          },
          {
            "name": "computationId",
            "docs": [
              "Identity of the confidential computation (hash of its definition / Arcium comp-def)."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "maxPlayers",
            "type": "u8"
          },
          {
            "name": "mutates",
            "type": "bool"
          },
          {
            "name": "randomness",
            "docs": [
              "0 = no randomness, 1 = provider randomness after input lock."
            ],
            "type": "u8"
          },
          {
            "name": "eligible",
            "type": {
              "array": [
                "pubkey",
                4
              ]
            }
          },
          {
            "name": "nEligible",
            "type": "u8"
          },
          {
            "name": "outputSchema",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "active",
            "type": "bool"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "ruleParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "providerKind",
            "type": "u8"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "computationId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "maxPlayers",
            "type": "u8"
          },
          {
            "name": "mutates",
            "type": "bool"
          },
          {
            "name": "randomness",
            "type": "u8"
          },
          {
            "name": "eligible",
            "type": {
              "vec": "pubkey"
            }
          },
          {
            "name": "outputSchema",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "schema",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u32"
          },
          {
            "name": "fields",
            "docs": [
              "Slots 0..6 are committed in owner_commit; slots 6..12 in rule_commit."
            ],
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "fieldSpec"
                  }
                },
                12
              ]
            }
          },
          {
            "name": "upgradeAuthority",
            "docs": [
              "Authority allowed to register a successor schema version (cannot alter this one)."
            ],
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "sealArgs",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifierVersion",
            "type": "u16"
          },
          {
            "name": "proof",
            "type": {
              "defined": {
                "name": "proof"
              }
            }
          },
          {
            "name": "schemaIndex",
            "type": "u32"
          },
          {
            "name": "leaf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "sealRecord",
      "docs": [
        "Per Core asset: whether it is currently held by the vault for a private note. Public by design: the asset",
        "moved into the vault in a public transaction. Who holds the note is not recorded."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "coreAsset",
            "type": "pubkey"
          },
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "state",
            "docs": [
              "0 never sealed, 1 SEALED, 2 UNSEALED, 3 SEIZED (left the vault without an unseal)."
            ],
            "type": "u8"
          },
          {
            "name": "seals",
            "type": "u32"
          },
          {
            "name": "changedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "seat",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "joined",
            "type": "bool"
          },
          {
            "name": "payout",
            "type": "pubkey"
          },
          {
            "name": "refundCm",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "refundRecord",
            "type": "pubkey"
          },
          {
            "name": "inputRecord",
            "type": "pubkey"
          },
          {
            "name": "provBind",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "stakePaid",
            "type": "u64"
          },
          {
            "name": "resultCm",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "done",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "session",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "kind",
            "type": "u8"
          },
          {
            "name": "state",
            "type": "u8"
          },
          {
            "name": "endReason",
            "type": "u8"
          },
          {
            "name": "rule",
            "type": "pubkey"
          },
          {
            "name": "provider",
            "type": "pubkey"
          },
          {
            "name": "computationId",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "stake",
            "docs": [
              "Game: stake per seat. Auction: reserve price."
            ],
            "type": "u64"
          },
          {
            "name": "minDeposit",
            "type": "u64"
          },
          {
            "name": "feeBps",
            "type": "u16"
          },
          {
            "name": "treasury",
            "type": "pubkey"
          },
          {
            "name": "joinDeadline",
            "type": "i64"
          },
          {
            "name": "computeDeadline",
            "type": "i64"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "queuedAt",
            "type": "i64"
          },
          {
            "name": "termsHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "jobHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "nSeats",
            "type": "u8"
          },
          {
            "name": "joined",
            "type": "u8"
          },
          {
            "name": "seats",
            "type": {
              "array": [
                {
                  "defined": {
                    "name": "seat"
                  }
                },
                2
              ]
            }
          },
          {
            "name": "bids",
            "type": "u32"
          },
          {
            "name": "outcome",
            "type": "u8"
          },
          {
            "name": "winBid",
            "type": "u32"
          },
          {
            "name": "price",
            "type": "u64"
          },
          {
            "name": "resultHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "pot",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "sessionTerms",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "stake",
            "docs": [
              "Game: stake per seat (lamports). Auction: reserve price."
            ],
            "type": "u64"
          },
          {
            "name": "minDeposit",
            "type": "u64"
          },
          {
            "name": "joinDeadline",
            "docs": [
              "Game: last moment to join. Auction: bid deadline."
            ],
            "type": "i64"
          },
          {
            "name": "computeDeadline",
            "docs": [
              "Last moment a result may be applied; after it, the session can only be refunded."
            ],
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "shieldPool",
      "docs": [
        "Shielded SOL pool. The account itself is the vault: every shielded lamport sits here, program-owned.",
        "Limits are guardrails, not privacy: 0 = disabled (max_deposit) or unlimited (max_withdraw, tvl_cap)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "maxDeposit",
            "type": "u64"
          },
          {
            "name": "maxWithdraw",
            "type": "u64"
          },
          {
            "name": "tvlCap",
            "type": "u64"
          },
          {
            "name": "screener",
            "docs": [
              "Optional deposit screening key (Pubkey::default() = none). When set, every deposit needs its signature."
            ],
            "type": "pubkey"
          },
          {
            "name": "deposited",
            "type": "u64"
          },
          {
            "name": "withdrawn",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "spendArgs",
      "docs": [
        "Wire arguments for any action backed by the SPEND circuit. Values that the program can derive",
        "(domain, ctx, revealed collection, predicate, disclosure, scope) are NOT sent; the program",
        "recomputes them so a relayer cannot alter them."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifierVersion",
            "type": "u16"
          },
          {
            "name": "proof",
            "type": {
              "defined": {
                "name": "proof"
              }
            }
          },
          {
            "name": "root",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "nf",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "outA",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "outB",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "provBind",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "wmask",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "ticket",
      "docs": [
        "SOL taken out of the pool by a proof and earmarked for exactly one action (target + bind).",
        "Consumed by that action, or turned back into a note for refund_pk after expiry."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "target",
            "type": "pubkey"
          },
          {
            "name": "bind",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "refundPk",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "expiry",
            "type": "i64"
          },
          {
            "name": "payer",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "ticketTerms",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "target",
            "type": "pubkey"
          },
          {
            "name": "bind",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "refundPk",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "expiry",
            "type": "i64"
          }
        ]
      }
    },
    {
      "name": "vArgs",
      "docs": [
        "Wire arguments for a VSPEND proof. pub_in, pub_out and ctx are derived by the program."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "verifierVersion",
            "type": "u16"
          },
          {
            "name": "proof",
            "type": {
              "defined": {
                "name": "proof"
              }
            }
          },
          {
            "name": "root",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "nf",
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                2
              ]
            }
          },
          {
            "name": "out",
            "type": {
              "array": [
                {
                  "array": [
                    "u8",
                    32
                  ]
                },
                2
              ]
            }
          }
        ]
      }
    },
    {
      "name": "valueMinted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "source",
            "type": "pubkey"
          },
          {
            "name": "ownerPk",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "cm",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "index",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "wrapConfig",
      "docs": [
        "A Nocturne collection that privately wraps one external Metaplex Core collection (see instructions/seal.rs)."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "collection",
            "type": "pubkey"
          },
          {
            "name": "coreCollection",
            "type": "pubkey"
          },
          {
            "name": "sealed",
            "docs": [
              "Seals ever performed / notes currently backed by a vaulted asset (public counters)."
            ],
            "type": "u64"
          },
          {
            "name": "live",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    }
  ]
};
