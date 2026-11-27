# SteamaCo Documentation Field and Query Reference

## 1. Purpose

This appendix is a field-level inventory extracted from all 66 authenticated
SteamaCo documentation pages on 25 November 2026. It preserves page paths,
documented request examples, schema/table keys, query parameters and page
sections without copying vendor narrative or tenant data.

The inventory contains 137 documented request examples, 1,440 schema/table
key references and 206 query-parameter references. Some keys are repeated
across read/write schemas or enumeration tables because those distinctions are
part of the source documentation. The authenticated vendor page remains the
authority for descriptions, restrictions and examples.

## 2. Page reference

### 2.1 Account Balances

- Documentation: [/docs/account-balances/](https://api.steama.co/docs/account-balances/)
- Documented request examples:
  - `GET /customers/9/balances/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `account_balance`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.2 Active Core Counts

- Documentation: [/docs/active-core-counts/](https://api.steama.co/docs/active-core-counts/)
- Documented request examples:
  - `GET /sites/9/active-core-counts/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `active_cores`
- Query parameters: `start_time`, `end_time`

### 2.3 Active Meter Counts

- Documentation: [/docs/active-meter-counts/](https://api.steama.co/docs/active-meter-counts/)
- Documented request examples:
  - `GET /sites/9/active-meter-counts/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `active_meters`
- Query parameters: `start_time`, `end_time`

### 2.4 Agent Messages

- Documentation: [/docs/agent-messages/](https://api.steama.co/docs/agent-messages/)
- Documented request examples:
  - `GET /messages/agents/`
  - `POST /agents/54/messages/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Categories`, `Channel`, `Status`, `List`, `Send`
- Schema/table keys:
  - `url`, `timestamp`, `message`, `raw_text`, `category`, `channel`, `send_status`, `agent_id`
  - `agent_url`, `agent_first_name`, `agent_last_name`, `agent_telephone`, `Sent`, `Received`, `SMS`
  - `GPRS`, `Unspecified`, `Delivery Succeeded`, `Delivery Failed`, `Delivery Pending`
  - `Not applicable`
- Query parameters: `created_before`, `created_after`, `category`, `message`, `agent_first_name`, `agent_last_name`, `channel`, `is_successful`

### 2.5 Agent Transactions

- Documentation: [/docs/agent-transactions/](https://api.steama.co/docs/agent-transactions/)
- Documented request examples:
  - `GET /agents/9/transactions/`
  - `POST /agents/9/transactions/`
  - `GET /agents/9/transactions/3497/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `Categories`, `List`, `Create`, `Read`
- Schema/table keys:
  - `id`, `url`, `timestamp`, `amount`, `category`, `credit_balance`, `reference`, `user`, `username`
  - `Customer Payment`, `User Credit Update`, `Negative Balance Adjustment`
- Query parameters: none listed

### 2.6 Agents

- Documentation: [/docs/agents/](https://api.steama.co/docs/agents/)
- Documented request examples:
  - `GET https://api.steama.co/agents/?fields=status,foo`
  - `GET /agents/`
  - `GET /agents/5/`
  - `POST /agents/`
  - `PUT /customers/45/`
  - `PATCH /customers/45/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `Agent Operating Modes`, `Optional Derived Fields`, `List`, `Read`, `Create`, `Replace`, `Update`
- Schema/table keys:
  - `id`, `url`, `transactions_url`, `messages_url`, `first_name`, `last_name`, `telephone`, `site`
  - `site_url`, `site_name`, `language`, `is_credit_limited`, `credit_balance`
  - `credit_warning_threshold`, `password`, `operating_mode`, `ONL`, `OFL`, `PND`, `MXP`, `MXO`
- Query parameters: none listed

### 2.7 Alert Actions

- Documentation: [/docs/alert-actions/](https://api.steama.co/docs/alert-actions/)
- Documented request examples:
  - `GET /alerts/9/actions/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `Action Types`, `Action Reasons`, `List`
- Schema/table keys:
  - `id`, `alert_id`, `alert_url`, `timestamp`, `action`, `argument`, `assign_to`, `user`, `username`
  - `resolved_automatically`, `reason`, `notes`, `Create`, `Resolve`, `Close`, `Reopen`
  - `Change Priority`, `Assign`, `The meter's power limit was reset.`
  - `The latest status report indicates that the meter’s power limit is no longer triggered.`
  - `The meter was unassigned from the incompatible Core.`
  - `The meters registered on the Core now align with those in the cloud.`
  - `The Core has come back online.`
- Query parameters: none listed

### 2.8 Alerts

- Documentation: [/docs/alerts/](https://api.steama.co/docs/alerts/)
- Documented request examples:
  - `GET /alerts/`
  - `GET /alerts/10/`
  - `POST /alerts/`
  - `PATCH /alerts/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Types`, `States`, `Coordinates auto-filling`, `Optional Fields`, `Default Fields`, `List`, `Read`, `Create`, `Update`
- Schema/table keys:
  - `id`, `url`, `actions_url`, `site`, `site_url`, `site_name`, `feeder`, `feeder_name`, `created`
  - `created_at`, `last_acted_upon`, `first_resolved`, `alert_type`, `state`, `priority`
  - `description`, `assigned_to`, `assigned_to_username`, `bit_harvester`, `bit_harvester_name`
  - `bit_harvester_url`, `meter`, `meter_reference`, `meter_url`, `meters`, `meter_obj`, `customer`
  - `customer_first_name`, `customer_last_name`, `customer_telephone`, `customer_url`, `customer_obj`
  - `customer_account_number`, `notes`, `latitude`, `longitude`, `event_started_at`, `event_ended_at`
  - `Communications Outage`, `Distribution Losses`, `Tamper Detection`, `Edge - Core incompatibility`
  - `Edge Count Mismatch`, `Credit Not Synced`, `Power Limit Triggered`, `Meter Credit Discrepancy`
  - `Meter Bypass`, `Illegal Connection`, `Payment Transaction Anomaly`, `Open`, `Closed`, `Resolved`
- Query parameters: `alert_type`, `created_before`, `created_after`, `customer_id`, `state`, `site_name`, `priority`, `assigned_to_username`, `meter_reference`, `bit_harvester_name`

### 2.9 Availability Hours

- Documentation: [/docs/availability-hours/](https://api.steama.co/docs/availability-hours/)
- Documented request examples:
  - `GET /meters/9/availability-hours/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `uptime`
- Query parameters: `start_time`, `end_time`

### 2.10 BitHarvester Audit Logs

- Documentation: [/docs/bitharvester-audit-logs/](https://api.steama.co/docs/bitharvester-audit-logs/)
- Documented request examples:
  - `GET /bitharvesters/5/audit-log/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `bit_harvester_id`, `bit_harvester_url`, `bit_harvester_name`, `timestamp`, `attribute`
  - `changed_from`, `changed_to`, `changed_by_id`, `changed_by_username`
- Query parameters: `timestamp_start`, `timestamp_end`, `attribute`, `changed_by_username`

### 2.11 bitHarvester Messages

- Documentation: [/docs/bitharvester-messages/](https://api.steama.co/docs/bitharvester-messages/)
- Documented request examples:
  - `GET /messages/bitharvesters/`
  - `POST /bitharvesters/54/messages/`
- Main sections: `Overview`, `Special Operations`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Send Message`, `Read Schema`, `Write Schema`, `Categories`, `Channel`, `Status`, `List`, `Send`
- Schema/table keys:
  - `url`, `timestamp`, `message`, `raw_text`, `channel`, `category`, `send_status`, `harvester_id`
  - `harvester_url`, `harvester_name`, `harvester_telephone`, `input_message`, `Sent`, `Received`
  - `SMS`, `GPRS`, `Unspecified`, `Delivery Succeeded`, `Delivery Failed`, `Delivery Pending`
  - `Not applicable`
- Query parameters: `created_before`, `created_after`, `category`, `message`, `bit_harvester_name`, `channel`, `is_successful`

### 2.12 BitHarvester Metric Readings

- Documentation: [/docs/bitharvester-metric-readings/](https://api.steama.co/docs/bitharvester-metric-readings/)
- Documented request examples:
  - `GET /bitharvesters/123/metrics/VOLT/readings/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `reading`
- Query parameters: `start_time`, `end_time`

### 2.13 BitHarvester Metric Totals

- Documentation: [/docs/bitharvester-metric-totals/](https://api.steama.co/docs/bitharvester-metric-totals/)
- Documented request examples:
  - `GET /bitharvesters/9/metrics/VOLT/totals/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `minimum`, `maximum`, `average`, `number_of_data_points`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.14 BitHarvester Metrics

- Documentation: [/docs/bitharvester-metrics/](https://api.steama.co/docs/bitharvester-metrics/)
- Documented request examples:
  - `GET /bitharvesters/123/metrics/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `name`, `units_long`, `units_short`, `axis_label`, `readings_url`, `totals_url`
- Query parameters: none listed

### 2.15 bitHarvesters

- Documentation: [/docs/bitharvesters/](https://api.steama.co/docs/bitharvesters/)
- Documented request examples:
  - `GET https://api.steama.co/bitharvesters/?fields=comms_uptime_30_days,foo`
  - `GET /bitharvesters/`
  - `GET /bitharvesters/9/`
  - `PUT /bitharvesters/9/`
  - `PATCH /bitharvesters/9/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `bitHarvester Versions`, `bitHarvester Operating Modes`, `bitHarvester Response Methods`, `bitHarvester Reporting Methods`, `Optional Derived Fields`, `List`, `Read`, `Replace`, `Update`
- Schema/table keys:
  - `id`, `url`, `audit_log_url`, `meters_url`, `utilities_url`, `metrics_url`, `revenue_url`
  - `payment_counts_url`, `active_meter_counts_url`, `messages_url`, `directives_url`
  - `communications_url`, `comms_uptime_url`, `comms_uptime_7_days`, `comms_uptime_30_days`
  - `communication_method`, `communication_method_name`, `harvester_id`, `telephone`, `send_telephone`
  - `imsi`, `num_meters`, `site`, `site_url`, `site_name`, `serial_number`, `approval_date`, `version`
  - `logging_minutes`, `reporting_minutes`, `latest_complete_meter_readings_timestamp`
  - `reporting_method`, `response_method`, `operating_mode`, `latest_gsm_rssi`
  - `latest_gsm_rssi_timestamp`, `latitude`, `longitude`, `has_gprs_meters`, `V5p2`, `V5p4`, `V5p4p2`
  - `V5p4p3`, `V5p4p7`, `V5p5`, `V5p6`, `V5p6p1`, `V5p6p2`, `V5p6p3`, `V5p6p4`, `V5p6p5`, `V5p6p6`
  - `V5p6p7`, `V5p7`, `V6`, `CALINM`, `SAM`, `DS100`, `VICTRO`, `ONL`, `OFL`, `PND`, `SMS`, `GRS`
  - `GWF`
- Query parameters: `pagination`

### 2.16 Communications Uptime

- Documentation: [/docs/comms-uptime/](https://api.steama.co/docs/comms-uptime/)
- Documented request examples:
  - `GET /bitharvesters/1/comms_uptime/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `uptime`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.17 Communication Methods

- Documentation: [/docs/communication-methods/](https://api.steama.co/docs/communication-methods/)
- Documented request examples:
  - `GET /communications/methods/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `name`
- Query parameters: none listed

### 2.18 Communications

- Documentation: [/docs/communications/](https://api.steama.co/docs/communications/)
- Documented request examples:
  - `GET /sites/9/comms/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `sent`, `received`, `received_sms`, `received_gprs`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.19 Customer Audit Logs

- Documentation: [/docs/customer-audit-logs/](https://api.steama.co/docs/customer-audit-logs/)
- Documented request examples:
  - `GET /customers/5/audit-log/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `customer_id`, `customer_url`, `customer_name`, `timestamp`, `attribute`, `changed_from`
  - `changed_to`, `changed_by_id`, `changed_by_username`
- Query parameters: `timestamp_start`, `timestamp_end`, `attribute`, `changed_by_username`

### 2.20 Customer Messages

- Documentation: [/docs/customer-messages/](https://api.steama.co/docs/customer-messages/)
- Documented request examples:
  - `GET /messages/customers/`
  - `POST /customers/54/messages/`
- Main sections: `Overview`, `Special Operations`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Send Message`, `Categories`, `Channel`, `Status`, `List`, `Send`
- Schema/table keys:
  - `url`, `timestamp`, `message`, `raw_text`, `category`, `channel`, `send_status`, `customer_id`
  - `customer_url`, `customer_first_name`, `customer_last_name`, `customer_telephone`, `Sent`
  - `Received`, `SMS`, `GPRS`, `Unspecified`, `Delivery Succeeded`, `Delivery Failed`
  - `Delivery Pending`, `Duplicate Message`, `Not applicable`
- Query parameters: `created_before`, `created_after`, `category`, `message`, `customer_name`, `customer_first_name`, `customer_last_name`, `channel`, `is_successful`

### 2.21 Customer Transactions

- Documentation: [/docs/customer-transactions/](https://api.steama.co/docs/customer-transactions/)
- Documented request examples:
  - `GET /customers/9/transactions/`
  - `POST /customers/9/transactions/`
  - `GET /customers/9/transactions/3497/`
  - `PUT /customers/9/transactions/3497/`
  - `PATCH /customers/9/transactions/3497/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `Categories`, `Providers`, `List`, `Create`, `Read`, `Replace`, `Update`
- Schema/table keys:
  - `id`, `url`, `timestamp`, `amount`, `category`, `reference`, `raw_message`, `raw_input`
  - `account_balance`, `provider`, `payment_provider`, `agent_id`, `agent_url`, `agent_first_name`
  - `agent_last_name`, `agent_telephone`, `user`, `username`, `reverses`, `reversed_by_id`
  - `reversed_by_url`, `reversed_by_reference`, `currency`, `currency_display`, `Payment`
  - `Down Payment Charge`, `Loan Repayment Charge`, `Subscription Charge`, `Usage Charge`
  - `Usage Limit Top-up Charge`, `Usage Limit Top-up Charge Cancel`, `Connection Fee Charge`
  - `Connection Fee Paid Off Marker`, `User Credit Update`, `Free Power Adjustment`, `Reversal`
  - `Negative Balance Adjustment`, `SteamaCo API`, `Agent App`, `Agent SMS`, `Agent (Legacy)`
  - `Kopo Kopo`, `Mobile Money SMS`, `Wave Money`, `Vodacom`
- Query parameters: none listed

### 2.22 Customers

- Documentation: [/docs/customers/](https://api.steama.co/docs/customers/)
- Documented request examples:
  - `GET /customers/`
  - `POST /customers/`
  - `GET /customers/45/`
  - `PUT /customers/45/`
  - `PATCH /customers/45/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Control Types`, `User Types`, `Payment Plans`, `Customer Operating Modes`, `Optional Fields`, `Default Fields`, `List`, `Create`, `Read`, `Replace`, `Update`
- Schema/table keys:
  - `account_balance`, `account_number`, `address`, `audit_log_url`, `availability_hours_url`
  - `balances_url`, `bit_harvester`, `bit_harvester_name`, `bit_harvester_telephone`
  - `bit_harvester_url`, `control_type`, `created`, `customer_class`, `district`, `currency_display`
  - `energy_balance`, `residual_energy_balance_kwh`, `energy_price`, `feeder`, `feeder_name`
  - `feeder_voltage_rating`, `first_name`, `id`, `index_number`, `integration_id`, `is_archived`
  - `is_demo`, `is_field_manager`, `is_user`, `language`, `last_month_utility_usage`, `last_name`
  - `last_payment_amount`, `last_payment_received`, `last_token_received`
  - `last_transaction_reference`, `latest_availability_hours`, `latest_import_energy`
  - `latest_reactive_energy`, `latest_complete_meter_readings_timestamp`, `latitude`, `longitude`
  - `low_balance_level`, `low_balance_warning`, `messages_url`, `meter_refs`, `meters_url`
  - `num_meters`, `offline_duration`, `operating_mode`, `payment_plan`, `import_energy_url`
  - `reactive_energy_url`, `region`, `revenue_url`, `revision_number`, `service_based_tariff`
  - `service_center`, `site`, `site_manager`, `site_manager_name`, `site_manager_telephone`
  - `site_manager_url`, `site_name`, `site_url`, `state`, `status`, `tags`, `tags_url`, `telephone`
  - `TOU_hours`, `transactions_url`, `url`, `user_type`, `utilities_url`, `utility_use_30_days`
  - `Automatic/Cloud`, `Automatic/Local`, `Automatic/STS Local`, `Manual/STS Local`, `Manual`
  - `Not Specified`, `Residential`, `Business`, `Institution`, `Negative Balance Adjustment (NBA)`
  - `Bundles`, `TOU Charge`, `Flat Rate (default)`, `Tariff Override`, `Connection Fee Payoff`
  - `Subscription`, `Asset Finance`, `Hybrid Tariff`, `Minimum Top-Up`, `Per kWh`
  - `Monthly Usage Tiers`, `ONL`, `OFL`, `PND`
- Query parameters: `account_number`, `address`, `archived`, `bit_harvester_name`, `bit_harvester_telephone`, `district`, `first_name`, `integration_id`, `last_name`, `meter_number`, `pagination`, `region`, `service_based_tariff`, `site`, `site_id`, `state`, `telephone`, `telephone_exact`, `tag_id`, `tag_name`

### 2.23 Directives

- Documentation: [/docs/directives/](https://api.steama.co/docs/directives/)
- Documented request examples:
  - `GET https://api.steama.co/directives/?fields=reason,foo`
  - `GET /directives/`
  - `GET /bitharvesters/1/directives/4/`
  - `POST /bitharvesters/54/directives/`
  - `PUT /bitharvesters/1/directives/4/`
  - `PATCH /bitharvesters/1/directives/4/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Optional Derived Fields`, `Categories`, `Nature`, `Metric`, `Data Type`, `Read Schema`, `Write Schema`, `STS Statuses`, `List`, `Read`, `Create`, `Replace`, `Update`
- Schema/table keys:
  - `category`, `timestamp`, `bit_harvester`, `bit_harvester_url`, `bit_harvester_name`
  - `bit_harvester_telephone`, `meter`, `meter_url`, `meter_name`, `meter_reference`, `customer`
  - `customer_url`, `customer_name`, `nature`, `nature_name`, `data`, `metric`, `message`
  - `message_text`, `message_timestamp`, `is_anomalous`, `is_suspicious`, `command_id`, `reason`
  - `website_user`, `website_user_url`, `Sent`, `Received`, `Power-on notification`, `Meter reading`
  - `Metric reading`, `Connection status`, `Meter reading report`, `Metric reading report`
  - `Connection status report`, `Ping`, `Ping Edge`, `Connection on`, `Connection off`
  - `All connections on`, `All connections off`, `Edge signal test`, `Set LoRa radio parameters`
  - `Temperature`, `Set clock time`, `Get clock time`, `List Edges`, `Get Edge info`, `Register Edge`
  - `Unregister Edge`, `Set Core LoRa ID`, `Get Core LoRa ID`, `Set hourly reporting schedule`
  - `Get hourly reporting schedule`, `Set logging schedule`, `Get logging schedule`
  - `Set default logging schedule`, `Get default logging schedule`, `Set data reporting number`
  - `Set GPRS reporting parameters`, `Set reporting method`, `Get reporting method`
  - `Add allowed number`, `Remove allowed number`, `Reboot Core`, `Get Core version`
  - `Test GSM signal`, `DC voltage`, `Set metric device address`, `Get metric device address`
  - `Bulk set metric device`, `Credit balance`, `Set credit control status`
  - `Update credit control status`, `Set power limit`, `Reset power limit trigger`
  - `Set time-of-use power limit`, `Set Edge version`, `Get Edge version`, `Set the data log schedule`
  - `Ignored`, `Set Core version`, `List all available Core versions`, `Pull Core version`
  - `Echo the given message to a Core`, `Configure Edge relay buzzing parameters`
  - `Get Edge firmware version`, `Edge firmware version report`, `Edge firmware version report item`
  - `Set software download chunk size for Core`, `Set credentials for pulling Core versions`
  - `Get the Core's record of a meter's version`, `Get Edge critical error report`
  - `Bulk CIU message response`, `Sent a message to a CIU`, `Agent switch log`
  - `Standard Transfer Specification token`, `Active Energy`, `Voltage`, `Current`
  - `Internal Pressure`, `Barometric Pressure`, `Gas Flow`, `Active Power`, `Apparent Power`
  - `Reactive Power`, `Power Factor`, `Phase Angle`, `Frequency`, `Neutral Current`
  - `Phase 1 Line to Neutral Voltage`, `Phase 2 Line to Neutral Voltage`
  - `Phase 3 Line to Neutral Voltage`, `Reactive Energy Import`, `Reactive Energy Export`
  - `meter_reading`, `connection_is_on`, `tou_power_limit_policy`, `serial_number`, `snr`, `rssi`
  - `avg_time`, `num_errors`, `frequency`, `power`, `bandwidth`, `coding_rate`, `spreading_factor`
  - `clock_time`, `meter_address`, `metric_flags`, `reporting_minutes`, `data_type`, `offset`
  - `period`, `logging_minutes`, `data_types`, `report_method_is_gprs`, `telephone_numbers`
  - `telephone_number`, `version`, `model`, `power_limit`, `logging_interval`, `reporting_telephone`
  - `reporting_interval`, `cloud_command_connection_is_on`, `core_command_connection_is_on`
  - `credit_control_connection_is_on`, `credit_control_is_on`, `error_reported`
  - `lid_tamper_detection_reported`, `power_limit_triggered`, `reset_event_reported`
  - `scheduled_outage_in_effect`, `mccmnc`, `latitude`, `longitude`, `device_name`, `address`, `apn`
  - `url`, `has_ssl`, `token`, `username`, `password`, `credit_balance`, `response_method`
  - `message_content`, `networks`, `message_total`, `message_index`, `pulse_delay`, `burst_pulses`
  - `burst_interval`, `chunk_size`, `aws_access_key_id`, `aws_secret_access_key`
  - `critical_error_report`, `type`, `amount`, `currency`, `local_users`, `total_pages_count`
  - `current_page_number`, `state`, `alarm_type`, `sts_status`, `available_credit`, `currency_name`
  - `currency_scale`, `currency_unit`, `num_samples`, `TOKEN_FORMAT_OK`, `VALIDATION_OK`
  - `AUTHENTICATION_OK`, `TOKEN_EXECUTION_OK`, `TOKEN_FORMAT_FAILURE`, `VALIDATION_FAILURE`
  - `AUTHENTICATION_FAILURE`, `TOKEN_EXECUTION_FAILURE`, `TOKEN_NOT_YET_PROCESSED`, `TOKEN_DELIVERED`
- Query parameters: `created_after`, `created_before`, `category`, `message_timestamp_after`, `message_timestamp_before`, `nature`, `id_after`, `id_before`, `is_duplicate`, `meter__in`, `meter__reference`, `bit_harvester`, `site_name`, `metric`

### 2.24 Distribution Losses

- Documentation: [/docs/distribution-losses/](https://api.steama.co/docs/distribution-losses/)
- Documented request examples:
  - `GET /meters/1/utilities/1/distribution_losses/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `distribution_losses`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.25 Exchange Rate

- Documentation: [/docs/exchange-rates/](https://api.steama.co/docs/exchange-rates/)
- Documented request examples:
  - `GET /exchange-rates/`
- Main sections: `Overview`, `Schema`
- Schema/table keys:
  - `source`, `target`, `rate`, `timestamp`
- Query parameters: none listed

### 2.26 Feeder Audit Logs

- Documentation: [/docs/feeder-audit-logs/](https://api.steama.co/docs/feeder-audit-logs/)
- Documented request examples:
  - `GET /feeders/f2a7e1fd-da82-4ec3-ac7e-5876f5b22504/audit-log/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `feeder_id`, `feeder_url`, `feeder_name`, `timestamp`, `attribute`, `changed_from`
  - `changed_to`, `changed_by_id`, `changed_by_username`
- Query parameters: `timestamp_start`, `timestamp_end`, `attribute`, `changed_by_username`

### 2.27 Feeders

- Documentation: [/docs/feeders/](https://api.steama.co/docs/feeders/)
- Documented request examples:
  - `GET /feeders/`
  - `GET /feeders/dcdb4498-a1e5-44f0-9b18-3e7a30a5b9af/`
  - `GET /feeders/:id/data_metrics/?start_time=2023-12-01T00:00:00.000Z&end_time=2023-12-14T11:56:43.837Z`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`, `Actions`
- Operation/choice sections: `List`, `Retrieve`, `Data Metrics`
- Schema/table keys:
  - `id`, `availability_hours_url`, `audit_logs_url`, `country`, `created_at`, `currency_display`
  - `dt_meters_na_count`, `dt_meters_offline_count`, `dt_meters_online_count`, `grid_metrics_url`
  - `latest_availability_hours`, `latest_import_energy`, `latest_reactive_energy`, `name`
  - `num_customers`, `num_meters`, `num_online_meters`, `num_transformers`, `online_meters_counts_url`
  - `import_energy_url`, `reactive_energy_url`, `region`, `residual_energy_balance`
  - `residual_energy_balance_url`, `residual_energy_balance_kwh`, `residual_energy_balance_kwh_url`
  - `response_efficiency`, `response_efficiency_url`, `revenue_30_days`, `revenue_url`
  - `service_based_tariff`, `state`, `tags`, `tags_url`, `timezone`, `updated_at`, `upstream_feeder`
  - `upstream_feeder_name`, `upstream_feeder_url`, `upstream_feeder_voltage_rating`, `url`
  - `utilities_url`, `utility_use_30_days`, `voltage_rating`
- Query parameters: `pagination`

### 2.28 Inverter Forecasts

- Documentation: [/docs/forecasts/](https://api.steama.co/docs/forecasts/)
- Documented request examples:
  - `GET /inverters/123/forecasts/?start_time=2024-01-01T00:00:00Z&end_time=2024-01-02T00:00:00Z`
  - `GET /inverters/123/forecasts/latest/`
  - `GET /sites/456/forecasts/?start_time=2024-01-01T00:00:00Z&end_time=2024-01-02T00:00:00Z`
  - `GET /sites/456/forecasts/latest/`
- Main sections: `Overview`, `Schema`, `Operations`, `Notes`
- Operation/choice sections: `Query Parameters`, `Data Retention and Limits`, `List Inverter Forecasts`, `Get Latest Inverter Forecast`, `List Site Forecasts`, `Get Latest Site Forecast`
- Schema/table keys:
  - `inverter_id`, `site_id`, `company_id`, `horizon`, `interval`, `point_count`, `generated_at`
  - `forecast_start`, `predicted_usage`, `predicted_available_usage`
- Query parameters: `start_time`, `end_time`

### 2.29 Grid Metrics

- Documentation: [/docs/grid-metrics/](https://api.steama.co/docs/grid-metrics/)
- Documented request examples:
  - `GET /sites/9/grid-metrics/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `saidi`, `saifi`, `caidi`, `caifi`, `maidi`, `maifi`
- Query parameters: `start_time`, `end_time`, `time_unit`

### 2.30 Import energy

- Documentation: [/docs/import-energy/](https://api.steama.co/docs/import-energy/)
- Documented request examples:
  - `GET /stats/import-energy/?start_time=2023-01-01T00:00:00&end_time=2023-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `import_energy`
- Query parameters: `start_time`, `end_time`, `resolution`, `data_type`

### 2.31 Invalid Payments

- Documentation: [/docs/invalid-payments/](https://api.steama.co/docs/invalid-payments/)
- Documented request examples:
  - `POST /payments/invalid`
  - `GET /payments/invalid`
  - `GET /payments/invalid/dda2445c-2ab1-431f-805e-8bedcc63f2fb`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `Create`, `List`, `Retrieve`
- Schema/table keys:
  - `id`, `url`, `payment_datetime`, `provider`, `reference`, `raw_input`, `reason`, `customer`
  - `customer_url`, `customer_first_name`, `customer_last_name`, `customer_telephone`
  - `customer_site_name`, `customer_site_url`, `amount`, `currency`, `extra_info`, `created_at`
  - `updated_at`
- Query parameters: none listed

### 2.32 Inverter Audit Logs

- Documentation: [/docs/inverter-audit-logs/](https://api.steama.co/docs/inverter-audit-logs/)
- Documented request examples:
  - `GET /inverters/5/audit-log/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `inverter_id`, `inverter_url`, `inverter_name`, `timestamp`, `attribute`, `changed_from`
  - `changed_to`, `changed_by_id`, `changed_by_username`
- Query parameters: `timestamp_start`, `timestamp_end`, `attribute`, `changed_by_username`

### 2.33 Inverter Metric Readings

- Documentation: [/docs/inverter-metric-readings/](https://api.steama.co/docs/inverter-metric-readings/)
- Documented request examples:
  - `GET /inverters/123/metrics/VOLT/readings/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `reading`
- Query parameters: `start_time`, `end_time`

### 2.34 Inverter Metric Totals

- Documentation: [/docs/inverter-metric-totals/](https://api.steama.co/docs/inverter-metric-totals/)
- Documented request examples:
  - `GET /inverters/9/metrics/VOLT/totals/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `minimum`, `maximum`, `average`, `number_of_data_points`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.35 Inverter Metrics

- Documentation: [/docs/inverter-metrics/](https://api.steama.co/docs/inverter-metrics/)
- Documented request examples:
  - `GET /inverters/123/metrics/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `name`, `units_long`, `units_short`, `axis_label`, `readings_url`, `totals_url`
- Query parameters: none listed

### 2.36 Inverters

- Documentation: [/docs/inverters/](https://api.steama.co/docs/inverters/)
- Documented request examples:
  - `GET /inverters/`
  - `GET /inverters/?is_active=true`
  - `GET /bitharvesters/10/inverters/`
  - `GET /bitharvesters/10/inverters/213/`
  - `PATCH /bitharvesters/10/inverters/210/`
  - `POST /inverters/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Optional Fields`, `Default Fields`, `List`, `Read`, `Update`, `Create`
- Schema/table keys:
  - `id`, `url`, `name`, `reference`, `version`, `utility`, `utility_url`, `utility_name`
  - `metrics_url`, `site`, `site_url`, `site_name`, `bit_harvester`, `bit_harvester_url`
  - `bit_harvester_name`, `bit_harvester_version`, `audit_log_url`, `kw_rating`
  - `latest_reading_timestamp`, `latitude`, `longitude`, `logging_minutes`, `tags_url`, `tags`
- Query parameters: `name`, `reference`, `version`, `site_id`, `site_name`, `bit_harvester_id`, `bit_harvester_name`

### 2.37 Messages

- Documentation: [/docs/messages/](https://api.steama.co/docs/messages/)
- Documented request examples:
  - `GET /messages/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `customers`, `bitharvesters`, `agents`
- Query parameters: none listed

### 2.38 Meter Audit Logs

- Documentation: [/docs/meter-audit-logs/](https://api.steama.co/docs/meter-audit-logs/)
- Documented request examples:
  - `GET /meters/5/audit-log/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `meter_id`, `meter_url`, `meter_name`, `timestamp`, `attribute`, `changed_from`
  - `changed_to`, `changed_by_id`, `changed_by_username`
- Query parameters: `timestamp_start`, `timestamp_end`, `attribute`, `changed_by_username`

### 2.39 Meter Commission Data

- Documentation: [/docs/meter-commission-data/](https://api.steama.co/docs/meter-commission-data/)
- Documented request examples:
  - `POST /meters/10/?fields=commission_data`
- Main sections: `Overview`, `Schema`, `Operations`
- Schema/table keys:
  - `installer`, `feeder`, `distribution_transformer`, `project`, `meter_seal_number`
  - `terminals_connected`, `meter_sealed`, `meter_powered`, `ciu_paired`, `dcu_powered`
  - `bit_harvester_pending`, `check_switching`, `commissioned_status`
- Query parameters: none listed

### 2.40 Meter Manufacturers

- Documentation: [/docs/meter-manufacturers/](https://api.steama.co/docs/meter-manufacturers/)
- Documented request examples:
  - `GET /meters/manfacturers/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `name`
- Query parameters: none listed

### 2.41 Meter Metric Readings

- Documentation: [/docs/meter-metric-readings/](https://api.steama.co/docs/meter-metric-readings/)
- Documented request examples:
  - `GET /meters/123/metrics/VOLT/readings/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `reading`
- Query parameters: `start_time`, `end_time`

### 2.42 Meter Metric Totals

- Documentation: [/docs/meter-metric-totals/](https://api.steama.co/docs/meter-metric-totals/)
- Documented request examples:
  - `GET /meters/9/metrics/VOLT/totals/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `minimum`, `maximum`, `average`, `number_of_data_points`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.43 Meter Metrics

- Documentation: [/docs/meter-metrics/](https://api.steama.co/docs/meter-metrics/)
- Documented request examples:
  - `GET /meters/123/metrics/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `name`, `units_long`, `units_short`, `axis_label`, `readings_url`, `totals_url`
- Query parameters: none listed

### 2.44 Meters

- Documentation: [/docs/meters/](https://api.steama.co/docs/meters/)
- Documented request examples:
  - `GET /meters/?fields=customer_obj[status],anomalous_count`
  - `POST /meters/10/?fields=commission_data`
  - `GET /meters/`
  - `GET /meters/?is_active=true`
  - `GET /bitharvesters/10/meters/`
  - `GET /bitharvesters/10/meters/213/`
  - `PATCH /bitharvesters/10/meters/210/`
  - `POST /meters/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Meter Operating Modes`, `Optional Fields`, `Default Fields`, `List`, `Read`, `Update`, `Create`
- Schema/table keys:
  - `audit_log_url`, `availability_hours_url`, `bit_harvester_name`, `bit_harvester_url`
  - `bit_harvester_version`, `bit_harvester`, `comms_outage_indicator`, `comms_uptime_url`
  - `communication_method_name`, `communication_method`, `connection_is_on_cloud_command`
  - `connection_is_on_local_credit`, `connection_is_on_power_limiting`
  - `connection_is_on_scheduled_outage`, `connection_is_on`, `critical_error_reported`
  - `customer_name`, `customer_url`, `customer`, `directives_url`, `distance_to_bit_harvester`
  - `energy_balance`, `residual_energy_balance_kwh`, `event_logging_minutes`, `feeder`, `feeder_name`
  - `feeder_rating`, `has_ble`, `has_ciu`, `id`, `installer`
  - `last_bit_harvester_assignment_timestamp`, `latest_availability_hours`, `latest_reactive_energy`
  - `latest_meter_reading_timestamp`, `latest_meter_reading`, `latest_signal_num_packet_errors`
  - `latest_signal_rssi`, `latest_signal_timestamp`, `latest_voltage_timestamp`, `latest_voltage`
  - `latitude`, `lid_tamper_detection_reported`, `logging_minutes`, `longitude`, `manufacturer_name`
  - `meter_type`, `meter_type_name`, `metrics_url`, `name`, `oem_name`, `oem`, `overall_uptime_url`
  - `parent_meter_name`, `parent_meter_reference`, `parent_meter_url`, `parent_meter`, `phase`
  - `power_limit_triggered`, `power_limit`, `power_uptime_url`, `project`, `project_name`
  - `pulse_ratio`, `rating`, `reactive_energy_url`, `reference`, `reset_event_reported`, `seal_number`
  - `sim_card_network_provider_name`, `sim_card_imsi`, `sim_card_iccid`, `sim_card`, `site`
  - `site_name`, `tags_url`, `tags`, `theft_detection_threshold`, `timezone`, `tou_power_limit_policy`
  - `url`, `usage_spike_threshold_secondary`, `usage_spike_threshold`, `utility_name`, `utility_url`
  - `utility`, `vendor`, `version`, `commission_data`, `ONL`, `OFL`, `PND`
- Query parameters: `customer_assigned`, `bit_harvester_assigned`, `name`, `reference`, `parent_meter`, `is_active`, `site`, `site_id`, `version`, `counts_enddate`, `bit_harvester`, `tag_id`, `tag_name`, `communication_method`, `manufacturer`, `meter_type`, `oem`, `pagination`, `sim_card_iccid`, `sim_card_imsi`

### 2.45 My Account

- Documentation: [/docs/my-account/](https://api.steama.co/docs/my-account/)
- Documented request examples:
  - `GET /my-account/`
  - `PATCH /my-account/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `Read`, `Update`
- Schema/table keys:
  - `id`, `username`, `email`, `first_name`, `last_name`, `previous_password`, `new_password`
  - `can_read`, `can_create`, `can_edit`, `can_report`, `can_message`, `can_manage_accounts`
  - `can_send_unsafe_commands`, `restricted_site_access`, `default_currency`, `flags`, `company_obj`
- Query parameters: none listed

### 2.46 Network Providers

- Documentation: [/docs/network-providers/](https://api.steama.co/docs/network-providers/)
- Documented request examples:
  - `GET /network/providers/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `name`
- Query parameters: none listed

### 2.47 Online Meters Counts

- Documentation: [/docs/online-meters-counts/](https://api.steama.co/docs/online-meters-counts/)
- Documented request examples:
  - `GET /sites/9/online-meters-counts/?start_time=2015-01-01T00:00:00&end_time=2015-01-07&data_type=DAY`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `sts_meters`, `smart_meters`
- Query parameters: `start_time`, `end_time`, `data_type`

### 2.48 Steama API

- Documentation: [/docs/](https://api.steama.co/docs/)
- Documented request examples:
  - `POST /get-token/`
  - `GET /customers/?last_name=str`
  - `GET /customers/?ordering=-account_balance`
  - `GET /customers/?page=2&page_size=100`
  - `GET /alerts/?default_fields=false&fields=id,meter_obj[name]`
- Main sections: `Overview`, `Collections`, `Authentication`, `Rate Limits`, `Filtering`, `Sorting`, `Pagination`, `Optional and Default Fields`
- Operation/choice sections: `Obtaining a token`, `Authenticating a request`
- Schema/table keys: none listed
- Query parameters: none listed

### 2.49 Payment Counts

- Documentation: [/docs/payment-counts/](https://api.steama.co/docs/payment-counts/)
- Documented request examples:
  - `GET /sites/9/paymentcounts/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `payments`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.50 Reactive energy

- Documentation: [/docs/reactive-energy/](https://api.steama.co/docs/reactive-energy/)
- Documented request examples:
  - `GET /stats/reactive-energy/?start_time=2023-01-01T00:00:00&end_time=2023-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `import`, `export`, `overall`
- Query parameters: `start_time`, `end_time`, `resolution`, `data_type`

### 2.51 Residual Energy Balance kWh

- Documentation: [/docs/residual-energy-balance-kwh/](https://api.steama.co/docs/residual-energy-balance-kwh/)
- Documented request examples:
  - `GET /sites/9/residual-energy-balance-kwh/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `residual_energy_balance_kwh`
- Query parameters: `start_time`, `end_time`

### 2.52 Residual Energy Balance

- Documentation: [/docs/residual-energy-balance/](https://api.steama.co/docs/residual-energy-balance/)
- Documented request examples:
  - `GET /sites/9/residual-energy-balance/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `residual_energy_balance`
- Query parameters: `start_time`, `end_time`

### 2.53 Response efficiency

- Documentation: [/docs/response-efficiency/](https://api.steama.co/docs/response-efficiency/)
- Documented request examples:
  - `GET /sites/9/response-efficiency/?start_time=2023-01-01T00:00:00&end_time=2023-01-07&data_type=DAY`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `smart_meters_response_efficiency`, `sts_meters_response_efficiency`
  - `total_response_efficiency`, `smart_meters_num_customers_paid`, `sts_meters_num_customers_paid`
  - `num_customers_paid`
- Query parameters: `start_time`, `end_time`, `data_type`

### 2.54 Revenue

- Documentation: [/docs/revenue/](https://api.steama.co/docs/revenue/)
- Documented request examples:
  - `GET /sites/9/revenue/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `revenue`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.55 Site Metric Readings

- Documentation: [/docs/site-metric-readings/](https://api.steama.co/docs/site-metric-readings/)
- Documented request examples:
  - `GET /sites/123/metrics/VOLT/readings/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `reading`
- Query parameters: `start_time`, `end_time`

### 2.56 Site Metric Totals

- Documentation: [/docs/site-metric-totals/](https://api.steama.co/docs/site-metric-totals/)
- Documented request examples:
  - `GET /sites/9/metrics/VOLT/totals/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `minimum`, `maximum`, `average`, `number_of_data_points`
- Query parameters: `start_time`, `end_time`, `resolution`

### 2.57 Site Metrics

- Documentation: [/docs/site-metrics/](https://api.steama.co/docs/site-metrics/)
- Documented request examples:
  - `GET /sites/123/metrics/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `name`, `units_long`, `units_short`, `axis_label`, `readings_url`, `totals_url`
- Query parameters: none listed

### 2.58 Sites

- Documentation: [/docs/sites/](https://api.steama.co/docs/sites/)
- Documented request examples:
  - `GET https://api.steama.co/sites/?fields=revenue_30_days,foo`
  - `GET /sites/`
  - `GET /sites/10/`
  - `PUT /sites/10/`
  - `PATCH /sites/10/`
  - `GET /sites/:id/data_metrics/?start_time=2023-12-01T00:00:00.000Z&end_time=2023-12-14T11:56:43.837Z`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`, `Actions`
- Operation/choice sections: `Site Operating Modes`, `Optional Derived Fields`, `Country Codes`, `List`, `Read`, `Replace`, `Update`, `Data Metrics`
- Schema/table keys:
  - `active_core_counts_url`, `active_meter_counts_url`, `availability_hours_url`, `bundle_settings`
  - `communications_url`, `country`, `currency`, `currency_display`, `customer_gateway`, `date_online`
  - `district`, `dt_meter`, `dt_meter_online`, `grid_metrics_url`, `equipment`, `feeder`
  - `feeder_name`, `feeder_url`, `feeder_voltage_rating`, `id`, `is_active`, `latest_reactive_energy`
  - `latest_import_energy`, `latest_complete_meter_readings_timestamp`, `latitude`, `longitude`
  - `metrics_url`, `name`, `num_line_owners`, `num_meters`, `num_online_meters`, `num_customers`
  - `online_meters_counts_url`, `operating_mode`, `payment_counts_url`, `per_kwh_settings`
  - `import_energy_url`, `reactive_energy_url`, `receives_payment_confirmations`
  - `reconcile_meter_statuses`, `send_low_balance_warnings`, `region`, `residual_energy_balance`
  - `residual_energy_balance_url`, `residual_energy_balance_kwh`, `residual_energy_balance_kwh_url`
  - `response_efficiency`, `response_efficiency_url`, `revenue_30_days`, `revenue_7_days`
  - `revenue_url`, `send_line_off_notifications`, `send_line_on_notifications`, `service_based_tariff`
  - `state`, `subscription_plan_charge_hour`, `tags`, `tags_url`, `timezone`, `TOU_hours`, `url`
  - `usage_tiers`, `utilities_url`, `utility_use_30_days`, `utility_use_7_days`, `ONL`, `OFL`, `PND`
  - `MXP`, `MXO`, `AFG`, `ALB`, `DZA`, `ASM`, `AND`, `AGO`, `AIA`, `ATA`, `ATG`, `ARG`, `ARM`, `ABW`
  - `AUS`, `AUT`, `AZE`, `BHS`, `BHR`, `BGD`, `BRB`, `BLR`, `BEL`, `BLZ`, `BEN`, `BMU`, `BTN`, `BOL`
  - `BES`, `BIH`, `BWA`, `BVT`, `BRA`, `IOT`, `BRN`, `BGR`, `BFA`, `BDI`, `CPV`, `KHM`, `CMR`, `CAN`
  - `CYM`, `CAF`, `TCD`, `CHL`, `CHN`, `CXR`, `CCK`, `COL`, `COM`, `COD`, `COG`, `COK`, `CRI`, `HRV`
  - `CUB`, `CUW`, `CYP`, `CZE`, `CIV`, `DNK`, `DJI`, `DMA`, `DOM`, `ECU`, `EGY`, `SLV`, `GNQ`, `ERI`
  - `EST`, `SWZ`, `ETH`, `FLK`, `FRO`, `FJI`, `FIN`, `FRA`, `GUF`, `PYF`, `ATF`, `GAB`, `GMB`, `GEO`
  - `DEU`, `GHA`, `GIB`, `GRC`, `GRL`, `GRD`, `GLP`, `GUM`, `GTM`, `GGY`, `GIN`, `GNB`, `GUY`, `HTI`
  - `HMD`, `VAT`, `HND`, `HKG`, `HUN`, `ISL`, `IND`, `IDN`, `IRN`, `IRQ`, `IRL`, `IMN`, `ISR`, `ITA`
  - `JAM`, `JPN`, `JEY`, `JOR`, `KAZ`, `KEN`, `KIR`, `PRK`, `KOR`, `KWT`, `KGZ`, `LAO`, `LVA`, `LBN`
  - `LSO`, `LBR`, `LBY`, `LIE`, `LTU`, `LUX`, `MAC`, `MDG`, `MWI`, `MYS`, `MDV`, `MLI`, `MLT`, `MHL`
  - `MTQ`, `MRT`, `MUS`, `MYT`, `MEX`, `FSM`, `MDA`, `MCO`, `MNG`, `MNE`, `MSR`, `MAR`, `MOZ`, `MMR`
  - `NAM`, `NRU`, `NPL`, `NLD`, `NCL`, `NZL`, `NIC`, `NER`, `NGA`, `NIU`, `NFK`, `MNP`, `NOR`, `OMN`
  - `PAK`, `PLW`, `PSE`, `PAN`, `PNG`, `PRY`, `PER`, `PHL`, `PCN`, `POL`, `PRT`, `PRI`, `QAT`, `MKD`
  - `ROU`, `RUS`, `RWA`, `REU`, `BLM`, `SHN`, `KNA`, `LCA`, `MAF`, `SPM`, `VCT`, `WSM`, `SMR`, `STP`
  - `SAU`, `SEN`, `SRB`, `SYC`, `SLE`, `SGP`, `SXM`, `SVK`, `SVN`, `SLB`, `SOM`, `ZAF`, `SGS`, `SSD`
  - `ESP`, `LKA`, `SDN`, `SUR`, `SJM`, `SWE`, `CHE`, `SYR`, `TWN`, `TJK`, `TZA`, `THA`, `TLS`, `TGO`
  - `TKL`, `TON`, `TTO`, `TUN`, `TUR`, `TKM`, `TCA`, `TUV`, `UGA`, `UKR`, `ARE`, `GBR`, `UMI`, `USA`
  - `URY`, `UZB`, `VUT`, `VEN`, `VNM`, `VGB`, `VIR`, `WLF`, `ESH`, `YEM`, `ZMB`, `ZWE`, `ALA`
- Query parameters: `pagination`

### 2.59 Stats

- Documentation: [/docs/stats/](https://api.steama.co/docs/stats/)
- Documented request examples:
  - `GET /stats/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `active-core-counts`, `active-meter-counts`, `online-meters-counts`, `reactive-energy`
  - `residual-energy-balance`, `residual-energy-balance-kwh`, `response-efficiency`
  - `availability-hours`, `utility-usage`
- Query parameters: none listed

### 2.60 Tag Audit Logs

- Documentation: [/docs/tag-audit-logs/](https://api.steama.co/docs/tag-audit-logs/)
- Documented request examples:
  - `GET /tags/5/audit-log/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `id`, `tag_id`, `tag_url`, `tag_name`, `timestamp`, `attribute`, `changed_from`, `changed_to`
  - `changed_by_id`, `changed_by_username`
- Query parameters: `timestamp_start`, `timestamp_end`, `attribute`, `changed_by_username`

### 2.61 Tags

- Documentation: [/docs/tags/](https://api.steama.co/docs/tags/)
- Documented request examples:
  - `GET /tags/`
  - `GET /tags/?name=tag-1`
  - `GET /tags/1/`
  - `PATCH /tags/1/`
  - `POST /tags/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`, `Read`, `Update`, `Create`
- Schema/table keys:
  - `id`, `url`, `created_at`, `last_updated_at`, `name`, `description`
- Query parameters: none listed

### 2.62 Transactions

- Documentation: [/docs/transactions/](https://api.steama.co/docs/transactions/)
- Documented request examples:
  - `GET /transactions/`
  - `GET /transactions/3497/`
  - `PUT /transactions/3497/`
  - `PATCH /transactions/3497/`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Categories`, `Providers`, `Synchronization Statuses`, `Optional Fields`, `Default Fields`, `List`, `Read`, `Replace`, `Update`
- Schema/table keys:
  - `id`, `url`, `timestamp`, `amount`, `category`, `reference`, `raw_message`, `raw_input`
  - `account_balance`, `meter_number`, `provider`, `payment_provider`, `customer_id`, `customer_url`
  - `customer_first_name`, `customer_last_name`, `customer_telephone`, `customer_obj`, `site_id`
  - `site_url`, `site_name`, `agent_id`, `agent_url`, `agent_first_name`, `agent_last_name`
  - `agent_telephone`, `user`, `username`, `reversed_by_id`, `reversed_by_url`
  - `reversed_by_reference`, `currency`, `currency_display`, `synchronization_status`, `vat`
  - `Payment`, `Down Payment Charge`, `Loan Repayment Charge`, `Subscription Charge`, `Usage Charge`
  - `Usage Limit Top-up Charge`, `Usage Limit Top-up Charge Cancel`, `Connection Fee Charge`
  - `Connection Fee Paid Off Marker`, `User Credit Update`, `Free Power Adjustment`, `Reversal`
  - `Negative Balance Adjustment`, `SteamaCo API`, `Agent App`, `Agent SMS`, `Agent (Legacy)`
  - `Kopo Kopo`, `Mobile Money SMS`, `Wave Money`, `Vodacom`, `N/A`, `PND`, `SCD`, `FLD`
- Query parameters: `category`, `customer_id`, `customer_first_name`, `customer_last_name`, `customer_telephone`, `site_name`, `site_id`, `reversed_by`, `reference`, `reference_contains`, `created_before`, `created_after`

### 2.63 User Administration

- Documentation: [/docs/user-administration/](https://api.steama.co/docs/user-administration/)
- Documented request examples:
  - `GET /users/`
  - `GET /users/4/`
  - `POST /users/`
  - `PUT /users/45/`
  - `PATCH /users/5/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `Allowed Sites`, `Valid Currencies`, `List`, `Read`, `Create`, `Replace`, `Update`
- Schema/table keys:
  - `id`, `url`, `username`, `email`, `first_name`, `last_name`, `is_active`, `date_joined`
  - `is_data_view`, `receive_diagnostic_emails`, `receive_core_outage_emails`, `can_read`
  - `can_create`, `can_edit`, `can_report`, `can_message`, `can_manage_accounts`
  - `can_send_unsafe_commands`, `restricted_site_access`, `allowed_sites`, `default currency`, `flags`
  - `name`, `KSH`, `TSH`, `NRS`, `XOF`, `ZAR`, `NGN`, `MRU`, `MMK`, `SLL`, `RWF`, `MWK`, `UGX`, `INR`
  - `PGK`
- Query parameters: none listed

### 2.64 Utilities

- Documentation: [/docs/utilities/](https://api.steama.co/docs/utilities/)
- Documented request examples:
  - `GET /utilities/`
  - `GET /utilities/10/`
- Main sections: `Overview`, `Schema`, `Operations`
- Operation/choice sections: `List`, `Read`
- Schema/table keys:
  - `id`, `url`, `name`, `cumulative_unit_large`, `instant_unit_large`, `cumulative_unit_small`
  - `instant_unit_small`, `time_series_label`, `daily_totals_label`, `usage_url`, `readings_url`
  - `distribution_losses_url`
- Query parameters: none listed

### 2.65 Utility Readings

- Documentation: [/docs/utility-readings/](https://api.steama.co/docs/utility-readings/)
- Documented request examples:
  - `GET /customers/9/utilities/2/readings/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `Optional Fields`, `Default Fields`, `List`
- Schema/table keys:
  - `timestamp`, `reading`, `usage_amount`, `is_anomalous`, `meter`, `meter_url`, `meter_reference`
  - `bit_harvester_url`, `bit_harvester_name`, `customer`, `customer_url`, `customer_name`
  - `customer_obj`
- Query parameters: `start_time`, `end_time`

### 2.66 Utility Usage

- Documentation: [/docs/utility-usage/](https://api.steama.co/docs/utility-usage/)
- Documented request examples:
  - `GET /sites/9/utilities/2/usage/?start_time=2015-01-01T00:00:00&end_time=2015-01-07`
- Main sections: `Overview`, `Schema`, `Query Parameters`, `Operations`
- Operation/choice sections: `List`
- Schema/table keys:
  - `timestamp`, `usage`
- Query parameters: `start_time`, `end_time`, `resolution`

## 3. Use rule

This appendix is discovery evidence, not permission to activate a provider
write. Before implementation, the selected page must be reconciled with the
current tenant API `OPTIONS` response, representative sanitized data and the
appropriate read, controlled-write or safety-gated workflow.
