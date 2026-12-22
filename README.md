# KARTE Tag for Google Tag Manager Server-Side

> 🇯🇵 [日本語版はこちら](README.ja.md)

The **KARTE Tag** for Google Tag Manager Server-Side sends events from your server container to [KARTE](https://karte.io/) through the [KARTE API v2 `Send event to KARTE` endpoint](https://developers.karte.io/reference/post_v2-track-event-write) (`POST /v2/track/event/write`). Events sent this way are used for user analysis in KARTE (user stories, segments, reports).

> **Note:** Events sent through the KARTE API cannot be used as delivery triggers for actions such as pop-ups, emails or app push notifications. To act on them, create a segment based on the event and target that segment from an action triggered by a non-API event. [Learn more](https://plaidev.gitbook.io/support-karte/guide/taguibento/serversideapi/5yhrtcm0ik8hyfqcje6rph) (Japanese only).

## Features

- **Server-to-Server Events**: Sends events directly from the GTM Server Container to the KARTE API v2.
- **GA4 Event Name Mapping**: Converts GA4 event names into KARTE predefined events (e.g. `purchase` → `buy`, `sign_up` → `signup`).
- **Automatic Data Mapping**: Maps `items`, `revenue`, `tax`, `shipping` and cart values from GA4 Event Data to the KARTE standard event schema, and user data (`email`, `phone`, names) for `identify` events.
- **User Identification**: Sends either `user_id` or `visitor_id` as the event key. Reuses the visitor ID of the KARTE web tag (`krt.vis` cookie) when available, and keeps the Visitor ID stable across requests with a server-side `stape_karte_vid` first-party cookie.
- **Region-Fixed Plan Support**: Sends to `api-jp.karte.io` for projects with the region-fixed plan.
- **Consent Mode Support**: Optionally requires `analytics_storage` and/or `ad_storage` consent before sending data.
- **Optimistic Scenario**: Optionally fires `gtmOnSuccess()` immediately without waiting for the API response.

## Prerequisites

- A KARTE contract that includes **API v2**.
- A KARTE **app** with an access token that has the `track.event.write` scope (created in the KARTE admin panel). See [Before using API v2](https://developers.karte.io/reference/api-v2-overview) (Japanese only).

## Installation

1. **Download the Template**:
   - Download the `template.tpl` file from this repository.
2. **Import to GTM Server Container**:
   - In your GTM Server Container, navigate to the **Templates** section.
   - Click **New** under the **Tag Templates** section.
   - Click the **three-dot menu** in the top right and select **Import**.
   - Select the downloaded `template.tpl` file and click **Save**.
3. **Create a New Tag**:
   - Go to **Tags** and click **New**.
   - Select the newly imported **KARTE Tag / KARTEタグ by Stape** template.

## Tag Configuration

### Base Configuration

| Parameter | Description |
| :--- | :--- |
| **Access Token** | The access token of the KARTE app (API v2). The app must have the `track.event.write` scope. |
| **API Endpoint** | `https://api.karte.io` (default) or `https://api-jp.karte.io` for projects with the region-fixed plan (リージョン固定プラン). |
| **Event Name Setup Method** | `Inherit from client`, `Standard` or `Custom`. See [Event Names](#event-names). |
| **Use Optimistic Scenario** | If enabled, the tag fires `gtmOnSuccess()` immediately without waiting for the API response. |

### User Identification (keys)

The KARTE API requires exactly **one** key per event: either `user_id` or `visitor_id`. Both cannot be sent together.

| Parameter | Description |
| :--- | :--- |
| **Key used to identify the user** | `User ID if available, otherwise Visitor ID` (default), `User ID only` or `Visitor ID only`. |
| **Automap User Identifiers** | If enabled, maps the **User ID** from `eventData.user_id`, and the **Visitor ID** from the `krt.vis` cookie (set by the KARTE web tag), then the `stape_karte_vid` cookie, then `eventData.client_id` (GA4 Client ID), then a newly generated ID (only when the Visitor ID cookie is enabled). |
| **User ID** | Overrides the auto-mapped User ID. Use a unique ID that is hard to guess (e.g. a UUID). Do not use personal information such as names or email addresses. Maximum length: 512 bytes. If no user with this `user_id` exists, KARTE creates a new user. |
| **Visitor ID** | Overrides the auto-mapped Visitor ID. |
| **Store the Visitor ID in the stape_karte_vid cookie** | If enabled (default), the resolved Visitor ID is stored in the `stape_karte_vid` first-party cookie set by the server container. |

#### Cookie Settings

| Parameter | Description |
| :--- | :--- |
| **Cookie Domain** | `auto` (default) sets the cookie on the top-level domain of `eventData.page_location` or the `Referer` header. |
| **Cookie SameSite** | `None`, `Lax` (default) or `Strict`. |
| **Cookie HttpOnly** | If `true`, forbids client-side JavaScript from accessing the cookie. |
| **Cookie Expiration** | The cookie lifetime, in days. Defaults to `365`. |

> **Linking a visitor to a user:** to link an anonymous visitor to a user right after login or sign-up, send an `identify` event with **Key used to identify the user** set to `Visitor ID only`. The event is sent with the Visitor ID as key and the User ID in the event values.

> **Visitor ID and the KARTE web tag:** the KARTE web tag (JS SDK) stores its visitor ID in the `krt.vis` first-party cookie (a 15-character random ID, set on the top-level domain for 2 years). When that cookie reaches the server container (the tagging server must be on a subdomain of the same site), the tag sends its value as `visitor_id`, so server-side events are attributed to the same visitor as browser events. The tag only reads `krt.vis`; it never writes it.
>
> The value is sent as-is (e.g. `NJi_c5PbtPjlEVV`), the same way the KARTE web tag sends it to KARTE. KARTE displays this visitor as `vis-NJi_c5PbtPjlEVV`. If you need the `vis-` form, set the **Visitor ID** field manually.

### User Data (identify event)

Only applied when the Event Name is `identify`. The `user_id` is always added to the `identify` event values, because KARTE does not store the `identify` fields without it.

KARTE stores the `identify` values as personal information (in the 紐付けテーブル / user data management feature). Values are sent **as-is, not hashed**, because KARTE uses them for actions such as email and SMS delivery.

| Parameter | Description |
| :--- | :--- |
| **Automap User Data** | If enabled, maps `email`, `phone`, `first_name` and `last_name` from `eventData.user_data` (GA4 schema: `email_address`, `phone_number`, `address.first_name`, `address.last_name`) or the `email`, `phone_number`, `first_name` and `last_name` Event Data parameters. |
| **User Data** | Manually set `email`, `subscription`, `phone`, `phone_subscribe`, `first_name`, `last_name` and `address`. `subscription` and `phone_subscribe` values `true` / `false` are converted to booleans. |

### Event Values

| Parameter | Description |
| :--- | :--- |
| **Automap Event Values** | If enabled, maps the values below from GA4 Event Data, following the KARTE standard event schema. |
| **Event Values** | Any field added to the event `values`. Overrides the auto-mapped values. |

Auto-mapped values:

| Event | KARTE field | Source |
| :--- | :--- | :--- |
| All events | `items` | `eventData.items` (or `eventData.ecommerce.items`): `item_id`, `item_name` → `name`, `price`, `quantity`, `item_category` → `l_category_name`, `item_category2` → `s_category_name`, `item_brand` → `brand_name` |
| `buy` | `transaction_id` | `eventData.transaction_id` |
| `buy` | `revenue` | `eventData.value`, or the sum of the items `price × quantity` |
| `buy` | `tax`, `shipping` | `eventData.tax`, `eventData.shipping` |
| `cart` | `price` | `eventData.value`, or the sum of the items `price × quantity` |
| `cart` | `quantity` | Sum of the items quantities |
| `cart` | `status` | `true` if the cart has items, `false` if `items` is empty |

Text values of `revenue`, `tax`, `shipping`, `price` and `quantity` set in **Event Values** are converted to numbers, and `true` / `false` values of `subscription`, `phone_subscribe` and `status` are converted to booleans. Keep the same data type for the same field across events.

Field names must not contain multi-byte characters, `.` or `$`, and must not be any of the [names reserved by KARTE](https://plaidev.gitbook.io/support-karte/guide/taguibento/overview/44vkfbjo7jdrndv9yofbfb) (e.g. `type`, `count`, `date`, `keys`, `session`).

### Advanced Settings

#### Tag Execution Consent Settings

| Parameter | Description |
| :--- | :--- |
| **Tag Execution Consent** | `Send data always` (default) or `Send data only when the selected consent types are given`. |
| **Required Consent Types** | Shown when `Send data only when the selected consent types are given` is selected. A table of the consent types that must be granted: `analytics_storage` and/or `ad_storage`. The tag sends data only when **all** listed consent types are granted (Google Consent Mode or Stape's Data Tag parameter); otherwise, the tag execution is aborted. |

## Event Names

| Method | Behavior |
| :--- | :--- |
| **Inherit from client** (default) | GA4 event names are mapped: `purchase` → `buy`, `sign_up` → `signup`, `generate_lead` → `contact`, `login` → `login`, `view_item` → `view_item`. Other names are lowercased, characters other than `a-z`, `0-9` and `_` are replaced by `_`, and leading underscores are removed. |
| **Standard** | A KARTE predefined event allowed by the API: `buy`, `identify`, `attribute`, `signup`, `contact`, `cart`, `form`, `link`, `login` or `view_item`. |
| **Custom** | Any event name that meets the requirements below. |

Event name requirements (validated by the tag before sending):

- Only lowercase letters (`a-z`), numbers (`0-9`) and underscores (`_`).
- Must not start with `_` (reserved by KARTE).
- Must not be one of the names the KARTE API rejects: `page`, `req`, `enter_group`, `leave_group`, `view`, `group`, `message_send`, `date`, `message_open`, `message_click`, `message_clicked`, `message_close`.

> GA4 `page_view` is sent as `page_view` (a custom event), because `view` cannot be sent through the KARTE API. GA4 `add_to_cart` is not mapped to `cart`: the KARTE `cart` event describes the full cart state, not a single added item.

## Limits

- Up to **200 requests/minute** (Free plan) or **1,000 requests/minute** (Growth plan) on `/v2/track/event/write`. Requests over the limit return `422 Limit Exceeded`. See [API rate limits](https://developers.karte.io/reference/api-v2-limitation) (Japanese only).

## Useful Resources

- [KARTE API v2 Overview](https://developers.karte.io/reference/api-v2-overview) (Japanese only)
- [Send event to KARTE](https://developers.karte.io/reference/post_v2-track-event-write)
- [Request URL and headers](https://developers.karte.io/reference/request-url-v2) (Japanese only)
- [Event names, field names and field values that cannot be used](https://plaidev.gitbook.io/support-karte/guide/taguibento/overview/44vkfbjo7jdrndv9yofbfb) (Japanese only)
- [Main KARTE events](https://plaidev.gitbook.io/support-karte/guide/karte-ji-chu-zhi-shi-shi-yang/aboutevent/67lppl36ssbfztyojuzaqz) (Japanese only)

## Open Source

The **KARTE Tag for GTM Server-Side** is developed and maintained by the [Stape Team](https://stape.io/) under the Apache 2.0 license.

### GTM Gallery Status
🔴 Not listed
