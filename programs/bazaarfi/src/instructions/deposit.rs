use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_interface::{
    transfer_checked, Mint, TokenAccount, TokenInterface, TransferChecked,
};

use crate::errors::BazaarFiError;
use crate::events::AssetDeposited;
use crate::security::{validate_mint_extensions, validate_nft_mint};
use crate::state::{AssetSpec, Trade, TradeStatus, TRADE_SEED};

#[derive(Accounts)]
pub struct DepositSol<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    #[account(
        mut,
        seeds = [TRADE_SEED, maker.key().as_ref(), &trade.seed.to_le_bytes()],
        bump = trade.bump,
        has_one = maker @ BazaarFiError::UnauthorizedMaker
    )]
    pub trade: Account<'info, Trade>,
    pub system_program: Program<'info, System>,
}

pub fn deposit_sol(ctx: Context<DepositSol>, index: u16) -> Result<()> {
    let trade = &ctx.accounts.trade;
    require!(
        trade.status == TradeStatus::Initialized,
        BazaarFiError::InvalidStatus
    );
    let idx = index as usize;
    require!(idx < trade.give.len(), BazaarFiError::InvalidAssetIndex);
    require!(!trade.deposited[idx], BazaarFiError::AlreadyDeposited);

    let asset = trade.give[idx];
    let lamports = match asset {
        AssetSpec::Sol { lamports } => lamports,
        _ => return err!(BazaarFiError::AssetMismatch),
    };

    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.maker.to_account_info(),
                to: ctx.accounts.trade.to_account_info(),
            },
        ),
        lamports,
    )?;

    let trade = &mut ctx.accounts.trade;
    trade.deposited[idx] = true;
    trade.escrowed_lamports = trade
        .escrowed_lamports
        .checked_add(lamports)
        .ok_or(BazaarFiError::MathOverflow)?;

    emit!(AssetDeposited {
        trade: trade.key(),
        index,
        asset,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct DepositToken<'info> {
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
        init_if_needed,
        payer = maker,
        associated_token::mint = mint,
        associated_token::authority = trade,
        associated_token::token_program = token_program
    )]
    pub vault_ata: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn deposit_token(ctx: Context<DepositToken>, index: u16) -> Result<()> {
    let trade = &ctx.accounts.trade;
    require!(
        trade.status == TradeStatus::Initialized,
        BazaarFiError::InvalidStatus
    );
    let idx = index as usize;
    require!(idx < trade.give.len(), BazaarFiError::InvalidAssetIndex);
    require!(!trade.deposited[idx], BazaarFiError::AlreadyDeposited);

    let asset = trade.give[idx];
    let mint_info = ctx.accounts.mint.to_account_info();
    let amount = match asset {
        AssetSpec::Spl { mint, amount } => {
            require_keys_eq!(mint, ctx.accounts.mint.key(), BazaarFiError::AssetMismatch);
            amount
        }
        AssetSpec::Nft { mint } => {
            require_keys_eq!(mint, ctx.accounts.mint.key(), BazaarFiError::AssetMismatch);
            validate_nft_mint(&mint_info)?;
            1
        }
        AssetSpec::Sol { .. } => return err!(BazaarFiError::AssetMismatch),
    };

    // Reject mints whose Token-2022 extensions could break deterministic
    // settlement (transfer hooks, fees, permanent delegates, ...).
    validate_mint_extensions(&mint_info)?;

    transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            TransferChecked {
                from: ctx.accounts.maker_ata.to_account_info(),
                mint: mint_info,
                to: ctx.accounts.vault_ata.to_account_info(),
                authority: ctx.accounts.maker.to_account_info(),
            },
        ),
        amount,
        ctx.accounts.mint.decimals,
    )?;

    // Verify the vault actually holds the full amount — with the extension
    // whitelist above nothing can skim the transfer, but this keeps the
    // invariant explicit and cheap.
    ctx.accounts.vault_ata.reload()?;
    require!(
        ctx.accounts.vault_ata.amount >= amount,
        BazaarFiError::InsufficientEscrow
    );

    let trade = &mut ctx.accounts.trade;
    trade.deposited[idx] = true;

    emit!(AssetDeposited {
        trade: trade.key(),
        index,
        asset,
    });
    Ok(())
}
