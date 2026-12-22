ALTER TABLE "platform_settings"
    ADD COLUMN "minimum_payout_piasters" INTEGER CHECK ("minimum_payout_piasters" > 0);
