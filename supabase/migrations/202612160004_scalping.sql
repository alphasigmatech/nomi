alter table nomi_bridge.bars drop constraint bars_period_check,
 add constraint bars_period_check check(period in (300,900,3600,14400,86400,604800));
