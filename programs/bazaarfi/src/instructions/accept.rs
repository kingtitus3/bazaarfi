use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::associated_token::{
    create_idempotent, get_associated_token_address_with_program_id, AssociatedToken, Create,
};
use anchor_spl::token::Token;
use anchor_spl::token_2022::Token2022;
use anchor_spl::token_interface::{
    close_account, transfer_checked, CloseAccount, TransferChecked,
};

use crate::errors::BazaarFiError;
use crate::events::TradeAccepted;
use crate::security::{
    mint_decimals, token_program_for_mint, validate_mint_extensions, validate_nft_mint,
};
use crate::state::{AssetSpec, Config, Trade, TradeStatus, CONFIG_SEED, TRADE_SEED};

/// Atomic settlement.
///
/// Remaining accounts: one `[mint, source_ata, dest_ata]` triplet per token
/// asset, in trade order — first every `give` asset (vault -> taker), then
/// every `receive` asset (taker -> maker). SOL legs consume no accounts.
/// If anything is wrong — a missing asset, a bad account, an expired clock —
/// the whole transaction reverts and nothing moves.
#[derive(Accounts)]
pub struct AcceptTrade<'info> {
    #[account(mut)]
    pub taker: Signer<'info>,
    /// CHECK: address-constrained to the trade's maker; receives assets/rent.
    #[account(mut, address = trade.maker @ BazaarFiError::UnauthorizedMaker)]
    pub maker: AccountInfo<'info>,
    #[account(
        mut,
        seeds = [TRADE_SEED, trade.maker.as_ref(), &trade.seed.to_le_bytes()],
        bump = trade.bump,
    )]
    pub trade: Account<'info, Trade>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    /// CHECK: address-constrained to the config's treasury.
    #[account(mut, address = config.treasury @ BazaarFiError::InvalidTreasury)]
    pub treasury: AccountInfo<'info>,
    pub token_program: Program<'info, Token>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

struct TokenLeg<'a, 'info> {
    mint: &'a AccountInfo<'info>,
    source: &'a AccountInfo<'info>,
    dest: &'a AccountInfo<'info>,
}

fn next_triplet<'a, 'info>(
    accounts: &'a [AccountInfo<'info>],
    cursor: &mut usize,
) -> Result<TokenLeg<'a, 'info>> {
    let leg = TokenLeg {
        mint: accounts
            .get(*cursor)
            .ok_or(BazaarFiError::InvalidRemainingAccounts)?,
        source: accounts
            .get(*cursor + 1)
            .ok_or(BazaarFiError::InvalidRemainingAccounts)?,
        dest: accounts
            .get(*cursor + 2)
            .ok_or(BazaarFiError::InvalidRemainingAccounts)?,
    };
    *cursor += 3;
    Ok(leg)
}

pub fn accept_trade<'info>(ctx: Context<'_, '_, 'info, 'info, AcceptTrade<'info>>) -> Result<()> {
    require!(!ctx.accounts.config.paused, BazaarFiError::Paused);

    let trade_key = ctx.accounts.trade.key();
    let maker_key = ctx.accounts.trade.maker;
    let taker_key = ctx.accounts.taker.key();

    {
        let trade = &ctx.accounts.trade;
        require!(
            trade.status == TradeStatus::Active,
            BazaarFiError::InvalidStatus
        );
        require!(
            Clock::get()?.unix_timestamp < trade.expires_at,
            BazaarFiError::TradeExpired
        );
        require!(taker_key != maker_key, BazaarFiError::SelfTrade);
        if let Some(allowed) = trade.allowed_taker {
            require_keys_eq!(allowed, taker_key, BazaarFiError::UnauthorizedTaker);
        }
        require!(trade.all_deposited(), BazaarFiError::IncompleteEscrow);
    }

    // ---- Effects before interactions: no re-entry, no double settlement. ----
    let (give, receive, seed_bytes, bump) = {
        let trade = &mut ctx.accounts.trade;
        trade.status = TradeStatus::Completed;
        trade.taker = Some(taker_key);
        for flag in trade.deposited.iter_mut() {
            *flag = false;
        }
        (
            trade.give.clone(),
            trade.receive.clone(),
            trade.seed.to_le_bytes(),
            trade.bump,
        )
    };
    let signer_seeds: &[&[u8]] = &[TRADE_SEED, maker_key.as_ref(), &seed_bytes, &[bump]];

    // Protocol fee applies to the SOL legs of the trade, paid by the taker.
    let sol_volume: u64 = give
        .iter()
        .map(|a| a.lamports())
        .chain(receive.iter().map(|a| a.lamports()))
        .try_fold(0u64, |acc, v| acc.checked_add(v))
        .ok_or(BazaarFiError::MathOverflow)?;
    let fee_lamports = u64::try_from(
        (sol_volume as u128) * (ctx.accounts.config.fee_bps as u128) / 10_000u128,
    )
    .map_err(|_| BazaarFiError::MathOverflow)?;

    let remaining = ctx.remaining_accounts;
    let mut cursor = 0usize;

    // Direct lamport moves must come after every CPI (the runtime reconciles
    // balances at CPI boundaries), so the give-side SOL leg is deferred.
    let mut sol_to_taker: u64 = 0;

    // ---- Give side: escrow -> taker. ----
    for asset in &give {
        match asset {
            AssetSpec::Sol { lamports } => {
                sol_to_taker = *lamports;
            }
            AssetSpec::Spl { mint, .. } | AssetSpec::Nft { mint } => {
                let amount = asset.token_amount();
                let leg = next_triplet(remaining, &mut cursor)?;
                require_keys_eq!(*leg.mint.key, *mint, BazaarFiError::AssetMismatch);

                let token_program = token_program_for_mint(
                    leg.mint,
                    &ctx.accounts.token_program.to_account_info(),
                    &ctx.accounts.token_2022_program.to_account_info(),
                )?;

                let expected_source = get_associated_token_address_with_program_id(
                    &trade_key,
                    mint,
                    token_program.key,
                );
                require_keys_eq!(
                    *leg.source.key,
                    expected_source,
                    BazaarFiError::InvalidTokenAccount
                );
                let expected_dest = get_associated_token_address_with_program_id(
                    &taker_key,
                    mint,
                    token_program.key,
                );
                require_keys_eq!(
                    *leg.dest.key,
                    expected_dest,
                    BazaarFiError::InvalidTokenAccount
                );

                create_idempotent(CpiContext::new(
                    ctx.accounts.associated_token_program.to_account_info(),
                    Create {
                        payer: ctx.accounts.taker.to_account_info(),
                        associated_token: leg.dest.clone(),
                        authority: ctx.accounts.taker.to_account_info(),
                        mint: leg.mint.clone(),
                        system_program: ctx.accounts.system_program.to_account_info(),
                        token_program: token_program.clone(),
                    },
                ))?;

                let decimals = mint_decimals(leg.mint)?;
                transfer_checked(
                    CpiContext::new_with_signer(
                        token_program.clone(),
                        TransferChecked {
                            from: leg.source.clone(),
                            mint: leg.mint.clone(),
                            to: leg.dest.clone(),
                            authority: ctx.accounts.trade.to_account_info(),
                        },
                        &[signer_seeds],
                    ),
                    amount,
                    decimals,
                )?;

                // Close the empty vault; rent goes back to the maker.
                close_account(CpiContext::new_with_signer(
                    token_program,
                    CloseAccount {
                        account: leg.source.clone(),
                        destination: ctx.accounts.maker.to_account_info(),
                        authority: ctx.accounts.trade.to_account_info(),
                    },
                    &[signer_seeds],
                ))?;
            }
        }
    }

    // ---- Receive side: taker -> maker. ----
    for asset in &receive {
        match asset {
            AssetSpec::Sol { lamports } => {
                system_program::transfer(
                    CpiContext::new(
                        ctx.accounts.system_program.to_account_info(),
                        system_program::Transfer {
                            from: ctx.accounts.taker.to_account_info(),
                            to: ctx.accounts.maker.to_account_info(),
                        },
                    ),
                    *lamports,
                )?;
            }
            AssetSpec::Spl { mint, amount } => {
                settle_receive_token(&ctx, remaining, &mut cursor, mint, *amount, false)?;
            }
            AssetSpec::Nft { mint } => {
                settle_receive_token(&ctx, remaining, &mut cursor, mint, 1, true)?;
            }
        }
    }

    // Reject transactions that smuggle extra accounts.
    require!(
        cursor == remaining.len(),
        BazaarFiError::InvalidRemainingAccounts
    );

    if fee_lamports > 0 {
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.taker.to_account_info(),
                    to: ctx.accounts.treasury.to_account_info(),
                },
            ),
            fee_lamports,
        )?;
    }

    // Release the escrowed SOL to the taker (deferred until after all CPIs).
    if sol_to_taker > 0 {
        let trade_info = ctx.accounts.trade.to_account_info();
        **trade_info.try_borrow_mut_lamports()? = trade_info
            .lamports()
            .checked_sub(sol_to_taker)
            .ok_or(BazaarFiError::InsufficientEscrow)?;
        let taker_info = ctx.accounts.taker.to_account_info();
        **taker_info.try_borrow_mut_lamports()? = taker_info
            .lamports()
            .checked_add(sol_to_taker)
            .ok_or(BazaarFiError::MathOverflow)?;
        ctx.accounts.trade.escrowed_lamports = ctx
            .accounts
            .trade
            .escrowed_lamports
            .checked_sub(sol_to_taker)
            .ok_or(BazaarFiError::InsufficientEscrow)?;
    }

    emit!(TradeAccepted {
        trade: trade_key,
        maker: maker_key,
        taker: taker_key,
        fee_lamports,
    });
    Ok(())
}

fn settle_receive_token<'info>(
    ctx: &Context<'_, '_, 'info, 'info, AcceptTrade<'info>>,
    remaining: &'info [AccountInfo<'info>],
    cursor: &mut usize,
    mint: &Pubkey,
    amount: u64,
    is_nft: bool,
) -> Result<()> {
    let leg = next_triplet(remaining, cursor)?;
    require_keys_eq!(*leg.mint.key, *mint, BazaarFiError::AssetMismatch);

    // Receive-side mints were never seen at deposit time, so all safety
    // gating happens here, inside the same atomic transaction.
    validate_mint_extensions(leg.mint)?;
    if is_nft {
        validate_nft_mint(leg.mint)?;
    }

    let token_program = token_program_for_mint(
        leg.mint,
        &ctx.accounts.token_program.to_account_info(),
        &ctx.accounts.token_2022_program.to_account_info(),
    )?;

    let taker_key = ctx.accounts.taker.key();
    let maker_key = ctx.accounts.maker.key();

    let expected_source =
        get_associated_token_address_with_program_id(&taker_key, mint, token_program.key);
    require_keys_eq!(
        *leg.source.key,
        expected_source,
        BazaarFiError::InvalidTokenAccount
    );
    let expected_dest =
        get_associated_token_address_with_program_id(&maker_key, mint, token_program.key);
    require_keys_eq!(
        *leg.dest.key,
        expected_dest,
        BazaarFiError::InvalidTokenAccount
    );

    create_idempotent(CpiContext::new(
        ctx.accounts.associated_token_program.to_account_info(),
        Create {
            payer: ctx.accounts.taker.to_account_info(),
            associated_token: leg.dest.clone(),
            authority: ctx.accounts.maker.to_account_info(),
            mint: leg.mint.clone(),
            system_program: ctx.accounts.system_program.to_account_info(),
            token_program: token_program.clone(),
        },
    ))?;

    let decimals = mint_decimals(leg.mint)?;
    transfer_checked(
        CpiContext::new(
            token_program,
            TransferChecked {
                from: leg.source.clone(),
                mint: leg.mint.clone(),
                to: leg.dest.clone(),
                authority: ctx.accounts.taker.to_account_info(),
            },
        ),
        amount,
        decimals,
    )?;
    Ok(())
}
