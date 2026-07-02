use anchor_lang::prelude::*;

#[error_code]
pub enum BazaarFiError {
    #[msg("Trade sides must contain between 1 and 16 assets")]
    InvalidAssetCount,
    #[msg("Asset amounts must be greater than zero")]
    ZeroAmount,
    #[msg("Duplicate asset in trade side")]
    DuplicateAsset,
    #[msg("At most one SOL entry is allowed per trade side")]
    DuplicateSol,
    #[msg("Trade duration out of bounds (1 hour to 90 days)")]
    InvalidExpiry,
    #[msg("Trade is not in the required status for this action")]
    InvalidStatus,
    #[msg("Trade has expired")]
    TradeExpired,
    #[msg("Trade has not expired yet")]
    NotExpiredYet,
    #[msg("Asset index out of bounds")]
    InvalidAssetIndex,
    #[msg("Asset already deposited")]
    AlreadyDeposited,
    #[msg("Asset spec does not match the provided accounts")]
    AssetMismatch,
    #[msg("Not all offered assets have been escrowed")]
    IncompleteEscrow,
    #[msg("Only the maker may perform this action")]
    UnauthorizedMaker,
    #[msg("This trade is restricted to a specific taker")]
    UnauthorizedTaker,
    #[msg("The maker cannot accept their own trade")]
    SelfTrade,
    #[msg("Protocol is paused")]
    Paused,
    #[msg("Fee exceeds the hard cap")]
    FeeTooHigh,
    #[msg("Treasury account does not match config")]
    InvalidTreasury,
    #[msg("Mint uses a Token-2022 extension that is not supported")]
    ForbiddenMintExtension,
    #[msg("Mint is not a valid non-fungible (supply 1, decimals 0)")]
    NotAnNft,
    #[msg("Token account does not match the expected associated token address")]
    InvalidTokenAccount,
    #[msg("Token program does not match the mint owner")]
    InvalidTokenProgram,
    #[msg("Wrong number of remaining accounts for this trade")]
    InvalidRemainingAccounts,
    #[msg("Escrow vault balance is insufficient")]
    InsufficientEscrow,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Escrow must be fully reclaimed before closing")]
    EscrowNotEmpty,
    #[msg("Signer is not the program upgrade authority")]
    NotUpgradeAuthority,
}
