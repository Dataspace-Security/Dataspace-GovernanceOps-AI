-- List prices (paise). Starter ₹7,499/mo (₹74,990/yr), Professional ₹14,999/mo
-- (₹1,49,990/yr). Earlier rows held placeholder test amounts (₹4 / ₹10).
UPDATE "Plan" SET "priceMonthly" = 749900,  "priceAnnual" = 7499000  WHERE key = 'starter';
UPDATE "Plan" SET "priceMonthly" = 1499900, "priceAnnual" = 14999000 WHERE key = 'professional';
