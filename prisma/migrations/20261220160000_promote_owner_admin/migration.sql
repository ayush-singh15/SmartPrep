-- Promote verified project owner account to ADMIN using SHA-256 identity hashes (zero plaintext PII in Git)
UPDATE "User"
SET "role" = 'ADMIN'::"Role"
WHERE "id" NOT LIKE 'demo-%'
  AND (
    encode(sha256(convert_to(lower(trim("email")), 'UTF8')), 'hex') = '6347009328140cd30075013721260c4e36777804001e8d675f1d09e60c20fc70'
    OR encode(sha256(convert_to(lower(trim("username")), 'UTF8')), 'hex') IN (
      '9c308ee757705e6765a07ce865d03140e79b636a13737ea1560434a9008a0cdf',
      '31868c5e304c0a58e8b4b48c5ad6bad4fba584a2ced3c2e6350b35dd19972120'
    )
  );
