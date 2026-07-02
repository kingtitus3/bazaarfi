use anchor_lang::prelude::*;

use crate::state::AssetSpec;

#[event]
pub struct TradeCreated {
    pub trade: Pubkey,
    pub maker: Pubkey,
    pub seed: u64,
    pub give: Vec<AssetSpec>,
    pub receive: Vec<AssetSpec>,
    pub expires_at: i64,
    pub allowed_taker: Option<Pubkey>,
    pub counter_to: Option<Pubkey>,
}

#[event]
pub struct AssetDeposited {
    pub trade: Pubkey,
    pub index: u16,
    pub asset: AssetSpec,
}

#[event]
pub struct TradeActivated {
    pub trade: Pubkey,
    pub maker: Pubkey,
}

#[event]
pub struct TradeAccepted {
    pub trade: Pubkey,
    pub maker: Pubkey,
    pub taker: Pubkey,
    pub fee_lamports: u64,
}

#[event]
pub struct TradeCancelled {
    pub trade: Pubkey,
    pub maker: Pubkey,
}

#[event]
pub struct TradeExpiredEvent {
    pub trade: Pubkey,
    pub maker: Pubkey,
}
