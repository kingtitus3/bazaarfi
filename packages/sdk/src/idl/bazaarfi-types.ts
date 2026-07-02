/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/bazaarfi.json`.
 */
export type Bazaarfi = {
  "address": "EmM2mjKXruMuSHWJmRiFZed9vypWn7oxL1CzgBws3Rhp",
  "metadata": {
    "name": "bazaarfi",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "BazaarFi: trustless any-asset-for-any-asset trading on Solana"
  },
  "instructions": [
    {
      "name": "acceptTrade",
      "docs": [
        "Atomic settlement: taker's assets to maker, escrow to taker, fee to",
        "treasury — all in one transaction, or nothing at all."
      ],
      "discriminator": [
        139,
        218,
        29,
        95,
        124,
        75,
        64,
        116
      ],
      "accounts": [
        {
          "name": "taker",
          "writable": true,
          "signer": true
        },
        {
          "name": "maker",
          "writable": true
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.maker",
                "account": "trade"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        },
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
          "name": "treasury",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "token2022Program",
          "address": "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "activateTrade",
      "docs": [
        "Verify full escrow and open the trade to takers."
      ],
      "discriminator": [
        33,
        29,
        135,
        125,
        56,
        200,
        216,
        86
      ],
      "accounts": [
        {
          "name": "maker",
          "signer": true,
          "relations": [
            "trade"
          ]
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        },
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
        }
      ],
      "args": []
    },
    {
      "name": "cancelTrade",
      "docs": [
        "Maker cancels; SOL escrow refunds immediately, tokens via `reclaim_token`."
      ],
      "discriminator": [
        124,
        66,
        91,
        59,
        175,
        107,
        208,
        120
      ],
      "accounts": [
        {
          "name": "maker",
          "writable": true,
          "signer": true,
          "relations": [
            "trade"
          ]
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "closeTrade",
      "docs": [
        "Close a settled/emptied trade account and recover rent."
      ],
      "discriminator": [
        161,
        199,
        69,
        82,
        9,
        63,
        203,
        42
      ],
      "accounts": [
        {
          "name": "maker",
          "writable": true,
          "signer": true,
          "relations": [
            "trade"
          ]
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "createTrade",
      "docs": [
        "Create a trade with full give/receive manifests. Assets are escrowed",
        "afterwards via `deposit_sol` / `deposit_token`."
      ],
      "discriminator": [
        183,
        82,
        24,
        245,
        248,
        30,
        204,
        246
      ],
      "accounts": [
        {
          "name": "maker",
          "writable": true,
          "signer": true
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "arg",
                "path": "seed"
              }
            ]
          }
        },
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
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seed",
          "type": "u64"
        },
        {
          "name": "give",
          "type": {
            "vec": {
              "defined": {
                "name": "assetSpec"
              }
            }
          }
        },
        {
          "name": "receive",
          "type": {
            "vec": {
              "defined": {
                "name": "assetSpec"
              }
            }
          }
        },
        {
          "name": "expiresAt",
          "type": "i64"
        },
        {
          "name": "allowedTaker",
          "type": {
            "option": "pubkey"
          }
        },
        {
          "name": "counterTo",
          "type": {
            "option": "pubkey"
          }
        }
      ]
    },
    {
      "name": "depositSol",
      "docs": [
        "Escrow the SOL leg of the offer."
      ],
      "discriminator": [
        108,
        81,
        78,
        117,
        125,
        155,
        56,
        200
      ],
      "accounts": [
        {
          "name": "maker",
          "writable": true,
          "signer": true,
          "relations": [
            "trade"
          ]
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u16"
        }
      ]
    },
    {
      "name": "depositToken",
      "docs": [
        "Escrow one token/NFT leg of the offer into a trade-owned vault."
      ],
      "discriminator": [
        11,
        156,
        96,
        218,
        39,
        163,
        180,
        19
      ],
      "accounts": [
        {
          "name": "maker",
          "writable": true,
          "signer": true,
          "relations": [
            "trade"
          ]
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "makerAta",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "vaultAta",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "trade"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u16"
        }
      ]
    },
    {
      "name": "expireTrade",
      "docs": [
        "Permissionless crank that enforces the deadline on-chain."
      ],
      "discriminator": [
        239,
        159,
        231,
        250,
        222,
        50,
        57,
        202
      ],
      "accounts": [
        {
          "name": "cranker",
          "docs": [
            "Anyone may crank an expiry — it only enforces the on-chain deadline."
          ],
          "signer": true
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "trade.maker",
                "account": "trade"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        },
        {
          "name": "maker",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "initializeConfig",
      "docs": [
        "Bootstrap protocol config. Callable once, by the upgrade authority."
      ],
      "discriminator": [
        208,
        127,
        21,
        1,
        194,
        190,
        196,
        70
      ],
      "accounts": [
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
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
          "name": "programData"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "feeBps",
          "type": "u16"
        },
        {
          "name": "treasury",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "reclaimToken",
      "docs": [
        "Reclaim one escrowed token/NFT after cancel/expiry; closes the vault."
      ],
      "discriminator": [
        65,
        125,
        219,
        141,
        29,
        125,
        61,
        89
      ],
      "accounts": [
        {
          "name": "maker",
          "writable": true,
          "signer": true,
          "relations": [
            "trade"
          ]
        },
        {
          "name": "trade",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  116,
                  114,
                  97,
                  100,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "trade.seed",
                "account": "trade"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "makerAta",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "maker"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "vaultAta",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "trade"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u16"
        }
      ]
    },
    {
      "name": "updateConfig",
      "docs": [
        "Update fee, treasury, pause flag, or authority. Authority only."
      ],
      "discriminator": [
        29,
        158,
        252,
        191,
        10,
        83,
        219,
        99
      ],
      "accounts": [
        {
          "name": "authority",
          "signer": true,
          "relations": [
            "config"
          ]
        },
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
        }
      ],
      "args": [
        {
          "name": "feeBps",
          "type": {
            "option": "u16"
          }
        },
        {
          "name": "treasury",
          "type": {
            "option": "pubkey"
          }
        },
        {
          "name": "paused",
          "type": {
            "option": "bool"
          }
        },
        {
          "name": "newAuthority",
          "type": {
            "option": "pubkey"
          }
        }
      ]
    }
  ],
  "accounts": [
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
      "name": "trade",
      "discriminator": [
        132,
        139,
        123,
        31,
        157,
        196,
        244,
        190
      ]
    }
  ],
  "events": [
    {
      "name": "assetDeposited",
      "discriminator": [
        97,
        219,
        56,
        126,
        243,
        136,
        59,
        195
      ]
    },
    {
      "name": "tradeAccepted",
      "discriminator": [
        111,
        233,
        226,
        39,
        146,
        226,
        46,
        44
      ]
    },
    {
      "name": "tradeActivated",
      "discriminator": [
        200,
        175,
        76,
        38,
        140,
        37,
        110,
        207
      ]
    },
    {
      "name": "tradeCancelled",
      "discriminator": [
        228,
        218,
        59,
        27,
        43,
        158,
        22,
        227
      ]
    },
    {
      "name": "tradeCreated",
      "discriminator": [
        110,
        86,
        122,
        20,
        81,
        78,
        181,
        72
      ]
    },
    {
      "name": "tradeExpiredEvent",
      "discriminator": [
        246,
        69,
        201,
        234,
        72,
        158,
        176,
        190
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "invalidAssetCount",
      "msg": "Trade sides must contain between 1 and 16 assets"
    },
    {
      "code": 6001,
      "name": "zeroAmount",
      "msg": "Asset amounts must be greater than zero"
    },
    {
      "code": 6002,
      "name": "duplicateAsset",
      "msg": "Duplicate asset in trade side"
    },
    {
      "code": 6003,
      "name": "duplicateSol",
      "msg": "At most one SOL entry is allowed per trade side"
    },
    {
      "code": 6004,
      "name": "invalidExpiry",
      "msg": "Trade duration out of bounds (1 hour to 90 days)"
    },
    {
      "code": 6005,
      "name": "invalidStatus",
      "msg": "Trade is not in the required status for this action"
    },
    {
      "code": 6006,
      "name": "tradeExpired",
      "msg": "Trade has expired"
    },
    {
      "code": 6007,
      "name": "notExpiredYet",
      "msg": "Trade has not expired yet"
    },
    {
      "code": 6008,
      "name": "invalidAssetIndex",
      "msg": "Asset index out of bounds"
    },
    {
      "code": 6009,
      "name": "alreadyDeposited",
      "msg": "Asset already deposited"
    },
    {
      "code": 6010,
      "name": "assetMismatch",
      "msg": "Asset spec does not match the provided accounts"
    },
    {
      "code": 6011,
      "name": "incompleteEscrow",
      "msg": "Not all offered assets have been escrowed"
    },
    {
      "code": 6012,
      "name": "unauthorizedMaker",
      "msg": "Only the maker may perform this action"
    },
    {
      "code": 6013,
      "name": "unauthorizedTaker",
      "msg": "This trade is restricted to a specific taker"
    },
    {
      "code": 6014,
      "name": "selfTrade",
      "msg": "The maker cannot accept their own trade"
    },
    {
      "code": 6015,
      "name": "paused",
      "msg": "Protocol is paused"
    },
    {
      "code": 6016,
      "name": "feeTooHigh",
      "msg": "Fee exceeds the hard cap"
    },
    {
      "code": 6017,
      "name": "invalidTreasury",
      "msg": "Treasury account does not match config"
    },
    {
      "code": 6018,
      "name": "forbiddenMintExtension",
      "msg": "Mint uses a Token-2022 extension that is not supported"
    },
    {
      "code": 6019,
      "name": "notAnNft",
      "msg": "Mint is not a valid non-fungible (supply 1, decimals 0)"
    },
    {
      "code": 6020,
      "name": "invalidTokenAccount",
      "msg": "Token account does not match the expected associated token address"
    },
    {
      "code": 6021,
      "name": "invalidTokenProgram",
      "msg": "Token program does not match the mint owner"
    },
    {
      "code": 6022,
      "name": "invalidRemainingAccounts",
      "msg": "Wrong number of remaining accounts for this trade"
    },
    {
      "code": 6023,
      "name": "insufficientEscrow",
      "msg": "Escrow vault balance is insufficient"
    },
    {
      "code": 6024,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6025,
      "name": "escrowNotEmpty",
      "msg": "Escrow must be fully reclaimed before closing"
    },
    {
      "code": 6026,
      "name": "notUpgradeAuthority",
      "msg": "Signer is not the program upgrade authority"
    }
  ],
  "types": [
    {
      "name": "assetDeposited",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u16"
          },
          {
            "name": "asset",
            "type": {
              "defined": {
                "name": "assetSpec"
              }
            }
          }
        ]
      }
    },
    {
      "name": "assetSpec",
      "docs": [
        "A single asset inside a trade bundle.",
        "",
        "`Nft` is a Metaplex-style non-fungible: supply 1, decimals 0. `Spl` covers",
        "fungibles on both the classic Token program and Token-2022 (the executing",
        "token program is derived from the mint's owner at transfer time)."
      ],
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "sol",
            "fields": [
              {
                "name": "lamports",
                "type": "u64"
              }
            ]
          },
          {
            "name": "spl",
            "fields": [
              {
                "name": "mint",
                "type": "pubkey"
              },
              {
                "name": "amount",
                "type": "u64"
              }
            ]
          },
          {
            "name": "nft",
            "fields": [
              {
                "name": "mint",
                "type": "pubkey"
              }
            ]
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
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "treasury",
            "type": "pubkey"
          },
          {
            "name": "feeBps",
            "docs": [
              "Protocol fee in basis points, applied to SOL legs at settlement."
            ],
            "type": "u16"
          },
          {
            "name": "paused",
            "docs": [
              "Circuit breaker: blocks new trades and settlements, never withdrawals."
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
      "name": "trade",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "maker",
            "type": "pubkey"
          },
          {
            "name": "seed",
            "docs": [
              "Client-chosen seed so a maker can hold many trades."
            ],
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "tradeStatus"
              }
            }
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "expiresAt",
            "type": "i64"
          },
          {
            "name": "escrowedLamports",
            "docs": [
              "SOL currently escrowed in this account on top of rent."
            ],
            "type": "u64"
          },
          {
            "name": "allowedTaker",
            "docs": [
              "If set, only this wallet may accept (private trades / counter offers)."
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "counterTo",
            "docs": [
              "If this trade is a counter offer, the trade it responds to."
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "taker",
            "docs": [
              "The wallet that accepted the trade, once completed."
            ],
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "give",
            "type": {
              "vec": {
                "defined": {
                  "name": "assetSpec"
                }
              }
            }
          },
          {
            "name": "receive",
            "type": {
              "vec": {
                "defined": {
                  "name": "assetSpec"
                }
              }
            }
          },
          {
            "name": "deposited",
            "docs": [
              "Parallel to `give`: whether each offered asset has been escrowed."
            ],
            "type": {
              "vec": "bool"
            }
          }
        ]
      }
    },
    {
      "name": "tradeAccepted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "maker",
            "type": "pubkey"
          },
          {
            "name": "taker",
            "type": "pubkey"
          },
          {
            "name": "feeLamports",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "tradeActivated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "maker",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "tradeCancelled",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "maker",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "tradeCreated",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "maker",
            "type": "pubkey"
          },
          {
            "name": "seed",
            "type": "u64"
          },
          {
            "name": "give",
            "type": {
              "vec": {
                "defined": {
                  "name": "assetSpec"
                }
              }
            }
          },
          {
            "name": "receive",
            "type": {
              "vec": {
                "defined": {
                  "name": "assetSpec"
                }
              }
            }
          },
          {
            "name": "expiresAt",
            "type": "i64"
          },
          {
            "name": "allowedTaker",
            "type": {
              "option": "pubkey"
            }
          },
          {
            "name": "counterTo",
            "type": {
              "option": "pubkey"
            }
          }
        ]
      }
    },
    {
      "name": "tradeExpiredEvent",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "trade",
            "type": "pubkey"
          },
          {
            "name": "maker",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "tradeStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "initialized"
          },
          {
            "name": "active"
          },
          {
            "name": "completed"
          },
          {
            "name": "cancelled"
          },
          {
            "name": "expired"
          }
        ]
      }
    }
  ]
};
