use anchor_lang::prelude::*;

pub const MAX_ASSETS_PER_SIDE: usize = 16;
pub const MIN_TRADE_DURATION: i64 = 3_600; // 1 hour
pub const MAX_TRADE_DURATION: i64 = 90 * 24 * 3_600; // 90 days
pub const MAX_FEE_BPS: u16 = 500; // 5% hard cap, protects users from a hostile config

pub const TRADE_SEED: &[u8] = b"trade";
pub const CONFIG_SEED: &[u8] = b"config";

/// A single asset inside a trade bundle.
///
/// `Nft` is a Metaplex-style non-fungible: supply 1, decimals 0. `Spl` covers
/// fungibles on both the classic Token program and Token-2022 (the executing
/// token program is derived from the mint's owner at transfer time).
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum AssetSpec {
    Sol { lamports: u64 },
    Spl { mint: Pubkey, amount: u64 },
    Nft { mint: Pubkey },
}

impl AssetSpec {
    pub fn mint(&self) -> Option<Pubkey> {
        match self {
            AssetSpec::Sol { .. } => None,
            AssetSpec::Spl { mint, .. } => Some(*mint),
            AssetSpec::Nft { mint } => Some(*mint),
        }
    }

    pub fn token_amount(&self) -> u64 {
        match self {
            AssetSpec::Sol { .. } => 0,
            AssetSpec::Spl { amount, .. } => *amount,
            AssetSpec::Nft { .. } => 1,
        }
    }

    pub fn lamports(&self) -> u64 {
        match self {
            AssetSpec::Sol { lamports } => *lamports,
            _ => 0,
        }
    }

    pub fn is_sol(&self) -> bool {
        matches!(self, AssetSpec::Sol { .. })
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum TradeStatus {
    /// Created; the maker is still escrowing offered assets.
    Initialized,
    /// Fully escrowed and acceptable by a taker.
    Active,
    /// Settled atomically.
    Completed,
    /// Cancelled by the maker; escrow returned.
    Cancelled,
    /// Deadline passed; escrow returned via permissionless crank.
    Expired,
}

#[account]
#[derive(InitSpace)]
pub struct Trade {
    pub maker: Pubkey,
    /// Client-chosen seed so a maker can hold many trades.
    pub seed: u64,
    pub bump: u8,
    pub status: TradeStatus,
    pub created_at: i64,
    pub expires_at: i64,
    /// SOL currently escrowed in this account on top of rent.
    pub escrowed_lamports: u64,
    /// If set, only this wallet may accept (private trades / counter offers).
    pub allowed_taker: Option<Pubkey>,
    /// If this trade is a counter offer, the trade it responds to.
    pub counter_to: Option<Pubkey>,
    /// The wallet that accepted the trade, once completed.
    pub taker: Option<Pubkey>,
    #[max_len(MAX_ASSETS_PER_SIDE)]
    pub give: Vec<AssetSpec>,
    #[max_len(MAX_ASSETS_PER_SIDE)]
    pub receive: Vec<AssetSpec>,
    /// Parallel to `give`: whether each offered asset has been escrowed.
    #[max_len(MAX_ASSETS_PER_SIDE)]
    pub deposited: Vec<bool>,
}

impl Trade {
    pub fn all_deposited(&self) -> bool {
        self.deposited.iter().all(|d| *d)
    }

    pub fn signer_seeds<'a>(&'a self, seed_bytes: &'a [u8; 8]) -> [&'a [u8]; 4] {
        [
            TRADE_SEED,
            self.maker.as_ref(),
            seed_bytes,
            std::slice::from_ref(&self.bump),
        ]
    }
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub authority: Pubkey,
    pub treasury: Pubkey,
    /// Protocol fee in basis points, applied to SOL legs at settlement.
    pub fee_bps: u16,
    /// Circuit breaker: blocks new trades and settlements, never withdrawals.
    pub paused: bool,
    pub bump: u8,
}
