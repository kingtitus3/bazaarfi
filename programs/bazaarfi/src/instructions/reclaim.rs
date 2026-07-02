use anchor_lang::prelude::*;
use anchor_spl::token_interface::{
    close_account, transfer_checked, CloseAccount, Mint, TokenAccount, TokenInterface,
    TransferChecked,
};

use crate::errors::BazaarFiError;
use crate::state::{AssetSpec, Trade, TradeStatus, TRADE_SEED};

#[derive(Accounts)]
pub struct ReclaimToken<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    #[account(
        mut,
        seeds = [TRADE_SEED, maker.key().as_ref(), &trade.seed.to_le_bytes()],
        bump = trade.bump,
        has_one = maker @ BazaarFiError::UnauthorizedMaker
    )]
    pub trade: Account<'info, Trade>,
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = maker,
        associated_token::token_program = token_program
    )]
    pub maker_ata: InterfaceAccount<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = trade,
        associated_token::token_program = token_program
    )]
    pub vault_ata: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

pub fn reclaim_token(ctx: Context<ReclaimToken>, index: u16) -> Result<()> {
    let trade = &ctx.accounts.trade;
    require!(
        matches!(
            trade.status,
            TradeStatus::Cancelled | TradeStatus::Expired
        ),
        BazaarFiError::InvalidStatus
    );
    let idx = index as usize;
    require!(idx < trade.give.len(), BazaarFiError::InvalidAssetIndex);
    require!(trade.deposited[idx], BazaarFiError::AlreadyDeposited);

    match trade.give[idx] {
        AssetSpec::Spl { mint, .. } | AssetSpec::Nft { mint } => {
            require_keys_eq!(mint, ctx.accounts.mint.key(), BazaarFiError::AssetMismatch);
        }
        AssetSpec::Sol { .. } => return err!(BazaarFiError::AssetMismatch),
    }

    let seed_bytes = trade.seed.to_le_bytes();
    let signer_seeds: &[&[u8]] = &[
        TRADE_SEED,
        trade.maker.as_ref(),
        &seed_bytes,
        &[trade.bump],
    ];

    // Return the vault's entire balance for this mint, then close the vault
    // so the maker recovers its rent too.
    transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.vault_ata.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.maker_ata.to_account_info(),
                authority: ctx.accounts.trade.to_account_info(),
            },
            &[signer_seeds],
        ),
        ctx.accounts.vault_ata.amount,
        ctx.accounts.mint.decimals,
    )?;

    close_account(CpiContext::new_with_signer(
        ctx.accounts.token_program.to_account_info(),
        CloseAccount {
            account: ctx.accounts.vault_ata.to_account_info(),
            destination: ctx.accounts.maker.to_account_info(),
            authority: ctx.accounts.trade.to_account_info(),
        },
        &[signer_seeds],
    ))?;

    ctx.accounts.trade.deposited[idx] = false;
    Ok(())
}
