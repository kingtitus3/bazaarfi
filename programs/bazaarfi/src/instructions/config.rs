use anchor_lang::prelude::*;

use crate::errors::BazaarFiError;
use crate::state::{Config, CONFIG_SEED, MAX_FEE_BPS};

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(
        init,
        payer = authority,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    /// CHECK: validated below against the program's upgrade authority.
    pub program_data: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

pub fn initialize_config(
    ctx: Context<InitializeConfig>,
    fee_bps: u16,
    treasury: Pubkey,
) -> Result<()> {
    require!(fee_bps <= MAX_FEE_BPS, BazaarFiError::FeeTooHigh);

    // Only the program's upgrade authority may bootstrap the config. The
    // ProgramData account for this program lives at a fixed PDA of the
    // upgradeable loader, so its address can't be spoofed.
    let (expected_program_data, _) = Pubkey::find_program_address(
        &[crate::ID.as_ref()],
        &anchor_lang::solana_program::bpf_loader_upgradeable::ID,
    );
    require_keys_eq!(
        ctx.accounts.program_data.key(),
        expected_program_data,
        BazaarFiError::NotUpgradeAuthority
    );
    // ProgramData layout: enum tag u32 (3) | slot u64 | Option<Pubkey> (1 + 32).
    let data = ctx.accounts.program_data.try_borrow_data()?;
    require!(data.len() >= 45, BazaarFiError::NotUpgradeAuthority);
    let tag = u32::from_le_bytes(data[0..4].try_into().unwrap());
    require!(tag == 3, BazaarFiError::NotUpgradeAuthority);
    let has_authority = data[12] == 1;
    require!(has_authority, BazaarFiError::NotUpgradeAuthority);
    let upgrade_authority = Pubkey::try_from(&data[13..45]).unwrap();
    require_keys_eq!(
        upgrade_authority,
        ctx.accounts.authority.key(),
        BazaarFiError::NotUpgradeAuthority
    );

    let config = &mut ctx.accounts.config;
    config.authority = ctx.accounts.authority.key();
    config.treasury = treasury;
    config.fee_bps = fee_bps;
    config.paused = false;
    config.bump = ctx.bumps.config;
    Ok(())
}

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    pub authority: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = authority)]
    pub config: Account<'info, Config>,
}

pub fn update_config(
    ctx: Context<UpdateConfig>,
    fee_bps: Option<u16>,
    treasury: Option<Pubkey>,
    paused: Option<bool>,
    new_authority: Option<Pubkey>,
) -> Result<()> {
    let config = &mut ctx.accounts.config;
    if let Some(fee) = fee_bps {
        require!(fee <= MAX_FEE_BPS, BazaarFiError::FeeTooHigh);
        config.fee_bps = fee;
    }
    if let Some(t) = treasury {
        config.treasury = t;
    }
    if let Some(p) = paused {
        config.paused = p;
    }
    if let Some(a) = new_authority {
        config.authority = a;
    }
    Ok(())
}
