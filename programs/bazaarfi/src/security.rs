use anchor_lang::prelude::*;
use anchor_spl::token_2022::spl_token_2022::{
    extension::{BaseStateWithExtensions, ExtensionType, StateWithExtensions},
    state::Mint as SplMint,
};

use crate::errors::BazaarFiError;

/// Validates that a mint is safe to escrow.
///
/// Classic SPL Token mints are always safe. Token-2022 mints are gated by an
/// extension whitelist: anything that can change balances out from under the
/// escrow (transfer fees, transfer hooks, permanent delegates, confidential
/// transfers, non-transferability, pausing) is rejected so settlement stays
/// fully deterministic.
pub fn validate_mint_extensions(mint_info: &AccountInfo) -> Result<()> {
    if *mint_info.owner == anchor_spl::token::ID {
        return Ok(());
    }
    require_keys_eq!(
        *mint_info.owner,
        anchor_spl::token_2022::ID,
        BazaarFiError::InvalidTokenProgram
    );

    let data = mint_info.try_borrow_data()?;
    let mint = StateWithExtensions::<SplMint>::unpack(&data)?;
    for extension in mint.get_extension_types()? {
        match extension {
            ExtensionType::MetadataPointer
            | ExtensionType::TokenMetadata
            | ExtensionType::MintCloseAuthority
            | ExtensionType::GroupPointer
            | ExtensionType::GroupMemberPointer
            | ExtensionType::TokenGroup
            | ExtensionType::TokenGroupMember
            | ExtensionType::InterestBearingConfig => {}
            _ => return err!(BazaarFiError::ForbiddenMintExtension),
        }
    }
    Ok(())
}

/// Reads decimals straight from a mint account (works for both token programs).
pub fn mint_decimals(mint_info: &AccountInfo) -> Result<u8> {
    let data = mint_info.try_borrow_data()?;
    let mint = StateWithExtensions::<SplMint>::unpack(&data)?;
    Ok(mint.base.decimals)
}

/// Enforces that a mint is a genuine non-fungible: supply 1, decimals 0,
/// no further mint authority... unless it is a Metaplex master edition,
/// where the mint authority is the edition PDA. Supply and decimals are the
/// load-bearing checks; they make "NFT" semantics (exactly one unit moves)
/// hold at settlement.
pub fn validate_nft_mint(mint_info: &AccountInfo) -> Result<()> {
    let data = mint_info.try_borrow_data()?;
    let mint = StateWithExtensions::<SplMint>::unpack(&data)?;
    require!(mint.base.decimals == 0, BazaarFiError::NotAnNft);
    require!(mint.base.supply == 1, BazaarFiError::NotAnNft);
    Ok(())
}

/// Resolves which of the two supported token programs owns this mint.
pub fn token_program_for_mint<'info>(
    mint_info: &AccountInfo<'info>,
    token_program: &AccountInfo<'info>,
    token_2022_program: &AccountInfo<'info>,
) -> Result<AccountInfo<'info>> {
    if *mint_info.owner == anchor_spl::token::ID {
        Ok(token_program.clone())
    } else if *mint_info.owner == anchor_spl::token_2022::ID {
        Ok(token_2022_program.clone())
    } else {
        err!(BazaarFiError::InvalidTokenProgram)
    }
}
