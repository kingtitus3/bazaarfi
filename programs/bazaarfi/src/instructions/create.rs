use anchor_lang::prelude::*;

use crate::errors::BazaarFiError;
use crate::events::TradeCreated;
use crate::state::{
    AssetSpec, Config, Trade, TradeStatus, CONFIG_SEED, MAX_ASSETS_PER_SIDE, MAX_TRADE_DURATION,
    MIN_TRADE_DURATION, TRADE_SEED,
};

#[derive(Accounts)]
#[instruction(seed: u64)]
pub struct CreateTrade<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    #[account(
        init,
        payer = maker,
        space = 8 + Trade::INIT_SPACE,
        seeds = [TRADE_SEED, maker.key().as_ref(), &seed.to_le_bytes()],
        bump
    )]
    pub trade: Account<'info, Trade>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

fn validate_side(side: &[AssetSpec]) -> Result<()> {
    require!(
        !side.is_empty() && side.len() <= MAX_ASSETS_PER_SIDE,
        BazaarFiError::InvalidAssetCount
    );

    let mut sol_seen = false;
    for (i, asset) in side.iter().enumerate() {
        match asset {
            AssetSpec::Sol { lamports } => {
                require!(*lamports > 0, BazaarFiError::ZeroAmount);
                require!(!sol_seen, BazaarFiError::DuplicateSol);
                sol_seen = true;
            }
            AssetSpec::Spl { amount, .. } => {
                require!(*amount > 0, BazaarFiError::ZeroAmount);
            }
            AssetSpec::Nft { .. } => {}
        }
        if let Some(mint) = asset.mint() {
            for other in side.iter().take(i) {
                require!(other.mint() != Some(mint), BazaarFiError::DuplicateAsset);
            }
        }
    }
    Ok(())
}

#[allow(clippy::too_many_arguments)]
pub fn create_trade(
    ctx: Context<CreateTrade>,
    seed: u64,
    give: Vec<AssetSpec>,
    receive: Vec<AssetSpec>,
    expires_at: i64,
    allowed_taker: Option<Pubkey>,
    counter_to: Option<Pubkey>,
) -> Result<()> {
    require!(!ctx.accounts.config.paused, BazaarFiError::Paused);
    validate_side(&give)?;
    validate_side(&receive)?;

    let now = Clock::get()?.unix_timestamp;
    let duration = expires_at
        .checked_sub(now)
        .ok_or(BazaarFiError::MathOverflow)?;
    require!(
        duration >= MIN_TRADE_DURATION && duration <= MAX_TRADE_DURATION,
        BazaarFiError::InvalidExpiry
    );

    if let Some(taker) = allowed_taker {
        require!(taker != ctx.accounts.maker.key(), BazaarFiError::SelfTrade);
    }

    let give_len = give.len();
    let trade = &mut ctx.accounts.trade;
    trade.maker = ctx.accounts.maker.key();
    trade.seed = seed;
    trade.bump = ctx.bumps.trade;
    trade.status = TradeStatus::Initialized;
    trade.created_at = now;
    trade.expires_at = expires_at;
    trade.escrowed_lamports = 0;
    trade.allowed_taker = allowed_taker;
    trade.counter_to = counter_to;
    trade.taker = None;
    trade.give = give.clone();
    trade.receive = receive.clone();
    trade.deposited = vec![false; give_len];

    emit!(TradeCreated {
        trade: trade.key(),
        maker: trade.maker,
        seed,
        give,
        receive,
        expires_at,
        allowed_taker,
        counter_to,
    });
    Ok(())
}
