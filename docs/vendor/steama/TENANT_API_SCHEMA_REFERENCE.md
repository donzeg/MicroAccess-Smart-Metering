# SteamaCo Tenant API Schema Reference

## 1. Purpose

This appendix records authenticated collection `OPTIONS` metadata exposed to
the MicroAccess service account on 25 November 2026. It complements the vendor's
documentation pages with the methods and action schemas currently advertised by
the tenant API. No mutation was submitted.

The API exposed 24 root collections and 328 action-field definitions across
collection actions. A missing action schema does not mean that a resource has no
read fields or detail operations; it means the collection `OPTIONS` response did
not publish an action field map for that method.

## 2. Collection and action schemas

### 2.1 `agents`

- Name: Agent List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- API description: A set of API endpoints that allow agents to be viewed and edited.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `id` | `integer` | No | Yes |  |
| `url` | `field` | No | Yes |  |
| `transactions_url` | `field` | No | Yes |  |
| `messages_url` | `field` | No | Yes |  |
| `first_name` | `string` | Yes | No |  |
| `last_name` | `string` | Yes | No |  |
| `telephone` | `string` | Yes | No |  |
| `site` | `field` | Yes | No |  |
| `site_url` | `field` | No | Yes |  |
| `site_name` | `field` | No | Yes |  |
| `language` | `choice` | No | No | `ENG` = English, `SWA` = Swahili, `KWA` = Kinyarwanda, `FR` = French, `AR` = Arabic, `BUR` = Burmese, `CHW` = Chichewa |
| `is_credit_limited` | `boolean` | Yes | No |  |
| `credit_balance` | `decimal` | No | Yes |  |
| `credit_warning_threshold` | `decimal` | No | No |  |
| `password` | `string` | No | No |  |

### 2.2 `alerts`

- Name: Alert List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `actions_url` | `field` | No | Yes |  |
| `alert_type` | `choice` | Yes | No | `MBP` = Meter Bypass, `ILC` = Illegal Connection, `PTA` = Payment Transaction Anomaly |
| `assigned_to_username` | `field` | No | Yes |  |
| `assigned_to` | `integer` | No | No |  |
| `bit_harvester_name` | `field` | No | Yes |  |
| `bit_harvester_url` | `field` | No | Yes |  |
| `bit_harvester` | `integer` | No | No |  |
| `created_at` | `datetime` | No | Yes |  |
| `created` | `datetime` | No | Yes |  |
| `customer_first_name` | `field` | No | Yes |  |
| `customer_last_name` | `field` | No | Yes |  |
| `customer_telephone` | `field` | No | Yes |  |
| `customer_account_number` | `field` | No | Yes |  |
| `customer_url` | `field` | No | Yes |  |
| `customer` | `integer` | No | No |  |
| `description` | `field` | No | Yes |  |
| `event_duration_in_seconds` | `field` | No | Yes |  |
| `event_ended_at` | `datetime` | No | No |  |
| `event_started_at` | `datetime` | No | No |  |
| `first_resolved` | `datetime` | No | Yes |  |
| `id` | `integer` | No | Yes |  |
| `inverter_reference` | `field` | No | Yes |  |
| `inverter_url` | `field` | No | Yes |  |
| `inverter` | `integer` | No | No |  |
| `last_acted_upon` | `datetime` | No | Yes |  |
| `latitude` | `decimal` | No | No |  |
| `longitude` | `decimal` | No | No |  |
| `meter_reference` | `field` | No | Yes |  |
| `meter_url` | `field` | No | Yes |  |
| `meter` | `integer` | No | No |  |
| `priority` | `choice` | Yes | No | `2` = High, `1` = Medium, `0` = Low |
| `site_name` | `field` | No | Yes |  |
| `site_url` | `field` | No | Yes |  |
| `site` | `integer` | No | No |  |
| `feeder_name` | `field` | No | Yes |  |
| `feeder` | `field` | No | Yes |  |
| `state` | `choice` | No | No | `OPN` = Open, `CLS` = Closed, `RES` = Resolved |
| `url` | `field` | No | Yes |  |

#### `GET` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `pagination` | `choice` | No | No | `cursor` = Cursor (count-free) |
| `page` | `integer` | No | No |  |
| `page_size` | `integer` | No | No |  |
| `created_before` | `datetime` | No | No |  |
| `created_after` | `datetime` | No | No |  |
| `state` | `choice` | No | No | `OPN` = Open, `CLS` = Closed, `RES` = Resolved |
| `priority` | `choice` | No | No | `HGH` = High, `MED` = Medium, `LOW` = Low |
| `description` | `text` | No | No |  |

### 2.3 `bitharvesters`

- Name: Bit Harvester List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `GET` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `pagination` | `choice` | No | No | `cursor` = Cursor (count-free) |

### 2.4 `customers`

- Name: Customer List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- API description: A set of API endpoints that allow customers to be viewed and edited.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `account_balance` | `decimal` | No | No |  |
| `account_number` | `string` | No | No |  |
| `address` | `string` | No | No |  |
| `audit_log_url` | `field` | No | Yes |  |
| `availability_hours_url` | `field` | No | Yes |  |
| `balances_url` | `field` | No | Yes |  |
| `bit_harvester` | `field` | No | Yes |  |
| `bit_harvester_name` | `field` | No | Yes |  |
| `bit_harvester_url` | `field` | No | Yes |  |
| `bit_harvester_telephone` | `field` | No | Yes |  |
| `control_type` | `choice` | No | No | `MAN` = Manual, `AUTOC` = Automatic/Cloud, `AUTOSTSL` = Automatic/STS Local, `MANSTSL` = Manual/STS Local |
| `created` | `datetime` | No | No |  |
| `currency_display` | `field` | No | Yes |  |
| `customer_class` | `string` | No | No |  |
| `district` | `field` | No | Yes |  |
| `energy_balance` | `field` | No | Yes |  |
| `residual_energy_balance_kwh` | `field` | No | Yes |  |
| `email` | `email` | No | No |  |
| `energy_price` | `decimal` | No | No |  |
| `feeder` | `field` | No | Yes |  |
| `feeder_name` | `field` | No | Yes |  |
| `feeder_voltage_rating` | `field` | No | Yes |  |
| `feeder_url` | `field` | No | Yes |  |
| `first_name` | `string` | Yes | No |  |
| `id` | `integer` | No | Yes |  |
| `integration_id` | `string` | No | No |  |
| `is_archived` | `boolean` | No | No |  |
| `is_user` | `boolean` | No | No |  |
| `is_field_manager` | `boolean` | No | No |  |
| `is_demo` | `boolean` | No | No |  |
| `index_number` | `string` | No | No |  |
| `last_name` | `string` | No | No |  |
| `language` | `choice` | No | No | `ENG` = English, `SWA` = Swahili (Kenya), `KWA` = Kinyarwanda, `FR` = French, `AR` = Arabic, `BUR` = Burmese, `SWT` = Swahili (Tanzania), `CHW` = Chichewa |
| `latitude` | `float` | No | No |  |
| `longitude` | `float` | No | No |  |
| `low_balance_warning` | `decimal` | No | No |  |
| `low_balance_level` | `decimal` | No | No |  |
| `last_payment_received` | `datetime` | No | Yes |  |
| `last_unit_received` | `field` | No | Yes |  |
| `messages_url` | `field` | No | Yes |  |
| `meters_url` | `field` | No | Yes |  |
| `payment_plan` | `string` | No | No |  |
| `import_energy_url` | `field` | No | Yes |  |
| `reactive_energy_url` | `field` | No | Yes |  |
| `region` | `field` | No | Yes |  |
| `revenue_url` | `field` | No | Yes |  |
| `revision_number` | `field` | No | Yes |  |
| `service_based_tariff` | `choice` | No | No | `A` = A, `B` = B, `C` = C, `D` = D, `E` = E |
| `service_center` | `string` | No | No |  |
| `site` | `field` | Yes | No |  |
| `site_manager` | `field` | No | No |  |
| `site_manager_name` | `field` | No | Yes |  |
| `site_manager_url` | `field` | No | Yes |  |
| `site_manager_telephone` | `field` | No | Yes |  |
| `site_name` | `field` | No | Yes |  |
| `site_url` | `field` | No | Yes |  |
| `state` | `field` | No | Yes |  |
| `tags` | `field` | No | No |  |
| `tags_url` | `field` | No | Yes |  |
| `telephone` | `string` | No | No |  |
| `transactions_url` | `field` | No | Yes |  |
| `TOU_hours` | `string` | No | No |  |
| `url` | `field` | No | Yes |  |
| `user_type` | `choice` | No | No | `NA` = Not Specified, `RES` = Residential, `BUS` = Business, `INS` = Institution |
| `utilities_url` | `field` | No | Yes |  |
| `utility_use_30_days` | `field` | No | Yes |  |

#### `GET` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `pagination` | `choice` | No | No | `cursor` = Cursor (count-free) |

### 2.5 `directives-v2`

- Name: Directive Service Api
- Allowed methods: `GET, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.6 `directives`

- Name: Directive List
- Allowed methods: `GET, HEAD, OPTIONS`
- API description: A set of API endpoints that allow directives to be viewed and edited.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.7 `dlms-event-logs`

- Name: Meter Event Log List
- Allowed methods: `GET, HEAD, OPTIONS`
- API description: Returns meter event logs for a company to which user belongs.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.8 `exchange-rates`

- Name: Exchange Rate List
- Allowed methods: `GET, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.9 `feeders`

- Name: Feeder List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `GET` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `pagination` | `choice` | No | No | `cursor` = Cursor (count-free) |

### 2.10 `invalid-payments`

- Name: Invalid Payment Viewset List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `id` | `string` | No | No |  |
| `url` | `field` | No | Yes |  |
| `customer_url` | `field` | No | Yes |  |
| `customer_telephone` | `field` | No | Yes |  |
| `customer_first_name` | `field` | No | Yes |  |
| `customer_last_name` | `field` | No | Yes |  |
| `customer_site_name` | `field` | No | Yes |  |
| `customer_site_url` | `field` | No | Yes |  |
| `sts_token_info` | `nested object` | No | No |  |
| `created_at` | `datetime` | No | Yes |  |
| `updated_at` | `datetime` | No | Yes |  |
| `payment_datetime` | `datetime` | Yes | No |  |
| `provider` | `choice` | Yes | No | `FLT` = Flutterwave, `STR` = Sterling |
| `reference` | `string` | Yes | No |  |
| `raw_input` | `field` | Yes | No |  |
| `reason` | `choice` | Yes | No | `INVALID_COMPANY` = Invalid company, `NO_PROVIDER_CONFIRMATION` = No provider confirmation, `VALUE_MISMATCH` = Value mismatch, `OTHER` = Other, `MISSING_METER_REFERENCE` = Missing meter reference, `INVALID_METER_REFERENCE` = Invalid meter reference, `CURRENCY_MISMATCH` = Currency mismatch, `NO_METER_REFERENCE` = No meter reference, `WRONG_METER_REFERENCE` = Wrong meter reference, `NO_METER_CUSTOMER` = No meter customer, `WRONG_SITE_ID_VALUE` = Site id is wrong |
| `amount` | `decimal` | No | No |  |
| `currency` | `string` | No | No |  |
| `extra_info` | `field` | No | No |  |
| `customer` | `field` | No | No |  |
| `company` | `field` | No | No |  |

### 2.11 `inverters`

- Name: Inverter List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- API description: A set of API endpoints that allow inverters to be listed.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `id` | `integer` | No | Yes |  |
| `url` | `field` | No | Yes |  |
| `name` | `string` | No | No |  |
| `reference` | `string` | Yes | No |  |
| `version` | `choice` | Yes | No | `VICTRO` = Victron Inverter |
| `utility` | `field` | No | Yes |  |
| `utility_url` | `field` | No | Yes |  |
| `utility_name` | `field` | No | Yes |  |
| `metrics_url` | `field` | No | Yes |  |
| `site` | `field` | No | No |  |
| `site_url` | `field` | No | Yes |  |
| `site_name` | `field` | No | Yes |  |
| `bit_harvester` | `field` | No | No |  |
| `bit_harvester_url` | `field` | No | Yes |  |
| `bit_harvester_name` | `field` | No | Yes |  |
| `bit_harvester_version` | `field` | No | Yes |  |
| `audit_log_url` | `field` | No | Yes |  |
| `forecasts_url` | `field` | No | Yes |  |
| `kw_rating` | `decimal` | No | No |  |
| `latest_reading_timestamp` | `datetime` | No | Yes |  |
| `latitude` | `decimal` | No | No |  |
| `longitude` | `decimal` | No | No |  |
| `logging_minutes` | `integer` | No | No |  |
| `integration_id` | `string` | No | No |  |
| `tags_url` | `field` | No | Yes |  |
| `tags` | `field` | No | No |  |

### 2.12 `messages`

- Name: Message List
- Allowed methods: `GET, HEAD, OPTIONS`
- API description: A set of API endpoints for entity-specific message sub-collections.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.13 `meter-manufacturers`

- Name: Meter Manufacturer List
- Allowed methods: `GET, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.14 `meter-original-equipment-manufacturers`

- Name: Meter Oem List
- Allowed methods: `GET, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.15 `meters`

- Name: Meter List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `audit_log_url` | `field` | No | Yes |  |
| `event_log_url` | `field` | No | Yes |  |
| `availability_hours_url` | `field` | No | Yes |  |
| `bit_harvester_logging_minutes` | `field` | No | Yes |  |
| `bit_harvester_name` | `field` | No | Yes |  |
| `bit_harvester_url` | `field` | No | Yes |  |
| `bit_harvester_version` | `field` | No | Yes |  |
| `bit_harvester` | `field` | No | No |  |
| `comms_outage_indicator` | `field` | No | Yes |  |
| `comms_uptime_url` | `field` | No | Yes |  |
| `communication_method_name` | `field` | No | Yes |  |
| `communication_method` | `field` | No | No |  |
| `connection_is_on_cloud_command` | `field` | No | Yes |  |
| `connection_is_on_local_credit` | `boolean` | No | Yes |  |
| `connection_is_on_power_limiting` | `field` | No | Yes |  |
| `connection_is_on_scheduled_outage` | `boolean` | No | Yes |  |
| `connection_is_on` | `boolean` | No | Yes |  |
| `critical_error_reported` | `boolean` | No | Yes |  |
| `customer_name` | `field` | No | Yes |  |
| `customer_service_based_tariff` | `field` | No | Yes |  |
| `customer_url` | `field` | No | Yes |  |
| `customer` | `integer` | No | No |  |
| `directives_url` | `field` | No | Yes |  |
| `distance_to_bit_harvester` | `field` | No | Yes |  |
| `energy_balance` | `decimal` | No | Yes |  |
| `residual_energy_balance_kwh_url` | `field` | No | Yes |  |
| `event_logging_minutes` | `integer` | No | No |  |
| `feeder_name` | `field` | No | Yes |  |
| `feeder_rating` | `field` | No | Yes |  |
| `feeder` | `field` | No | Yes |  |
| `has_ble` | `boolean` | No | Yes |  |
| `has_ciu` | `boolean` | No | No |  |
| `id` | `integer` | No | Yes |  |
| `import_energy_url` | `field` | No | Yes |  |
| `installer` | `string` | No | No |  |
| `last_bit_harvester_assignment_timestamp` | `datetime` | No | Yes |  |
| `latest_meter_reading` | `field` | No | Yes |  |
| `latest_meter_reading_add_logging` | `field` | No | Yes |  |
| `latest_meter_reading_timestamp` | `field` | No | Yes |  |
| `latest_signal_num_packet_errors` | `integer` | No | Yes |  |
| `latest_signal_rssi` | `float` | No | Yes |  |
| `latest_signal_timestamp` | `datetime` | No | Yes |  |
| `latest_voltage_timestamp` | `datetime` | No | Yes |  |
| `latest_voltage` | `float` | No | Yes |  |
| `latitude` | `decimal` | No | No |  |
| `lid_tamper_detection_reported` | `boolean` | No | Yes |  |
| `logging_minutes` | `integer` | No | No |  |
| `longitude` | `decimal` | No | No |  |
| `manufacturer_name` | `field` | No | Yes |  |
| `meter_type_name` | `field` | No | Yes |  |
| `meter_type` | `field` | No | No |  |
| `metrics_url` | `field` | No | Yes |  |
| `name` | `string` | No | No |  |
| `oem` | `field` | No | Yes |  |
| `oem_name` | `field` | No | Yes |  |
| `offline_duration_minutes` | `field` | No | Yes |  |
| `offline_duration_status` | `field` | No | Yes |  |
| `overall_uptime_url` | `field` | No | Yes |  |
| `parent_meter_name` | `field` | No | Yes |  |
| `parent_meter_reference` | `field` | No | Yes |  |
| `parent_meter_url` | `field` | No | Yes |  |
| `parent_meter` | `field` | No | No |  |
| `phase` | `field` | No | Yes |  |
| `power_limit_triggered` | `boolean` | No | Yes |  |
| `power_limit` | `float` | No | Yes |  |
| `power_uptime_url` | `field` | No | Yes |  |
| `project_name` | `field` | No | Yes |  |
| `project` | `field` | No | No |  |
| `pulse_ratio` | `float` | No | No |  |
| `rating` | `integer` | No | No |  |
| `reactive_energy_url` | `field` | No | Yes |  |
| `reference` | `string` | Yes | No |  |
| `reset_event_reported` | `boolean` | No | Yes |  |
| `seal_number` | `string` | No | No |  |
| `sim_card_iccid` | `field` | No | Yes |  |
| `sim_card_imsi` | `field` | No | Yes |  |
| `sim_card_network_provider_name` | `field` | No | Yes |  |
| `sim_card` | `field` | No | No |  |
| `site_name` | `field` | No | Yes |  |
| `site` | `field` | No | No |  |
| `tags_url` | `field` | No | Yes |  |
| `tags` | `field` | No | No |  |
| `theft_detection_threshold` | `float` | No | No |  |
| `timezone` | `choice` | No | No | `Africa/Abidjan` = Africa/Abidjan, `Africa/Accra` = Africa/Accra, `Africa/Addis_Ababa` = Africa/Addis_Ababa, `Africa/Algiers` = Africa/Algiers, `Africa/Asmara` = Africa/Asmara, `Africa/Asmera` = Africa/Asmera, `Africa/Bamako` = Africa/Bamako, `Africa/Bangui` = Africa/Bangui, `Africa/Banjul` = Africa/Banjul, `Africa/Bissau` = Africa/Bissau, `Africa/Blantyre` = Africa/Blantyre, `Africa/Brazzaville` = Africa/Brazzaville, `Africa/Bujumbura` = Africa/Bujumbura, `Africa/Cairo` = Africa/Cairo, `Africa/Casablanca` = Africa/Casablanca, `Africa/Ceuta` = Africa/Ceuta, `Africa/Conakry` = Africa/Conakry, `Africa/Dakar` = Africa/Dakar, `Africa/Dar_es_Salaam` = Africa/Dar_es_Salaam, `Africa/Djibouti` = Africa/Djibouti, `Africa/Douala` = Africa/Douala, `Africa/El_Aaiun` = Africa/El_Aaiun, `Africa/Freetown` = Africa/Freetown, `Africa/Gaborone` = Africa/Gaborone, `Africa/Harare` = Africa/Harare, `Africa/Johannesburg` = Africa/Johannesburg, `Africa/Juba` = Africa/Juba, `Africa/Kampala` = Africa/Kampala, `Africa/Khartoum` = Africa/Khartoum, `Africa/Kigali` = Africa/Kigali, `Africa/Kinshasa` = Africa/Kinshasa, `Africa/Lagos` = Africa/Lagos, `Africa/Libreville` = Africa/Libreville, `Africa/Lome` = Africa/Lome, `Africa/Luanda` = Africa/Luanda, `Africa/Lubumbashi` = Africa/Lubumbashi, `Africa/Lusaka` = Africa/Lusaka, `Africa/Malabo` = Africa/Malabo, `Africa/Maputo` = Africa/Maputo, `Africa/Maseru` = Africa/Maseru, `Africa/Mbabane` = Africa/Mbabane, `Africa/Mogadishu` = Africa/Mogadishu, `Africa/Monrovia` = Africa/Monrovia, `Africa/Nairobi` = Africa/Nairobi, `Africa/Ndjamena` = Africa/Ndjamena, `Africa/Niamey` = Africa/Niamey, `Africa/Nouakchott` = Africa/Nouakchott, `Africa/Ouagadougou` = Africa/Ouagadougou, `Africa/Porto-Novo` = Africa/Porto-Novo, `Africa/Sao_Tome` = Africa/Sao_Tome, `Africa/Timbuktu` = Africa/Timbuktu, `Africa/Tripoli` = Africa/Tripoli, `Africa/Tunis` = Africa/Tunis, `Africa/Windhoek` = Africa/Windhoek, `America/Adak` = America/Adak, `America/Anchorage` = America/Anchorage, `America/Anguilla` = America/Anguilla, `America/Antigua` = America/Antigua, `America/Araguaina` = America/Araguaina, `America/Argentina/Buenos_Aires` = America/Argentina/Buenos_Aires, `America/Argentina/Catamarca` = America/Argentina/Catamarca, `America/Argentina/ComodRivadavia` = America/Argentina/ComodRivadavia, `America/Argentina/Cordoba` = America/Argentina/Cordoba, `America/Argentina/Jujuy` = America/Argentina/Jujuy, `America/Argentina/La_Rioja` = America/Argentina/La_Rioja, `America/Argentina/Mendoza` = America/Argentina/Mendoza, `America/Argentina/Rio_Gallegos` = America/Argentina/Rio_Gallegos, `America/Argentina/Salta` = America/Argentina/Salta, `America/Argentina/San_Juan` = America/Argentina/San_Juan, `America/Argentina/San_Luis` = America/Argentina/San_Luis, `America/Argentina/Tucuman` = America/Argentina/Tucuman, `America/Argentina/Ushuaia` = America/Argentina/Ushuaia, `America/Aruba` = America/Aruba, `America/Asuncion` = America/Asuncion, `America/Atikokan` = America/Atikokan, `America/Atka` = America/Atka, `America/Bahia` = America/Bahia, `America/Bahia_Banderas` = America/Bahia_Banderas, `America/Barbados` = America/Barbados, `America/Belem` = America/Belem, `America/Belize` = America/Belize, `America/Blanc-Sablon` = America/Blanc-Sablon, `America/Boa_Vista` = America/Boa_Vista, `America/Bogota` = America/Bogota, `America/Boise` = America/Boise, `America/Buenos_Aires` = America/Buenos_Aires, `America/Cambridge_Bay` = America/Cambridge_Bay, `America/Campo_Grande` = America/Campo_Grande, `America/Cancun` = America/Cancun, `America/Caracas` = America/Caracas, `America/Catamarca` = America/Catamarca, `America/Cayenne` = America/Cayenne, `America/Cayman` = America/Cayman, `America/Chicago` = America/Chicago, `America/Chihuahua` = America/Chihuahua, `America/Ciudad_Juarez` = America/Ciudad_Juarez, `America/Coral_Harbour` = America/Coral_Harbour, `America/Cordoba` = America/Cordoba, `America/Costa_Rica` = America/Costa_Rica, `America/Creston` = America/Creston, `America/Cuiaba` = America/Cuiaba, `America/Curacao` = America/Curacao, `America/Danmarkshavn` = America/Danmarkshavn, `America/Dawson` = America/Dawson, `America/Dawson_Creek` = America/Dawson_Creek, `America/Denver` = America/Denver, `America/Detroit` = America/Detroit, `America/Dominica` = America/Dominica, `America/Edmonton` = America/Edmonton, `America/Eirunepe` = America/Eirunepe, `America/El_Salvador` = America/El_Salvador, `America/Ensenada` = America/Ensenada, `America/Fort_Nelson` = America/Fort_Nelson, `America/Fort_Wayne` = America/Fort_Wayne, `America/Fortaleza` = America/Fortaleza, `America/Glace_Bay` = America/Glace_Bay, `America/Godthab` = America/Godthab, `America/Goose_Bay` = America/Goose_Bay, `America/Grand_Turk` = America/Grand_Turk, `America/Grenada` = America/Grenada, `America/Guadeloupe` = America/Guadeloupe, `America/Guatemala` = America/Guatemala, `America/Guayaquil` = America/Guayaquil, `America/Guyana` = America/Guyana, `America/Halifax` = America/Halifax, `America/Havana` = America/Havana, `America/Hermosillo` = America/Hermosillo, `America/Indiana/Indianapolis` = America/Indiana/Indianapolis, `America/Indiana/Knox` = America/Indiana/Knox, `America/Indiana/Marengo` = America/Indiana/Marengo, `America/Indiana/Petersburg` = America/Indiana/Petersburg, `America/Indiana/Tell_City` = America/Indiana/Tell_City, `America/Indiana/Vevay` = America/Indiana/Vevay, `America/Indiana/Vincennes` = America/Indiana/Vincennes, `America/Indiana/Winamac` = America/Indiana/Winamac, `America/Indianapolis` = America/Indianapolis, `America/Inuvik` = America/Inuvik, `America/Iqaluit` = America/Iqaluit, `America/Jamaica` = America/Jamaica, `America/Jujuy` = America/Jujuy, `America/Juneau` = America/Juneau, `America/Kentucky/Louisville` = America/Kentucky/Louisville, `America/Kentucky/Monticello` = America/Kentucky/Monticello, `America/Knox_IN` = America/Knox_IN, `America/Kralendijk` = America/Kralendijk, `America/La_Paz` = America/La_Paz, `America/Lima` = America/Lima, `America/Los_Angeles` = America/Los_Angeles, `America/Louisville` = America/Louisville, `America/Lower_Princes` = America/Lower_Princes, `America/Maceio` = America/Maceio, `America/Managua` = America/Managua, `America/Manaus` = America/Manaus, `America/Marigot` = America/Marigot, `America/Martinique` = America/Martinique, `America/Matamoros` = America/Matamoros, `America/Mazatlan` = America/Mazatlan, `America/Mendoza` = America/Mendoza, `America/Menominee` = America/Menominee, `America/Merida` = America/Merida, `America/Metlakatla` = America/Metlakatla, `America/Mexico_City` = America/Mexico_City, `America/Miquelon` = America/Miquelon, `America/Moncton` = America/Moncton, `America/Monterrey` = America/Monterrey, `America/Montevideo` = America/Montevideo, `America/Montreal` = America/Montreal, `America/Montserrat` = America/Montserrat, `America/Nassau` = America/Nassau, `America/New_York` = America/New_York, `America/Nipigon` = America/Nipigon, `America/Nome` = America/Nome, `America/Noronha` = America/Noronha, `America/North_Dakota/Beulah` = America/North_Dakota/Beulah, `America/North_Dakota/Center` = America/North_Dakota/Center, `America/North_Dakota/New_Salem` = America/North_Dakota/New_Salem, `America/Nuuk` = America/Nuuk, `America/Ojinaga` = America/Ojinaga, `America/Panama` = America/Panama, `America/Pangnirtung` = America/Pangnirtung, `America/Paramaribo` = America/Paramaribo, `America/Phoenix` = America/Phoenix, `America/Port-au-Prince` = America/Port-au-Prince, `America/Port_of_Spain` = America/Port_of_Spain, `America/Porto_Acre` = America/Porto_Acre, `America/Porto_Velho` = America/Porto_Velho, `America/Puerto_Rico` = America/Puerto_Rico, `America/Punta_Arenas` = America/Punta_Arenas, `America/Rainy_River` = America/Rainy_River, `America/Rankin_Inlet` = America/Rankin_Inlet, `America/Recife` = America/Recife, `America/Regina` = America/Regina, `America/Resolute` = America/Resolute, `America/Rio_Branco` = America/Rio_Branco, `America/Rosario` = America/Rosario, `America/Santa_Isabel` = America/Santa_Isabel, `America/Santarem` = America/Santarem, `America/Santiago` = America/Santiago, `America/Santo_Domingo` = America/Santo_Domingo, `America/Sao_Paulo` = America/Sao_Paulo, `America/Scoresbysund` = America/Scoresbysund, `America/Shiprock` = America/Shiprock, `America/Sitka` = America/Sitka, `America/St_Barthelemy` = America/St_Barthelemy, `America/St_Johns` = America/St_Johns, `America/St_Kitts` = America/St_Kitts, `America/St_Lucia` = America/St_Lucia, `America/St_Thomas` = America/St_Thomas, `America/St_Vincent` = America/St_Vincent, `America/Swift_Current` = America/Swift_Current, `America/Tegucigalpa` = America/Tegucigalpa, `America/Thule` = America/Thule, `America/Thunder_Bay` = America/Thunder_Bay, `America/Tijuana` = America/Tijuana, `America/Toronto` = America/Toronto, `America/Tortola` = America/Tortola, `America/Vancouver` = America/Vancouver, `America/Virgin` = America/Virgin, `America/Whitehorse` = America/Whitehorse, `America/Winnipeg` = America/Winnipeg, `America/Yakutat` = America/Yakutat, `America/Yellowknife` = America/Yellowknife, `Antarctica/Casey` = Antarctica/Casey, `Antarctica/Davis` = Antarctica/Davis, `Antarctica/DumontDUrville` = Antarctica/DumontDUrville, `Antarctica/Macquarie` = Antarctica/Macquarie, `Antarctica/Mawson` = Antarctica/Mawson, `Antarctica/McMurdo` = Antarctica/McMurdo, `Antarctica/Palmer` = Antarctica/Palmer, `Antarctica/Rothera` = Antarctica/Rothera, `Antarctica/South_Pole` = Antarctica/South_Pole, `Antarctica/Syowa` = Antarctica/Syowa, `Antarctica/Troll` = Antarctica/Troll, `Antarctica/Vostok` = Antarctica/Vostok, `Arctic/Longyearbyen` = Arctic/Longyearbyen, `Asia/Aden` = Asia/Aden, `Asia/Almaty` = Asia/Almaty, `Asia/Amman` = Asia/Amman, `Asia/Anadyr` = Asia/Anadyr, `Asia/Aqtau` = Asia/Aqtau, `Asia/Aqtobe` = Asia/Aqtobe, `Asia/Ashgabat` = Asia/Ashgabat, `Asia/Ashkhabad` = Asia/Ashkhabad, `Asia/Atyrau` = Asia/Atyrau, `Asia/Baghdad` = Asia/Baghdad, `Asia/Bahrain` = Asia/Bahrain, `Asia/Baku` = Asia/Baku, `Asia/Bangkok` = Asia/Bangkok, `Asia/Barnaul` = Asia/Barnaul, `Asia/Beirut` = Asia/Beirut, `Asia/Bishkek` = Asia/Bishkek, `Asia/Brunei` = Asia/Brunei, `Asia/Calcutta` = Asia/Calcutta, `Asia/Chita` = Asia/Chita, `Asia/Choibalsan` = Asia/Choibalsan, `Asia/Chongqing` = Asia/Chongqing, `Asia/Chungking` = Asia/Chungking, `Asia/Colombo` = Asia/Colombo, `Asia/Dacca` = Asia/Dacca, `Asia/Damascus` = Asia/Damascus, `Asia/Dhaka` = Asia/Dhaka, `Asia/Dili` = Asia/Dili, `Asia/Dubai` = Asia/Dubai, `Asia/Dushanbe` = Asia/Dushanbe, `Asia/Famagusta` = Asia/Famagusta, `Asia/Gaza` = Asia/Gaza, `Asia/Harbin` = Asia/Harbin, `Asia/Hebron` = Asia/Hebron, `Asia/Ho_Chi_Minh` = Asia/Ho_Chi_Minh, `Asia/Hong_Kong` = Asia/Hong_Kong, `Asia/Hovd` = Asia/Hovd, `Asia/Irkutsk` = Asia/Irkutsk, `Asia/Istanbul` = Asia/Istanbul, `Asia/Jakarta` = Asia/Jakarta, `Asia/Jayapura` = Asia/Jayapura, `Asia/Jerusalem` = Asia/Jerusalem, `Asia/Kabul` = Asia/Kabul, `Asia/Kamchatka` = Asia/Kamchatka, `Asia/Karachi` = Asia/Karachi, `Asia/Kashgar` = Asia/Kashgar, `Asia/Kathmandu` = Asia/Kathmandu, `Asia/Katmandu` = Asia/Katmandu, `Asia/Khandyga` = Asia/Khandyga, `Asia/Kolkata` = Asia/Kolkata, `Asia/Krasnoyarsk` = Asia/Krasnoyarsk, `Asia/Kuala_Lumpur` = Asia/Kuala_Lumpur, `Asia/Kuching` = Asia/Kuching, `Asia/Kuwait` = Asia/Kuwait, `Asia/Macao` = Asia/Macao, `Asia/Macau` = Asia/Macau, `Asia/Magadan` = Asia/Magadan, `Asia/Makassar` = Asia/Makassar, `Asia/Manila` = Asia/Manila, `Asia/Muscat` = Asia/Muscat, `Asia/Nicosia` = Asia/Nicosia, `Asia/Novokuznetsk` = Asia/Novokuznetsk, `Asia/Novosibirsk` = Asia/Novosibirsk, `Asia/Omsk` = Asia/Omsk, `Asia/Oral` = Asia/Oral, `Asia/Phnom_Penh` = Asia/Phnom_Penh, `Asia/Pontianak` = Asia/Pontianak, `Asia/Pyongyang` = Asia/Pyongyang, `Asia/Qatar` = Asia/Qatar, `Asia/Qostanay` = Asia/Qostanay, `Asia/Qyzylorda` = Asia/Qyzylorda, `Asia/Rangoon` = Asia/Rangoon, `Asia/Riyadh` = Asia/Riyadh, `Asia/Saigon` = Asia/Saigon, `Asia/Sakhalin` = Asia/Sakhalin, `Asia/Samarkand` = Asia/Samarkand, `Asia/Seoul` = Asia/Seoul, `Asia/Shanghai` = Asia/Shanghai, `Asia/Singapore` = Asia/Singapore, `Asia/Srednekolymsk` = Asia/Srednekolymsk, `Asia/Taipei` = Asia/Taipei, `Asia/Tashkent` = Asia/Tashkent, `Asia/Tbilisi` = Asia/Tbilisi, `Asia/Tehran` = Asia/Tehran, `Asia/Tel_Aviv` = Asia/Tel_Aviv, `Asia/Thimbu` = Asia/Thimbu, `Asia/Thimphu` = Asia/Thimphu, `Asia/Tokyo` = Asia/Tokyo, `Asia/Tomsk` = Asia/Tomsk, `Asia/Ujung_Pandang` = Asia/Ujung_Pandang, `Asia/Ulaanbaatar` = Asia/Ulaanbaatar, `Asia/Ulan_Bator` = Asia/Ulan_Bator, `Asia/Urumqi` = Asia/Urumqi, `Asia/Ust-Nera` = Asia/Ust-Nera, `Asia/Vientiane` = Asia/Vientiane, `Asia/Vladivostok` = Asia/Vladivostok, `Asia/Yakutsk` = Asia/Yakutsk, `Asia/Yangon` = Asia/Yangon, `Asia/Yekaterinburg` = Asia/Yekaterinburg, `Asia/Yerevan` = Asia/Yerevan, `Atlantic/Azores` = Atlantic/Azores, `Atlantic/Bermuda` = Atlantic/Bermuda, `Atlantic/Canary` = Atlantic/Canary, `Atlantic/Cape_Verde` = Atlantic/Cape_Verde, `Atlantic/Faeroe` = Atlantic/Faeroe, `Atlantic/Faroe` = Atlantic/Faroe, `Atlantic/Jan_Mayen` = Atlantic/Jan_Mayen, `Atlantic/Madeira` = Atlantic/Madeira, `Atlantic/Reykjavik` = Atlantic/Reykjavik, `Atlantic/South_Georgia` = Atlantic/South_Georgia, `Atlantic/St_Helena` = Atlantic/St_Helena, `Atlantic/Stanley` = Atlantic/Stanley, `Australia/ACT` = Australia/ACT, `Australia/Adelaide` = Australia/Adelaide, `Australia/Brisbane` = Australia/Brisbane, `Australia/Broken_Hill` = Australia/Broken_Hill, `Australia/Canberra` = Australia/Canberra, `Australia/Currie` = Australia/Currie, `Australia/Darwin` = Australia/Darwin, `Australia/Eucla` = Australia/Eucla, `Australia/Hobart` = Australia/Hobart, `Australia/LHI` = Australia/LHI, `Australia/Lindeman` = Australia/Lindeman, `Australia/Lord_Howe` = Australia/Lord_Howe, `Australia/Melbourne` = Australia/Melbourne, `Australia/NSW` = Australia/NSW, `Australia/North` = Australia/North, `Australia/Perth` = Australia/Perth, `Australia/Queensland` = Australia/Queensland, `Australia/South` = Australia/South, `Australia/Sydney` = Australia/Sydney, `Australia/Tasmania` = Australia/Tasmania, `Australia/Victoria` = Australia/Victoria, `Australia/West` = Australia/West, `Australia/Yancowinna` = Australia/Yancowinna, `Brazil/Acre` = Brazil/Acre, `Brazil/DeNoronha` = Brazil/DeNoronha, `Brazil/East` = Brazil/East, `Brazil/West` = Brazil/West, `CET` = CET, `CST6CDT` = CST6CDT, `Canada/Atlantic` = Canada/Atlantic, `Canada/Central` = Canada/Central, `Canada/Eastern` = Canada/Eastern, `Canada/Mountain` = Canada/Mountain, `Canada/Newfoundland` = Canada/Newfoundland, `Canada/Pacific` = Canada/Pacific, `Canada/Saskatchewan` = Canada/Saskatchewan, `Canada/Yukon` = Canada/Yukon, `Chile/Continental` = Chile/Continental, `Chile/EasterIsland` = Chile/EasterIsland, `Cuba` = Cuba, `EET` = EET, `EST` = EST, `EST5EDT` = EST5EDT, `Egypt` = Egypt, `Eire` = Eire, `Etc/GMT` = Etc/GMT, `Etc/GMT+0` = Etc/GMT+0, `Etc/GMT+1` = Etc/GMT+1, `Etc/GMT+10` = Etc/GMT+10, `Etc/GMT+11` = Etc/GMT+11, `Etc/GMT+12` = Etc/GMT+12, `Etc/GMT+2` = Etc/GMT+2, `Etc/GMT+3` = Etc/GMT+3, `Etc/GMT+4` = Etc/GMT+4, `Etc/GMT+5` = Etc/GMT+5, `Etc/GMT+6` = Etc/GMT+6, `Etc/GMT+7` = Etc/GMT+7, `Etc/GMT+8` = Etc/GMT+8, `Etc/GMT+9` = Etc/GMT+9, `Etc/GMT-0` = Etc/GMT-0, `Etc/GMT-1` = Etc/GMT-1, `Etc/GMT-10` = Etc/GMT-10, `Etc/GMT-11` = Etc/GMT-11, `Etc/GMT-12` = Etc/GMT-12, `Etc/GMT-13` = Etc/GMT-13, `Etc/GMT-14` = Etc/GMT-14, `Etc/GMT-2` = Etc/GMT-2, `Etc/GMT-3` = Etc/GMT-3, `Etc/GMT-4` = Etc/GMT-4, `Etc/GMT-5` = Etc/GMT-5, `Etc/GMT-6` = Etc/GMT-6, `Etc/GMT-7` = Etc/GMT-7, `Etc/GMT-8` = Etc/GMT-8, `Etc/GMT-9` = Etc/GMT-9, `Etc/GMT0` = Etc/GMT0, `Etc/Greenwich` = Etc/Greenwich, `Etc/UCT` = Etc/UCT, `Etc/UTC` = Etc/UTC, `Etc/Universal` = Etc/Universal, `Etc/Zulu` = Etc/Zulu, `Europe/Amsterdam` = Europe/Amsterdam, `Europe/Andorra` = Europe/Andorra, `Europe/Astrakhan` = Europe/Astrakhan, `Europe/Athens` = Europe/Athens, `Europe/Belfast` = Europe/Belfast, `Europe/Belgrade` = Europe/Belgrade, `Europe/Berlin` = Europe/Berlin, `Europe/Bratislava` = Europe/Bratislava, `Europe/Brussels` = Europe/Brussels, `Europe/Bucharest` = Europe/Bucharest, `Europe/Budapest` = Europe/Budapest, `Europe/Busingen` = Europe/Busingen, `Europe/Chisinau` = Europe/Chisinau, `Europe/Copenhagen` = Europe/Copenhagen, `Europe/Dublin` = Europe/Dublin, `Europe/Gibraltar` = Europe/Gibraltar, `Europe/Guernsey` = Europe/Guernsey, `Europe/Helsinki` = Europe/Helsinki, `Europe/Isle_of_Man` = Europe/Isle_of_Man, `Europe/Istanbul` = Europe/Istanbul, `Europe/Jersey` = Europe/Jersey, `Europe/Kaliningrad` = Europe/Kaliningrad, `Europe/Kiev` = Europe/Kiev, `Europe/Kirov` = Europe/Kirov, `Europe/Kyiv` = Europe/Kyiv, `Europe/Lisbon` = Europe/Lisbon, `Europe/Ljubljana` = Europe/Ljubljana, `Europe/London` = Europe/London, `Europe/Luxembourg` = Europe/Luxembourg, `Europe/Madrid` = Europe/Madrid, `Europe/Malta` = Europe/Malta, `Europe/Mariehamn` = Europe/Mariehamn, `Europe/Minsk` = Europe/Minsk, `Europe/Monaco` = Europe/Monaco, `Europe/Moscow` = Europe/Moscow, `Europe/Nicosia` = Europe/Nicosia, `Europe/Oslo` = Europe/Oslo, `Europe/Paris` = Europe/Paris, `Europe/Podgorica` = Europe/Podgorica, `Europe/Prague` = Europe/Prague, `Europe/Riga` = Europe/Riga, `Europe/Rome` = Europe/Rome, `Europe/Samara` = Europe/Samara, `Europe/San_Marino` = Europe/San_Marino, `Europe/Sarajevo` = Europe/Sarajevo, `Europe/Saratov` = Europe/Saratov, `Europe/Simferopol` = Europe/Simferopol, `Europe/Skopje` = Europe/Skopje, `Europe/Sofia` = Europe/Sofia, `Europe/Stockholm` = Europe/Stockholm, `Europe/Tallinn` = Europe/Tallinn, `Europe/Tirane` = Europe/Tirane, `Europe/Tiraspol` = Europe/Tiraspol, `Europe/Ulyanovsk` = Europe/Ulyanovsk, `Europe/Uzhgorod` = Europe/Uzhgorod, `Europe/Vaduz` = Europe/Vaduz, `Europe/Vatican` = Europe/Vatican, `Europe/Vienna` = Europe/Vienna, `Europe/Vilnius` = Europe/Vilnius, `Europe/Volgograd` = Europe/Volgograd, `Europe/Warsaw` = Europe/Warsaw, `Europe/Zagreb` = Europe/Zagreb, `Europe/Zaporozhye` = Europe/Zaporozhye, `Europe/Zurich` = Europe/Zurich, `GB` = GB, `GB-Eire` = GB-Eire, `GMT` = GMT, `GMT+0` = GMT+0, `GMT-0` = GMT-0, `GMT0` = GMT0, `Greenwich` = Greenwich, `HST` = HST, `Hongkong` = Hongkong, `Iceland` = Iceland, `Indian/Antananarivo` = Indian/Antananarivo, `Indian/Chagos` = Indian/Chagos, `Indian/Christmas` = Indian/Christmas, `Indian/Cocos` = Indian/Cocos, `Indian/Comoro` = Indian/Comoro, `Indian/Kerguelen` = Indian/Kerguelen, `Indian/Mahe` = Indian/Mahe, `Indian/Maldives` = Indian/Maldives, `Indian/Mauritius` = Indian/Mauritius, `Indian/Mayotte` = Indian/Mayotte, `Indian/Reunion` = Indian/Reunion, `Iran` = Iran, `Israel` = Israel, `Jamaica` = Jamaica, `Japan` = Japan, `Kwajalein` = Kwajalein, `Libya` = Libya, `MET` = MET, `MST` = MST, `MST7MDT` = MST7MDT, `Mexico/BajaNorte` = Mexico/BajaNorte, `Mexico/BajaSur` = Mexico/BajaSur, `Mexico/General` = Mexico/General, `NZ` = NZ, `NZ-CHAT` = NZ-CHAT, `Navajo` = Navajo, `PRC` = PRC, `PST8PDT` = PST8PDT, `Pacific/Apia` = Pacific/Apia, `Pacific/Auckland` = Pacific/Auckland, `Pacific/Bougainville` = Pacific/Bougainville, `Pacific/Chatham` = Pacific/Chatham, `Pacific/Chuuk` = Pacific/Chuuk, `Pacific/Easter` = Pacific/Easter, `Pacific/Efate` = Pacific/Efate, `Pacific/Enderbury` = Pacific/Enderbury, `Pacific/Fakaofo` = Pacific/Fakaofo, `Pacific/Fiji` = Pacific/Fiji, `Pacific/Funafuti` = Pacific/Funafuti, `Pacific/Galapagos` = Pacific/Galapagos, `Pacific/Gambier` = Pacific/Gambier, `Pacific/Guadalcanal` = Pacific/Guadalcanal, `Pacific/Guam` = Pacific/Guam, `Pacific/Honolulu` = Pacific/Honolulu, `Pacific/Johnston` = Pacific/Johnston, `Pacific/Kanton` = Pacific/Kanton, `Pacific/Kiritimati` = Pacific/Kiritimati, `Pacific/Kosrae` = Pacific/Kosrae, `Pacific/Kwajalein` = Pacific/Kwajalein, `Pacific/Majuro` = Pacific/Majuro, `Pacific/Marquesas` = Pacific/Marquesas, `Pacific/Midway` = Pacific/Midway, `Pacific/Nauru` = Pacific/Nauru, `Pacific/Niue` = Pacific/Niue, `Pacific/Norfolk` = Pacific/Norfolk, `Pacific/Noumea` = Pacific/Noumea, `Pacific/Pago_Pago` = Pacific/Pago_Pago, `Pacific/Palau` = Pacific/Palau, `Pacific/Pitcairn` = Pacific/Pitcairn, `Pacific/Pohnpei` = Pacific/Pohnpei, `Pacific/Ponape` = Pacific/Ponape, `Pacific/Port_Moresby` = Pacific/Port_Moresby, `Pacific/Rarotonga` = Pacific/Rarotonga, `Pacific/Saipan` = Pacific/Saipan, `Pacific/Samoa` = Pacific/Samoa, `Pacific/Tahiti` = Pacific/Tahiti, `Pacific/Tarawa` = Pacific/Tarawa, `Pacific/Tongatapu` = Pacific/Tongatapu, `Pacific/Truk` = Pacific/Truk, `Pacific/Wake` = Pacific/Wake, `Pacific/Wallis` = Pacific/Wallis, `Pacific/Yap` = Pacific/Yap, `Poland` = Poland, `Portugal` = Portugal, `ROC` = ROC, `ROK` = ROK, `Singapore` = Singapore, `Turkey` = Turkey, `UCT` = UCT, `US/Alaska` = US/Alaska, `US/Aleutian` = US/Aleutian, `US/Arizona` = US/Arizona, `US/Central` = US/Central, `US/East-Indiana` = US/East-Indiana, `US/Eastern` = US/Eastern, `US/Hawaii` = US/Hawaii, `US/Indiana-Starke` = US/Indiana-Starke, `US/Michigan` = US/Michigan, `US/Mountain` = US/Mountain, `US/Pacific` = US/Pacific, `US/Samoa` = US/Samoa, `UTC` = UTC, `Universal` = Universal, `W-SU` = W-SU, `WET` = WET, `Zulu` = Zulu |
| `tou_power_limit_policy` | `string` | No | Yes |  |
| `url` | `field` | No | Yes |  |
| `usage_spike_threshold_secondary` | `float` | No | No |  |
| `usage_spike_threshold` | `float` | No | No |  |
| `utility_name` | `field` | No | Yes |  |
| `utility_url` | `field` | No | Yes |  |
| `utility` | `field` | No | Yes |  |
| `vendor` | `string` | No | No |  |
| `version` | `choice` | No | No | `V5` = Version 5.0, `V5p1` = Version 5.1, `V5p2` = Version 5.2, `V5p3` = Version 5.3, `V5p4` = Version 5.4.0, `V5p4p1` = Version 5.4.1, `V5p4p2` = Version 5.4.2, `V5p4p3` = Version 5.4.3, `V5p4p4` = Version 5.4.4, `V5p4p5` = Version 5.4.5, `V5p5` = Version 5.5, `V5p5p1` = Version 5.5.1, `V5p5p2` = Version 5.5.2, `V5p5p3` = Version 5.5.3, `V5p5p4` = Version 5.5.4, `V5p5p5` = Version 5.5.5, `V6` = Version 6, `CALINM` = Calinmeter Single Phase Meter, `D3100G` = Donsun DS3100 GPRS, `D3000G` = Donsun DS3000 GPRS, `D1100G` = Donsun DS1100 GPRS, `D1000G` = Donsun DS1000 GPRS, `D3100D` = Donsun DS3100 via DCU, `D3000D` = Donsun DS3000 via DCU, `D1100D` = Donsun DS1100 via DCU, `D1000D` = Donsun DS1000 via DCU, `DSC100` = Donsun DSC100 DCU, `KZ1000G` = Chint KZ1000G, `KZ3000G` = Chint 3-phase GPRS CHS320, `WS1000G` = Wellsun WS1000 GPRS, `WS3000G` = Wellsun WS3000 GPRS, `LG3000G` = Longi LG3000 GPRS, `VERSION_ARMESE_WASION_A100_KT` = Armese aMeter100-KT, `VERSION_ARMESE_WASION_A300_KT` = Armese aMeter300-KT, `VERSION_ARMESE_WASION_A300_CT` = Armese aMeter300-CT, `VERSION_WASION_A100_KT` = Wasion aMeter100-KT, `VERSION_WASION_A300_CT` = Wasion aMeter300-CT, `VERSION_WASION_A300_KT` = Wasion aMeter300-KT, `HEXCELL_DDSY1088` = Hexcell DDSY1088 GPRS, `HEXCELL_DTSY1088` = Hexcell DTSY1088 GPRS, `VERSION_KELM_KM101` = Kelm KM101 GPRS, `VERSION_KELM_KM301` = Kelm KM301 GPRS, `VERSION_STAR_KELM_DTS27_CT` = Star Kelm DTS27 CT GPRS, `APEX1` = Conlog APEX1 GPRS, `WBEC44_09` = Conlog wBEC44(09), `WBEC44_X` = Conlog wBEC44(X), `DDSY-T02G` = YTL Singe phase 2-Wire GPRS meter, `DTS353BG` = YTL Three phase 4-Wire GPRS meter, `DDZY1277-STS` = Kelin Single phase 2-Wire GPRS meter, `DTZY1277-STS` = Kelin Three phase 4-Wire GPRS meter |

#### `GET` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `pagination` | `choice` | No | No | `cursor` = Cursor (count-free) |

### 2.16 `my-account`

- Name: User My Account
- Allowed methods: `GET, PUT, PATCH, HEAD, OPTIONS`
- API description: An API endpoint allowing a user to read and update their own basic account information.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `PUT` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `id` | `integer` | No | Yes |  |
| `username` | `string` | No | Yes |  |
| `email` | `email` | No | No |  |
| `first_name` | `string` | No | No |  |
| `last_name` | `string` | No | No |  |
| `previous_password` | `string` | No | No |  |
| `new_password` | `string` | No | No |  |
| `can_read` | `boolean` | No | Yes |  |
| `can_create` | `boolean` | No | Yes |  |
| `can_edit` | `boolean` | No | Yes |  |
| `can_report` | `boolean` | No | Yes |  |
| `can_message` | `boolean` | No | Yes |  |
| `can_manage_accounts` | `boolean` | No | Yes |  |
| `can_send_unsafe_commands` | `boolean` | No | No |  |
| `can_view_dashboards` | `boolean` | No | No |  |
| `restricted_site_access` | `boolean` | No | Yes |  |
| `default_currency` | `choice` | No | No | `USD` = USD, `KSH` = KSh, `TSH` = TSh, `NRS` = NRs, `XOF` = FCFA, `ZAR` = ZaR, `NGN` = NgN, `MRU` = MRU, `MMK` = Ks, `SLL` = Le, `RWF` = FRw, `MWK` = MK, `UGX` = Ush, `INR` = INR, `PGK` = PGK |
| `company_obj` | `nested object` | No | Yes |  |
| `default_timezone` | `choice` | No | No | `Africa/Abidjan` = Africa/Abidjan, `Africa/Accra` = Africa/Accra, `Africa/Addis_Ababa` = Africa/Addis_Ababa, `Africa/Algiers` = Africa/Algiers, `Africa/Asmara` = Africa/Asmara, `Africa/Asmera` = Africa/Asmera, `Africa/Bamako` = Africa/Bamako, `Africa/Bangui` = Africa/Bangui, `Africa/Banjul` = Africa/Banjul, `Africa/Bissau` = Africa/Bissau, `Africa/Blantyre` = Africa/Blantyre, `Africa/Brazzaville` = Africa/Brazzaville, `Africa/Bujumbura` = Africa/Bujumbura, `Africa/Cairo` = Africa/Cairo, `Africa/Casablanca` = Africa/Casablanca, `Africa/Ceuta` = Africa/Ceuta, `Africa/Conakry` = Africa/Conakry, `Africa/Dakar` = Africa/Dakar, `Africa/Dar_es_Salaam` = Africa/Dar_es_Salaam, `Africa/Djibouti` = Africa/Djibouti, `Africa/Douala` = Africa/Douala, `Africa/El_Aaiun` = Africa/El_Aaiun, `Africa/Freetown` = Africa/Freetown, `Africa/Gaborone` = Africa/Gaborone, `Africa/Harare` = Africa/Harare, `Africa/Johannesburg` = Africa/Johannesburg, `Africa/Juba` = Africa/Juba, `Africa/Kampala` = Africa/Kampala, `Africa/Khartoum` = Africa/Khartoum, `Africa/Kigali` = Africa/Kigali, `Africa/Kinshasa` = Africa/Kinshasa, `Africa/Lagos` = Africa/Lagos, `Africa/Libreville` = Africa/Libreville, `Africa/Lome` = Africa/Lome, `Africa/Luanda` = Africa/Luanda, `Africa/Lubumbashi` = Africa/Lubumbashi, `Africa/Lusaka` = Africa/Lusaka, `Africa/Malabo` = Africa/Malabo, `Africa/Maputo` = Africa/Maputo, `Africa/Maseru` = Africa/Maseru, `Africa/Mbabane` = Africa/Mbabane, `Africa/Mogadishu` = Africa/Mogadishu, `Africa/Monrovia` = Africa/Monrovia, `Africa/Nairobi` = Africa/Nairobi, `Africa/Ndjamena` = Africa/Ndjamena, `Africa/Niamey` = Africa/Niamey, `Africa/Nouakchott` = Africa/Nouakchott, `Africa/Ouagadougou` = Africa/Ouagadougou, `Africa/Porto-Novo` = Africa/Porto-Novo, `Africa/Sao_Tome` = Africa/Sao_Tome, `Africa/Timbuktu` = Africa/Timbuktu, `Africa/Tripoli` = Africa/Tripoli, `Africa/Tunis` = Africa/Tunis, `Africa/Windhoek` = Africa/Windhoek, `America/Adak` = America/Adak, `America/Anchorage` = America/Anchorage, `America/Anguilla` = America/Anguilla, `America/Antigua` = America/Antigua, `America/Araguaina` = America/Araguaina, `America/Argentina/Buenos_Aires` = America/Argentina/Buenos_Aires, `America/Argentina/Catamarca` = America/Argentina/Catamarca, `America/Argentina/ComodRivadavia` = America/Argentina/ComodRivadavia, `America/Argentina/Cordoba` = America/Argentina/Cordoba, `America/Argentina/Jujuy` = America/Argentina/Jujuy, `America/Argentina/La_Rioja` = America/Argentina/La_Rioja, `America/Argentina/Mendoza` = America/Argentina/Mendoza, `America/Argentina/Rio_Gallegos` = America/Argentina/Rio_Gallegos, `America/Argentina/Salta` = America/Argentina/Salta, `America/Argentina/San_Juan` = America/Argentina/San_Juan, `America/Argentina/San_Luis` = America/Argentina/San_Luis, `America/Argentina/Tucuman` = America/Argentina/Tucuman, `America/Argentina/Ushuaia` = America/Argentina/Ushuaia, `America/Aruba` = America/Aruba, `America/Asuncion` = America/Asuncion, `America/Atikokan` = America/Atikokan, `America/Atka` = America/Atka, `America/Bahia` = America/Bahia, `America/Bahia_Banderas` = America/Bahia_Banderas, `America/Barbados` = America/Barbados, `America/Belem` = America/Belem, `America/Belize` = America/Belize, `America/Blanc-Sablon` = America/Blanc-Sablon, `America/Boa_Vista` = America/Boa_Vista, `America/Bogota` = America/Bogota, `America/Boise` = America/Boise, `America/Buenos_Aires` = America/Buenos_Aires, `America/Cambridge_Bay` = America/Cambridge_Bay, `America/Campo_Grande` = America/Campo_Grande, `America/Cancun` = America/Cancun, `America/Caracas` = America/Caracas, `America/Catamarca` = America/Catamarca, `America/Cayenne` = America/Cayenne, `America/Cayman` = America/Cayman, `America/Chicago` = America/Chicago, `America/Chihuahua` = America/Chihuahua, `America/Ciudad_Juarez` = America/Ciudad_Juarez, `America/Coral_Harbour` = America/Coral_Harbour, `America/Cordoba` = America/Cordoba, `America/Costa_Rica` = America/Costa_Rica, `America/Coyhaique` = America/Coyhaique, `America/Creston` = America/Creston, `America/Cuiaba` = America/Cuiaba, `America/Curacao` = America/Curacao, `America/Danmarkshavn` = America/Danmarkshavn, `America/Dawson` = America/Dawson, `America/Dawson_Creek` = America/Dawson_Creek, `America/Denver` = America/Denver, `America/Detroit` = America/Detroit, `America/Dominica` = America/Dominica, `America/Edmonton` = America/Edmonton, `America/Eirunepe` = America/Eirunepe, `America/El_Salvador` = America/El_Salvador, `America/Ensenada` = America/Ensenada, `America/Fort_Nelson` = America/Fort_Nelson, `America/Fort_Wayne` = America/Fort_Wayne, `America/Fortaleza` = America/Fortaleza, `America/Glace_Bay` = America/Glace_Bay, `America/Godthab` = America/Godthab, `America/Goose_Bay` = America/Goose_Bay, `America/Grand_Turk` = America/Grand_Turk, `America/Grenada` = America/Grenada, `America/Guadeloupe` = America/Guadeloupe, `America/Guatemala` = America/Guatemala, `America/Guayaquil` = America/Guayaquil, `America/Guyana` = America/Guyana, `America/Halifax` = America/Halifax, `America/Havana` = America/Havana, `America/Hermosillo` = America/Hermosillo, `America/Indiana/Indianapolis` = America/Indiana/Indianapolis, `America/Indiana/Knox` = America/Indiana/Knox, `America/Indiana/Marengo` = America/Indiana/Marengo, `America/Indiana/Petersburg` = America/Indiana/Petersburg, `America/Indiana/Tell_City` = America/Indiana/Tell_City, `America/Indiana/Vevay` = America/Indiana/Vevay, `America/Indiana/Vincennes` = America/Indiana/Vincennes, `America/Indiana/Winamac` = America/Indiana/Winamac, `America/Indianapolis` = America/Indianapolis, `America/Inuvik` = America/Inuvik, `America/Iqaluit` = America/Iqaluit, `America/Jamaica` = America/Jamaica, `America/Jujuy` = America/Jujuy, `America/Juneau` = America/Juneau, `America/Kentucky/Louisville` = America/Kentucky/Louisville, `America/Kentucky/Monticello` = America/Kentucky/Monticello, `America/Knox_IN` = America/Knox_IN, `America/Kralendijk` = America/Kralendijk, `America/La_Paz` = America/La_Paz, `America/Lima` = America/Lima, `America/Los_Angeles` = America/Los_Angeles, `America/Louisville` = America/Louisville, `America/Lower_Princes` = America/Lower_Princes, `America/Maceio` = America/Maceio, `America/Managua` = America/Managua, `America/Manaus` = America/Manaus, `America/Marigot` = America/Marigot, `America/Martinique` = America/Martinique, `America/Matamoros` = America/Matamoros, `America/Mazatlan` = America/Mazatlan, `America/Mendoza` = America/Mendoza, `America/Menominee` = America/Menominee, `America/Merida` = America/Merida, `America/Metlakatla` = America/Metlakatla, `America/Mexico_City` = America/Mexico_City, `America/Miquelon` = America/Miquelon, `America/Moncton` = America/Moncton, `America/Monterrey` = America/Monterrey, `America/Montevideo` = America/Montevideo, `America/Montreal` = America/Montreal, `America/Montserrat` = America/Montserrat, `America/Nassau` = America/Nassau, `America/New_York` = America/New_York, `America/Nipigon` = America/Nipigon, `America/Nome` = America/Nome, `America/Noronha` = America/Noronha, `America/North_Dakota/Beulah` = America/North_Dakota/Beulah, `America/North_Dakota/Center` = America/North_Dakota/Center, `America/North_Dakota/New_Salem` = America/North_Dakota/New_Salem, `America/Nuuk` = America/Nuuk, `America/Ojinaga` = America/Ojinaga, `America/Panama` = America/Panama, `America/Pangnirtung` = America/Pangnirtung, `America/Paramaribo` = America/Paramaribo, `America/Phoenix` = America/Phoenix, `America/Port-au-Prince` = America/Port-au-Prince, `America/Port_of_Spain` = America/Port_of_Spain, `America/Porto_Acre` = America/Porto_Acre, `America/Porto_Velho` = America/Porto_Velho, `America/Puerto_Rico` = America/Puerto_Rico, `America/Punta_Arenas` = America/Punta_Arenas, `America/Rainy_River` = America/Rainy_River, `America/Rankin_Inlet` = America/Rankin_Inlet, `America/Recife` = America/Recife, `America/Regina` = America/Regina, `America/Resolute` = America/Resolute, `America/Rio_Branco` = America/Rio_Branco, `America/Rosario` = America/Rosario, `America/Santa_Isabel` = America/Santa_Isabel, `America/Santarem` = America/Santarem, `America/Santiago` = America/Santiago, `America/Santo_Domingo` = America/Santo_Domingo, `America/Sao_Paulo` = America/Sao_Paulo, `America/Scoresbysund` = America/Scoresbysund, `America/Shiprock` = America/Shiprock, `America/Sitka` = America/Sitka, `America/St_Barthelemy` = America/St_Barthelemy, `America/St_Johns` = America/St_Johns, `America/St_Kitts` = America/St_Kitts, `America/St_Lucia` = America/St_Lucia, `America/St_Thomas` = America/St_Thomas, `America/St_Vincent` = America/St_Vincent, `America/Swift_Current` = America/Swift_Current, `America/Tegucigalpa` = America/Tegucigalpa, `America/Thule` = America/Thule, `America/Thunder_Bay` = America/Thunder_Bay, `America/Tijuana` = America/Tijuana, `America/Toronto` = America/Toronto, `America/Tortola` = America/Tortola, `America/Vancouver` = America/Vancouver, `America/Virgin` = America/Virgin, `America/Whitehorse` = America/Whitehorse, `America/Winnipeg` = America/Winnipeg, `America/Yakutat` = America/Yakutat, `America/Yellowknife` = America/Yellowknife, `Antarctica/Casey` = Antarctica/Casey, `Antarctica/Davis` = Antarctica/Davis, `Antarctica/DumontDUrville` = Antarctica/DumontDUrville, `Antarctica/Macquarie` = Antarctica/Macquarie, `Antarctica/Mawson` = Antarctica/Mawson, `Antarctica/McMurdo` = Antarctica/McMurdo, `Antarctica/Palmer` = Antarctica/Palmer, `Antarctica/Rothera` = Antarctica/Rothera, `Antarctica/South_Pole` = Antarctica/South_Pole, `Antarctica/Syowa` = Antarctica/Syowa, `Antarctica/Troll` = Antarctica/Troll, `Antarctica/Vostok` = Antarctica/Vostok, `Arctic/Longyearbyen` = Arctic/Longyearbyen, `Asia/Aden` = Asia/Aden, `Asia/Almaty` = Asia/Almaty, `Asia/Amman` = Asia/Amman, `Asia/Anadyr` = Asia/Anadyr, `Asia/Aqtau` = Asia/Aqtau, `Asia/Aqtobe` = Asia/Aqtobe, `Asia/Ashgabat` = Asia/Ashgabat, `Asia/Ashkhabad` = Asia/Ashkhabad, `Asia/Atyrau` = Asia/Atyrau, `Asia/Baghdad` = Asia/Baghdad, `Asia/Bahrain` = Asia/Bahrain, `Asia/Baku` = Asia/Baku, `Asia/Bangkok` = Asia/Bangkok, `Asia/Barnaul` = Asia/Barnaul, `Asia/Beirut` = Asia/Beirut, `Asia/Bishkek` = Asia/Bishkek, `Asia/Brunei` = Asia/Brunei, `Asia/Calcutta` = Asia/Calcutta, `Asia/Chita` = Asia/Chita, `Asia/Choibalsan` = Asia/Choibalsan, `Asia/Chongqing` = Asia/Chongqing, `Asia/Chungking` = Asia/Chungking, `Asia/Colombo` = Asia/Colombo, `Asia/Dacca` = Asia/Dacca, `Asia/Damascus` = Asia/Damascus, `Asia/Dhaka` = Asia/Dhaka, `Asia/Dili` = Asia/Dili, `Asia/Dubai` = Asia/Dubai, `Asia/Dushanbe` = Asia/Dushanbe, `Asia/Famagusta` = Asia/Famagusta, `Asia/Gaza` = Asia/Gaza, `Asia/Harbin` = Asia/Harbin, `Asia/Hebron` = Asia/Hebron, `Asia/Ho_Chi_Minh` = Asia/Ho_Chi_Minh, `Asia/Hong_Kong` = Asia/Hong_Kong, `Asia/Hovd` = Asia/Hovd, `Asia/Irkutsk` = Asia/Irkutsk, `Asia/Istanbul` = Asia/Istanbul, `Asia/Jakarta` = Asia/Jakarta, `Asia/Jayapura` = Asia/Jayapura, `Asia/Jerusalem` = Asia/Jerusalem, `Asia/Kabul` = Asia/Kabul, `Asia/Kamchatka` = Asia/Kamchatka, `Asia/Karachi` = Asia/Karachi, `Asia/Kashgar` = Asia/Kashgar, `Asia/Kathmandu` = Asia/Kathmandu, `Asia/Katmandu` = Asia/Katmandu, `Asia/Khandyga` = Asia/Khandyga, `Asia/Kolkata` = Asia/Kolkata, `Asia/Krasnoyarsk` = Asia/Krasnoyarsk, `Asia/Kuala_Lumpur` = Asia/Kuala_Lumpur, `Asia/Kuching` = Asia/Kuching, `Asia/Kuwait` = Asia/Kuwait, `Asia/Macao` = Asia/Macao, `Asia/Macau` = Asia/Macau, `Asia/Magadan` = Asia/Magadan, `Asia/Makassar` = Asia/Makassar, `Asia/Manila` = Asia/Manila, `Asia/Muscat` = Asia/Muscat, `Asia/Nicosia` = Asia/Nicosia, `Asia/Novokuznetsk` = Asia/Novokuznetsk, `Asia/Novosibirsk` = Asia/Novosibirsk, `Asia/Omsk` = Asia/Omsk, `Asia/Oral` = Asia/Oral, `Asia/Phnom_Penh` = Asia/Phnom_Penh, `Asia/Pontianak` = Asia/Pontianak, `Asia/Pyongyang` = Asia/Pyongyang, `Asia/Qatar` = Asia/Qatar, `Asia/Qostanay` = Asia/Qostanay, `Asia/Qyzylorda` = Asia/Qyzylorda, `Asia/Rangoon` = Asia/Rangoon, `Asia/Riyadh` = Asia/Riyadh, `Asia/Saigon` = Asia/Saigon, `Asia/Sakhalin` = Asia/Sakhalin, `Asia/Samarkand` = Asia/Samarkand, `Asia/Seoul` = Asia/Seoul, `Asia/Shanghai` = Asia/Shanghai, `Asia/Singapore` = Asia/Singapore, `Asia/Srednekolymsk` = Asia/Srednekolymsk, `Asia/Taipei` = Asia/Taipei, `Asia/Tashkent` = Asia/Tashkent, `Asia/Tbilisi` = Asia/Tbilisi, `Asia/Tehran` = Asia/Tehran, `Asia/Tel_Aviv` = Asia/Tel_Aviv, `Asia/Thimbu` = Asia/Thimbu, `Asia/Thimphu` = Asia/Thimphu, `Asia/Tokyo` = Asia/Tokyo, `Asia/Tomsk` = Asia/Tomsk, `Asia/Ujung_Pandang` = Asia/Ujung_Pandang, `Asia/Ulaanbaatar` = Asia/Ulaanbaatar, `Asia/Ulan_Bator` = Asia/Ulan_Bator, `Asia/Urumqi` = Asia/Urumqi, `Asia/Ust-Nera` = Asia/Ust-Nera, `Asia/Vientiane` = Asia/Vientiane, `Asia/Vladivostok` = Asia/Vladivostok, `Asia/Yakutsk` = Asia/Yakutsk, `Asia/Yangon` = Asia/Yangon, `Asia/Yekaterinburg` = Asia/Yekaterinburg, `Asia/Yerevan` = Asia/Yerevan, `Atlantic/Azores` = Atlantic/Azores, `Atlantic/Bermuda` = Atlantic/Bermuda, `Atlantic/Canary` = Atlantic/Canary, `Atlantic/Cape_Verde` = Atlantic/Cape_Verde, `Atlantic/Faeroe` = Atlantic/Faeroe, `Atlantic/Faroe` = Atlantic/Faroe, `Atlantic/Jan_Mayen` = Atlantic/Jan_Mayen, `Atlantic/Madeira` = Atlantic/Madeira, `Atlantic/Reykjavik` = Atlantic/Reykjavik, `Atlantic/South_Georgia` = Atlantic/South_Georgia, `Atlantic/St_Helena` = Atlantic/St_Helena, `Atlantic/Stanley` = Atlantic/Stanley, `Australia/ACT` = Australia/ACT, `Australia/Adelaide` = Australia/Adelaide, `Australia/Brisbane` = Australia/Brisbane, `Australia/Broken_Hill` = Australia/Broken_Hill, `Australia/Canberra` = Australia/Canberra, `Australia/Currie` = Australia/Currie, `Australia/Darwin` = Australia/Darwin, `Australia/Eucla` = Australia/Eucla, `Australia/Hobart` = Australia/Hobart, `Australia/LHI` = Australia/LHI, `Australia/Lindeman` = Australia/Lindeman, `Australia/Lord_Howe` = Australia/Lord_Howe, `Australia/Melbourne` = Australia/Melbourne, `Australia/NSW` = Australia/NSW, `Australia/North` = Australia/North, `Australia/Perth` = Australia/Perth, `Australia/Queensland` = Australia/Queensland, `Australia/South` = Australia/South, `Australia/Sydney` = Australia/Sydney, `Australia/Tasmania` = Australia/Tasmania, `Australia/Victoria` = Australia/Victoria, `Australia/West` = Australia/West, `Australia/Yancowinna` = Australia/Yancowinna, `Brazil/Acre` = Brazil/Acre, `Brazil/DeNoronha` = Brazil/DeNoronha, `Brazil/East` = Brazil/East, `Brazil/West` = Brazil/West, `CET` = CET, `CST6CDT` = CST6CDT, `Canada/Atlantic` = Canada/Atlantic, `Canada/Central` = Canada/Central, `Canada/Eastern` = Canada/Eastern, `Canada/Mountain` = Canada/Mountain, `Canada/Newfoundland` = Canada/Newfoundland, `Canada/Pacific` = Canada/Pacific, `Canada/Saskatchewan` = Canada/Saskatchewan, `Canada/Yukon` = Canada/Yukon, `Chile/Continental` = Chile/Continental, `Chile/EasterIsland` = Chile/EasterIsland, `Cuba` = Cuba, `EET` = EET, `EST` = EST, `EST5EDT` = EST5EDT, `Egypt` = Egypt, `Eire` = Eire, `Etc/GMT` = Etc/GMT, `Etc/GMT+0` = Etc/GMT+0, `Etc/GMT+1` = Etc/GMT+1, `Etc/GMT+10` = Etc/GMT+10, `Etc/GMT+11` = Etc/GMT+11, `Etc/GMT+12` = Etc/GMT+12, `Etc/GMT+2` = Etc/GMT+2, `Etc/GMT+3` = Etc/GMT+3, `Etc/GMT+4` = Etc/GMT+4, `Etc/GMT+5` = Etc/GMT+5, `Etc/GMT+6` = Etc/GMT+6, `Etc/GMT+7` = Etc/GMT+7, `Etc/GMT+8` = Etc/GMT+8, `Etc/GMT+9` = Etc/GMT+9, `Etc/GMT-0` = Etc/GMT-0, `Etc/GMT-1` = Etc/GMT-1, `Etc/GMT-10` = Etc/GMT-10, `Etc/GMT-11` = Etc/GMT-11, `Etc/GMT-12` = Etc/GMT-12, `Etc/GMT-13` = Etc/GMT-13, `Etc/GMT-14` = Etc/GMT-14, `Etc/GMT-2` = Etc/GMT-2, `Etc/GMT-3` = Etc/GMT-3, `Etc/GMT-4` = Etc/GMT-4, `Etc/GMT-5` = Etc/GMT-5, `Etc/GMT-6` = Etc/GMT-6, `Etc/GMT-7` = Etc/GMT-7, `Etc/GMT-8` = Etc/GMT-8, `Etc/GMT-9` = Etc/GMT-9, `Etc/GMT0` = Etc/GMT0, `Etc/Greenwich` = Etc/Greenwich, `Etc/UCT` = Etc/UCT, `Etc/UTC` = Etc/UTC, `Etc/Universal` = Etc/Universal, `Etc/Zulu` = Etc/Zulu, `Europe/Amsterdam` = Europe/Amsterdam, `Europe/Andorra` = Europe/Andorra, `Europe/Astrakhan` = Europe/Astrakhan, `Europe/Athens` = Europe/Athens, `Europe/Belfast` = Europe/Belfast, `Europe/Belgrade` = Europe/Belgrade, `Europe/Berlin` = Europe/Berlin, `Europe/Bratislava` = Europe/Bratislava, `Europe/Brussels` = Europe/Brussels, `Europe/Bucharest` = Europe/Bucharest, `Europe/Budapest` = Europe/Budapest, `Europe/Busingen` = Europe/Busingen, `Europe/Chisinau` = Europe/Chisinau, `Europe/Copenhagen` = Europe/Copenhagen, `Europe/Dublin` = Europe/Dublin, `Europe/Gibraltar` = Europe/Gibraltar, `Europe/Guernsey` = Europe/Guernsey, `Europe/Helsinki` = Europe/Helsinki, `Europe/Isle_of_Man` = Europe/Isle_of_Man, `Europe/Istanbul` = Europe/Istanbul, `Europe/Jersey` = Europe/Jersey, `Europe/Kaliningrad` = Europe/Kaliningrad, `Europe/Kiev` = Europe/Kiev, `Europe/Kirov` = Europe/Kirov, `Europe/Kyiv` = Europe/Kyiv, `Europe/Lisbon` = Europe/Lisbon, `Europe/Ljubljana` = Europe/Ljubljana, `Europe/London` = Europe/London, `Europe/Luxembourg` = Europe/Luxembourg, `Europe/Madrid` = Europe/Madrid, `Europe/Malta` = Europe/Malta, `Europe/Mariehamn` = Europe/Mariehamn, `Europe/Minsk` = Europe/Minsk, `Europe/Monaco` = Europe/Monaco, `Europe/Moscow` = Europe/Moscow, `Europe/Nicosia` = Europe/Nicosia, `Europe/Oslo` = Europe/Oslo, `Europe/Paris` = Europe/Paris, `Europe/Podgorica` = Europe/Podgorica, `Europe/Prague` = Europe/Prague, `Europe/Riga` = Europe/Riga, `Europe/Rome` = Europe/Rome, `Europe/Samara` = Europe/Samara, `Europe/San_Marino` = Europe/San_Marino, `Europe/Sarajevo` = Europe/Sarajevo, `Europe/Saratov` = Europe/Saratov, `Europe/Simferopol` = Europe/Simferopol, `Europe/Skopje` = Europe/Skopje, `Europe/Sofia` = Europe/Sofia, `Europe/Stockholm` = Europe/Stockholm, `Europe/Tallinn` = Europe/Tallinn, `Europe/Tirane` = Europe/Tirane, `Europe/Tiraspol` = Europe/Tiraspol, `Europe/Ulyanovsk` = Europe/Ulyanovsk, `Europe/Uzhgorod` = Europe/Uzhgorod, `Europe/Vaduz` = Europe/Vaduz, `Europe/Vatican` = Europe/Vatican, `Europe/Vienna` = Europe/Vienna, `Europe/Vilnius` = Europe/Vilnius, `Europe/Volgograd` = Europe/Volgograd, `Europe/Warsaw` = Europe/Warsaw, `Europe/Zagreb` = Europe/Zagreb, `Europe/Zaporozhye` = Europe/Zaporozhye, `Europe/Zurich` = Europe/Zurich, `GB` = GB, `GB-Eire` = GB-Eire, `GMT` = GMT, `GMT+0` = GMT+0, `GMT-0` = GMT-0, `GMT0` = GMT0, `Greenwich` = Greenwich, `HST` = HST, `Hongkong` = Hongkong, `Iceland` = Iceland, `Indian/Antananarivo` = Indian/Antananarivo, `Indian/Chagos` = Indian/Chagos, `Indian/Christmas` = Indian/Christmas, `Indian/Cocos` = Indian/Cocos, `Indian/Comoro` = Indian/Comoro, `Indian/Kerguelen` = Indian/Kerguelen, `Indian/Mahe` = Indian/Mahe, `Indian/Maldives` = Indian/Maldives, `Indian/Mauritius` = Indian/Mauritius, `Indian/Mayotte` = Indian/Mayotte, `Indian/Reunion` = Indian/Reunion, `Iran` = Iran, `Israel` = Israel, `Jamaica` = Jamaica, `Japan` = Japan, `Kwajalein` = Kwajalein, `Libya` = Libya, `MET` = MET, `MST` = MST, `MST7MDT` = MST7MDT, `Mexico/BajaNorte` = Mexico/BajaNorte, `Mexico/BajaSur` = Mexico/BajaSur, `Mexico/General` = Mexico/General, `NZ` = NZ, `NZ-CHAT` = NZ-CHAT, `Navajo` = Navajo, `PRC` = PRC, `PST8PDT` = PST8PDT, `Pacific/Apia` = Pacific/Apia, `Pacific/Auckland` = Pacific/Auckland, `Pacific/Bougainville` = Pacific/Bougainville, `Pacific/Chatham` = Pacific/Chatham, `Pacific/Chuuk` = Pacific/Chuuk, `Pacific/Easter` = Pacific/Easter, `Pacific/Efate` = Pacific/Efate, `Pacific/Enderbury` = Pacific/Enderbury, `Pacific/Fakaofo` = Pacific/Fakaofo, `Pacific/Fiji` = Pacific/Fiji, `Pacific/Funafuti` = Pacific/Funafuti, `Pacific/Galapagos` = Pacific/Galapagos, `Pacific/Gambier` = Pacific/Gambier, `Pacific/Guadalcanal` = Pacific/Guadalcanal, `Pacific/Guam` = Pacific/Guam, `Pacific/Honolulu` = Pacific/Honolulu, `Pacific/Johnston` = Pacific/Johnston, `Pacific/Kanton` = Pacific/Kanton, `Pacific/Kiritimati` = Pacific/Kiritimati, `Pacific/Kosrae` = Pacific/Kosrae, `Pacific/Kwajalein` = Pacific/Kwajalein, `Pacific/Majuro` = Pacific/Majuro, `Pacific/Marquesas` = Pacific/Marquesas, `Pacific/Midway` = Pacific/Midway, `Pacific/Nauru` = Pacific/Nauru, `Pacific/Niue` = Pacific/Niue, `Pacific/Norfolk` = Pacific/Norfolk, `Pacific/Noumea` = Pacific/Noumea, `Pacific/Pago_Pago` = Pacific/Pago_Pago, `Pacific/Palau` = Pacific/Palau, `Pacific/Pitcairn` = Pacific/Pitcairn, `Pacific/Pohnpei` = Pacific/Pohnpei, `Pacific/Ponape` = Pacific/Ponape, `Pacific/Port_Moresby` = Pacific/Port_Moresby, `Pacific/Rarotonga` = Pacific/Rarotonga, `Pacific/Saipan` = Pacific/Saipan, `Pacific/Samoa` = Pacific/Samoa, `Pacific/Tahiti` = Pacific/Tahiti, `Pacific/Tarawa` = Pacific/Tarawa, `Pacific/Tongatapu` = Pacific/Tongatapu, `Pacific/Truk` = Pacific/Truk, `Pacific/Wake` = Pacific/Wake, `Pacific/Wallis` = Pacific/Wallis, `Pacific/Yap` = Pacific/Yap, `Poland` = Poland, `Portugal` = Portugal, `ROC` = ROC, `ROK` = ROK, `Singapore` = Singapore, `Turkey` = Turkey, `UCT` = UCT, `US/Alaska` = US/Alaska, `US/Aleutian` = US/Aleutian, `US/Arizona` = US/Arizona, `US/Central` = US/Central, `US/East-Indiana` = US/East-Indiana, `US/Eastern` = US/Eastern, `US/Hawaii` = US/Hawaii, `US/Indiana-Starke` = US/Indiana-Starke, `US/Michigan` = US/Michigan, `US/Mountain` = US/Mountain, `US/Pacific` = US/Pacific, `US/Samoa` = US/Samoa, `UTC` = UTC, `Universal` = Universal, `W-SU` = W-SU, `WET` = WET, `Zulu` = Zulu |
| `flags` | `field` | No | Yes |  |
| `is_dlms_meter_only` | `field` | No | Yes |  |
| `date_joined` | `datetime` | No | Yes |  |

### 2.17 `projects`

- Name: Project List
- Allowed methods: `GET, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.18 `reports`

- Name: Report List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `id` | `string` | No | Yes |  |
| `report_type` | `choice` | Yes | No | `feeder_hourly_usage_meter` = Feeder Hourly Usage - Meter Breakdown, `feeder_daily_usage_meter` = Feeder Daily usage - Meter Breakdown, `site_hourly_usage_meter` = Distribution Transformer Hourly Usage - Meter Breakdown, `site_daily_usage_meter` = Distribution Transformer Daily Usage - Meter Breakdown, `feeder_meter_uptime` = Meter Uptime by Feeder, `site_meter_uptime` = Meter Uptime by Distribution Transformer, `failed_payments` = Failed Payment, `feeder_anomalous_readings` = Anomalous Meter Readings by Feeder, `site_anomalous_readings` = Anomalous Meter Readings by Distribution Transformer, `ami_readings_output` = AMI readings output |
| `author` | `field` | No | Yes |  |
| `params` | `field` | No | No |  |
| `name` | `string` | Yes | No |  |

### 2.19 `sites`

- Name: Site List
- Allowed methods: `GET, HEAD, OPTIONS`
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `GET` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `pagination` | `choice` | No | No | `cursor` = Cursor (count-free) |

### 2.20 `stats`

- Name: Stats List
- Allowed methods: `GET, HEAD, OPTIONS`
- API description: A set of API endpoints for company-wide stats.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.21 `tags`

- Name: Tag List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- API description: A set of API endpoints that allow tags to be listed or removed.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `id` | `integer` | No | Yes |  |
| `url` | `field` | No | Yes |  |
| `audit_log_url` | `field` | No | Yes |  |
| `created_at` | `datetime` | No | Yes |  |
| `last_updated_at` | `datetime` | No | Yes |  |
| `name` | `string` | Yes | No |  |
| `description` | `string` | No | No |  |

### 2.22 `transactions`

- Name: Transaction List
- Allowed methods: `GET, HEAD, OPTIONS`
- API description: A set of API endpoints that allow all accessible transactions to be viewed, edited and created.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

### 2.23 `users`

- Name: User Admin List
- Allowed methods: `GET, POST, HEAD, OPTIONS`
- API description: A set of API endpoints for the administration of Steama user accounts.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`

#### `POST` fields

| Field | Type | Required | Read-only | Choices |
|---|---|---:|---:|---|
| `id` | `integer` | No | Yes |  |
| `url` | `field` | No | Yes |  |
| `username` | `string` | Yes | No |  |
| `email` | `email` | Yes | No |  |
| `first_name` | `string` | No | No |  |
| `last_name` | `string` | No | No |  |
| `is_active` | `boolean` | No | No |  |
| `is_data_view` | `boolean` | No | No |  |
| `receive_diagnostic_emails` | `boolean` | No | No |  |
| `receive_core_outage_emails` | `boolean` | No | No |  |
| `can_read` | `boolean` | No | No |  |
| `can_create` | `boolean` | No | No |  |
| `can_edit` | `boolean` | No | No |  |
| `can_report` | `boolean` | No | No |  |
| `can_message` | `boolean` | No | No |  |
| `can_manage_accounts` | `boolean` | No | No |  |
| `can_send_unsafe_commands` | `boolean` | No | No |  |
| `restricted_site_access` | `boolean` | No | No |  |
| `allowed_sites` | `field` | No | No |  |
| `default_currency` | `choice` | No | No | `USD` = USD, `KSH` = KSh, `TSH` = TSh, `NRS` = NRs, `XOF` = FCFA, `ZAR` = ZaR, `NGN` = NgN, `MRU` = MRU, `MMK` = Ks, `SLL` = Le, `RWF` = FRw, `MWK` = MK, `UGX` = Ush, `INR` = INR, `PGK` = PGK |
| `default_timezone` | `choice` | No | No | `Africa/Abidjan` = Africa/Abidjan, `Africa/Accra` = Africa/Accra, `Africa/Addis_Ababa` = Africa/Addis_Ababa, `Africa/Algiers` = Africa/Algiers, `Africa/Asmara` = Africa/Asmara, `Africa/Asmera` = Africa/Asmera, `Africa/Bamako` = Africa/Bamako, `Africa/Bangui` = Africa/Bangui, `Africa/Banjul` = Africa/Banjul, `Africa/Bissau` = Africa/Bissau, `Africa/Blantyre` = Africa/Blantyre, `Africa/Brazzaville` = Africa/Brazzaville, `Africa/Bujumbura` = Africa/Bujumbura, `Africa/Cairo` = Africa/Cairo, `Africa/Casablanca` = Africa/Casablanca, `Africa/Ceuta` = Africa/Ceuta, `Africa/Conakry` = Africa/Conakry, `Africa/Dakar` = Africa/Dakar, `Africa/Dar_es_Salaam` = Africa/Dar_es_Salaam, `Africa/Djibouti` = Africa/Djibouti, `Africa/Douala` = Africa/Douala, `Africa/El_Aaiun` = Africa/El_Aaiun, `Africa/Freetown` = Africa/Freetown, `Africa/Gaborone` = Africa/Gaborone, `Africa/Harare` = Africa/Harare, `Africa/Johannesburg` = Africa/Johannesburg, `Africa/Juba` = Africa/Juba, `Africa/Kampala` = Africa/Kampala, `Africa/Khartoum` = Africa/Khartoum, `Africa/Kigali` = Africa/Kigali, `Africa/Kinshasa` = Africa/Kinshasa, `Africa/Lagos` = Africa/Lagos, `Africa/Libreville` = Africa/Libreville, `Africa/Lome` = Africa/Lome, `Africa/Luanda` = Africa/Luanda, `Africa/Lubumbashi` = Africa/Lubumbashi, `Africa/Lusaka` = Africa/Lusaka, `Africa/Malabo` = Africa/Malabo, `Africa/Maputo` = Africa/Maputo, `Africa/Maseru` = Africa/Maseru, `Africa/Mbabane` = Africa/Mbabane, `Africa/Mogadishu` = Africa/Mogadishu, `Africa/Monrovia` = Africa/Monrovia, `Africa/Nairobi` = Africa/Nairobi, `Africa/Ndjamena` = Africa/Ndjamena, `Africa/Niamey` = Africa/Niamey, `Africa/Nouakchott` = Africa/Nouakchott, `Africa/Ouagadougou` = Africa/Ouagadougou, `Africa/Porto-Novo` = Africa/Porto-Novo, `Africa/Sao_Tome` = Africa/Sao_Tome, `Africa/Timbuktu` = Africa/Timbuktu, `Africa/Tripoli` = Africa/Tripoli, `Africa/Tunis` = Africa/Tunis, `Africa/Windhoek` = Africa/Windhoek, `America/Adak` = America/Adak, `America/Anchorage` = America/Anchorage, `America/Anguilla` = America/Anguilla, `America/Antigua` = America/Antigua, `America/Araguaina` = America/Araguaina, `America/Argentina/Buenos_Aires` = America/Argentina/Buenos_Aires, `America/Argentina/Catamarca` = America/Argentina/Catamarca, `America/Argentina/ComodRivadavia` = America/Argentina/ComodRivadavia, `America/Argentina/Cordoba` = America/Argentina/Cordoba, `America/Argentina/Jujuy` = America/Argentina/Jujuy, `America/Argentina/La_Rioja` = America/Argentina/La_Rioja, `America/Argentina/Mendoza` = America/Argentina/Mendoza, `America/Argentina/Rio_Gallegos` = America/Argentina/Rio_Gallegos, `America/Argentina/Salta` = America/Argentina/Salta, `America/Argentina/San_Juan` = America/Argentina/San_Juan, `America/Argentina/San_Luis` = America/Argentina/San_Luis, `America/Argentina/Tucuman` = America/Argentina/Tucuman, `America/Argentina/Ushuaia` = America/Argentina/Ushuaia, `America/Aruba` = America/Aruba, `America/Asuncion` = America/Asuncion, `America/Atikokan` = America/Atikokan, `America/Atka` = America/Atka, `America/Bahia` = America/Bahia, `America/Bahia_Banderas` = America/Bahia_Banderas, `America/Barbados` = America/Barbados, `America/Belem` = America/Belem, `America/Belize` = America/Belize, `America/Blanc-Sablon` = America/Blanc-Sablon, `America/Boa_Vista` = America/Boa_Vista, `America/Bogota` = America/Bogota, `America/Boise` = America/Boise, `America/Buenos_Aires` = America/Buenos_Aires, `America/Cambridge_Bay` = America/Cambridge_Bay, `America/Campo_Grande` = America/Campo_Grande, `America/Cancun` = America/Cancun, `America/Caracas` = America/Caracas, `America/Catamarca` = America/Catamarca, `America/Cayenne` = America/Cayenne, `America/Cayman` = America/Cayman, `America/Chicago` = America/Chicago, `America/Chihuahua` = America/Chihuahua, `America/Ciudad_Juarez` = America/Ciudad_Juarez, `America/Coral_Harbour` = America/Coral_Harbour, `America/Cordoba` = America/Cordoba, `America/Costa_Rica` = America/Costa_Rica, `America/Coyhaique` = America/Coyhaique, `America/Creston` = America/Creston, `America/Cuiaba` = America/Cuiaba, `America/Curacao` = America/Curacao, `America/Danmarkshavn` = America/Danmarkshavn, `America/Dawson` = America/Dawson, `America/Dawson_Creek` = America/Dawson_Creek, `America/Denver` = America/Denver, `America/Detroit` = America/Detroit, `America/Dominica` = America/Dominica, `America/Edmonton` = America/Edmonton, `America/Eirunepe` = America/Eirunepe, `America/El_Salvador` = America/El_Salvador, `America/Ensenada` = America/Ensenada, `America/Fort_Nelson` = America/Fort_Nelson, `America/Fort_Wayne` = America/Fort_Wayne, `America/Fortaleza` = America/Fortaleza, `America/Glace_Bay` = America/Glace_Bay, `America/Godthab` = America/Godthab, `America/Goose_Bay` = America/Goose_Bay, `America/Grand_Turk` = America/Grand_Turk, `America/Grenada` = America/Grenada, `America/Guadeloupe` = America/Guadeloupe, `America/Guatemala` = America/Guatemala, `America/Guayaquil` = America/Guayaquil, `America/Guyana` = America/Guyana, `America/Halifax` = America/Halifax, `America/Havana` = America/Havana, `America/Hermosillo` = America/Hermosillo, `America/Indiana/Indianapolis` = America/Indiana/Indianapolis, `America/Indiana/Knox` = America/Indiana/Knox, `America/Indiana/Marengo` = America/Indiana/Marengo, `America/Indiana/Petersburg` = America/Indiana/Petersburg, `America/Indiana/Tell_City` = America/Indiana/Tell_City, `America/Indiana/Vevay` = America/Indiana/Vevay, `America/Indiana/Vincennes` = America/Indiana/Vincennes, `America/Indiana/Winamac` = America/Indiana/Winamac, `America/Indianapolis` = America/Indianapolis, `America/Inuvik` = America/Inuvik, `America/Iqaluit` = America/Iqaluit, `America/Jamaica` = America/Jamaica, `America/Jujuy` = America/Jujuy, `America/Juneau` = America/Juneau, `America/Kentucky/Louisville` = America/Kentucky/Louisville, `America/Kentucky/Monticello` = America/Kentucky/Monticello, `America/Knox_IN` = America/Knox_IN, `America/Kralendijk` = America/Kralendijk, `America/La_Paz` = America/La_Paz, `America/Lima` = America/Lima, `America/Los_Angeles` = America/Los_Angeles, `America/Louisville` = America/Louisville, `America/Lower_Princes` = America/Lower_Princes, `America/Maceio` = America/Maceio, `America/Managua` = America/Managua, `America/Manaus` = America/Manaus, `America/Marigot` = America/Marigot, `America/Martinique` = America/Martinique, `America/Matamoros` = America/Matamoros, `America/Mazatlan` = America/Mazatlan, `America/Mendoza` = America/Mendoza, `America/Menominee` = America/Menominee, `America/Merida` = America/Merida, `America/Metlakatla` = America/Metlakatla, `America/Mexico_City` = America/Mexico_City, `America/Miquelon` = America/Miquelon, `America/Moncton` = America/Moncton, `America/Monterrey` = America/Monterrey, `America/Montevideo` = America/Montevideo, `America/Montreal` = America/Montreal, `America/Montserrat` = America/Montserrat, `America/Nassau` = America/Nassau, `America/New_York` = America/New_York, `America/Nipigon` = America/Nipigon, `America/Nome` = America/Nome, `America/Noronha` = America/Noronha, `America/North_Dakota/Beulah` = America/North_Dakota/Beulah, `America/North_Dakota/Center` = America/North_Dakota/Center, `America/North_Dakota/New_Salem` = America/North_Dakota/New_Salem, `America/Nuuk` = America/Nuuk, `America/Ojinaga` = America/Ojinaga, `America/Panama` = America/Panama, `America/Pangnirtung` = America/Pangnirtung, `America/Paramaribo` = America/Paramaribo, `America/Phoenix` = America/Phoenix, `America/Port-au-Prince` = America/Port-au-Prince, `America/Port_of_Spain` = America/Port_of_Spain, `America/Porto_Acre` = America/Porto_Acre, `America/Porto_Velho` = America/Porto_Velho, `America/Puerto_Rico` = America/Puerto_Rico, `America/Punta_Arenas` = America/Punta_Arenas, `America/Rainy_River` = America/Rainy_River, `America/Rankin_Inlet` = America/Rankin_Inlet, `America/Recife` = America/Recife, `America/Regina` = America/Regina, `America/Resolute` = America/Resolute, `America/Rio_Branco` = America/Rio_Branco, `America/Rosario` = America/Rosario, `America/Santa_Isabel` = America/Santa_Isabel, `America/Santarem` = America/Santarem, `America/Santiago` = America/Santiago, `America/Santo_Domingo` = America/Santo_Domingo, `America/Sao_Paulo` = America/Sao_Paulo, `America/Scoresbysund` = America/Scoresbysund, `America/Shiprock` = America/Shiprock, `America/Sitka` = America/Sitka, `America/St_Barthelemy` = America/St_Barthelemy, `America/St_Johns` = America/St_Johns, `America/St_Kitts` = America/St_Kitts, `America/St_Lucia` = America/St_Lucia, `America/St_Thomas` = America/St_Thomas, `America/St_Vincent` = America/St_Vincent, `America/Swift_Current` = America/Swift_Current, `America/Tegucigalpa` = America/Tegucigalpa, `America/Thule` = America/Thule, `America/Thunder_Bay` = America/Thunder_Bay, `America/Tijuana` = America/Tijuana, `America/Toronto` = America/Toronto, `America/Tortola` = America/Tortola, `America/Vancouver` = America/Vancouver, `America/Virgin` = America/Virgin, `America/Whitehorse` = America/Whitehorse, `America/Winnipeg` = America/Winnipeg, `America/Yakutat` = America/Yakutat, `America/Yellowknife` = America/Yellowknife, `Antarctica/Casey` = Antarctica/Casey, `Antarctica/Davis` = Antarctica/Davis, `Antarctica/DumontDUrville` = Antarctica/DumontDUrville, `Antarctica/Macquarie` = Antarctica/Macquarie, `Antarctica/Mawson` = Antarctica/Mawson, `Antarctica/McMurdo` = Antarctica/McMurdo, `Antarctica/Palmer` = Antarctica/Palmer, `Antarctica/Rothera` = Antarctica/Rothera, `Antarctica/South_Pole` = Antarctica/South_Pole, `Antarctica/Syowa` = Antarctica/Syowa, `Antarctica/Troll` = Antarctica/Troll, `Antarctica/Vostok` = Antarctica/Vostok, `Arctic/Longyearbyen` = Arctic/Longyearbyen, `Asia/Aden` = Asia/Aden, `Asia/Almaty` = Asia/Almaty, `Asia/Amman` = Asia/Amman, `Asia/Anadyr` = Asia/Anadyr, `Asia/Aqtau` = Asia/Aqtau, `Asia/Aqtobe` = Asia/Aqtobe, `Asia/Ashgabat` = Asia/Ashgabat, `Asia/Ashkhabad` = Asia/Ashkhabad, `Asia/Atyrau` = Asia/Atyrau, `Asia/Baghdad` = Asia/Baghdad, `Asia/Bahrain` = Asia/Bahrain, `Asia/Baku` = Asia/Baku, `Asia/Bangkok` = Asia/Bangkok, `Asia/Barnaul` = Asia/Barnaul, `Asia/Beirut` = Asia/Beirut, `Asia/Bishkek` = Asia/Bishkek, `Asia/Brunei` = Asia/Brunei, `Asia/Calcutta` = Asia/Calcutta, `Asia/Chita` = Asia/Chita, `Asia/Choibalsan` = Asia/Choibalsan, `Asia/Chongqing` = Asia/Chongqing, `Asia/Chungking` = Asia/Chungking, `Asia/Colombo` = Asia/Colombo, `Asia/Dacca` = Asia/Dacca, `Asia/Damascus` = Asia/Damascus, `Asia/Dhaka` = Asia/Dhaka, `Asia/Dili` = Asia/Dili, `Asia/Dubai` = Asia/Dubai, `Asia/Dushanbe` = Asia/Dushanbe, `Asia/Famagusta` = Asia/Famagusta, `Asia/Gaza` = Asia/Gaza, `Asia/Harbin` = Asia/Harbin, `Asia/Hebron` = Asia/Hebron, `Asia/Ho_Chi_Minh` = Asia/Ho_Chi_Minh, `Asia/Hong_Kong` = Asia/Hong_Kong, `Asia/Hovd` = Asia/Hovd, `Asia/Irkutsk` = Asia/Irkutsk, `Asia/Istanbul` = Asia/Istanbul, `Asia/Jakarta` = Asia/Jakarta, `Asia/Jayapura` = Asia/Jayapura, `Asia/Jerusalem` = Asia/Jerusalem, `Asia/Kabul` = Asia/Kabul, `Asia/Kamchatka` = Asia/Kamchatka, `Asia/Karachi` = Asia/Karachi, `Asia/Kashgar` = Asia/Kashgar, `Asia/Kathmandu` = Asia/Kathmandu, `Asia/Katmandu` = Asia/Katmandu, `Asia/Khandyga` = Asia/Khandyga, `Asia/Kolkata` = Asia/Kolkata, `Asia/Krasnoyarsk` = Asia/Krasnoyarsk, `Asia/Kuala_Lumpur` = Asia/Kuala_Lumpur, `Asia/Kuching` = Asia/Kuching, `Asia/Kuwait` = Asia/Kuwait, `Asia/Macao` = Asia/Macao, `Asia/Macau` = Asia/Macau, `Asia/Magadan` = Asia/Magadan, `Asia/Makassar` = Asia/Makassar, `Asia/Manila` = Asia/Manila, `Asia/Muscat` = Asia/Muscat, `Asia/Nicosia` = Asia/Nicosia, `Asia/Novokuznetsk` = Asia/Novokuznetsk, `Asia/Novosibirsk` = Asia/Novosibirsk, `Asia/Omsk` = Asia/Omsk, `Asia/Oral` = Asia/Oral, `Asia/Phnom_Penh` = Asia/Phnom_Penh, `Asia/Pontianak` = Asia/Pontianak, `Asia/Pyongyang` = Asia/Pyongyang, `Asia/Qatar` = Asia/Qatar, `Asia/Qostanay` = Asia/Qostanay, `Asia/Qyzylorda` = Asia/Qyzylorda, `Asia/Rangoon` = Asia/Rangoon, `Asia/Riyadh` = Asia/Riyadh, `Asia/Saigon` = Asia/Saigon, `Asia/Sakhalin` = Asia/Sakhalin, `Asia/Samarkand` = Asia/Samarkand, `Asia/Seoul` = Asia/Seoul, `Asia/Shanghai` = Asia/Shanghai, `Asia/Singapore` = Asia/Singapore, `Asia/Srednekolymsk` = Asia/Srednekolymsk, `Asia/Taipei` = Asia/Taipei, `Asia/Tashkent` = Asia/Tashkent, `Asia/Tbilisi` = Asia/Tbilisi, `Asia/Tehran` = Asia/Tehran, `Asia/Tel_Aviv` = Asia/Tel_Aviv, `Asia/Thimbu` = Asia/Thimbu, `Asia/Thimphu` = Asia/Thimphu, `Asia/Tokyo` = Asia/Tokyo, `Asia/Tomsk` = Asia/Tomsk, `Asia/Ujung_Pandang` = Asia/Ujung_Pandang, `Asia/Ulaanbaatar` = Asia/Ulaanbaatar, `Asia/Ulan_Bator` = Asia/Ulan_Bator, `Asia/Urumqi` = Asia/Urumqi, `Asia/Ust-Nera` = Asia/Ust-Nera, `Asia/Vientiane` = Asia/Vientiane, `Asia/Vladivostok` = Asia/Vladivostok, `Asia/Yakutsk` = Asia/Yakutsk, `Asia/Yangon` = Asia/Yangon, `Asia/Yekaterinburg` = Asia/Yekaterinburg, `Asia/Yerevan` = Asia/Yerevan, `Atlantic/Azores` = Atlantic/Azores, `Atlantic/Bermuda` = Atlantic/Bermuda, `Atlantic/Canary` = Atlantic/Canary, `Atlantic/Cape_Verde` = Atlantic/Cape_Verde, `Atlantic/Faeroe` = Atlantic/Faeroe, `Atlantic/Faroe` = Atlantic/Faroe, `Atlantic/Jan_Mayen` = Atlantic/Jan_Mayen, `Atlantic/Madeira` = Atlantic/Madeira, `Atlantic/Reykjavik` = Atlantic/Reykjavik, `Atlantic/South_Georgia` = Atlantic/South_Georgia, `Atlantic/St_Helena` = Atlantic/St_Helena, `Atlantic/Stanley` = Atlantic/Stanley, `Australia/ACT` = Australia/ACT, `Australia/Adelaide` = Australia/Adelaide, `Australia/Brisbane` = Australia/Brisbane, `Australia/Broken_Hill` = Australia/Broken_Hill, `Australia/Canberra` = Australia/Canberra, `Australia/Currie` = Australia/Currie, `Australia/Darwin` = Australia/Darwin, `Australia/Eucla` = Australia/Eucla, `Australia/Hobart` = Australia/Hobart, `Australia/LHI` = Australia/LHI, `Australia/Lindeman` = Australia/Lindeman, `Australia/Lord_Howe` = Australia/Lord_Howe, `Australia/Melbourne` = Australia/Melbourne, `Australia/NSW` = Australia/NSW, `Australia/North` = Australia/North, `Australia/Perth` = Australia/Perth, `Australia/Queensland` = Australia/Queensland, `Australia/South` = Australia/South, `Australia/Sydney` = Australia/Sydney, `Australia/Tasmania` = Australia/Tasmania, `Australia/Victoria` = Australia/Victoria, `Australia/West` = Australia/West, `Australia/Yancowinna` = Australia/Yancowinna, `Brazil/Acre` = Brazil/Acre, `Brazil/DeNoronha` = Brazil/DeNoronha, `Brazil/East` = Brazil/East, `Brazil/West` = Brazil/West, `CET` = CET, `CST6CDT` = CST6CDT, `Canada/Atlantic` = Canada/Atlantic, `Canada/Central` = Canada/Central, `Canada/Eastern` = Canada/Eastern, `Canada/Mountain` = Canada/Mountain, `Canada/Newfoundland` = Canada/Newfoundland, `Canada/Pacific` = Canada/Pacific, `Canada/Saskatchewan` = Canada/Saskatchewan, `Canada/Yukon` = Canada/Yukon, `Chile/Continental` = Chile/Continental, `Chile/EasterIsland` = Chile/EasterIsland, `Cuba` = Cuba, `EET` = EET, `EST` = EST, `EST5EDT` = EST5EDT, `Egypt` = Egypt, `Eire` = Eire, `Etc/GMT` = Etc/GMT, `Etc/GMT+0` = Etc/GMT+0, `Etc/GMT+1` = Etc/GMT+1, `Etc/GMT+10` = Etc/GMT+10, `Etc/GMT+11` = Etc/GMT+11, `Etc/GMT+12` = Etc/GMT+12, `Etc/GMT+2` = Etc/GMT+2, `Etc/GMT+3` = Etc/GMT+3, `Etc/GMT+4` = Etc/GMT+4, `Etc/GMT+5` = Etc/GMT+5, `Etc/GMT+6` = Etc/GMT+6, `Etc/GMT+7` = Etc/GMT+7, `Etc/GMT+8` = Etc/GMT+8, `Etc/GMT+9` = Etc/GMT+9, `Etc/GMT-0` = Etc/GMT-0, `Etc/GMT-1` = Etc/GMT-1, `Etc/GMT-10` = Etc/GMT-10, `Etc/GMT-11` = Etc/GMT-11, `Etc/GMT-12` = Etc/GMT-12, `Etc/GMT-13` = Etc/GMT-13, `Etc/GMT-14` = Etc/GMT-14, `Etc/GMT-2` = Etc/GMT-2, `Etc/GMT-3` = Etc/GMT-3, `Etc/GMT-4` = Etc/GMT-4, `Etc/GMT-5` = Etc/GMT-5, `Etc/GMT-6` = Etc/GMT-6, `Etc/GMT-7` = Etc/GMT-7, `Etc/GMT-8` = Etc/GMT-8, `Etc/GMT-9` = Etc/GMT-9, `Etc/GMT0` = Etc/GMT0, `Etc/Greenwich` = Etc/Greenwich, `Etc/UCT` = Etc/UCT, `Etc/UTC` = Etc/UTC, `Etc/Universal` = Etc/Universal, `Etc/Zulu` = Etc/Zulu, `Europe/Amsterdam` = Europe/Amsterdam, `Europe/Andorra` = Europe/Andorra, `Europe/Astrakhan` = Europe/Astrakhan, `Europe/Athens` = Europe/Athens, `Europe/Belfast` = Europe/Belfast, `Europe/Belgrade` = Europe/Belgrade, `Europe/Berlin` = Europe/Berlin, `Europe/Bratislava` = Europe/Bratislava, `Europe/Brussels` = Europe/Brussels, `Europe/Bucharest` = Europe/Bucharest, `Europe/Budapest` = Europe/Budapest, `Europe/Busingen` = Europe/Busingen, `Europe/Chisinau` = Europe/Chisinau, `Europe/Copenhagen` = Europe/Copenhagen, `Europe/Dublin` = Europe/Dublin, `Europe/Gibraltar` = Europe/Gibraltar, `Europe/Guernsey` = Europe/Guernsey, `Europe/Helsinki` = Europe/Helsinki, `Europe/Isle_of_Man` = Europe/Isle_of_Man, `Europe/Istanbul` = Europe/Istanbul, `Europe/Jersey` = Europe/Jersey, `Europe/Kaliningrad` = Europe/Kaliningrad, `Europe/Kiev` = Europe/Kiev, `Europe/Kirov` = Europe/Kirov, `Europe/Kyiv` = Europe/Kyiv, `Europe/Lisbon` = Europe/Lisbon, `Europe/Ljubljana` = Europe/Ljubljana, `Europe/London` = Europe/London, `Europe/Luxembourg` = Europe/Luxembourg, `Europe/Madrid` = Europe/Madrid, `Europe/Malta` = Europe/Malta, `Europe/Mariehamn` = Europe/Mariehamn, `Europe/Minsk` = Europe/Minsk, `Europe/Monaco` = Europe/Monaco, `Europe/Moscow` = Europe/Moscow, `Europe/Nicosia` = Europe/Nicosia, `Europe/Oslo` = Europe/Oslo, `Europe/Paris` = Europe/Paris, `Europe/Podgorica` = Europe/Podgorica, `Europe/Prague` = Europe/Prague, `Europe/Riga` = Europe/Riga, `Europe/Rome` = Europe/Rome, `Europe/Samara` = Europe/Samara, `Europe/San_Marino` = Europe/San_Marino, `Europe/Sarajevo` = Europe/Sarajevo, `Europe/Saratov` = Europe/Saratov, `Europe/Simferopol` = Europe/Simferopol, `Europe/Skopje` = Europe/Skopje, `Europe/Sofia` = Europe/Sofia, `Europe/Stockholm` = Europe/Stockholm, `Europe/Tallinn` = Europe/Tallinn, `Europe/Tirane` = Europe/Tirane, `Europe/Tiraspol` = Europe/Tiraspol, `Europe/Ulyanovsk` = Europe/Ulyanovsk, `Europe/Uzhgorod` = Europe/Uzhgorod, `Europe/Vaduz` = Europe/Vaduz, `Europe/Vatican` = Europe/Vatican, `Europe/Vienna` = Europe/Vienna, `Europe/Vilnius` = Europe/Vilnius, `Europe/Volgograd` = Europe/Volgograd, `Europe/Warsaw` = Europe/Warsaw, `Europe/Zagreb` = Europe/Zagreb, `Europe/Zaporozhye` = Europe/Zaporozhye, `Europe/Zurich` = Europe/Zurich, `GB` = GB, `GB-Eire` = GB-Eire, `GMT` = GMT, `GMT+0` = GMT+0, `GMT-0` = GMT-0, `GMT0` = GMT0, `Greenwich` = Greenwich, `HST` = HST, `Hongkong` = Hongkong, `Iceland` = Iceland, `Indian/Antananarivo` = Indian/Antananarivo, `Indian/Chagos` = Indian/Chagos, `Indian/Christmas` = Indian/Christmas, `Indian/Cocos` = Indian/Cocos, `Indian/Comoro` = Indian/Comoro, `Indian/Kerguelen` = Indian/Kerguelen, `Indian/Mahe` = Indian/Mahe, `Indian/Maldives` = Indian/Maldives, `Indian/Mauritius` = Indian/Mauritius, `Indian/Mayotte` = Indian/Mayotte, `Indian/Reunion` = Indian/Reunion, `Iran` = Iran, `Israel` = Israel, `Jamaica` = Jamaica, `Japan` = Japan, `Kwajalein` = Kwajalein, `Libya` = Libya, `MET` = MET, `MST` = MST, `MST7MDT` = MST7MDT, `Mexico/BajaNorte` = Mexico/BajaNorte, `Mexico/BajaSur` = Mexico/BajaSur, `Mexico/General` = Mexico/General, `NZ` = NZ, `NZ-CHAT` = NZ-CHAT, `Navajo` = Navajo, `PRC` = PRC, `PST8PDT` = PST8PDT, `Pacific/Apia` = Pacific/Apia, `Pacific/Auckland` = Pacific/Auckland, `Pacific/Bougainville` = Pacific/Bougainville, `Pacific/Chatham` = Pacific/Chatham, `Pacific/Chuuk` = Pacific/Chuuk, `Pacific/Easter` = Pacific/Easter, `Pacific/Efate` = Pacific/Efate, `Pacific/Enderbury` = Pacific/Enderbury, `Pacific/Fakaofo` = Pacific/Fakaofo, `Pacific/Fiji` = Pacific/Fiji, `Pacific/Funafuti` = Pacific/Funafuti, `Pacific/Galapagos` = Pacific/Galapagos, `Pacific/Gambier` = Pacific/Gambier, `Pacific/Guadalcanal` = Pacific/Guadalcanal, `Pacific/Guam` = Pacific/Guam, `Pacific/Honolulu` = Pacific/Honolulu, `Pacific/Johnston` = Pacific/Johnston, `Pacific/Kanton` = Pacific/Kanton, `Pacific/Kiritimati` = Pacific/Kiritimati, `Pacific/Kosrae` = Pacific/Kosrae, `Pacific/Kwajalein` = Pacific/Kwajalein, `Pacific/Majuro` = Pacific/Majuro, `Pacific/Marquesas` = Pacific/Marquesas, `Pacific/Midway` = Pacific/Midway, `Pacific/Nauru` = Pacific/Nauru, `Pacific/Niue` = Pacific/Niue, `Pacific/Norfolk` = Pacific/Norfolk, `Pacific/Noumea` = Pacific/Noumea, `Pacific/Pago_Pago` = Pacific/Pago_Pago, `Pacific/Palau` = Pacific/Palau, `Pacific/Pitcairn` = Pacific/Pitcairn, `Pacific/Pohnpei` = Pacific/Pohnpei, `Pacific/Ponape` = Pacific/Ponape, `Pacific/Port_Moresby` = Pacific/Port_Moresby, `Pacific/Rarotonga` = Pacific/Rarotonga, `Pacific/Saipan` = Pacific/Saipan, `Pacific/Samoa` = Pacific/Samoa, `Pacific/Tahiti` = Pacific/Tahiti, `Pacific/Tarawa` = Pacific/Tarawa, `Pacific/Tongatapu` = Pacific/Tongatapu, `Pacific/Truk` = Pacific/Truk, `Pacific/Wake` = Pacific/Wake, `Pacific/Wallis` = Pacific/Wallis, `Pacific/Yap` = Pacific/Yap, `Poland` = Poland, `Portugal` = Portugal, `ROC` = ROC, `ROK` = ROK, `Singapore` = Singapore, `Turkey` = Turkey, `UCT` = UCT, `US/Alaska` = US/Alaska, `US/Aleutian` = US/Aleutian, `US/Arizona` = US/Arizona, `US/Central` = US/Central, `US/East-Indiana` = US/East-Indiana, `US/Eastern` = US/Eastern, `US/Hawaii` = US/Hawaii, `US/Indiana-Starke` = US/Indiana-Starke, `US/Michigan` = US/Michigan, `US/Mountain` = US/Mountain, `US/Pacific` = US/Pacific, `US/Samoa` = US/Samoa, `UTC` = UTC, `Universal` = Universal, `W-SU` = W-SU, `WET` = WET, `Zulu` = Zulu |
| `flags` | `field` | No | Yes |  |

### 2.24 `utilities`

- Name: Utility
- Allowed methods: `GET, HEAD, OPTIONS`
- API description: A view set for listing the fake Electricity utility.
- Response formats: `application/json`, `text/html`
- Accepted request formats: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`
- Published action schemas: none

## 3. Interpretation rule

This file records what the current tenant API advertises, not permission for an
MSM user to perform the operation. Detail-route methods, nested resources, business
rules and safety requirements must be reconciled with the authenticated vendor
documentation and the MSM workflow before activation.
