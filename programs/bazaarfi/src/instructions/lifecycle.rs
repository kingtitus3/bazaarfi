use anchor_lang::prelude::*;

use crate::errors::BazaarFiError;
use crate::events::{TradeActivated, TradeCancelled, TradeExpiredEvent};
use crate::state::{Config, Trade, TradeStatus, CONFIG_SEED, TRADE_SEED};

#[derive(Accounts)]
pub struct ActivateTrade<'info> {
    pub maker: Signer<'info>,
    #[account(
        mut,
        seeds = [TRADE_SEED, maker.key().as_ref(), &trade.seed.to_le_bytes()],
        bump = trade.bump,
        has_one = maker @ BazaarFiError::UnauthorizedMaker
    )]
    pub trade: Account<'info, Trade>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
}

pub fn activate_trade(ctx: Context<ActivateTrade>) -> Result<()> {
    require!(!ctx.accounts.config.paused, BazaarFiError::Paused);
    let trade = &mut ctx.accounts.trade;
    require!(
        trade.status == TradeStatus::Initialized,
        BazaarFiError::InvalidStatus
    );
    require!(trade.all_deposited(), BazaarFiError::IncompleteEscrow);
    require!(
        Clock::get()?.unix_timestamp < trade.expires_at,
        BazaarFiError::TradeExpired
    );

    trade.status = TradeStatus::Active;
    emit!(TradeActivated {
        trade: trade.key(),
        maker: trade.maker,
    });
    Ok(())
}

/// Returns escrowed SOL (not tokens) held on the trade PDA back to the maker.
fn refund_escrowed_sol(trade: &mut Account<Trade>, maker: &AccountInfo) -> Result<()> {
    let lamports = trade.escrowed_lamports;
    if lamports == 0 {
        return Ok(());
    }
    let trade_info = trade.to_account_info();
    **trade_info.try_borrow_mut_lamports()? = trade_info
        .lamports()
        .checked_sub(lamports)
        .ok_or(BazaarFiError::InsufficientEscrow)?;
    **maker.try_borrow_mut_lamports()? = maker
        .lamports()
        .checked_add(lamports)
        .ok_or(BazaarFiError::MathOverflow)?;
    trade.escrowed_lamports = 0;
    // Mark the SOL leg as reclaimed so close_trade can verify emptiness.
    for (i, asset) in trade.give.clone().iter().enumerate() {
        if asset.is_sol() {
            trade.deposited[i] = false;
        }
    }
    Ok(())
}

#[derive(Accounts)]
pub struct CancelTrade<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    #[account(
        mut,
        seeds = [TRADE_SEED, maker.key().as_ref(), &trade.seed.to_le_bytes()],
        bump = trade.bump,
        has_one = maker @ BazaarFiError::UnauthorizedMaker
    )]
    pub trade: Account<'info, Trade>,
}

pub fn cancel_trade(ctx: Context<CancelTrade>) -> Result<()> {
    let trade = &mut ctx.accounts.trade;
    require!(
        matches!(
            trade.status,
            TradeStatus::Initialized | TradeStatus::Active
        ),
        BazaarFiError::InvalidStatus
    );

    trade.status = TradeStatus::Cancelled;
    refund_escrowed_sol(trade, &ctx.accounts.maker.to_account_info())?;

    emit!(TradeCancelled {
        trade: trade.key(),
        maker: trade.maker,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct ExpireTrade<'info> {
    /// Anyone may crank an expiry — it only enforces the on-chain deadline.
    pub cranker: Signer<'info>,
    #[account(
        mut,
        seeds = [TRADE_SEED, trade.maker.as_ref(), &trade.seed.to_le_bytes()],
        bump = trade.bump,
    )]
    pub trade: Account<'info, Trade>,
    /// CHECK: address-constrained to the trade's maker; receives the SOL refund.
    #[account(mut, address = trade.maker @ BazaarFiError::UnauthorizedMaker)]
    pub maker: AccountInfo<'info>,
}

pub fn expire_trade(ctx: Context<ExpireTrade>) -> Result<()> {
    let trade = &mut ctx.accounts.trade;
    require!(
        matches!(
            trade.status,
            TradeStatus::Initialized | TradeStatus::Active
        ),
        BazaarFiError::InvalidStatus
    );
    require!(
        Clock::get()?.unix_timestamp >= trade.expires_at,
        BazaarFiError::NotExpiredYet
    );

    trade.status = TradeStatus::Expired;
    refund_escrowed_sol(trade, &ctx.accounts.maker)?;

    emit!(TradeExpiredEvent {
        trade: trade.key(),
        maker: trade.maker,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct CloseTrade<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    #[account(
        mut,
        close = maker,
        seeds = [TRADE_SEED, maker.key().as_ref(), &trade.seed.to_le_bytes()],
        bump = trade.bump,
        has_one = maker @ BazaarFiError::UnauthorizedMaker
    )]
    pub trade: Account<'info, Trade>,
}

pub fn close_trade(ctx: Context<CloseTrade>) -> Result<()> {
    let trade = &ctx.accounts.trade;
    match trade.status {
        TradeStatus::Completed => Ok(()),
        TradeStatus::Cancelled | TradeStatus::Expired => {
            // Every escrowed asset must have been reclaimed first, otherwise
            // closing would strand tokens in vault ATAs.
            require!(
                trade.deposited.iter().all(|d| !d) && trade.escrowed_lamports == 0,
                BazaarFiError::EscrowNotEmpty
            );
            Ok(())
        }
        _ => err!(BazaarFiError::InvalidStatus),
    }
}
