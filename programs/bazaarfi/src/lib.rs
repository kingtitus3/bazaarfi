//! BazaarFi — trustless any-asset-for-any-asset trading on Solana.
//!
//! Makers escrow arbitrary bundles (SOL, SPL tokens, Token-2022, NFTs) into a
//! program-owned trade account, define what they want in return, and takers
//! settle the entire swap atomically in a single transaction. The program
//! never grants custody to any authority: only the maker can reclaim, only a
//! valid taker can settle, and settlement is all-or-nothing.

use anchor_lang::prelude::*;

pub mod errors;
pub mod events;
pub mod instructions;
pub mod security;
pub mod state;

use instructions::*;
use state::AssetSpec;

declare_id!("EmM2mjKXruMuSHWJmRiFZed9vypWn7oxL1CzgBws3Rhp");

#[program]
pub mod bazaarfi {
    use super::*;

    /// Bootstrap protocol config. Callable once, by the upgrade authority.
    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        fee_bps: u16,
        treasury: Pubkey,
    ) -> Result<()> {
        instructions::initialize_config(ctx, fee_bps, treasury)
    }

    /// Update fee, treasury, pause flag, or authority. Authority only.
    pub fn update_config(
        ctx: Context<UpdateConfig>,
        fee_bps: Option<u16>,
        treasury: Option<Pubkey>,
        paused: Option<bool>,
        new_authority: Option<Pubkey>,
    ) -> Result<()> {
        instructions::update_config(ctx, fee_bps, treasury, paused, new_authority)
    }

    /// Create a trade with full give/receive manifests. Assets are escrowed
    /// afterwards via `deposit_sol` / `deposit_token`.
    pub fn create_trade(
        ctx: Context<CreateTrade>,
        seed: u64,
        give: Vec<AssetSpec>,
        receive: Vec<AssetSpec>,
        expires_at: i64,
        allowed_taker: Option<Pubkey>,
        counter_to: Option<Pubkey>,
    ) -> Result<()> {
        instructions::create_trade(ctx, seed, give, receive, expires_at, allowed_taker, counter_to)
    }

    /// Escrow the SOL leg of the offer.
    pub fn deposit_sol(ctx: Context<DepositSol>, index: u16) -> Result<()> {
        instructions::deposit_sol(ctx, index)
    }

    /// Escrow one token/NFT leg of the offer into a trade-owned vault.
    pub fn deposit_token(ctx: Context<DepositToken>, index: u16) -> Result<()> {
        instructions::deposit_token(ctx, index)
    }

    /// Verify full escrow and open the trade to takers.
    pub fn activate_trade(ctx: Context<ActivateTrade>) -> Result<()> {
        instructions::activate_trade(ctx)
    }

    /// Atomic settlement: taker's assets to maker, escrow to taker, fee to
    /// treasury — all in one transaction, or nothing at all.
    pub fn accept_trade<'info>(
        ctx: Context<'_, '_, 'info, 'info, AcceptTrade<'info>>,
    ) -> Result<()> {
        instructions::accept_trade(ctx)
    }

    /// Maker cancels; SOL escrow refunds immediately, tokens via `reclaim_token`.
    pub fn cancel_trade(ctx: Context<CancelTrade>) -> Result<()> {
        instructions::cancel_trade(ctx)
    }

    /// Permissionless crank that enforces the deadline on-chain.
    pub fn expire_trade(ctx: Context<ExpireTrade>) -> Result<()> {
        instructions::expire_trade(ctx)
    }

    /// Reclaim one escrowed token/NFT after cancel/expiry; closes the vault.
    pub fn reclaim_token(ctx: Context<ReclaimToken>, index: u16) -> Result<()> {
        instructions::reclaim_token(ctx, index)
    }

    /// Close a settled/emptied trade account and recover rent.
    pub fn close_trade(ctx: Context<CloseTrade>) -> Result<()> {
        instructions::close_trade(ctx)
    }
}
