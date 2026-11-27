-- Development-data correction after the November 2026 AEDC bill confirmed the
-- Band A energy charge as NGN 209.50/kWh before VAT. This updates only the old
-- MSM bootstrap row; provider-observed tariff history remains untouched and
-- any SteamaCo account mismatch continues to be reported.

UPDATE tariff_versions
   SET retail_ngn_per_kwh = 209.50,
       evidence_reference = 'AEDC_bill_confirmed_tariff_2026-11',
       updated_at = NOW()
 WHERE scope_key = 'na-aka-hub'
   AND source = 'msm_configuration'
   AND effective_to IS NULL
   AND retail_ngn_per_kwh = 203;
