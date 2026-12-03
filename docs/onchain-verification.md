# Onchain verification

A report's `attestation` is an Ed25519 signature over a 62-byte payload. The layout name is `depth-v1`. `payload` and `signature` are base64. `signer` is the base58 public key from `GET /api/v1/signer`. `issuedAt` is that payload's timestamp.

## Check

1. Base64-decode `payload` and `signature`.
2. Reject the payload unless it is 62 bytes and byte 0 is `1`.
3. Verify the signature with the Ed25519 public key from `signer`.
4. Read the fields below. They are little-endian.

| Offset | Size | Field                             |
| ------ | ---- | --------------------------------- |
| 0      | 1    | version, must be 1                |
| 1      | 32   | mint                              |
| 33     | 8    | issuedAt, i64 unix seconds        |
| 41     | 8    | sizeUsdCents, u64                 |
| 49     | 1    | side, 0 buy, 1 sell               |
| 50     | 2    | exitCostBps, u16, capped at 10000 |
| 52     | 8    | manipulationCostUsdCents, u64     |
| 60     | 1    | confidence, u8                    |
| 61     | 1    | verdict, 0 ok, 1 caution, 2 avoid |

## Solana program

The transaction includes an Ed25519 program instruction over the payload. The program reads the instructions sysvar, checks the signer equals the published key, then reads the fields at the offsets above.

```rust
// Ed25519 program id: Ed25519SigVerify111111111111111111111111111
// Instruction data: num_signatures, then offsets for signature, public key, and message.
let payload = &instruction_data[message_offset..message_offset + 62];
require!(payload[0] == 1, DepthError::BadVersion);
require!(payload.len() == 62, DepthError::BadLength);
let exit_cost_bps = u16::from_le_bytes(payload[50..52].try_into().unwrap());
let confidence = payload[60];
let verdict = payload[61];
```

Compare `exit_cost_bps`, `confidence`, and `verdict` with the limits your program wants before it accepts the trade.
